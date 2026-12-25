import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fullscreenState, fullscreenControl, toggleFullscreen } from '../js/fullscreen.mjs';

const win = (mode = 'browser', standalone = false) => ({
  navigator: { standalone },
  matchMedia: (query) => ({ matches: query === `(display-mode: ${mode})` }),
});
test('native fullscreen turns on from the click and exits without reloading', async () => {
  const calls = [];
  const doc = { fullscreenEnabled: true, documentElement: {}, fullscreenElement: null };
  doc.documentElement.requestFullscreen = function () {
    assert.equal(this, doc.documentElement); calls.push('enter'); doc.fullscreenElement = this;
    return Promise.resolve();
  };
  doc.exitFullscreen = function () {
    assert.equal(this, doc); calls.push('exit'); doc.fullscreenElement = null;
    return Promise.resolve();
  };
  assert.equal(fullscreenState(doc, win()), 'available');
  const entering = toggleFullscreen(doc, win());
  assert.deepEqual(calls, ['enter']); // no async delay before gesture-gated call
  assert.equal(await entering, true);
  assert.equal(fullscreenState(doc, win('fullscreen')), 'active');
  assert.match(fullscreenControl('active').label, /Poistu/);
  assert.equal(await toggleFullscreen(doc, win('fullscreen')), true);
  assert.deepEqual(calls, ['enter', 'exit']);
  assert.equal(fullscreenState(doc, win()), 'available');
});
test('installed fullscreen is not mistaken for API fullscreen or forced out of app mode', async () => {
  const doc = { documentElement: {requestFullscreen() { assert.fail('already fullscreen'); }}, exitFullscreen() { assert.fail('not in API mode'); } };
  assert.equal(fullscreenState(doc, win('fullscreen')), 'installed-fullscreen');
  assert.equal(fullscreenControl('installed-fullscreen').disabled, true);
  assert.equal(await toggleFullscreen(doc, win('fullscreen')), false);
});
test('standalone fallback and unsupported or denied API give usable settings text', async () => {
  const doc = { fullscreenEnabled: false, documentElement: {requestFullscreen() { assert.fail('denied'); }} };
  assert.equal(fullscreenState(doc, win('standalone')), 'installed-standalone');
  assert.equal(fullscreenState(doc, win('browser', true)), 'installed-standalone');
  assert.equal(fullscreenState(doc, win()), 'unavailable');
  assert.equal(fullscreenControl('unavailable').disabled, true);
  assert.match(fullscreenControl('unavailable').note, /aloitusnäyttöön/);
  assert.equal(await toggleFullscreen(doc, win()), false);
  doc.fullscreenEnabled = true;
  doc.documentElement.requestFullscreen = () => Promise.reject(new Error('blocked'));
  assert.equal(await toggleFullscreen(doc, win()), false);
});
test('webkit implementation uses correct receiver and requests only when supported', async () => {
  const doc = { fullscreenEnabled: false, webkitFullscreenEnabled: true, documentElement: {} };
  doc.documentElement.webkitRequestFullscreen = function() { doc.webkitFullscreenElement = this; };
  doc.webkitExitFullscreen = function() { assert.equal(this, doc); doc.webkitFullscreenElement = null; };
  assert.equal(await toggleFullscreen(doc, win()), true);
  assert.equal(fullscreenState(doc, win()), 'active');
  assert.equal(await toggleFullscreen(doc, win()), true);
  assert.equal(fullscreenState(doc, win()), 'available');
});
test('actual Pages entry point has installable same-scope manifest and correctly sized app icons', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="\.\/assets\/app-icon-192.png"/);
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  const published = new URL('https://patrickharjoittelee.github.io/laajasalon-ratsut/manifest.webmanifest');
  assert.equal(new URL(manifest.start_url, published).href, 'https://patrickharjoittelee.github.io/laajasalon-ratsut/');
  assert.equal(new URL(manifest.id, published).href, new URL(manifest.scope, published).href);
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.orientation, 'any');
  assert.ok(manifest.name && manifest.short_name);
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(i => i.sizes === `${size}x${size}`);
    assert.equal(icon.type, 'image/png');
    const data = readFileSync(new URL('../' + icon.src, import.meta.url));
    assert.deepEqual([...data.subarray(0,8)], [137,80,78,71,13,10,26,10]);
    assert.equal(data.readUInt32BE(16), size);
    assert.equal(data.readUInt32BE(20), size);
  }
  // Existing game entry retains normal loading and no service worker cache.
  assert.match(html, /src="\.\/js\/main\.js"/);
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(main, /screen.id = 'fullScreenButton'/);
  assert.match(main, /screen.onclick = async \(\) => \{\s*screen.disabled = true;\s*const ok = await toggleFullscreen\(document, window\)/);
  assert.match(main, /document.addEventListener\('fullscreenchange', \(\) => \{ resize\(\); refreshFullscreenButton\(\); \}\)/);
  assert.doesNotMatch(html + main, /serviceWorker\.register/);
});
