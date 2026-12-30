// LC-Talli Kauppias: kampanjoiden hallinta. Ilman palvelinta sivu toimii esittelytilassa (tiedot vain tässä selaimessa).
import { campaignErrors, dealText, drawPoster, posterOf, today, LIMITS } from '../js/campaigns.mjs';
import { CHAINS, chainOf } from '../js/groceries.mjs';
import { merchantUrl, merchantCall, DEMO_KEY } from '../js/merchant-api.mjs';

const app = document.querySelector('#app'), out = document.querySelector('#out'), SESSION = 'lc-kauppias';
let session = null, demo = false, me = null;
// el('p.luokka', { ominaisuudet }, ...lapset): käyttäjän teksti menee aina tekstinä, ei HTML:nä
function el(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...kids.filter((k) => k != null)); return e;
}
const field = (label, input, help) => { input.id = 'f' + Math.random().toString(36).slice(2); return el('div', {}, el('label', { htmlFor: input.id }, label), input, help ? el('p.help', {}, help) : null); };
const plus = (n) => today(new Date(Date.now() + n * 864e5)), fin = (d) => `${+d.slice(8)}.${+d.slice(5, 7)}.${d.slice(0, 4)}`;
const scopeName = (s) => (s === 'kioskit' ? 'Kaikki kioskit' : s.startsWith('ketju:') ? `Kaikki ${CHAINS[s.slice(6)]?.label || s.slice(6)} -kaupat` : s.slice(7));
const storeOfScope = (s) => ({ chain: s.startsWith('ketju:') ? s.slice(6) : chainOf(scopeName(s)) });

// Esittelytila vastaa samoihin kutsuihin kuin palvelin
const demoRows = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || []; } catch { return []; } };
const demoSave = (rows) => localStorage.setItem(DEMO_KEY, JSON.stringify(rows));
const demoServer = {
  me: () => ({ name: 'Esimerkkikauppa', active: true, paid: plus(30), scopes: ['ketju:lidl', 'ketju:smarket', 'ketju:kmarket', 'ketju:prisma', 'ketju:alepa', 'kioskit'], campaigns: demoRows() }),
  save({ campaign }) {
    const rows = demoRows(), c = { ...campaign, sponsor: 'Esimerkkikauppa', id: campaign.id || 'demo-' + Date.now().toString(36), state: 'hyväksytty', seen: 0, claimed: 0, used: 0 }, i = rows.findIndex((r) => r.id === c.id);
    if (i < 0) rows.unshift(c); else rows[i] = c; demoSave(rows); return { id: c.id };
  },
  remove({ id }) { demoSave(demoRows().filter((r) => r.id !== id)); return {}; },
  redeem() { throw new Error('Esittelytilassa ei ole oikeita kuponkikoodeja.'); },
  logout: () => ({}),
};
const call = async (action, body = {}) => (demo ? demoServer[action](body) : merchantCall(action, { session, ...body }));
// Napin toiminto: estää kaksoispainalluksen ja näyttää virheen napin vieressä
const act = (note, work) => async (e) => {
  const b = e.currentTarget; b.disabled = true; note.className = 'help'; note.textContent = 'Hetki…';
  try { note.textContent = (await work()) || ''; note.className = 'ok'; } catch (x) { note.className = 'err'; note.textContent = x.name === 'TimeoutError' || x instanceof TypeError ? 'Palvelimeen ei saatu yhteyttä. Yritä uudelleen.' : x.message; if (/^Kirjaudu uudelleen/.test(x.message)) { forget(); loginView(x.message); } }
  b.disabled = false;
};
function forget() { session = null; me = null; demo = false; sessionStorage.removeItem(SESSION); out.hidden = true; }

function loginView(message = '') {
  const url = merchantUrl(), email = el('input', { type: 'email', autocomplete: 'email', placeholder: 'nimi@kauppa.fi' }), note = el('p.err', {}, message);
  const send = el('button.main', { type: 'button', disabled: !url, onclick: act(note, async () => { await merchantCall('login', { email: email.value }); return 'Jos osoite on rekisterissä, kirjautumislinkki on matkalla. Se toimii 15 minuuttia.'; }) }, 'Lähetä kirjautumislinkki');
  app.replaceChildren(el('section.box.narrow', {}, el('h1', {}, 'Kauppiaan kirjautuminen'), el('p', {}, 'Saat sähköpostiisi linkin, jolla pääset sisään. Salasanaa ei tarvita.'),
    field('Sähköposti', email), el('div.acts', {}, send), note, url ? null : el('p.help', {}, 'Kirjautuminen avataan, kun palvelin on otettu käyttöön. Esittely toimii jo.')),
  el('section.box.narrow', {}, el('h2', {}, 'Tutustu ensin'), el('p', {}, 'Kokeile kampanjan tekemistä esimerkkikaupalla. Tiedot jäävät vain tähän selaimeen.'), el('button', { type: 'button', onclick: () => { demo = true; void home(); } }, 'Avaa esittely')));
}
function enterView(token) {
  const note = el('p.help');
  app.replaceChildren(el('section.box.narrow', {}, el('h1', {}, 'Tervetuloa'), el('p', {}, 'Viimeistele kirjautuminen painamalla nappia.'),
    el('button.main', { type: 'button', onclick: act(note, async () => { session = (await merchantCall('enter', { token })).session; sessionStorage.setItem(SESSION, session); await home(); }) }, 'Kirjaudu sisään'), note,
    el('p', {}, el('button', { type: 'button', onclick: () => loginView() }, 'Pyydä uusi linkki'))));
}
const STATE = { odottaa: ['Odottaa tarkistusta', 'wait'], hyväksytty: ['Hyväksytty', 'on'], hylätty: ['Hylätty', 'no'] };
function stateOf(c) { const now = today(); if (c.state !== 'hyväksytty') return STATE[c.state] || STATE.odottaa; return c.to < now ? ['Päättynyt', ''] : c.from > now ? ['Alkaa ' + fin(c.from), 'wait'] : me.active ? ['Näkyy pelissä', 'on'] : ['Tilaus ei voimassa', 'no']; }

async function home(message = '') {
  me = await call('me'); out.hidden = false;
  const list = el('section.box', {}, el('h2', {}, 'Kampanjat'));
  if (!me.campaigns.length) list.append(el('p.help', {}, 'Ei vielä kampanjoita. Tee ensimmäinen valmiista pohjasta.'));
  for (const c of me.campaigns) {
    const [text, cls] = stateOf(c), note = el('p.help'), locked = c.claimed > 0;
    let sure = false;
    list.append(el('article.camp', {}, el('p', {}, el('b', {}, `${c.emoji} ${c.title}${dealText(c.deal) ? ' · ' + dealText(c.deal) : ''}`)), el('span', { className: 'state ' + cls }, text),
      el('p.help', {}, `${scopeName(c.scope)} · ${fin(c.from)}–${fin(c.to)}`), el('span'),
      el('p.help', {}, demo ? 'Tilastot kertyvät, kun palvelin on käytössä.' : `Nähty ${c.seen} · kuponkeja otettu ${c.claimed}/${c.max} · käytetty ${c.used}`), el('span'), c.note ? el('p.err', {}, c.note) : null,
      el('div.acts', {}, locked ? null : el('button', { type: 'button', onclick: () => edit(c) }, 'Muokkaa'), el('button', { type: 'button', onclick: () => edit({ ...c, id: undefined, from: today(), to: plus(6) }) }, 'Kopioi uudeksi'),
        el('button', { type: 'button', onclick: (e) => { if (!sure) { sure = true; e.currentTarget.textContent = 'Vahvista poisto'; return; } return act(note, async () => { await call('remove', { id: c.id }); await home('Kampanja poistettu.'); })(e); } }, 'Poista')), note));
  }
  const codes = [0, 1].map((i) => el('input', { placeholder: i ? 'Kaverin puolikas' : 'ABCD-2345', autocomplete: 'off', maxLength: 12 })), paid = el('p.help');
  app.replaceChildren(...[demo ? el('div.demo', {}, 'Esittelytila. Kampanjat näkyvät vain tässä selaimessa. ', el('a', { href: '../?kauppiasdemo', target: '_blank' }, 'Katso ne pelissä')) : null,
    el('h1', {}, me.name), el('p', { className: me.active ? 'help' : 'err' }, me.active ? `Tilaus voimassa ${fin(me.paid)} asti.` : 'Tilaus ei ole voimassa, joten kampanjat eivät näy pelissä.'), message ? el('p.ok', {}, message) : null,
    el('section.box', {}, el('h2', {}, 'Uusi kampanja'), el('div.chips', {}, ...TEMPLATES.map((t) => el('button', { type: 'button', onclick: () => edit({ ...t.c, scope: me.scopes[0], from: today(), to: plus(6), max: 100 }) }, t.name)))), list,
    el('section.box', {}, el('h2', {}, 'Tarkista kuponki kassalla'), el('p.help', {}, 'Koodi merkitään samalla käytetyksi. Kaverikuponkiin tarvitaan molempien pelaajien koodit.'),
      el('div.row', {}, field('Koodi', codes[0]), field('Toinen puolikas (kaverikuponki)', codes[1])), el('div.acts', {}, el('button.main', { type: 'button', onclick: act(paid, async () => { const r = await call('redeem', { codes: codes.map((c) => c.value).filter((v) => v.trim()) }); codes.forEach((c) => { c.value = ''; }); return `Kelpaa: ${r.title}, ${dealText(r.deal)}. Merkitty käytetyksi.`; }) }, 'Käytä kuponki')), paid)].filter(Boolean));
}
const TEMPLATES = [
  { name: '💶 1 € kuponki', c: { title: 'Euron etu ostoksista', text: 'Kun ostokset ovat yli 10 €.', emoji: '💶', deal: { type: 'euro', value: 1 } } },
  { name: '🍦 −30 % tuotteesta', c: { title: 'Jäätelöpaketti', text: 'Kaikki maut, 1 pkt / talous.', emoji: '🍦', deal: { type: 'prosentti', value: 30 } } },
  { name: '🎟️ Kaverikuponki 3 €', c: { title: 'Kahden kaverin etu', text: 'Kummallakin on puolikas. Yhdessä se on kokonainen.', emoji: '🎟️', deal: { type: 'puolikas', value: 3 } } },
  { name: '📣 Pelkkä tiedote', c: { title: 'Talliviikonloppu', text: 'Heppateema lauantaina klo 10–14.', emoji: '🐴', deal: { type: 'tieto', value: 0 } } },
];
function edit(c) {
  const f = { title: el('input', { value: c.title, maxLength: LIMITS.title }), text: el('textarea', { value: c.text || '', maxLength: LIMITS.text, rows: 2 }), emoji: el('select'),
    scope: el('select', {}, ...me.scopes.map((s) => el('option', { value: s, selected: s === c.scope }, scopeName(s)))),
    type: el('select', {}, ...[['prosentti', 'Alennusprosentti'], ['euro', 'Eurokuponki'], ['puolikas', 'Kaverikuponki (kaksi puolikasta)'], ['tieto', 'Vain tiedote']].map(([v, t]) => el('option', { value: v, selected: v === c.deal.type }, t))),
    value: el('input', { value: String(c.deal.value || '').replace('.', ','), inputMode: 'decimal' }), from: el('input', { type: 'date', value: c.from }), to: el('input', { type: 'date', value: c.to }), max: el('input', { type: 'number', min: 1, max: LIMITS.coupons, value: c.max || 100 }) };
  f.emoji.replaceChildren(...[...new Set([c.emoji, ...'🍦 🥕 🍎 🍓 🥐 🥨 🍞 🥧 🧀 🍫 🐟 🧺 🛒 💶 🎟️ 🐴 🌸 🎉'.split(' ')])].map((e) => el('option', { value: e, selected: e === c.emoji }, e)));
  const canvas = el('canvas', { width: 480, height: 720, role: 'img' }), notice = el('div.toast'), problems = el('div'), note = el('p.help'), valueBox = field('Arvo', f.value), maxBox = field('Kuponkeja', f.max);
  const read = () => ({ ...(c.id ? { id: c.id } : {}), sponsor: me.name, title: f.title.value.trim(), text: f.text.value.trim(), emoji: f.emoji.value, scope: f.scope.value,
    deal: { type: f.type.value, value: f.type.value === 'tieto' ? 0 : Number(f.value.value.replace(',', '.')) }, from: f.from.value, to: f.to.value, max: f.type.value === 'tieto' ? 0 : Number(f.max.value) });
  const save = el('button.main', { type: 'button', onclick: act(note, async () => { await call('save', { campaign: read() }); await home(demo ? 'Kampanja tallennettu.' : 'Kampanja lähetetty tarkistettavaksi.'); }) }, demo ? 'Tallenna' : 'Lähetä tarkistettavaksi');
  const draw = () => {
    const now = read(), errors = campaignErrors(now), info = f.type.value === 'tieto'; valueBox.hidden = maxBox.hidden = info;
    valueBox.querySelector('label').textContent = f.type.value === 'prosentti' ? 'Alennus, %' : 'Arvo, €';
    if (!errors.length || (now.title && now.to)) { drawPoster(canvas.getContext('2d'), 480, 720, posterOf({ ...now, deal: Number.isFinite(now.deal.value) ? now.deal : { type: 'tieto', value: 0 }, to: now.to || today() }, storeOfScope(now.scope))); canvas.setAttribute('aria-label', `Plakaatti: ${now.title} ${dealText(now.deal)}`); }
    notice.textContent = `MAINOS · ${me.name}: ${now.emoji} ${now.title} ${dealText(now.deal)}`; problems.replaceChildren(...errors.map((e) => el('p.err', {}, e))); save.disabled = errors.length > 0;
  };
  for (const i of Object.values(f)) i.addEventListener('input', draw);
  app.replaceChildren(el('h1', {}, c.id ? 'Muokkaa kampanjaa' : 'Uusi kampanja'), el('section.box.edit', {}, el('div', {}, field('Kauppa', f.scope), field('Otsikko', f.title), field('Lisäteksti', f.text, 'Kerro tuote ja etu. Suora kehotus, kuten ”osta”, ei sovi lasten peliin.'),
    el('div.row', {}, field('Kuvake', f.emoji), field('Etu', f.type)), el('div.row', {}, valueBox, maxBox), el('div.row', {}, field('Alkaa', f.from), field('Päättyy', f.to)), problems, el('div.acts', {}, save, el('button', { type: 'button', onclick: () => home() }, 'Peruuta')), note),
  el('div', {}, el('h2', {}, 'Näin se näkyy pelissä'), canvas, notice, el('p.help', {}, 'Ylhäällä plakaatti kaupan edessä, alla viesti pelaajalle kaupan lähellä.'))));
  draw(); scrollTo(0, 0);
}
out.onclick = async () => { try { await call('logout'); } catch { /* istunto vanhenee itsestään */ } forget(); loginView(); };

const token = /^#avain=([a-f0-9]{64})$/.exec(location.hash)?.[1];
if (location.hash) history.replaceState(null, '', location.pathname + location.search);      // avain pois osoiteriviltä ja historiasta
if (token && merchantUrl()) enterView(token);
else if ((session = sessionStorage.getItem(SESSION)) && merchantUrl()) home().catch(() => { forget(); loginView(); });
else loginView();
