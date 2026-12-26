import test from 'node:test';
import assert from 'node:assert/strict';
import { publishedAddress } from '../js/server-address.mjs';
import { syncInterval } from '../js/sync.js';
import { defaultAddress, withAddress } from '../tools/server-address.mjs';
import { readFileSync } from 'node:fs';
import { verifyGameServer } from '../tools/verify-game-server.mjs';

test('Sijainti päivittyy sekunnin välein vain aktiivisessa yhteispelissä', () => {
  assert.equal(syncInterval(true, []), 6);
  assert.equal(syncInterval(false, [{ age: 100 }]), 6);
  assert.equal(syncInterval(true, [{ age: 45000 }]), 6);
  assert.equal(syncInterval(true, [{ age: 90000 }, { age: 1000 }]), 1);
});

test('Julkaisun oletusyhteys toimii ilman käsin asetettua osoitetta', async () => {
  const src = readFileSync(new URL('../js/server-address.mjs', import.meta.url), 'utf8');
  const compiled = withAddress(src, defaultAddress);
  const mod = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
  const api = new URL(mod.decodeAddress(mod.SERVER));
  assert.equal(api.protocol, 'https:');
  assert.ok(api.hostname.endsWith('.chatgpt.site'));
  assert.equal(api.pathname, '/api');
  assert.equal(api.href, defaultAddress);
});

// Käyttöönoton PR tarkistaa oikean yhteyden. Muut PR:t toimivat ilman verkkoa.
test('Kaksi testipelaajaa ja maastokisojen tulostaulut verkossa', {
  skip: process.env.CHECK_GAME_SERVER !== '1' && process.env.GITHUB_HEAD_REF !== 'feat/lc-verkkopeli',
}, () => verifyGameServer(defaultAddress));

test('Yksityisen palvelimen kirjautumisohjaus pysäyttää testin ennen tunnusten lähettämistä', async () => {
  const calls = [];
  await assert.rejects(verifyGameServer(defaultAddress, async (url, opts) => {
    calls.push(opts.method);
    return new Response(null, { status: 302 });
  }), /julkinen pääsy .*302/);
  assert.deepEqual(calls, ['GET']);
});

test('Suora haarajulkaisu yhdistää vain pelin omassa osoitteessa', () => {
  const path = '/laajasalon-ratsut/';
  const host = 'https://patrickharjoittelee.github.io';
  assert.equal(publishedAddress(new URL(host + path + '?demo=1')), defaultAddress);
  assert.equal(publishedAddress(new URL(host + '/toinen/')), '');
  assert.equal(publishedAddress(new URL('https://example.org' + path)), '');
  assert.equal(publishedAddress(new URL('http://localhost:8000' + path)), '');
});
