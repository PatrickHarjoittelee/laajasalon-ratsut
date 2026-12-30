// Kauppojen kampanjat: sama tietomalli pelissä, Kauppias-hallinnassa ja palvelimella (apps-script/Kauppias.gs, kuvaus KAUPPIAS.md).
//   laji 'peli' = pelikolikoilla toimiva pelitarjous, 'mainos' = maksavan kauppiaan tieto tai oikea kuponki (vain aikuisen luvalla)
import { CHAINS, chainOf } from './groceries.mjs';

export const DEALS = Object.freeze(['prosentti', 'euro', 'puolikas', 'tieto']);
export const LIMITS = Object.freeze({ sponsor: 30, title: 32, text: 90, emoji: 8, days: 92, coupons: 500 });
const FORBIDDEN = [
  [/https?:|www\.|\S@\S|\.(fi|com|net|org)\b/i, 'Mainoksessa ei saa olla linkkejä eikä sähköpostiosoitteita.'],
  [/\d[\d\s-]{6,}\d/, 'Mainoksessa ei saa olla puhelinnumeroita.'],
  [/(^|[^a-zåäö])(osta|ostakaa|tilaa|hanki|kokeile|pyydä|buy)(?![a-zåäö])/i, 'Suora kehotus (osta, tilaa, hanki, kokeile, pyydä) ei sovi lasten peliin. Kerro tuote ja etu.'],
  [/olut|olue|siider|viini|viina|lonkero|alkoholi|tupak|savuk|nikotiin|nuuska|vape|energiajuom|rahapel|veikkau|vedonly|kasino|pikavip/i, 'Alkoholia, nikotiinia, energiajuomia, rahapelejä tai pikavippejä ei voi mainostaa.'],
];
const day = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const plain = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max && !/^\s*[=+\-@']/.test(s) && !/[<>&"\n\r\u0000-\u001f]/.test(s);

// Lista suomenkielisiä virheitä; tyhjä = kampanja kelpaa.
export function campaignErrors(c) {
  const out = [];
  if (!c || typeof c !== 'object') return ['Kampanja puuttuu.'];
  if (!plain(c.sponsor, LIMITS.sponsor)) out.push(`Kauppiaan nimi puuttuu tai on yli ${LIMITS.sponsor} merkkiä.`);
  if (!plain(c.title, LIMITS.title)) out.push(`Otsikko puuttuu tai on yli ${LIMITS.title} merkkiä.`);
  if (c.text && !plain(c.text, LIMITS.text)) out.push(`Lisäteksti on yli ${LIMITS.text} merkkiä tai siinä on kiellettyjä merkkejä.`);
  if (typeof c.emoji !== 'string' || !c.emoji || c.emoji.length > LIMITS.emoji || /[\w<>&"]/.test(c.emoji)) out.push('Valitse kuvake.');
  if (typeof c.scope !== 'string' || !/^(kauppa:.{1,80}|ketju:[a-z]{2,12}|kioskit)$/.test(c.scope)) out.push('Valitse kauppa.');
  const d = c.deal, max = d?.type === 'prosentti' ? 90 : 50;
  if (!DEALS.includes(d?.type)) out.push('Valitse edun laji.');
  else if (d.type !== 'tieto' && !(Number.isFinite(d.value) && d.value > 0 && d.value <= max && Math.abs(d.value * 100 - Math.round(d.value * 100)) < 1e-6)) out.push(d.type === 'prosentti' ? 'Alennus on 1–90 %.' : 'Kupongin arvo on 0,01–50 €.');
  if (!day(c.from) || !day(c.to) || c.to < c.from) out.push('Tarkista alku- ja loppupäivä.');
  else if ((Date.parse(c.to) - Date.parse(c.from)) / 864e5 > LIMITS.days) out.push(`Kampanja kestää enintään ${LIMITS.days} päivää.`);
  if (!Number.isInteger(c.max) || c.max < 0 || c.max > LIMITS.coupons || (d?.type !== 'tieto' && c.max < 1)) out.push(`Kuponkeja on 1–${LIMITS.coupons}.`);
  const words = `${c.sponsor} ${c.title} ${c.text || ''}`;
  for (const [re, why] of FORBIDDEN) if (re.test(words)) out.push(why);
  return out;
}
export function normalizeCampaigns(raw) {
  const seen = new Set();
  return (Array.isArray(raw) ? raw : []).slice(0, 200).filter((c) => !campaignErrors(c).length && /^[a-z0-9-]{4,40}$/i.test(c.id || '') && !seen.has(c.id) && seen.add(c.id))
    .map(({ id, sponsor, title, text, emoji, scope, deal, from, to, max }) => ({ id, sponsor, title, text: text || '', emoji, scope, deal: { type: deal.type, value: deal.type === 'tieto' ? 0 : deal.value }, from, to, max }));
}
// Päivä Suomen ajassa
export const today = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Helsinki' }).format(now);
export const storeOf = (name, key, kiosk = false) => ({ name, key, chain: chainOf(name), kiosk });
export const fits = (scope, store) => scope === 'kauppa:' + store.name || (!!store.chain && scope === 'ketju:' + store.chain) || (scope === 'kioskit' && store.kiosk);
export const activeFor = (list, store, date = today()) => list.filter((c) => c.from <= date && date <= c.to && fits(c.scope, store));

const money = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')) + ' €';
export const dealText = ({ type, value }) => ({ prosentti: `−${String(value).replace('.', ',')} %`, euro: `${money(value)} etu`, puolikas: `${money(value)} kaverietu`, tieto: '' })[type];

// Plakaatti: sama piirros pelin katukuvassa ja hallinnan esikatselussa
export function drawPoster(c, w, h, { mark, title, text = '', emoji, deal = '', back = '#1f5f7a', ink = '#ffffff', footer = '' }) {
  const pad = w * .07, big = (size, weight = 800) => `${weight} ${size}px system-ui, sans-serif`;
  const lines = (s, max) => { const out = []; let row = ''; for (const word of s.split(' ')) { const next = row ? row + ' ' + word : word; if (row && c.measureText(next).width > max) { out.push(row); row = word; } else row = next; } return row ? [...out, row] : out; };
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#fbf7ec'; c.fillRect(0, 0, w, h);
  c.fillStyle = back; c.fillRect(0, 0, w, h * .13);
  c.fillStyle = ink; c.font = big(h * .055, 700); c.fillText(mark, w / 2, h * .068, w - pad * 2);
  c.fillStyle = '#1c2a33'; c.font = big(h * .2, 400); c.fillText(emoji, w / 2, h * .285);
  c.font = big(h * .07); lines(title, w - pad * 2).slice(0, 2).forEach((s, i, a) => c.fillText(s, w / 2, h * (.475 + (i - (a.length - 1) / 2) * .078), w - pad * 2));
  if (deal) {
    c.fillStyle = '#d6282f'; c.beginPath(); c.roundRect(pad, h * .575, w - pad * 2, h * .16, h * .03); c.fill();
    c.fillStyle = '#ffffff'; c.font = big(h * .105, 900); c.fillText(deal, w / 2, h * .66, w - pad * 3);
  }
  c.fillStyle = '#1c2a33'; c.font = big(h * .05, 600); lines(text, w - pad * 2).slice(0, 3).forEach((s, i) => c.fillText(s, w / 2, h * (.785 + i * .056), w - pad * 2));
  c.fillStyle = '#5a6870'; c.font = big(h * .042, 600); c.fillText(footer, w / 2, h * .955, w - pad);
  c.restore();
}
export const posterOf = (campaign, store) => {
  const chain = CHAINS[store?.chain] || null;
  return { mark: 'MAINOS · ' + campaign.sponsor, title: campaign.title, text: campaign.text, emoji: campaign.emoji, deal: dealText(campaign.deal),
    back: chain?.back, ink: chain?.text, footer: `Voimassa ${campaign.to.slice(8)}.${campaign.to.slice(5, 7)}. asti` };
};
