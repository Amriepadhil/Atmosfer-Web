import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Crop, Loader2, Maximize2, RotateCw, X } from 'lucide-react';
import {
  loadImageSource,
  processImageToDataUrl,
  type CompressedImageResult,
  type CropRect,
} from '../utils/imageUpload';

export type CropAspectKey = 'free' | '16:9' | '4:3' | '1:1' | '3:4' | '9:16';

const ASPECT_PRESETS: Array<{ key: CropAspectKey; label: string; ratio: number | null }> = [
  { key: 'free', label: 'Bebas', ratio: null },
  { key: '16:9', label: '16:9', ratio: 16 / 9 },
  { key: '4:3', label: '4:3', ratio: 4 / 3 },
  { key: '1:1', label: '1:1', ratio: 1 },
  { key: '3:4', label: '3:4', ratio: 3 / 4 },
  { key: '9:16', label: '9:16', ratio: 9 / 16 },
];

type DragMode =
  | { type: 'move'; startX: number; startY: number; origin: CropRect }
  | { type: 'nw' | 'ne' | 'sw' | 'se'; startX: number; startY: number; origin: CropRect };

const MIN_NORM = 0.08;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function buildCenteredCrop(
  imageW: number,
  imageH: number,
  targetRatio: number | null
): CropRect {
  if (!targetRatio || !imageW || !imageH) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  const imgRatio = imageW / imageH;
  if (imgRatio > targetRatio) {
    const wNorm = clamp(targetRatio / imgRatio, MIN_NORM, 1);
    return { x: (1 - wNorm) / 2, y: 0, width: wNorm, height: 1 };
  }
  const hNorm = clamp(imgRatio / targetRatio, MIN_NORM, 1);
  return { x: 0, y: (1 - hNorm) / 2, width: 1, height: hNorm };
}

interface ImageCropModalProps {
  open: boolean;
  source: File | string | null;
  title?: string;
  defaultAspect?: CropAspectKey;
  previewShape?: 'rect' | 'square' | 'circle';
  maxDimension: number;
  maxChars: number;
  onCancel: () => void;
  onConfirm: (result: CompressedImageResult, originalLabel: string) => void;
}

export function ImageCropModal({
  open,
  source,
  title = 'Potong & Optimalkan Foto HD',
  defaultAspect = 'free',
  previewShape = 'rect',
  maxDimension,
  maxChars,
  onCancel,
  onConfirm,
}: ImageCropModalProps) {
  const [aspectKey, setAspectKey] = useState<CropAspectKey>(defaultAspect);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, width: 1, height: 1 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [loadingSrc, setLoadingSrc] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragMode | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const activeRatio = useMemo(
    () => ASPECT_PRESETS.find((p) => p.key === aspectKey)?.ratio ?? null,
    [aspectKey]
  );

  // Effective oriented dimensions after rotation
  const orientedW = rotation === 90 || rotation === 270 ? naturalSize.h : naturalSize.w;
  const orientedH = rotation === 90 || rotation === 270 ? naturalSize.w : naturalSize.h;

  // Load source image into an object URL (for File) or string URL
  useEffect(() => {
    if (!open || !source) return;
    let alive = true;
    let cleanupObj: (() => void) | null = null;
    setLoadingSrc(true);
    setError(null);
    setRotation(0);
    setAspectKey(defaultAspect);

    const objUrl = typeof source !== 'string' ? URL.createObjectURL(source) : null;
    if (objUrl) cleanupObj = () => URL.revokeObjectURL(objUrl);

    void loadImageSource(source)
      .then((loaded) => {
        if (!alive) {
          loaded.cleanup();
          return;
        }
        setNaturalSize({ w: loaded.width, h: loaded.height });
        setPreviewUrl(objUrl || (typeof source === 'string' ? source : ''));
        const presetRatio = ASPECT_PRESETS.find((p) => p.key === defaultAspect)?.ratio ?? null;
        setCrop(buildCenteredCrop(loaded.width, loaded.height, presetRatio));
        loaded.cleanup();
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Gagal membaca gambar.');
      })
      .finally(() => {
        if (alive) setLoadingSrc(false);
      });

    return () => {
      alive = false;
      if (cleanupObj) cleanupObj();
    };
  }, [open, source, defaultAspect]);

  // Trap Escape so it only closes the crop modal and not the parent Admin modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (!applying) onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, applying, onCancel]);

  // Measure the available stage container to compute the exact fitted image display rectangle
  useEffect(() => {
    if (!open || !stageRef.current) return;
    const el = stageRef.current;
    const measure = () => {
      setStageSize({ w: el.clientWidth, h: el.clientHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, previewUrl]);

  const imgBox = useMemo(() => {
    if (!orientedW || !orientedH || !stageSize.w || !stageSize.h) {
      return { w: 0, h: 0 };
    }
    const scale = Math.min(stageSize.w / orientedW, stageSize.h / orientedH);
    return {
      w: Math.max(1, Math.floor(orientedW * scale)),
      h: Math.max(1, Math.floor(orientedH * scale)),
    };
  }, [orientedW, orientedH, stageSize.w, stageSize.h]);

  const handleSelectAspect = (nextKey: CropAspectKey) => {
    setAspectKey(nextKey);
    const ratio = ASPECT_PRESETS.find((p) => p.key === nextKey)?.ratio ?? null;
    if (orientedW && orientedH) {
      setCrop(buildCenteredCrop(orientedW, orientedH, ratio));
    }
  };

  const handleRotate = () => {
    const nextRot = ((rotation + 90) % 360) as 0 | 90 | 180 | 270;
    setRotation(nextRot);
    const nw = nextRot === 90 || nextRot === 270 ? naturalSize.h : naturalSize.w;
    const nh = nextRot === 90 || nextRot === 270 ? naturalSize.w : naturalSize.h;
    setCrop(buildCenteredCrop(nw, nh, activeRatio));
  };

  const handleResetFull = () => {
    setAspectKey('free');
    setCrop({ x: 0, y: 0, width: 1, height: 1 });
  };

  const startDrag = (e: React.PointerEvent, mode: DragMode['type']) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ type: mode, startX: e.clientX, startY: e.clientY, origin: crop });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag || !imgBox.w || !imgBox.h) return;
    const dx = (e.clientX - drag.startX) / imgBox.w;
    const dy = (e.clientY - drag.startY) / imgBox.h;
    const o = drag.origin;

    if (drag.type === 'move') {
      const x = clamp(o.x + dx, 0, 1 - o.width);
      const y = clamp(o.y + dy, 0, 1 - o.height);
      setCrop({ ...o, x, y });
      return;
    }

    // Resize in pixel space so locked aspect ratio stays exact regardless of image proportions
    let leftPx = o.x * imgBox.w;
    let topPx = o.y * imgBox.h;
    let rightPx = (o.x + o.width) * imgBox.w;
    let bottomPx = (o.y + o.height) * imgBox.h;
    const dPxX = dx * imgBox.w;
    const dPxY = dy * imgBox.h;
    const minPx = Math.max(24, Math.min(imgBox.w, imgBox.h) * MIN_NORM);

    if (drag.type.includes('w')) leftPx = clamp(leftPx + dPxX, 0, rightPx - minPx);
    if (drag.type.includes('e')) rightPx = clamp(rightPx + dPxX, leftPx + minPx, imgBox.w);
    if (drag.type.includes('n')) topPx = clamp(topPx + dPxY, 0, bottomPx - minPx);
    if (drag.type.includes('s')) bottomPx = clamp(bottomPx + dPxY, topPx + minPx, imgBox.h);

    if (activeRatio) {
      let wPx = rightPx - leftPx;
      let hPx = bottomPx - topPx;
      // Fit within bounds while preserving activeRatio
      if (wPx / hPx > activeRatio) {
        wPx = hPx * activeRatio;
      } else {
        hPx = wPx / activeRatio;
      }

      if (drag.type.includes('w')) {
        leftPx = rightPx - wPx;
        if (leftPx < 0) {
          leftPx = 0;
          wPx = rightPx;
          hPx = wPx / activeRatio;
        }
      } else {
        rightPx = leftPx + wPx;
        if (rightPx > imgBox.w) {
          rightPx = imgBox.w;
          wPx = rightPx - leftPx;
          hPx = wPx / activeRatio;
        }
      }

      if (drag.type.includes('n')) {
        topPx = bottomPx - hPx;
        if (topPx < 0) {
          topPx = 0;
          hPx = bottomPx;
          wPx = hPx * activeRatio;
          if (drag.type.includes('w')) leftPx = Math.max(0, rightPx - wPx);
          else rightPx = Math.min(imgBox.w, leftPx + wPx);
        }
      } else {
        bottomPx = topPx + hPx;
        if (bottomPx > imgBox.h) {
          bottomPx = imgBox.h;
          hPx = bottomPx - topPx;
          wPx = hPx * activeRatio;
          if (drag.type.includes('w')) leftPx = Math.max(0, rightPx - wPx);
          else rightPx = Math.min(imgBox.w, leftPx + wPx);
        }
      }

      setCrop({
        x: clamp(leftPx / imgBox.w, 0, 1),
        y: clamp(topPx / imgBox.h, 0, 1),
        width: clamp((rightPx - leftPx) / imgBox.w, 0.02, 1),
        height: clamp((bottomPx - topPx) / imgBox.h, 0.02, 1),
      });
      return;
    }

    setCrop({
      x: clamp(leftPx / imgBox.w, 0, 1),
      y: clamp(topPx / imgBox.h, 0, 1),
      width: clamp((rightPx - leftPx) / imgBox.w, 0.02, 1),
      height: clamp((bottomPx - topPx) / imgBox.h, 0.02, 1),
    });
  };

  const endDrag = () => setDrag(null);

  const estOutSize = useMemo(() => {
    if (!orientedW || !orientedH) return null;
    const sw = Math.max(1, Math.round(crop.width * orientedW));
    const sh = Math.max(1, Math.round(crop.height * orientedH));
    const scale = Math.min(1, maxDimension / Math.max(sw, sh));
    return {
      w: Math.max(1, Math.round(sw * scale)),
      h: Math.max(1, Math.round(sh * scale)),
    };
  }, [orientedW, orientedH, crop.width, crop.height, maxDimension]);

  const handleConfirm = async () => {
    if (!source) return;
    setApplying(true);
    setError(null);
    try {
      const result = await processImageToDataUrl(source, {
        maxDimension,
        maxChars,
        initialQuality: 0.92,
        preferWebP: true,
        crop,
        rotation,
      });
      const label = typeof source === 'string' ? 'Foto dipotong' : source.name;
      onConfirm(result, label);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses potongan gambar.');
    } finally {
      setApplying(false);
    }
  };

  if (!open || !source || typeof document === 'undefined') return null;

  const isCircleGuide = previewShape === 'circle' && aspectKey === '1:1';
  const rotatedSwap = rotation === 90 || rotation === 270;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[140] flex items-center justify-center bg-[#06070B]/95 p-3 sm:p-5"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !applying) onCancel();
      }}
    >
      <div
        className="animate-modal-settle flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#12141C]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#B5A8E5]/35 bg-[#B5A8E5]/12 text-[#D3C9F2]">
              <Crop className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-white sm:text-base">{title}</h3>
              <p className="truncate text-[11px] text-[#9E9CB5]">
                Geser kotak atau tarik sudut untuk memotong · Hasil otomatis dioptimalkan ke WebP HD
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={applying}
            onClick={onCancel}
            aria-label="Tutup editor crop"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 text-[#C8C6DA] hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Crop Canvas Stage */}
        <div
          ref={stageRef}
          className="relative flex min-h-[280px] h-[52vh] max-h-[480px] w-full items-center justify-center overflow-hidden bg-[#090B10] p-4 select-none touch-none"
        >
          {loadingSrc ? (
            <div className="flex items-center gap-2 text-xs text-[#A8A6BF]">
              <Loader2 className="h-4 w-4 animate-spin text-[#D3C9F2]" aria-hidden="true" />
              Memuat gambar...
            </div>
          ) : error && !previewUrl ? (
            <p className="max-w-sm text-center text-xs text-rose-300">{error}</p>
          ) : (
            imgBox.w > 0 && (
              <div
                className="relative overflow-hidden bg-[#090B10]"
                style={{ width: imgBox.w, height: imgBox.h }}
              >
                {/* Oriented source image */}
                <img
                  src={previewUrl}
                  alt="Pratinjau crop"
                  draggable={false}
                  style={{
                    width: rotatedSwap ? imgBox.h : imgBox.w,
                    height: rotatedSwap ? imgBox.w : imgBox.h,
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
                    maxWidth: 'none',
                  }}
                />

                {/* Darkened outside scrim achieved via box-shadow on the crop box */}
                <div
                  onPointerDown={(e) => startDrag(e, 'move')}
                  onPointerMove={onPointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className={`absolute cursor-move border border-[#D3C9F2]/95 ${
                    isCircleGuide ? 'rounded-full' : ''
                  }`}
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.width * 100}%`,
                    height: `${crop.height * 100}%`,
                    boxShadow: '0 0 0 9999px rgba(6, 7, 11, 0.68)',
                  }}
                >
                  {/* Subtle rule-of-thirds guides */}
                  {!isCircleGuide && (
                    <>
                      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/22" />
                      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/22" />
                      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/22" />
                      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/22" />
                    </>
                  )}

                  {/* Corner resize handles */}
                  {(
                    [
                      ['nw', '-left-2 -top-2 cursor-nwse-resize'],
                      ['ne', '-right-2 -top-2 cursor-nesw-resize'],
                      ['sw', '-left-2 -bottom-2 cursor-nesw-resize'],
                      ['se', '-right-2 -bottom-2 cursor-nwse-resize'],
                    ] as const
                  ).map(([corner, posCls]) => (
                    <span
                      key={corner}
                      onPointerDown={(e) => startDrag(e, corner)}
                      onPointerMove={onPointerMove}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      className={`absolute h-4 w-4 rounded-sm border-2 border-[#12141C] bg-[#D3C9F2] shadow ${posCls}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>
            )
          )}
        </div>

        {/* Controls Bar */}
        <div className="space-y-3 border-t border-white/10 bg-[#0E1018] px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Aspect Ratio Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {ASPECT_PRESETS.map((preset) => {
                const active = aspectKey === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handleSelectAspect(preset.key)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#D3C9F2] bg-[#D3C9F2] text-[#12141C]'
                        : 'border-white/12 bg-white/[0.03] text-[#C8C6DA] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Rotate & Full-Frame Reset */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRotate}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#C8C6DA] hover:bg-white/10 hover:text-white"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Putar 90°
              </button>
              <button
                type="button"
                onClick={handleResetFull}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#C8C6DA] hover:bg-white/10 hover:text-white"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Utuh
              </button>
            </div>
          </div>

          {error && previewUrl && (
            <p role="alert" className="text-[11px] text-rose-300">
              {error}
            </p>
          )}

          {/* Footer Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-[#9E9CB5] tabular-nums">
              {estOutSize ? (
                <>
                  Output HD: <strong className="text-white">{estOutSize.w} × {estOutSize.h} px</strong> · WebP
                </>
              ) : (
                'Menyiapkan dimensi...'
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={applying}
                onClick={onCancel}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-xs text-[#C8C6DA] hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={applying || loadingSrc || !previewUrl}
                onClick={() => void handleConfirm()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D3C9F2] px-4 py-2 text-xs font-semibold text-[#12141C] hover:opacity-90 disabled:opacity-60"
              >
                {applying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Mengoptimalkan HD...
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Terapkan Crop HD
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
