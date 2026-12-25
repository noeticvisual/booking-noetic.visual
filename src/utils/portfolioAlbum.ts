export const RECOMMENDED_MIN_ALBUM_PHOTOS = 10;
export const MAX_ALBUM_PHOTOS_PER_SESSION = 15;
export const MAX_EXTRA_ALBUM_IMAGES = MAX_ALBUM_PHOTOS_PER_SESSION - 1;

export type AlbumQuotaTone = 'under' | 'ideal' | 'full' | 'over';

export interface AlbumQuotaSummary {
  total: number;
  max: number;
  recommendedMin: number;
  remainingSlots: number;
  isFull: boolean;
  meetsRecommendedRange: boolean;
  tone: AlbumQuotaTone;
  statusLabel: string;
}

export interface AlbumUploadClampResult {
  allowedCount: number;
  skippedCount: number;
  remainingSlots: number;
}

export function getAlbumPhotos(item: {
  image_src?: string | null;
  album_images?: string[] | null;
}): string[] {
  const candidates = [
    item.image_src ?? '',
    ...(Array.isArray(item.album_images) ? item.album_images : []),
  ];
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of candidates) {
    const clean = typeof raw === 'string' ? raw.trim() : '';
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    unique.push(clean);
  }
  return unique;
}

export function getAlbumQuotaSummary(totalPhotos: number): AlbumQuotaSummary {
  const safeTotal = Math.max(0, Math.floor(Number.isFinite(totalPhotos) ? totalPhotos : 0));
  const remainingSlots = Math.max(0, MAX_ALBUM_PHOTOS_PER_SESSION - safeTotal);
  const isFull = safeTotal >= MAX_ALBUM_PHOTOS_PER_SESSION;
  const meetsRecommendedRange =
    safeTotal >= RECOMMENDED_MIN_ALBUM_PHOTOS && safeTotal <= MAX_ALBUM_PHOTOS_PER_SESSION;

  let tone: AlbumQuotaTone;
  let statusLabel: string;

  if (safeTotal > MAX_ALBUM_PHOTOS_PER_SESSION) {
    tone = 'over';
    statusLabel = `Melebihi batas 15 (foto lama tetap aman)`;
  } else if (safeTotal === MAX_ALBUM_PHOTOS_PER_SESSION) {
    tone = 'full';
    statusLabel = 'Batas penuh (15/15 foto)';
  } else if (safeTotal >= RECOMMENDED_MIN_ALBUM_PHOTOS) {
    tone = 'ideal';
    statusLabel = `Jumlah ideal · sisa ${remainingSlots} slot`;
  } else {
    tone = 'under';
    statusLabel = `Disarankan ${RECOMMENDED_MIN_ALBUM_PHOTOS}–${MAX_ALBUM_PHOTOS_PER_SESSION} foto · sisa ${remainingSlots} slot`;
  }

  return {
    total: safeTotal,
    max: MAX_ALBUM_PHOTOS_PER_SESSION,
    recommendedMin: RECOMMENDED_MIN_ALBUM_PHOTOS,
    remainingSlots,
    isFull,
    meetsRecommendedRange,
    tone,
    statusLabel,
  };
}

export function clampNewExtraAlbumFiles(
  existingExtraCount: number,
  incomingCount: number,
  hasCoverPhoto = true
): AlbumUploadClampResult {
  const safeExisting = Math.max(0, Math.floor(existingExtraCount));
  const safeIncoming = Math.max(0, Math.floor(incomingCount));
  const maxExtra = hasCoverPhoto ? MAX_EXTRA_ALBUM_IMAGES : MAX_ALBUM_PHOTOS_PER_SESSION;
  const remainingSlots = Math.max(0, maxExtra - safeExisting);
  const allowedCount = Math.min(safeIncoming, remainingSlots);
  const skippedCount = Math.max(0, safeIncoming - allowedCount);

  return {
    allowedCount,
    skippedCount,
    remainingSlots,
  };
}

export function getNextSlideIndex(
  current: number,
  total: number,
  delta: number
): number {
  if (total <= 0) return 0;
  const normalized = ((current + delta) % total + total) % total;
  return normalized;
}

export function formatSlideNumber(index: number): string {
  const num = Math.max(1, Math.floor(index) + 1);
  return String(num).padStart(2, '0');
}

export function formatSlideCounter(index: number, total: number): string {
  const safeTotal = Math.max(1, Math.floor(total));
  const safeIdx = Math.min(Math.max(0, Math.floor(index)), safeTotal - 1);
  return `${formatSlideNumber(safeIdx)} / ${String(safeTotal).padStart(2, '0')}`;
}
