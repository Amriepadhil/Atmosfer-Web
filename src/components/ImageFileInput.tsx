import { useEffect, useId, useRef, useState } from 'react';
import { Crop, Loader2, Trash2, Upload } from 'lucide-react';
import { estimateDataUrlBytes, validateImageFile, type CompressedImageResult } from '../utils/imageUpload';
import { sanitizeImageUrl } from '../utils/yearbook';
import { ImageCropModal, type CropAspectKey } from './ImageCropModal';

interface ImageFileInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  label?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  maxDimension?: number;
  maxChars?: number;
  previewShape?: 'rect' | 'square' | 'circle';
  defaultAspect?: CropAspectKey;
  compact?: boolean;
  className?: string;
}

export function ImageFileInput({
  value,
  onChange,
  label,
  helperText,
  required = false,
  disabled = false,
  maxDimension = 1920,
  maxChars = 520_000,
  previewShape = 'rect',
  defaultAspect,
  compact = false,
  className = '',
}: ImageFileInputProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [cropSource, setCropSource] = useState<File | string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [lastInfo, setLastInfo] = useState<string | null>(null);

  const safeSrc = sanitizeImageUrl(value || '');
  const resolvedDefaultAspect: CropAspectKey =
    defaultAspect ?? (previewShape === 'circle' || previewShape === 'square' ? '1:1' : 'free');

  useEffect(() => {
    setImgFailed(false);
  }, [safeSrc]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so picking the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setError(null);
    try {
      validateImageFile(file);
      setCropSource(file);
      setCropOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File gambar tidak valid.');
    }
  };

  const handleOpenRecrop = () => {
    if (!safeSrc || disabled) return;
    setError(null);
    setCropSource(safeSrc);
    setCropOpen(true);
  };

  const handleCropConfirm = (result: CompressedImageResult, originalLabel: string) => {
    onChange(result.dataUrl);
    setLastInfo(`${originalLabel} · ${result.width}×${result.height} · ${result.sizeKB} KB`);
    setCropOpen(false);
    setCropSource(null);
  };

  const handleCropCancel = () => {
    setCropOpen(false);
    setCropSource(null);
  };

  const handleRemove = () => {
    setError(null);
    setLastInfo(null);
    onChange('');
  };

  const triggerPick = () => {
    if (disabled || cropOpen) return;
    fileRef.current?.click();
  };

  const thumbClasses =
    previewShape === 'circle'
      ? 'h-10 w-10 rounded-full'
      : previewShape === 'square'
        ? 'h-10 w-10 rounded-lg'
        : 'h-10 w-16 rounded-lg';

  const existingInfo =
    lastInfo ||
    (safeSrc.startsWith('data:image/')
      ? `HD tersimpan · ${Math.max(1, Math.round(estimateDataUrlBytes(safeSrc) / 1024))} KB`
      : safeSrc
        ? 'Gambar terpasang'
        : null);

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-xs text-[#C8C6DA]">
          {label}
          {required && <span className="ml-1 text-rose-300">*</span>}
        </label>
      )}

      <input
        id={inputId}
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        disabled={disabled || cropOpen}
        className="sr-only"
      />

      <div
        className={`flex flex-wrap items-center gap-2.5 rounded-lg border border-white/15 bg-[#12141C] ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
        }`}
      >
        {safeSrc && !imgFailed ? (
          <img
            src={safeSrc}
            alt={label || 'Pratinjau file gambar'}
            onError={() => setImgFailed(true)}
            className={`${thumbClasses} shrink-0 border border-white/12 object-cover bg-white/5`}
          />
        ) : null}

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={disabled || cropOpen}
              onClick={triggerPick}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#B5A8E5]/45 bg-[#B5A8E5]/15 px-3 py-1.5 text-xs font-medium text-[#EFEAFA] transition-colors hover:bg-[#B5A8E5]/25 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
            >
              {cropOpen ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Mengatur...
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {safeSrc ? 'Ganti File' : 'Tambahkan File'}
                </>
              )}
            </button>

            {safeSrc && !imgFailed && (
              <button
                type="button"
                disabled={disabled || cropOpen}
                onClick={handleOpenRecrop}
                aria-label="Crop gambar"
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-[#E5E3F2] transition-colors hover:bg-white/12 disabled:opacity-60 whitespace-nowrap"
              >
                <Crop className="h-3 w-3" aria-hidden="true" />
                Crop
              </button>
            )}

            {safeSrc && !cropOpen && (
              <button
                type="button"
                disabled={disabled}
                onClick={handleRemove}
                aria-label="Hapus gambar"
                className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2 py-1.5 text-[11px] text-rose-300 transition-colors hover:bg-rose-500/12 disabled:opacity-60 whitespace-nowrap"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Hapus
              </button>
            )}
          </div>

          {existingInfo && !compact && (
            <span className="max-w-[220px] truncate text-[11px] text-[#9C99B5] tabular-nums">
              {existingInfo}
            </span>
          )}
        </div>
      </div>

      {helperText && !error && (
        <p className="mt-1 text-[10px] text-[#8E8BA6]">{helperText}</p>
      )}

      {error && (
        <p role="alert" className="mt-1 text-[11px] text-rose-300">
          {error}
        </p>
      )}

      <ImageCropModal
        open={cropOpen}
        source={cropSource}
        title={label ? `Crop & HD: ${label}` : 'Potong & Optimalkan Foto HD'}
        defaultAspect={resolvedDefaultAspect}
        previewShape={previewShape}
        maxDimension={maxDimension}
        maxChars={maxChars}
        onCancel={handleCropCancel}
        onConfirm={handleCropConfirm}
      />
    </div>
  );
}
