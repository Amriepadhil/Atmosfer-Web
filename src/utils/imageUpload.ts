export interface CropRect {
  /** Normalized 0..1 coordinates relative to the rotated image bounds */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CompressImageOptions {
  /** Maximum width or height in pixels. Default: 1920 */
  maxDimension?: number;
  /** Maximum total data URL character length so Firestore docs stay safely under 1 MiB. Default: 520_000 */
  maxChars?: number;
  /** Initial encoder quality between 0.4 and 0.96. Default: 0.92 */
  initialQuality?: number;
  /** Optional normalized crop area (0..1) applied after rotation */
  crop?: CropRect;
  /** Optional clockwise rotation in degrees (0, 90, 180, 270) */
  rotation?: 0 | 90 | 180 | 270;
  /** Prefer WebP HD output whenever supported by browser. Default: true */
  preferWebP?: boolean;
}

export interface CompressedImageResult {
  dataUrl: string;
  sizeKB: number;
  width: number;
  height: number;
  mimeType: string;
}

export const ALLOWED_INPUT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function validateImageFile(file: File): void {
  const lowerType = (file.type || '').toLowerCase();
  if (!ALLOWED_INPUT_TYPES.has(lowerType)) {
    throw new Error('Format file harus berupa gambar JPG, PNG, WebP, atau GIF.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Ukuran file terlalu besar (maksimal 20 MB sebelum pemrosesan).');
  }
}

export interface LoadedImageSource {
  source: HTMLImageElement;
  width: number;
  height: number;
  mimeType: string;
  cleanup: () => void;
}

export function loadImageSource(input: File | string): Promise<LoadedImageSource> {
  return new Promise((resolve, reject) => {
    const isFile = typeof input !== 'string';
    const objectUrl = isFile ? URL.createObjectURL(input) : null;
    const src = isFile ? objectUrl! : input;
    const img = new Image();
    if (!isFile && /^https?:\/\//i.test(input)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        mimeType: isFile ? (input.type || 'image/jpeg').toLowerCase() : 'image/webp',
        cleanup: () => {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
        },
      });
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          isFile
            ? 'File gambar tidak dapat dibaca atau rusak.'
            : 'Gambar tidak dapat dimuat untuk dipotong (mungkin dibatasi kebijakan CORS).'
        )
      );
    };
    img.src = src;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement, mimeType: string, quality: number): string {
  const dataUrl = canvas.toDataURL(mimeType, quality);
  // Some browsers fall back to huge PNG when webp encoding is unavailable
  if (mimeType === 'image/webp' && !dataUrl.startsWith('data:image/webp;base64,')) {
    return canvas.toDataURL('image/jpeg', quality);
  }
  return dataUrl;
}

function clampCrop(crop?: CropRect): CropRect {
  if (!crop) return { x: 0, y: 0, width: 1, height: 1 };
  const x = Math.min(0.99, Math.max(0, crop.x));
  const y = Math.min(0.99, Math.max(0, crop.y));
  const width = Math.min(1 - x, Math.max(0.01, crop.width));
  const height = Math.min(1 - y, Math.max(0.01, crop.height));
  return { x, y, width, height };
}

/**
 * Draws the rotated full image onto a working canvas so cropping works identically
 * across 0/90/180/270 degree orientations with high-quality smoothing.
 */
function renderRotatedSource(
  img: HTMLImageElement,
  naturalW: number,
  naturalH: number,
  rotation: 0 | 90 | 180 | 270
): HTMLCanvasElement {
  const swap = rotation === 90 || rotation === 270;
  const outW = swap ? naturalH : naturalW;
  const outH = swap ? naturalW : naturalH;

  // Bound working canvas to prevent excessive memory on giant 50MP phone photos
  const MAX_WORK_DIM = 3200;
  const scale = Math.min(1, MAX_WORK_DIM / Math.max(outW, outH));
  const workW = Math.max(1, Math.round(outW * scale));
  const workH = Math.max(1, Math.round(outH * scale));

  const work = document.createElement('canvas');
  work.width = workW;
  work.height = workH;
  const wctx = work.getContext('2d');
  if (!wctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.save();
  wctx.translate(workW / 2, workH / 2);
  wctx.rotate((rotation * Math.PI) / 180);
  const drawW = Math.round(naturalW * scale);
  const drawH = Math.round(naturalH * scale);
  wctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  wctx.restore();
  return work;
}

/**
 * Compresses, crops, optionally rotates, and scales an image (File or URL/data URL)
 * into a crisp HD WebP/JPEG data URL that fits safely inside Firestore limits.
 */
export async function processImageToDataUrl(
  input: File | string,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  if (typeof input !== 'string') {
    validateImageFile(input);
  }

  const maxDimension = Math.max(160, options.maxDimension ?? 1920);
  const maxChars = Math.max(20_000, Math.min(690_000, options.maxChars ?? 520_000));
  const initialQuality = Math.min(0.96, Math.max(0.45, options.initialQuality ?? 0.92));
  const rotation: 0 | 90 | 180 | 270 = options.rotation ?? 0;
  const preferWebP = options.preferWebP ?? true;
  const crop = clampCrop(options.crop);

  const loaded = await loadImageSource(input);
  try {
    if (!loaded.width || !loaded.height) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const workCanvas = renderRotatedSource(loaded.source, loaded.width, loaded.height, rotation);
    const sx = Math.round(crop.x * workCanvas.width);
    const sy = Math.round(crop.y * workCanvas.height);
    const sw = Math.max(1, Math.min(workCanvas.width - sx, Math.round(crop.width * workCanvas.width)));
    const sh = Math.max(1, Math.min(workCanvas.height - sy, Math.round(crop.height * workCanvas.height)));

    const prefersAlpha = loaded.mimeType === 'image/png' || loaded.mimeType === 'image/webp';
    const targetMime = preferWebP || prefersAlpha ? 'image/webp' : 'image/jpeg';

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    let currentMaxDim = maxDimension;
    let bestDataUrl = '';
    let bestWidth = sw;
    let bestHeight = sh;

    // Gentle quality ladder keeps photos looking crisp & HD before stepping down dimensions
    const qualitySteps = [initialQuality, 0.87, 0.82, 0.76, 0.68, 0.60, 0.52].filter(
      (q, i, arr) => q <= initialQuality && arr.indexOf(q) === i
    );

    for (let scaleAttempt = 0; scaleAttempt < 6; scaleAttempt++) {
      const ratio = Math.min(1, currentMaxDim / Math.max(sw, sh));
      const targetW = Math.max(1, Math.round(sw * ratio));
      const targetH = Math.max(1, Math.round(sh * ratio));

      canvas.width = targetW;
      canvas.height = targetH;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, targetW, targetH);
      if (!prefersAlpha) {
        ctx.fillStyle = '#12141C';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(workCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);

      for (const q of qualitySteps) {
        let candidate: string;
        try {
          candidate = encodeCanvas(canvas, targetMime, q);
        } catch {
          throw new Error(
            'Gambar dari tautan luar ini tidak dapat dipotong karena pembatasan CORS. Unduh lalu unggah file gambarnya secara langsung.'
          );
        }

        if (prefersAlpha && targetMime === 'image/webp' && !candidate.startsWith('data:image/webp;base64,')) {
          ctx.fillStyle = '#12141C';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(workCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);
          candidate = canvas.toDataURL('image/jpeg', q);
        }

        bestDataUrl = candidate;
        bestWidth = targetW;
        bestHeight = targetH;

        if (candidate.length <= maxChars) {
          const bytes = estimateDataUrlBytes(candidate);
          const mimeMatch = candidate.match(/^data:(image\/[a-z]+);base64,/i);
          return {
            dataUrl: candidate,
            sizeKB: Math.max(1, Math.round(bytes / 1024)),
            width: targetW,
            height: targetH,
            mimeType: mimeMatch ? mimeMatch[1] : 'image/webp',
          };
        }
      }

      // Reduce dimensions gently (15% per step) so HD sharpness is preserved as much as possible
      currentMaxDim = Math.round(currentMaxDim * 0.85);
      if (currentMaxDim < 220) break;
    }

    if (bestDataUrl && bestDataUrl.length <= maxChars) {
      const bytes = estimateDataUrlBytes(bestDataUrl);
      const mimeMatch = bestDataUrl.match(/^data:(image\/[a-z]+);base64,/i);
      return {
        dataUrl: bestDataUrl,
        sizeKB: Math.max(1, Math.round(bytes / 1024)),
        width: bestWidth,
        height: bestHeight,
        mimeType: mimeMatch ? mimeMatch[1] : 'image/webp',
      };
    }

    throw new Error('Gambar masih terlalu besar setelah dioptimalkan. Coba potong area yang lebih fokus atau gunakan file lain.');
  } finally {
    loaded.cleanup();
  }
}

export async function compressImageFileToDataUrl(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  return processImageToDataUrl(file, options);
}
