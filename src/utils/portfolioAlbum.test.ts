import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_ALBUM_PHOTOS_PER_SESSION,
  MAX_EXTRA_ALBUM_IMAGES,
  RECOMMENDED_MIN_ALBUM_PHOTOS,
  clampNewExtraAlbumFiles,
  formatSlideCounter,
  getAlbumPhotos,
  getAlbumQuotaSummary,
  getNextSlideIndex,
} from './portfolioAlbum.ts';

test('getAlbumPhotos returns cover first, skips empty strings, and deduplicates', () => {
  const photos = getAlbumPhotos({
    image_src: 'https://example.com/cover.jpg',
    album_images: [
      '',
      '  ',
      'https://example.com/cover.jpg',
      'https://example.com/2.jpg',
      'https://example.com/3.jpg',
      'https://example.com/2.jpg',
    ],
  });
  assert.deepEqual(photos, [
    'https://example.com/cover.jpg',
    'https://example.com/2.jpg',
    'https://example.com/3.jpg',
  ]);
});

test('getAlbumQuotaSummary handles under, ideal, full, and over-limit existing albums safely', () => {
  assert.equal(RECOMMENDED_MIN_ALBUM_PHOTOS, 10);
  assert.equal(MAX_ALBUM_PHOTOS_PER_SESSION, 15);
  assert.equal(MAX_EXTRA_ALBUM_IMAGES, 14);

  const under = getAlbumQuotaSummary(4);
  assert.equal(under.tone, 'under');
  assert.equal(under.remainingSlots, 11);
  assert.equal(under.isFull, false);
  assert.equal(under.meetsRecommendedRange, false);

  const ideal = getAlbumQuotaSummary(12);
  assert.equal(ideal.tone, 'ideal');
  assert.equal(ideal.remainingSlots, 3);
  assert.equal(ideal.isFull, false);
  assert.equal(ideal.meetsRecommendedRange, true);

  const full = getAlbumQuotaSummary(15);
  assert.equal(full.tone, 'full');
  assert.equal(full.remainingSlots, 0);
  assert.equal(full.isFull, true);
  assert.equal(full.meetsRecommendedRange, true);

  // Existing album with >15 photos is never dropped; remaining slots clamp to 0
  const over = getAlbumQuotaSummary(18);
  assert.equal(over.tone, 'over');
  assert.equal(over.remainingSlots, 0);
  assert.equal(over.isFull, true);
  assert.match(over.statusLabel, /tetap aman/i);
});

test('clampNewExtraAlbumFiles caps uploads at 15 total photos without overflowing', () => {
  assert.deepEqual(clampNewExtraAlbumFiles(10, 8, true), {
    allowedCount: 4,
    skippedCount: 4,
    remainingSlots: 4,
  });

  assert.deepEqual(clampNewExtraAlbumFiles(14, 3, true), {
    allowedCount: 0,
    skippedCount: 3,
    remainingSlots: 0,
  });

  // Preserves room when cover has already exceeded cap
  assert.deepEqual(clampNewExtraAlbumFiles(18, 2, true), {
    allowedCount: 0,
    skippedCount: 2,
    remainingSlots: 0,
  });

  // Within range
  assert.deepEqual(clampNewExtraAlbumFiles(2, 5, true), {
    allowedCount: 5,
    skippedCount: 0,
    remainingSlots: 12,
  });
});

test('getNextSlideIndex wraps cleanly in both directions', () => {
  assert.equal(getNextSlideIndex(0, 5, 1), 1);
  assert.equal(getNextSlideIndex(4, 5, 1), 0);
  assert.equal(getNextSlideIndex(0, 5, -1), 4);
  assert.equal(getNextSlideIndex(2, 5, -2), 0);
  assert.equal(getNextSlideIndex(0, 0, 1), 0);
});

test('formatSlideCounter formats two-digit editorial numbers', () => {
  assert.equal(formatSlideCounter(0, 12), '01 / 12');
  assert.equal(formatSlideCounter(9, 15), '10 / 15');
  assert.equal(formatSlideCounter(0, 1), '01 / 01');
});
