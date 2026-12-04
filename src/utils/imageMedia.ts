const ALLOWED_RASTER_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
]);

export const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeImageSource(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  if (SAFE_RASTER_DATA_URL_REGEX.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateImageFileMeta(file: {
  type: string;
  size: number;
  name?: string;
}): { ok: boolean; error?: string } {
  const normalizedType = (file.type || '').toLowerCase().trim();
  const fileName = (file.name || '').toLowerCase();

  if (normalizedType === 'image/svg+xml' || fileName.endsWith('.svg')) {
    return {
      ok: false,
      error: 'Format SVG tidak didukung untuk unggahan galeri. Gunakan foto JPG, PNG, atau WebP.',
    };
  }

  const hasValidExt = /\.(jpe?g|png|webp|avif|heic|heif)$/i.test(fileName);
  if (!ALLOWED_RASTER_MIME_TYPES.has(normalizedType) && !(normalizedType === '' && hasValidExt)) {
    return {
      ok: false,
      error: 'Format file tidak didukung. Pilih foto berformat JPG, PNG, WebP, atau AVIF dari galeri.',
    };
  }

  if (file.size <= 0) {
    return { ok: false, error: 'File foto kosong atau rusak.' };
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Ukuran file terlalu besar (maksimal 15 MB per foto).',
    };
  }

  return { ok: true };
}

export interface CompressedImageResult {
  dataUrl: string;
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('IMAGE_DECODE_FAILED'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('IMAGE_ENCODE_FAILED'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('DATA_URL_FAILED'));
      }
    };
    reader.onerror = () => reject(new Error('DATA_URL_FAILED'));
    reader.readAsDataURL(blob);
  });
}

export async function compressGalleryImageFile(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<CompressedImageResult> {
  const check = validateImageFileMeta(file);
  if (!check.ok) {
    throw new Error(check.error || 'File foto tidak valid.');
  }

  const maxDim = options?.maxDimension ?? 1440;
  const quality = options?.quality ?? 0.84;

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error('Dimensi foto tidak dapat dibaca.');
  }

  const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung pemrosesan kanvas foto.');
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Re-encode via canvas to strip EXIF metadata and keep persistent storage lightweight
  const targetMime = 'image/jpeg';
  const blob = await canvasToBlob(canvas, targetMime, quality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    dataUrl,
    blob,
    mimeType: targetMime,
    width: targetWidth,
    height: targetHeight,
  };
}
