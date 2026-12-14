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

test('every file the site serves is under Cloudflare\'s 25 MiB limit for one asset (a clip over it would stop the deploy)', async () => {
  const { readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const LIMIT = 25 * 1024 * 1024;
  const walk = (dir: string): string[] => readdirSync(dir).flatMap(name => { const path = join(dir, name); return statSync(path).isDirectory() ? walk(path) : [path]; });
  for (const file of walk('public')) assert.ok(statSync(file).size < LIMIT, `${file} is ${(statSync(file).size / 1024 / 1024).toFixed(1)} MiB`);
});
