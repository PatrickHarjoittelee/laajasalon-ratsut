/**
 * LC-Talli Kauppias: maksuton palvelin Google Sheetsin ja Apps Scriptin varassa.
 * Käyttöönotto ja rajapinta: KAUPPIAS.md. Liitä tämä taulukon omaan skriptiin (Laajennukset > Apps Script).
 * Taulukko on rekisteri: ylläpitäjä lisää kauppiaat ja hyväksyy kampanjat suoraan siinä.
 */
const TABS = {
  Kauppiaat: ['email', 'nimi', 'kaupat', 'maksettu_asti'],
  Kampanjat: ['id', 'email', 'sponsor', 'title', 'text', 'emoji', 'scope', 'laji', 'arvo', 'from', 'to', 'max', 'tila', 'viesti', 'muokattu'],
  Kupongit: ['tunniste', 'kampanja', 'laite', 'luotu', 'kaytetty'],
  Tilastot: ['kampanja', 'nahty'],
  Istunnot: ['tunniste', 'laji', 'email', 'vanhenee'],
};
const LINK_MIN = 15, SESSION_H = 12, LINKS_PER_HOUR = 3, MAILS_PER_DAY = 60;

// ---- Säännöt: sama teksti kuin pelin tiedostossa js/campaigns.mjs (testi vertaa) ----
const DEALS = Object.freeze(['prosentti', 'euro', 'puolikas', 'tieto']);
const LIMITS = Object.freeze({ sponsor: 30, title: 32, text: 90, emoji: 8, days: 92, coupons: 500 });
const FORBIDDEN = [
  [/https?:|www\.|\S@\S|\.(fi|com|net|org)\b/i, 'Mainoksessa ei saa olla linkkejä eikä sähköpostiosoitteita.'],
  [/\d[\d\s-]{6,}\d/, 'Mainoksessa ei saa olla puhelinnumeroita.'],
  [/(^|[^a-zåäö])(osta|ostakaa|tilaa|hanki|kokeile|pyydä|buy)(?![a-zåäö])/i, 'Suora kehotus (osta, tilaa, hanki, kokeile, pyydä) ei sovi lasten peliin. Kerro tuote ja etu.'],
  [/olut|olue|siider|viini|viina|lonkero|alkoholi|tupak|savuk|nikotiin|nuuska|vape|energiajuom|rahapel|veikkau|vedonly|kasino|pikavip/i, 'Alkoholia, nikotiinia, energiajuomia, rahapelejä tai pikavippejä ei voi mainostaa.'],
];
const day = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const plain = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max && !/^\s*[=+\-@']/.test(s) && !/[<>&"\n\r\u0000-\u001f]/.test(s);

// Lista suomenkielisiä virheitä; tyhjä = kampanja kelpaa.
function campaignErrors(c) {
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
// ---- Säännöt päättyvät ----

function onOpen() {
  SpreadsheetApp.getUi().createMenu('LC-Talli').addItem('1. Luo välilehdet', 'alusta').addItem('Hyväksy valitut kampanjat', 'hyvaksyValitut').addItem('Hylkää valitut kampanjat', 'hylkaaValitut').addToUi();
}
function alusta() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('BOOK', book.getId());
  Object.keys(TABS).forEach(function (name) {
    const sheet = book.getSheetByName(name) || book.insertSheet(name);
    sheet.getRange(1, 1, sheet.getMaxRows(), TABS[name].length).setNumberFormat('@');   // kaikki tekstinä: ei kaavoja eikä päivämäärämuunnoksia
    sheet.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]);
    sheet.setFrozenRows(1);
  });
}
function hyvaksyValitut() { merkitse_('hyväksytty'); }
function hylkaaValitut() { merkitse_('hylätty'); }
function merkitse_(state) {
  const sheet = SpreadsheetApp.getActiveSheet();
  if (sheet.getName() !== 'Kampanjat') return SpreadsheetApp.getUi().alert('Valitse rivit Kampanjat-välilehdeltä.');
  const range = sheet.getActiveRange(), col = TABS.Kampanjat.indexOf('tila') + 1;
  for (let r = Math.max(2, range.getRow()); r <= range.getLastRow(); r++) if (sheet.getRange(r, 1).getValue()) sheet.getRange(r, col).setValue(state);
  CacheService.getScriptCache().remove('feed');
}

// ---- Rajapinta ----
function doGet() {                                         // julkinen: hyväksytyt, voimassa olevat ja maksetut kampanjat
  const cache = CacheService.getScriptCache(), old = cache.get('feed');
  if (old) return out_(old);
  const text = JSON.stringify({ ok: true, campaigns: live_().map(publicOf_) });
  if (text.length < 90000) cache.put('feed', text, 300);
  return out_(text);
}
function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return out_('{"error":"Palvelu on varattu. Yritä hetken päästä uudelleen."}');
  try {
    if (!e || !e.postData || e.postData.contents.length > 4096) throw new Fail_('Virheellinen pyyntö');
    let req; try { req = JSON.parse(e.postData.contents); } catch (x) { throw new Fail_('Virheellinen pyyntö'); }
    const actions = { login: login_, enter: enter_, me: me_, save: save_, remove: remove_, redeem: redeem_, claim: claim_, count: count_, logout: logout_ };
    if (!req || !Object.prototype.hasOwnProperty.call(actions, req.action)) throw new Fail_('Tuntematon toiminto');
    return out_(JSON.stringify(Object.assign({ ok: true }, actions[req.action](req))));
  } catch (err) {
    if (!(err instanceof Fail_)) console.error(err);       // tarkka virhe vain ylläpitäjän lokiin
    return out_(JSON.stringify({ error: err instanceof Fail_ ? err.message : 'Palvelussa on häiriö.' }));
  } finally { lock.releaseLock(); }
}
function out_(text) { return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON); }
class Fail_ extends Error {}

// ---- Taulukko ----
function book_() { return SpreadsheetApp.openById(prop_('BOOK')); }
function prop_(name) { return PropertiesService.getScriptProperties().getProperty(name) || ''; }
function text_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Europe/Helsinki', 'yyyy-MM-dd') : String(v == null ? '' : v); }
function rows_(tab) {
  const sheet = book_().getSheetByName(tab), n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  return sheet.getRange(2, 1, n, TABS[tab].length).getValues().map(function (r, i) {
    const o = { row: i + 2 }; TABS[tab].forEach(function (k, j) { o[k] = text_(r[j]); }); return o;
  }).filter(function (o) { return o[TABS[tab][0]]; });
}
function safe_(v) { const s = text_(v); return /^[=+\-@']/.test(s) ? "'" + s : s; }
function write_(tab, o) {
  const sheet = book_().getSheetByName(tab), row = o.row || sheet.getLastRow() + 1;
  sheet.getRange(row, 1, 1, TABS[tab].length).setNumberFormat('@').setValues([TABS[tab].map(function (k) { return safe_(o[k]); })]);
}
function drop_(tab, test) {                                // alhaalta ylös, jotta rivinumerot pysyvät oikeina
  const sheet = book_().getSheetByName(tab);
  rows_(tab).filter(test).reverse().forEach(function (o) { sheet.deleteRow(o.row); });
}
function hash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)); }
function secret_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function today_() { return Utilities.formatDate(new Date(), 'Europe/Helsinki', 'yyyy-MM-dd'); }

// ---- Kirjautuminen sähköpostilinkillä ----
function login_(req) {
  const email = String(req.email || '').trim().toLowerCase(), now = Date.now();
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/.test(email) || email.length > 120) throw new Fail_('Tarkista sähköpostiosoite.');
  drop_('Istunnot', function (s) { return Number(s.vanhenee) < now - 36e5; });
  const links = rows_('Istunnot').filter(function (s) { return s.laji === 'linkki' && s.email === email; });
  const known = rows_('Kauppiaat').some(function (m) { return m.email.trim().toLowerCase() === email; });
  const cache = CacheService.getScriptCache(), key = 'mails' + today_(), sent = Number(cache.get(key) || 0);
  if (known && links.length < LINKS_PER_HOUR && sent < MAILS_PER_DAY) {
    const token = secret_();
    write_('Istunnot', { tunniste: hash_(token), laji: 'linkki', email: email, vanhenee: now + LINK_MIN * 6e4 });
    cache.put(key, String(sent + 1), 21600);
    MailApp.sendEmail({ to: email, name: 'LC-Talli Kauppias', subject: 'Kirjautumislinkki: LC-Talli Kauppias',
      body: 'Hei!\n\nKirjaudu tästä linkistä. Se toimii kerran ja vanhenee ' + LINK_MIN + ' minuutissa.\n\n' + prop_('PORTAALI') + '#avain=' + token + '\n\nJos et pyytänyt linkkiä, voit poistaa tämän viestin.' });
  }
  return {};                                               // sama vastaus kaikille: ei paljasta, kuka on asiakas
}
function enter_(req) {
  const id = hash_(req.token), now = Date.now(), link = rows_('Istunnot').find(function (s) { return s.laji === 'linkki' && s.tunniste === id && Number(s.vanhenee) > now; });
  if (!link) throw new Fail_('Linkki on jo käytetty tai vanhentunut. Pyydä uusi.');
  const session = secret_();
  link.tunniste = 'kaytetty-' + link.row + '-' + now; write_('Istunnot', link);         // jää tuntirajan laskuriin
  write_('Istunnot', { tunniste: hash_(session), laji: 'istunto', email: link.email, vanhenee: now + SESSION_H * 36e5 });
  return { session: session };
}
function merchant_(req) {
  const id = hash_(req.session), s = rows_('Istunnot').find(function (x) { return x.laji === 'istunto' && x.tunniste === id && Number(x.vanhenee) > Date.now(); });
  const m = s && rows_('Kauppiaat').find(function (x) { return x.email.trim().toLowerCase() === s.email; });
  if (!m) throw new Fail_('Kirjaudu uudelleen.');
  return { email: s.email, name: m.nimi, paid: m.maksettu_asti,
    scopes: m.kaupat.split(',').map(function (x) { x = x.trim(); return !x ? '' : /^ketju:|^kioskit$/.test(x) ? x : 'kauppa:' + x; }).filter(Boolean) };
}
function logout_(req) { const id = hash_(req.session); drop_('Istunnot', function (s) { return s.tunniste === id; }); return {}; }

// ---- Kauppiaan toiminnot ----
function model_(r) {
  return { id: r.id, sponsor: r.sponsor, title: r.title, text: r.text, emoji: r.emoji, scope: r.scope, deal: { type: r.laji, value: Number(r.arvo) || 0 }, from: r.from, to: r.to, max: Number(r.max) || 0 };
}
function publicOf_(r) { return model_(r); }
function me_(req) {
  const m = merchant_(req), coupons = rows_('Kupongit'), stats = rows_('Tilastot');
  return { name: m.name, paid: m.paid, active: m.paid >= today_(), scopes: m.scopes,
    campaigns: rows_('Kampanjat').filter(function (r) { return r.email === m.email && r.tila !== 'poistettu'; }).map(function (r) {
      const own = coupons.filter(function (k) { return k.kampanja === r.id; }), s = stats.find(function (x) { return x.kampanja === r.id; });
      return Object.assign(model_(r), { state: r.tila, note: r.viesti, seen: Number(s && s.nahty) || 0, claimed: own.length, used: own.filter(function (k) { return k.kaytetty; }).length });
    }) };
}
function save_(req) {
  const m = merchant_(req), c = Object.assign({}, req.campaign, { sponsor: m.name });
  c.deal = c.deal || {};
  const errors = campaignErrors(c);
  if (errors.length) throw new Fail_(errors[0]);
  if (m.scopes.indexOf(c.scope) < 0) throw new Fail_('Tämä kauppa ei kuulu tunnukseesi.');
  const all = rows_('Kampanjat'), old = c.id && all.find(function (r) { return r.id === c.id && r.email === m.email && r.tila !== 'poistettu'; });
  if (c.id && !old) throw new Fail_('Kampanjaa ei löytynyt.');
  if (!old && all.filter(function (r) { return r.email === m.email && r.tila !== 'poistettu' && r.to >= today_(); }).length >= 10) throw new Fail_('Enintään 10 kampanjaa kerralla.');
  if (old && rows_('Kupongit').some(function (k) { return k.kampanja === old.id; })) throw new Fail_('Kuponkeja on jo jaettu, joten ehtoja ei voi muuttaa. Tee uusi kampanja.');
  const id = old ? old.id : 'c' + Utilities.getUuid().slice(0, 8);
  write_('Kampanjat', { row: old ? old.row : 0, id: id, email: m.email, sponsor: c.sponsor, title: c.title.trim(), text: c.text || '', emoji: c.emoji, scope: c.scope, laji: c.deal.type,
    arvo: c.deal.type === 'tieto' ? 0 : c.deal.value, from: c.from, to: c.to, max: c.max, tila: 'odottaa', viesti: '', muokattu: new Date().toISOString() });
  CacheService.getScriptCache().remove('feed');
  return { id: id };
}
function remove_(req) {
  const m = merchant_(req), r = rows_('Kampanjat').find(function (x) { return x.id === req.id && x.email === m.email; });
  if (!r) throw new Fail_('Kampanjaa ei löytynyt.');
  r.tila = 'poistettu'; write_('Kampanjat', r); CacheService.getScriptCache().remove('feed');
  return {};
}
// Kassalla: yksi koodi, kaverikupongissa kaksi eri puolikasta. Merkitään käytetyksi kerralla.
function redeem_(req) {
  const m = merchant_(req), codes = (Array.isArray(req.codes) ? req.codes : []).slice(0, 2).map(function (c) { return hash_(String(c).toUpperCase().replace(/[^A-Z0-9]/g, '')); });
  const all = rows_('Kupongit'), found = codes.map(function (h) { return all.find(function (k) { return k.tunniste === h; }); });
  if (!found.length || found.some(function (k) { return !k; })) throw new Fail_('Koodia ei löytynyt.');
  const c = rows_('Kampanjat').find(function (r) { return r.id === found[0].kampanja && r.email === m.email; });
  if (!c) throw new Fail_('Koodia ei löytynyt.');
  if (found.some(function (k) { return k.kaytetty; })) throw new Fail_('Kuponki on jo käytetty.');
  const now = today_(); if (now < c.from || now > c.to || c.tila !== 'hyväksytty') throw new Fail_('Kuponki ei ole voimassa.');
  if (c.laji === 'puolikas') {
    if (found.length !== 2 || found[0].kampanja !== found[1].kampanja || found[0].laite === found[1].laite) throw new Fail_('Kaverikuponkiin tarvitaan kahden eri pelaajan puolikkaat.');
  } else if (found.length !== 1) throw new Fail_('Anna yksi koodi kerrallaan.');
  found.forEach(function (k) { k.kaytetty = new Date().toISOString(); write_('Kupongit', k); });
  return { title: c.title, deal: model_(c).deal };
}

// ---- Pelin toiminnot (ei nimeä, sijaintia eikä pelitunnusta) ----
function live_() {
  const now = today_(), paid = {};
  rows_('Kauppiaat').forEach(function (m) { if (m.maksettu_asti >= now) paid[m.email.trim().toLowerCase()] = true; });
  return rows_('Kampanjat').filter(function (r) { return r.tila === 'hyväksytty' && paid[r.email] && r.from <= now && now <= r.to && !campaignErrors(model_(r)).length; });
}
function claim_(req) {
  const c = live_().find(function (r) { return r.id === req.campaign; });
  if (!c || c.laji === 'tieto') throw new Fail_('Kuponki ei ole enää jaossa.');
  if (!/^[a-f0-9]{32}$/.test(req.device || '')) throw new Fail_('Virheellinen pyyntö');
  const device = hash_(c.id + req.device), own = rows_('Kupongit').filter(function (k) { return k.kampanja === c.id; });   // eri tunniste joka kampanjassa
  if (own.some(function (k) { return k.laite === device; })) throw new Fail_('Olet jo ottanut tämän kupongin.');
  if (own.length >= Number(c.max)) throw new Fail_('Kaikki kupongit on jaettu.');
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, secret_(), Utilities.Charset.UTF_8);
  const code = bytes.slice(0, 8).map(function (b) { return abc[(b + 256) % 32]; }).join('');
  write_('Kupongit', { tunniste: hash_(code), kampanja: c.id, laite: device, luotu: today_(), kaytetty: '' });
  return { code: code.slice(0, 4) + '-' + code.slice(4) };
}
function count_(req) {                                     // vain summa: montako kertaa plakaatti on nähty
  const ids = live_().map(function (r) { return r.id; }), stats = rows_('Tilastot'), seen = req.seen && typeof req.seen === 'object' ? req.seen : {};
  ids.filter(function (id) { return Object.prototype.hasOwnProperty.call(seen, id) && Number(seen[id]) > 0; }).forEach(function (id) {
    const s = stats.find(function (x) { return x.kampanja === id; }) || { kampanja: id, nahty: 0 };
    s.nahty = Number(s.nahty) + Math.min(20, Math.floor(Number(seen[id]))); write_('Tilastot', s);
  });
  return {};
}
