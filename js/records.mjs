// Ennätystaulu: oma paras aika, kaverien ajat ja palvelimen yhteinen lista samassa taulukossa.
// Kaverin ajat kulkevat palvelimen nykyisessä vauhtikentässä (v) yksi rata kerrallaan, joten palvelimen ei tarvitse tuntea rataa.
//   30 ≤ v < 32     vain ratsain. 20 bittiä: radan järjestysnumero 3, aika sadasosasekunteina 17. Ei tekstiä.
import { QUESTS } from './quests.mjs';

const UNIT = 2 ** 19, SPAN = 2 ** 17;
// Järjestys on osa verkkomuotoa: uudet radat vain loppuun, enintään 7 (kahdeksas paikka on kaverikupongilla, shop-range.mjs).
export const RECORD_COURSES = Object.freeze(['poikkilaakso', 'urheilupuisto', 'tullisaari', 'jollas', 'rantaralli', 'laajasalo-pururata', 'aittasaari']);
const MIN = Object.fromEntries(QUESTS.filter((q) => q.kind === 'race').map((q) => [q.course, (q.min || 20) * 1000]));
const valid = (course, ms) => Number.isInteger(ms) && ms >= MIN[course] && ms <= 900000;
export const toMs = (seconds) => Math.floor(seconds * 1000 + 1e-6);

export function recordSignal(course, seconds) {
  const i = RECORD_COURSES.indexOf(course), ms = toMs(seconds);
  return i >= 0 && valid(course, ms) ? 30 + (i * SPAN + Math.floor(ms / 10)) / UNIT : null;
}
export function readRecordSignal(v) {
  if (!Number.isFinite(v) || v < 30 || v >= 32) return null;
  const k = (v - 30) * UNIT, course = RECORD_COURSES[Math.floor(k / SPAN)], ms = (k % SPAN) * 10;
  return Number.isInteger(k) && course && valid(course, ms) ? { course, ms } : null;
}
// Seuraava lähetettävä ennätys vuorotellen; null = ei vielä yhtään aikaa
export function recordSender() {
  let turn = 0;
  return (best) => {
    const own = RECORD_COURSES.map((c) => recordSignal(c, best?.[c])).filter((v) => v !== null);
    return own.length ? own[turn++ % own.length] : null;
  };
}

// Kaverien ajat säilyvät tässä selaimessa: { koodi: { name, times: { rata: ms } } }
export function normalizeFriendRecords(raw) {
  const out = {};
  for (const [code, f] of Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 50)) {
    const times = Object.fromEntries(RECORD_COURSES.filter((c) => valid(c, f?.times?.[c])).map((c) => [c, f.times[c]]));
    if (typeof f?.name === 'string' && Object.keys(times).length) out[code] = { name: f.name.slice(0, 40), times };
  }
  return out;
}
export function noteFriendRecord(store, friend, { course, ms }) {
  const f = Object.hasOwn(store, friend.code) ? store[friend.code] : (store[friend.code] = { name: friend.name, times: {} });
  if (f.times[course] === ms && f.name === friend.name) return false;
  f.name = friend.name; f.times[course] = ms;
  return true;
}
export function keepFriends(store, friends) {
  const live = new Set(friends.map((f) => f.code)), gone = Object.keys(store).filter((code) => !live.has(code));
  for (const code of gone) delete store[code];
  return gone.length > 0;
}

// Yksi rivi pelaajaa kohti, nopein ensin. rows = palvelimen yhteinen lista tai puuttuu.
export function recordRows({ course, alias, best, friends = {}, rows = [], limit = 10 }) {
  const all = new Map();
  const add = (key, row) => { const old = all.get(key); if (!old || row.ms < old.ms) all.set(key, { ...row, me: row.me || !!old?.me }); };
  for (const r of rows || []) if (Number.isInteger(r?.ms)) add(r.me ? 'me' : r.name, { name: r.name, ms: r.ms, me: !!r.me });
  if (Number.isFinite(best) && best > 0) add('me', { name: alias || 'Sinä', ms: toMs(best), me: true });
  for (const f of Object.values(friends)) if (f.times[course]) {
    const same = all.get(f.name);
    if (!same || Math.abs(same.ms - f.times[course]) >= 10) add(f.name, { name: f.name, ms: f.times[course], me: false });   // sama aika sadasosina: palvelimen tarkempi jää
  }
  const sorted = [...all.values()].sort((a, b) => a.ms - b.ms), top = sorted.slice(0, limit), mine = sorted.findIndex((r) => r.me);
  return [...top, ...(mine >= limit ? [sorted[mine]] : [])].map((r) => ({ ...r, place: sorted.indexOf(r) + 1 }));
}

// Kisauutiset kavereille: 32 ≤ v < 40 ratsain. 22 bittiä: laji 2, radan numero 3, aika 17.
export const NEWS = Object.freeze({ first: 0, own: 1, course: 2, friends: 3 });
export const NEWS_AGE = 24 * 3600e3;
const KINDS = Object.keys(NEWS);
export function newsSignal(news, now = Date.now()) {
  const i = RECORD_COURSES.indexOf(news?.course);
  if (i < 0 || !(news.kind in NEWS) || !valid(news.course, news.ms) || !(now - news.t < NEWS_AGE) || news.t > now + 60000) return null;
  return 32 + (NEWS[news.kind] * 2 ** 20 + i * SPAN + Math.floor(news.ms / 10)) / UNIT;
}
export function readNewsSignal(v) {
  if (!Number.isFinite(v) || v < 32 || v >= 40) return null;
  const code = (v - 32) * UNIT, course = RECORD_COURSES[Math.floor(code / SPAN) % 8], ms = (code % SPAN) * 10;
  return Number.isInteger(code) && course && valid(course, ms) ? { kind: KINDS[Math.floor(code / 2 ** 20)], course, ms, code } : null;
}
// Mikä suorituksessa on uutinen? othersBest = nopein muiden tunnettu aika (ms). Yhteisen listan ykkösen vahvistaa palvelin erikseen.
export function newsOf({ course, seconds, record, passed, passedBefore, previous, othersBest = null }) {
  const ms = toMs(seconds);
  if (!valid(course, ms)) return null;
  const kind = record && othersBest !== null && ms < othersBest ? 'friends' : passed && !passedBefore ? 'first' : record && previous != null ? 'own' : null;
  return kind && { kind, course, ms };
}
export const newsText = (kind, name, course, time) => ({
  first: `🎉 ${name} läpäisi radan ensimmäistä kertaa: ${course} ${time}`,
  own: `⭐ ${name} rikkoi oman ennätyksensä: ${course} ${time}`,
  course: `🏆 ${name} rikkoi radan ennätyksen: ${course} ${time}`,
  friends: `🥇 ${name} ajoi kaveriporukan parhaan ajan: ${course} ${time}`,
})[kind];

// Saadut uutiset: jokainen kerran, viisi viimeisintä talteen. { seen: { koodi: tunnus }, items: [...] }
export function normalizeFeed(raw) {
  const seen = Object.fromEntries(Object.entries(raw?.seen || {}).filter(([, v]) => Number.isInteger(v)).slice(0, 50));
  const items = (Array.isArray(raw?.items) ? raw.items : []).filter((n) => typeof n?.name === 'string' && typeof n.code === 'string' && n.kind in NEWS && valid(n.course, n.ms)).slice(0, 5)
    .map(({ code, name, kind, course, ms }) => ({ code, name: name.slice(0, 40), kind, course, ms }));
  return { seen, items };
}
export function receiveNews(feed, friend, news) {
  if (feed.seen[friend.code] === news.code) return null;
  feed.seen[friend.code] = news.code;
  const item = { code: friend.code, name: friend.name, kind: news.kind, course: news.course, ms: news.ms };
  feed.items = [item, ...feed.items].slice(0, 5);
  return item;
}
export function pruneFeed(feed, friends) {
  const live = new Set(friends.map((f) => f.code)), n = feed.items.length + Object.keys(feed.seen).length;
  feed.items = feed.items.filter((i) => live.has(i.code));
  for (const code of Object.keys(feed.seen)) if (!live.has(code)) delete feed.seen[code];
  return feed.items.length + Object.keys(feed.seen).length !== n;
}
