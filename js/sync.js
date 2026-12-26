// Kaverien löytäminen: ohut asiakas pelipalvelimen rajapintaan (eristetty pelitietovarasto).
// Ilman rajapinnan osoitetta peli toimii normaalisti yksin.
import { publishedAddress, defaultAddress } from './server-address.mjs';
const KEY = 'laajasalon-ratsut-api', OFF = 'off';

// Julkaistussa pelissä osoite on valmiina (builtIn). Muuten sen voi asettaa pelin valikosta (Kaverit).
export function createAddress(ready) {
  const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
  const write = (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* ei haittaa */ } };
  if (ready && read() !== OFF) write('');                // aiemmin käsin syötetty osoite pois selaimen tallennuksesta
  return {
    builtIn: !!ready,
    get: () => { const own = read(); return own === OFF ? '' : ready || own; },
    set: (u) => write(ready ? OFF : (u || '').trim()),
    connect: () => write(''),
  };
}
const ready = publishedAddress();
const address = createAddress(ready);
// Nopea päivitys vain pelin omalla palvelimella, kun kaveri on mukana.
export const liveServer = !!ready && ready === defaultAddress;
export const syncInterval = (live, friends) => live && friends.some(f => f.age < 45000) ? 1 : 6;
export const serverBuiltIn = address.builtIn;
export const setApiUrl = address.set, connectServer = address.connect;
export const syncEnabled = () => !!address.get();

const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
export const newIdentity = () => ({ id: rid(16), secret: rid(28) });

let getSession;
export function setSession(provider) { getSession = provider; }

// text/plain välttää selaimen preflight-pyynnön, jota Apps Script ei tue.
export async function api(action, body = {}) {
  const url = address.get();
  if (!url) throw new Error('Ei rajapintaa');
  if (liveServer && !body.secret && getSession) body = { ...body, secret:await getSession() };
  const r = await fetch(url, {
    redirect: liveServer ? 'error' : 'follow',
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, ...body }),
    signal: AbortSignal.timeout(25000),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j;
}

// Satunnainen alias: ainoa nimi, jonka muut pelaajat näkevät. Ei vapaata tekstiä.
export const ADJ = ['Nopea', 'Utelias', 'Rohkea', 'Iloinen', 'Hiljainen', 'Tuulinen', 'Kultainen', 'Reipas', 'Utuinen', 'Aurinkoinen', 'Hurja', 'Sininen', 'Punainen', 'Vihreä', 'Pieni', 'Viisas', 'Pirteä', 'Lempeä', 'Kiltti', 'Sulava', 'Rento', 'Hassu', 'Tähtinen', 'Lumoava', 'Salaperäinen', 'Kimmeltävä'];
export const ANI = ['Kettu', 'Pöllö', 'Saukko', 'Hylje', 'Joutsen', 'Siili', 'Kärppä', 'Lokki', 'Ilves', 'Majava', 'Hirvi', 'Orava', 'Kotka', 'Sorsa', 'Jänis', 'Kurki', 'Näätä', 'Peura', 'Susi', 'Karhu', 'Metso', 'Varis', 'Pöllönen', 'Taimen', 'Delfiini', 'Lunni'];
const pick = (a) => a[crypto.getRandomValues(new Uint8Array(1))[0] % a.length];
// Alias = adjektiivi + eläin, esim. "Tuulinen Hylje".
export const randomAlias = () => `${pick(ADJ)} ${pick(ANI)}`;
export const isAlias = (s) => { const p = String(s || '').split(' '); return p.length === 2 && ADJ.includes(p[0]) && ANI.includes(p[1]); };

// Valmiit pikaviestit. Verkon yli kulkee vain viestin numero.
// Viesteissä ei saa olla numeroita eikä vapaata tekstiä (tarkistetaan alla).
export const PRESETS = [
  'Hei! 👋', 'Missä olet?', 'Tule tänne!', 'Tavataan kioskilla 🍦', 'Mennään ratsastamaan 🐎',
  'Odota hetki', 'Hyvä! 👍', 'Kiitos!', 'Hauskaa peliä! 😊', 'Nähdään myöhemmin',
  'Olen tallilla 🐴', 'Olen rannalla 🏖️', 'Löysin kultaisen hevosenkengän ✨', 'Laukataanko kisa? 🏁',
];

if (PRESETS.some((m) => /\d/.test(m))) throw new Error('Pikaviesteissä ei saa olla numeroita');
