import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { SERVER, encodeAddress, decodeAddress } from '../js/server-address.mjs';
import { validAddress, withAddress } from '../tools/server-address.mjs';
const url = 'https://script.google.com/macros/s/' + 'Testi_osoite-123'.repeat(4) + '/exec';
const source = readFileSync(new URL('../js/server-address.mjs', import.meta.url), 'utf8');

test('osoite säilyy koodauksessa eikä näy julkaistussa tiedostossa', async () => {
  assert.equal(decodeAddress(encodeAddress(url)), url);
  const out = withAddress(source, url);
  assert.ok(!out.includes('script.google.com') && !out.includes('Testi_osoite') && !out.includes(btoa(url).slice(0, 20)));
  const built = await import('data:text/javascript;base64,' + Buffer.from(out).toString('base64'));
  assert.equal(built.decodeAddress(built.SERVER), url);
});
test('koonnin korvauskenttä on aluksi tyhjä ja rikkinäinen koodi tulkitaan puuttuvaksi', () => {
  assert.equal(SERVER, ''); assert.equal(decodeAddress(''), ''); assert.equal(decodeAddress('%%%'), '');
});
test('vain Apps Scriptin julkaisuosoite kelpaa', () => {
  assert.ok(validAddress(url));
  for (const bad of ['', url + '?a=1', url.replace('/exec', '/dev'), url.replace('https', 'http'), url.replace('google.com', 'google.com.evil.fi')]) assert.equal(validAddress(bad), false);
});
test('valmis osoite: vanha tallennettu osoite siivotaan ja yhteyden voi katkaista', async () => {
  const store = new Map([['laajasalon-ratsut-api', url]]);
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const { createAddress } = await import('../js/sync.js');
  const a = createAddress(url);
  assert.equal(store.size, 0); assert.ok(a.builtIn); assert.equal(a.get(), url);
  a.set(''); assert.equal(a.get(), ''); assert.ok(![...store.values()].includes(url));
  assert.equal(createAddress(url).get(), '');            // katkaisu säilyy seuraavaan käynnistykseen
  a.connect(); assert.equal(a.get(), url); assert.equal(store.size, 0);
  const own = createAddress(''); assert.equal(own.builtIn, false); assert.equal(own.get(), '');
  own.set(' http://localhost:8790 '); assert.equal(own.get(), 'http://localhost:8790'); own.set(''); assert.equal(own.get(), '');
});
