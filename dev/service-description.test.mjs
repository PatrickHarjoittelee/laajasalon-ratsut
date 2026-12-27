// Palvelukuvaus (pk/): linkit, tiedostot ja valikon kohta ovat kunnossa.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { defaultAddress } from '../js/server-address.mjs';
import { PRESETS, ADJ, ANI } from '../js/sync.js';

const root = new URL('../', import.meta.url), page = readFileSync(new URL('pk/index.html', root), 'utf8');
const refs = [...page.matchAll(/(?:src|href|poster)="([^"#]+)"|url\((?!#)([^)]+)\)/g)].map((m) => m[1] || m[2]);
const local = refs.filter((r) => !/^https:/.test(r));
for (const r of local) {
  const file = new URL(r, new URL('pk/', root));
  assert.ok(existsSync(file), 'puuttuu: ' + r);
  if (/\.(jpg|woff2|mp4)$/.test(r)) assert.ok(statSync(file).size > 1000, 'tyhjä: ' + r);
}
assert.ok(local.includes('../'), 'paluu peliin');
assert.ok(!/(?:src=|url\()"?https:/.test(page), 'sivu ei lataa mitään ulkopuolelta');

assert.match(page, /<video controls playsinline preload="none"/);              // ei lataudu ennen kuin katsoja painaa toistoa
assert.ok(statSync(new URL('pk/traileri.mp4', root)).size < 25e6, 'traileri on liian raskas puhelimelle');

const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
assert.equal(new Set(ids).size, ids.length);
for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), 'ankkuri: ' + id);
for (const [tag] of page.matchAll(/<img\b[^>]*>/g)) assert.match(tag, /alt="[^"]+"/);

if (defaultAddress) assert.ok(!page.includes(new URL(defaultAddress).host), 'palvelimen osoite ei saa näkyä');
for (const name of ['Tuulinen Hylje', 'Utelias Kettu', 'Reipas Orava']) {
  const [a, b] = name.split(' ');
  assert.ok(page.includes(name) && ADJ.includes(a) && ANI.includes(b), name);
}
for (const text of ['Mennään ratsastamaan 🐎', 'Odota hetki', 'Laukataanko kisa? 🏁', 'Nähdään myöhemmin']) {
  assert.ok(page.includes(text) && PRESETS.includes(text), text);
}
assert.ok(page.includes(`${PRESETS.length} valmiin pikaviestin`));

const main = readFileSync(new URL('js/main.js', root), 'utf8');
const settings = main.slice(main.indexOf("title: 'Asetukset'"));
assert.match(settings.slice(0, 2500), /Palvelukuvaus.*window\.open\('\.\/pk\/', '_blank', 'noopener'\)/);
console.log('Palvelukuvauksen sivu ja valikon linkki kunnossa');
