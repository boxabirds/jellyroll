import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
const html = readFileSync('index.html', 'utf8');

test('the manifest asks for full screen and every icon it names exists', () => {
  assert.equal(manifest.display, 'fullscreen');
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) assert.ok(existsSync(`public${icon.src}`), `${icon.src} missing`);
});

test('the page links the manifest and tells iOS it is an app', () => {
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(html, /apple-mobile-web-app-capable" content="yes"/);
  const touchIcon = /rel="apple-touch-icon" href="([^"]+)"/.exec(html);
  assert.ok(touchIcon && existsSync(`public${touchIcon[1]}`));
});
