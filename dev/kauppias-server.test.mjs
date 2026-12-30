// Ajaa apps-script/Kauppias.gs:n oikean koodin muistissa olevalla taulukolla.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { today, normalizeCampaigns } from '../js/campaigns.mjs';
const gs = readFileSync(new URL('../apps-script/Kauppias.gs', import.meta.url), 'utf8');

function server() {
  const tabs = {}, props = { PORTAALI: 'https://esimerkki.invalid/kauppias/' }, cache = new Map(), mails = [];
  const sheet = (name) => { const d = tabs[name]; return {
    getLastRow: () => d.length, getMaxRows: () => 1000, setFrozenRows() {}, deleteRow: (r) => d.splice(r - 1, 1),
    getRange: (r, c, h, w) => ({ setNumberFormat() { return this; }, getValues: () => d.slice(r - 1, r - 1 + h).map((x) => x.slice(c - 1, c - 1 + w)),
      setValues(v) { v.forEach((x, i) => { d[r - 1 + i] = x.map((y) => { if (/^[=+\-@]/.test(y)) throw new Error('kaava!'); return y.replace(/^'/, ''); }); }); return this; } }) }; };
  const book = { getId: () => 'kirja', getSheetByName: (n) => tabs[n] && sheet(n), insertSheet: (n) => { tabs[n] = []; return sheet(n); } };
  const ctx = vm.createContext({ console: { error: (e) => { throw e; } }, Date, JSON,
    SpreadsheetApp: { getActiveSpreadsheet: () => book, openById: () => book },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, MailApp: { sendEmail: (m) => mails.push(m) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    Utilities: { DigestAlgorithm: {}, Charset: {}, getUuid: randomUUID, computeDigest: (a, s) => [...createHash('sha256').update(s).digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (b) => Buffer.from(b.map((x) => x & 255)).toString('base64url'), formatDate: (d) => today(d) } });
  vm.runInContext(gs, ctx); ctx.alusta();
  tabs.Kauppiaat.push(['Eeva@kauppa.fi', 'Esimerkkikauppa', 'Lidl Herttoniemi, kioskit', '2999-01-01'], ['toinen@kauppa.fi', 'Toinen', 'S-market Redi', '2999-01-01']);
  const post = (action, body = {}) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, ...body }) } }));
  const enter = (email) => { post('login', { email }); return post('enter', { token: /#avain=(\w+)/.exec(mails.at(-1).body)[1] }).session; };
  const approve = () => { for (const r of tabs.Kampanjat.slice(1)) if (r[12] === 'odottaa') r[12] = 'hyväksytty'; cache.clear(); };
  return { tabs, mails, post, enter, approve, cache, feed: () => JSON.parse(ctx.doGet()).campaigns };
}
const day = (n) => today(new Date(Date.now() + n * 864e5));
const ad = (o) => ({ title: 'Jäätelöviikko', text: 'Kaikki kotimaiset jäätelöt.', emoji: '🍦', scope: 'kauppa:Lidl Herttoniemi', deal: { type: 'prosentti', value: 30 }, from: day(0), to: day(7), max: 2, ...o });
const dev = (n) => String(n).repeat(32);

test('palvelimen säännöt ovat samat kuin pelissä', () => {
  const src = readFileSync(new URL('../js/campaigns.mjs', import.meta.url), 'utf8');
  assert.ok(gs.includes(src.slice(src.indexOf('export const DEALS'), src.indexOf('export function normalizeCampaigns')).replaceAll('export ', '').trim()));
});
test('kirjautumislinkki toimii kerran, ei paljasta asiakkaita ja on rajattu', () => {
  const s = server();
  assert.deepEqual(s.post('login', { email: 'vieras@kauppa.fi' }), s.post('login', { email: 'eeva@kauppa.fi' })); assert.equal(s.mails.length, 1);
  const token = /#avain=(\w+)/.exec(s.mails[0].body)[1]; assert.ok(token.length >= 64); assert.ok(!JSON.stringify(s.tabs).includes(token));
  const { session } = s.post('enter', { token }); assert.ok(!JSON.stringify(s.tabs).includes(session));
  assert.match(s.post('enter', { token }).error, /käytetty/); assert.equal(s.post('me', { session }).name, 'Esimerkkikauppa');
  assert.match(s.post('me', { session: token }).error, /Kirjaudu/); assert.match(s.post('me', {}).error, /Kirjaudu/);
  for (let i = 0; i < 6; i++) s.post('login', { email: 'eeva@kauppa.fi' }); assert.equal(s.mails.length, 3);
  s.post('logout', { session }); assert.match(s.post('me', { session }).error, /Kirjaudu/);
  s.post('login', { email: 'toinen@kauppa.fi' }); s.tabs.Istunnot.at(-1)[3] = String(Date.now() - 1);
  assert.match(s.post('enter', { token: /#avain=(\w+)/.exec(s.mails.at(-1).body)[1] }).error, /vanhentunut/);
});
test('kampanja näkyy vasta hyväksyttynä ja maksettuna, muokkaus palauttaa sen tarkistukseen', () => {
  const s = server(), session = s.enter('eeva@kauppa.fi'), { id } = s.post('save', { session, campaign: ad() });
  assert.deepEqual(s.feed(), []); s.approve();
  assert.equal(normalizeCampaigns(s.feed())[0].sponsor, 'Esimerkkikauppa'); assert.ok(!JSON.stringify(s.feed()).includes('@'));
  s.post('save', { session, campaign: ad({ id, title: 'Uusi otsikko' }) }); assert.deepEqual(s.feed(), []); s.approve();
  s.tabs.Kauppiaat[1][3] = day(-1); s.cache.clear(); assert.deepEqual(s.feed(), []);
});
test('kauppias näkee ja muuttaa vain omia kampanjoitaan', () => {
  const s = server(), a = s.enter('eeva@kauppa.fi'), b = s.enter('toinen@kauppa.fi'), { id } = s.post('save', { session: a, campaign: ad() });
  assert.equal(s.post('me', { session: b }).campaigns.length, 0);
  assert.ok(s.post('save', { session: b, campaign: ad({ id, scope: 'kauppa:S-market Redi' }) }).error); assert.ok(s.post('remove', { session: b, id }).error);
  assert.match(s.post('save', { session: b, campaign: ad() }).error, /ei kuulu/);
  for (const bad of [{ title: 'Osta heti' }, { text: 'www.kauppa.fi' }, { title: '=1+1' }, { title: 'Olutta' }, { to: day(-1) }, { max: 5000 }]) assert.ok(s.post('save', { session: a, campaign: ad(bad) }).error, JSON.stringify(bad));
});
test('kuponki: yksi laitetta kohti, määrä rajattu, käytetään kerran ja vain omassa kaupassa', () => {
  const s = server(), a = s.enter('eeva@kauppa.fi'), b = s.enter('toinen@kauppa.fi'), { id } = s.post('save', { session: a, campaign: ad() });
  assert.ok(s.post('claim', { campaign: id, device: dev(1) }).error); s.approve();
  const { code } = s.post('claim', { campaign: id, device: dev(1) }); assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/); assert.ok(!JSON.stringify(s.tabs).includes(code.replace('-', '')));
  assert.match(s.post('claim', { campaign: id, device: dev(1) }).error, /jo ottanut/); s.post('claim', { campaign: id, device: dev(2) }); assert.match(s.post('claim', { campaign: id, device: dev(3) }).error, /jaettu/);
  assert.match(s.post('redeem', { session: b, codes: [code] }).error, /ei löytynyt/); assert.equal(s.post('redeem', { session: a, codes: [code.toLowerCase()] }).title, 'Jäätelöviikko');
  assert.match(s.post('redeem', { session: a, codes: [code] }).error, /jo käytetty/); assert.match(s.post('save', { session: a, campaign: ad({ id }) }).error, /jo jaettu/);
  s.post('count', { seen: { [id]: 999, muu: 5 } }); const c = s.post('me', { session: a }).campaigns[0]; assert.deepEqual([c.seen, c.claimed, c.used], [20, 2, 1]);
});
test('kaverikuponki vaatii kahden eri pelaajan puolikkaat', () => {
  const s = server(), a = s.enter('eeva@kauppa.fi'), { id } = s.post('save', { session: a, campaign: ad({ deal: { type: 'puolikas', value: 3 } }) }); s.approve();
  const [x, y] = [1, 2].map((n) => s.post('claim', { campaign: id, device: dev(n) }).code);
  assert.match(s.post('redeem', { session: a, codes: [x] }).error, /kahden/); assert.match(s.post('redeem', { session: a, codes: [x, x] }).error, /kahden/);
  assert.deepEqual(s.post('redeem', { session: a, codes: [x, y] }).deal, { type: 'puolikas', value: 3 }); assert.match(s.post('redeem', { session: a, codes: [y, x] }).error, /jo käytetty/);
});
