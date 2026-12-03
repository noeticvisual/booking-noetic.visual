import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeHttpUrl, normalizePortalUrl } from './urlNormalizer';

test('normalizePortalUrl converts Canva /watch and /edit URLs to /view?embed', () => {
  const res = normalizePortalUrl('https://www.canva.com/design/DAGabc123/xyz/watch');
  assert.equal(res.valid, true);
  assert.equal(res.provider, 'canva-design');
  assert.equal(res.canEmbed, true);
  assert.equal(res.embedUrl, 'https://www.canva.com/design/DAGabc123/xyz/view?embed');

  const already = normalizePortalUrl('https://www.canva.com/design/DAGabc123/xyz/view?embed');
  assert.equal(already.embedUrl, 'https://www.canva.com/design/DAGabc123/xyz/view?embed');
});

test('normalizePortalUrl flags *.my.canva.site as non-embeddable due to CSP frame-ancestors', () => {
  const site = normalizePortalUrl('https://noeticvisual.my.canva.site/pricelist');
  assert.equal(site.valid, true);
  assert.equal(site.provider, 'canva-site');
  assert.equal(site.canEmbed, false);
  assert.ok(site.warning);
});

test('normalizePortalUrl converts Google Drive file /view to /preview and flags folders', () => {
  const file = normalizePortalUrl('https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing');
  assert.equal(file.valid, true);
  assert.equal(file.provider, 'google-drive-file');
  assert.equal(file.canEmbed, true);
  assert.equal(file.embedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjK/preview');

  const folder = normalizePortalUrl('https://drive.google.com/drive/folders/1FolderXYZ?usp=sharing');
  assert.equal(folder.valid, true);
  assert.equal(folder.provider, 'google-drive-folder');
  assert.equal(folder.canEmbed, false);
});

test('normalizePortalUrl rejects unsafe javascript: and data: schemes', () => {
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  const bad = normalizePortalUrl('javascript:alert(1)');
  assert.equal(bad.valid, false);
  assert.equal(bad.provider, 'invalid');
});
