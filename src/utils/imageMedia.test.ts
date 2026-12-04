import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeImageSource, MAX_RAW_IMAGE_BYTES, validateImageFileMeta } from './imageMedia';

test('isSafeImageSource permits safe relative, https, and raster base64 data URLs while blocking SVG/XSS', () => {
  assert.equal(isSafeImageSource('/src/assets/images/hero_editorial_wedding_1796283896027.jpg'), true);
  assert.equal(isSafeImageSource('https://cdn.example.com/photo.jpg'), true);
  assert.equal(isSafeImageSource('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBD'), true);
  assert.equal(isSafeImageSource('data:image/webp;base64,UklGRh4AAABXRUJQVlA4'), true);

  assert.equal(isSafeImageSource('javascript:alert(1)'), false);
  assert.equal(isSafeImageSource('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(isSafeImageSource('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeImageSource('//evil.example.com/a.jpg'), false);
});

test('validateImageFileMeta validates mime types, SVG blocking, and size bounds', () => {
  assert.deepEqual(
    validateImageFileMeta({ type: 'image/jpeg', size: 1024 * 500, name: 'photo.jpg' }),
    { ok: true }
  );
  assert.deepEqual(
    validateImageFileMeta({ type: 'image/png', size: 1024 * 500, name: 'photo.png' }),
    { ok: true }
  );
  assert.equal(
    validateImageFileMeta({ type: 'image/svg+xml', size: 2048, name: 'vector.svg' }).ok,
    false
  );
  assert.equal(
    validateImageFileMeta({ type: 'application/pdf', size: 2048, name: 'doc.pdf' }).ok,
    false
  );
  assert.equal(
    validateImageFileMeta({ type: 'image/jpeg', size: MAX_RAW_IMAGE_BYTES + 1, name: 'huge.jpg' }).ok,
    false
  );
  assert.equal(validateImageFileMeta({ type: 'image/jpeg', size: 0, name: 'empty.jpg' }).ok, false);
});
