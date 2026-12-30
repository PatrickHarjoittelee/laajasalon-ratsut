// Uutiset uusista paikoista: verrataan kartan kauppoja, kioskeja ja ratoja siihen, mitä pelaaja on jo nähnyt.
import { hash } from './shop-range.mjs';

const KIND = { course: ['🏁', 'uusi rata'], grocery: ['🛒', 'uusi kauppa'], kiosk: ['🍦', 'uusi pysähdyspaikka'] };
export const MANY = 6;                                     // enemmän kerralla = uusi kartta-alue, ei yksittäisiä uutuuksia
// Paikat, jotka tulivat juuri ennen tätä ominaisuutta: vanhat pelaajat saavat niistäkin tiedon
export const LATEST = Object.freeze(['course|rantaralli', 'kiosk|pisara']);
export const placeKind = (p) => (p.type === 'course' ? 'course' : p.type !== 'kiosk' && !p.mall ? null : p.chain ? 'grocery' : p.type === 'kiosk' ? 'kiosk' : null);

export function normalizeNews(raw) {
  const items = (Array.isArray(raw?.items) ? raw.items : []).filter((n) => typeof n?.text === 'string' && Number.isFinite(n.t)).slice(0, 20).map(({ text, t }) => ({ text: text.slice(0, 160), t }));
  return { known: Array.isArray(raw?.known) ? raw.known.filter(Number.isInteger).slice(0, 2000) : null, items, unread: Math.min(items.length, Math.max(0, raw?.unread | 0)), offers: raw?.offers !== false };
}
export function addNews(news, text, t = Date.now()) {
  if (news.items[0]?.text === text) return;
  news.items = [{ text, t }, ...news.items].slice(0, 20); news.unread = Math.min(20, news.unread + 1);
}
// Palauttaa uudet paikat. veteran = pelaajalla on peli kesken ennestään.
export function noticePlaces(news, places, veteran, now = Date.now()) {
  const all = places.map((p) => ({ p, kind: placeKind(p) })).filter((q) => q.kind), first = !news.known;
  const known = new Set(news.known || []), fresh = all.filter(({ p }) => (first ? veteran && LATEST.includes(p.key) : !known.has(hash(p.key))));
  for (const { p } of all) known.add(hash(p.key));
  news.known = [...known];
  if (!fresh.length || fresh.length > MANY) return [];
  for (const { p, kind } of fresh) addNews(news, `${KIND[kind][0]} ${p.name}: ${KIND[kind][1]}`, now);
  return fresh.map(({ p }) => p);
}
