import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUESTS } from '../js/quests.mjs';
import { RECORD_COURSES, recordSignal, readRecordSignal, recordSender, normalizeFriendRecords, noteFriendRecord, keepFriends, recordRows } from '../js/records.mjs';
import { newsSignal, readNewsSignal, newsOf, newsText, normalizeFeed, receiveNews, pruneFeed, NEWS, NEWS_AGE } from '../js/records.mjs';
import { readFootSignal } from '../js/foot-signal.mjs';
import { readOutfitSignal } from '../js/outfit-signal.mjs';
import { readHomeSignal } from '../js/home-signal.mjs';
import { readGearSignal } from '../js/gear-signal.mjs';

test('jokaisella kisalla on ennätyspaikka ja aika kulkee sadasosan tarkkuudella', () => {
  assert.deepEqual([...RECORD_COURSES].sort(), QUESTS.filter((q) => q.kind === 'race').map((q) => q.course).sort());
  assert.ok(RECORD_COURSES.length <= 8);
  for (const c of RECORD_COURSES) for (const s of [127.61, 245.999, 899.99]) {
    const v = recordSignal(c, s);
    assert.ok(v >= 30 && v < 32); assert.equal(Math.fround(v), v);
    assert.deepEqual(readRecordSignal(JSON.parse(JSON.stringify(v))), { course: c, ms: Math.floor(s * 100 + 1e-6) * 10 });
    for (const read of [readOutfitSignal, readHomeSignal, readGearSignal]) assert.equal(read(v), null);
    assert.equal(readFootSignal(v, 0, 0), null);          // vanhakin peli näkee kaverin ratsain
  }
  for (const bad of [NaN, null, 29.9, 32, 31.999999, 30 + 1 / 2 ** 19]) assert.equal(readRecordSignal(bad), null);
  assert.equal(recordSignal('rantaralli', 60), null); assert.equal(recordSignal('muu', 200), null); assert.equal(recordSignal('jollas', undefined), null);
});
test('lähettäjä kiertää omat ennätykset, tyhjästä ei lähde mitään', () => {
  assert.equal(recordSender()({}), null);
  const next = recordSender(), best = { rantaralli: 127.61, jollas: 141 };
  assert.deepEqual(new Set([next(best), next(best)].map((v) => readRecordSignal(v).course)), new Set(['rantaralli', 'jollas']));
});
test('kaverien ajat säilyvät, päivittyvät ja poistuvat kaveruuden mukana', () => {
  const store = {};
  assert.equal(noteFriendRecord(store, { code: 'A', name: 'Tuulinen Hylje' }, { course: 'rantaralli', ms: 130000 }), true);
  assert.equal(noteFriendRecord(store, { code: 'A', name: 'Tuulinen Hylje' }, { course: 'rantaralli', ms: 130000 }), false);
  assert.deepEqual(normalizeFriendRecords(JSON.parse(JSON.stringify(store))), store);
  assert.deepEqual(normalizeFriendRecords({ B: { name: 'x', times: { rantaralli: 5, muu: 130000 } }, C: null }), {});
  assert.deepEqual(normalizeFriendRecords('rikki'), {});
  assert.equal(keepFriends(store, [{ code: 'A' }]), false); assert.equal(keepFriends(store, []), true); assert.deepEqual(store, {});
});
test('taulu yhdistää oman, kaverien ja yhteisen listan ilman tuplarivejä', () => {
  const friends = { A: { name: 'Hylje', times: { jollas: 140120 } }, B: { name: 'Kettu', times: { jollas: 139000 } } };
  const rows = recordRows({ course: 'jollas', alias: 'Pöllö', best: 141.5, friends, rows: [{ name: 'Hylje', ms: 140127, me: false }, { name: 'Pöllö', ms: 141500, me: true }, { name: 'Muu', ms: 150000, me: false }] });
  assert.deepEqual(rows.map((r) => [r.place, r.name, r.ms, r.me]), [[1, 'Kettu', 139000, false], [2, 'Hylje', 140127, false], [3, 'Pöllö', 141500, true], [4, 'Muu', 150000, false]]);
  const long = recordRows({ course: 'jollas', alias: 'Pöllö', best: 300, rows: Array.from({ length: 10 }, (_, i) => ({ name: 'P' + i, ms: 140000 + i })) });
  assert.equal(long.length, 11); assert.deepEqual([long[10].place, long[10].me], [11, true]);
  assert.deepEqual(recordRows({ course: 'rantaralli', best: undefined }), []);
});
test('ennätykset löytyvät päävalikosta', () => {
  const js = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(js.slice(js.indexOf('function openMainMenu()')), /run: recordsMenu/);
});
test('kisauutinen kulkee vuorokauden eikä sekoitu muihin viesteihin', () => {
  for (const kind of Object.keys(NEWS)) for (const course of RECORD_COURSES) {
    const v = newsSignal({ kind, course, ms: 260517, t: 1000 }, 2000), got = readNewsSignal(JSON.parse(JSON.stringify(v)));
    assert.ok(v >= 32 && v < 40); assert.deepEqual([got.kind, got.course, got.ms], [kind, course, 260510]);
    for (const read of [readOutfitSignal, readHomeSignal, readGearSignal, readRecordSignal]) assert.equal(read(v), null);
    assert.equal(readFootSignal(v, 0, 0), null);
  }
  const old = { kind: 'own', course: 'jollas', ms: 141000, t: 0 };
  assert.equal(newsSignal(old, NEWS_AGE), null); assert.equal(newsSignal(null), null); assert.equal(newsSignal({ ...old, kind: 'muu' }, 5), null);
  for (const bad of [31.9, 40, NaN, 39.999999]) assert.equal(readNewsSignal(bad), null);
});
test('uutinen syntyy ensimmäisestä läpäisystä ja ennätyksistä, ei tavallisesta kierroksesta', () => {
  const run = (o) => newsOf({ course: 'rantaralli', seconds: 127.61, record: true, passed: true, passedBefore: false, previous: undefined, ...o })?.kind ?? null;
  assert.equal(run({}), 'first');
  assert.equal(run({ previous: 170, record: true }), 'first');                       // aikarajan yli jäänyt yritys ei ollut läpäisy
  assert.equal(run({ passedBefore: true, previous: 130 }), 'own');
  assert.equal(run({ passedBefore: true, previous: 130, othersBest: 128000 }), 'friends');
  assert.equal(run({ passedBefore: true, previous: 130, othersBest: 120000 }), 'own');
  assert.equal(run({ passedBefore: true, previous: 120, record: false }), null);
  assert.equal(run({ passed: false }), null);                                       // ensimmäinen aika, mutta aikaraja ylittyi
  for (const kind of Object.keys(NEWS)) assert.match(newsText(kind, 'Hylje', 'Rantaralli', '2:07,61'), /Hylje .*Rantaralli 2:07,61/);
});
test('sama uutinen näytetään kerran, myös pelin uudelleen avaamisen jälkeen, ja poistuu kaveruuden mukana', () => {
  let feed = normalizeFeed(undefined); const f = { code: 'A', name: 'Hylje' }, news = (ms) => readNewsSignal(newsSignal({ kind: 'own', course: 'jollas', ms, t: 0 }, 1));
  assert.ok(receiveNews(feed, f, news(141000))); assert.equal(receiveNews(feed, f, news(141000)), null);
  feed = normalizeFeed(JSON.parse(JSON.stringify(feed))); assert.equal(receiveNews(feed, f, news(141000)), null);
  for (let i = 0; i < 7; i++) assert.ok(receiveNews(feed, f, news(140000 - i * 100)));
  assert.equal(feed.items.length, 5); assert.equal(feed.items[0].ms, 139400);
  assert.equal(pruneFeed(feed, [f]), false); assert.equal(pruneFeed(feed, []), true); assert.deepEqual(feed, { seen: {}, items: [] });
});
