import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campaignErrors, normalizeCampaigns, activeFor, storeOf, dealText, today, LIMITS } from '../js/campaigns.mjs';
import { RANGE, rangeOf, offerOf, weekOf, pairChain, normalizePair, pairSignal, readPairSignal } from '../js/shop-range.mjs';
import { normalizeNews, noticePlaces, LATEST, MANY } from '../js/town-news.mjs';
import { GROCERY_SITES } from '../js/grocery-sites.mjs';
import { CHAINS } from '../js/groceries.mjs';
import { readRecordSignal, readNewsSignal } from '../js/records.mjs';
import { readFootSignal } from '../js/foot-signal.mjs';
import { readGearSignal } from '../js/gear-signal.mjs';
import { withMerchant } from '../tools/server-address.mjs';

const ad = (o) => ({ id: 'c123', sponsor: 'Esimerkkikauppa', title: 'Jäätelöviikko', text: '', emoji: '🍦', scope: 'ketju:lidl', deal: { type: 'prosentti', value: 30 }, from: '2027-01-01', to: '2027-01-07', max: 50, ...o });
test('joka ketjulla on oma valikoima ja yhteiset tuotteet, hyödyt kohtuullisia', () => {
  const special = Object.keys(CHAINS).map((id) => RANGE[id].map((p) => p.id).join());
  assert.equal(new Set(special).size, special.length);
  for (const id of [...Object.keys(CHAINS), null]) {
    const range = rangeOf({ chain: id, key: 'x' }); assert.ok(range.some((p) => p.id === 'omena')); assert.equal(new Set(range.map((p) => p.id)).size, range.length);
    for (const p of range) { const sum = Object.values(p.gives).reduce((a, b) => a + b); assert.ok(sum / p.cost >= 3 && sum / p.cost <= 9.1, p.id); }
  }
});
test('päivän tarjous on aina aito alennus, vaihtuu päivittäin ja on kaikille sama', () => {
  const seen = new Set();
  for (const s of GROCERY_SITES) for (let d = 1; d <= 28; d++) {
    const store = storeOf(s.name, s.key), o = offerOf(store, `2027-02-${String(d).padStart(2, '0')}`);
    assert.ok(o.price >= 1 && o.price < o.product.cost); seen.add(o.product.id + o.percent);
  }
  assert.ok(seen.size > 20); const s = storeOf('Lidl Herttoniemi', 'k'); assert.deepEqual(offerOf(s, '2027-01-01'), offerOf(s, '2027-01-01'));
});
test('kampanjasäännöt: linkit, ostokehotukset, kaavat ja kielletyt tuotteet hylätään', () => {
  assert.deepEqual(campaignErrors(ad()), []); assert.deepEqual(campaignErrors(ad({ title: 'Postaus ostamisesta' })), []);
  for (const bad of [{ title: 'Osta heti!' }, { text: 'Pyydä vanhempia mukaan' }, { text: 'www.kauppa.fi' }, { text: 'Soita 040 123 4567' }, { title: '=HYPERLINK' }, { title: '<b>' }, { text: 'Lonkerot' }, { emoji: 'A' }, { scope: 'muu' },
    { to: '2026-12-31' }, { to: '2027-12-31' }, { from: '2027-02-30' }, { deal: { type: 'prosentti', value: 95 } }, { deal: { type: 'euro', value: 0 } }, { deal: {} }, { max: 0 }, { title: 'x'.repeat(LIMITS.title + 1) }]) assert.ok(campaignErrors(ad(bad)).length, JSON.stringify(bad));
  assert.equal(normalizeCampaigns([ad(), ad(), ad({ id: '<x>' }), null]).length, 1); assert.deepEqual(normalizeCampaigns('x'), []);
});
test('kampanja osuu oikeaan kauppaan ja aikaan', () => {
  const lidl = storeOf('Lidl Herttoniemi', 'a'), kiosk = storeOf('Kiska', 'b', true), on = (o, s, d = '2027-01-03') => activeFor([ad(o)], s, d).length;
  assert.equal(on({}, lidl), 1); assert.equal(on({}, kiosk), 0); assert.equal(on({ scope: 'kauppa:Lidl Herttoniemi' }, lidl), 1); assert.equal(on({ scope: 'kauppa:Lidl Kallio' }, lidl), 0);
  assert.equal(on({ scope: 'kioskit' }, kiosk), 1); assert.equal(on({}, lidl, '2027-01-08'), 0); assert.equal(on({}, lidl, '2027-01-07'), 1);
  assert.equal(dealText({ type: 'puolikas', value: 3 }), '3 € kaverietu'); assert.equal(dealText({ type: 'euro', value: 1.5 }), '1,50 € etu');
  assert.equal(today(new Date('2026-12-31T22:30:00Z')), '2027-01-01');
});
test('kaverikuponki vaihtuu maanantaina ja sen viesti ei sekoitu muihin', () => {
  assert.equal(weekOf('2026-12-28'), weekOf('2027-01-03')); assert.equal(weekOf('2027-01-04'), weekOf('2027-01-03') + 1); assert.ok(CHAINS[pairChain(weekOf('2027-01-01'))]);
  const w = weekOf('2027-01-01'), v = pairSignal(w); assert.ok(v >= 31.75 && v < 32); assert.ok(readPairSignal(v, w)); assert.ok(!readPairSignal(v, w + 1)); assert.ok(!readPairSignal(30.2, w));
  for (const read of [readRecordSignal, readNewsSignal, readGearSignal]) assert.equal(read(v), null); assert.equal(readFootSignal(v, 0, 0), null);
  assert.deepEqual(normalizePair({ week: w, half: true, used: true }, w + 1), { week: w + 1, half: false, used: false });
});
test('uusista kaupoista, kioskeista ja radoista kerrotaan kerran', () => {
  const place = (key, o) => ({ key, name: key, type: 'kiosk', ...o }), old = [place('kiosk|a'), place(LATEST[1]), place(LATEST[0], { type: 'course' }), place('lm|x', { type: 'landmark' })];
  assert.equal(noticePlaces(normalizeNews(), old, false).length, 0);               // uusi pelaaja: kaikki on uutta, ei viestiä
  const news = normalizeNews(); assert.equal(noticePlaces(news, old, true).length, 2); assert.equal(news.unread, 2); assert.equal(noticePlaces(news, old, true).length, 0);
  const again = normalizeNews(JSON.parse(JSON.stringify(news))), more = [...old, place('kiosk|uusi', { chain: {} })]; assert.deepEqual(noticePlaces(again, more, true).map((p) => p.key), ['kiosk|uusi']); assert.match(again.items[0].text, /uusi kauppa/);
  assert.equal(noticePlaces(again, [...more, ...Array.from({ length: MANY + 1 }, (_, i) => place('kiosk|alue' + i))], true).length, 0);   // uusi kartta-alue
});
test('kauppiaspalvelimen osoite lisätään koodattuna', () => {
  const src = readFileSync(new URL('../js/merchant-api.mjs', import.meta.url), 'utf8'), out = withMerchant(src, 'https://script.google.com/macros/s/' + 'abcDEF123_'.repeat(4) + '/exec');
  assert.match(src, /^export const MERCHANT = '';$/m); assert.ok(!out.includes('script.google.com') && !out.includes('abcDEF'));
});
