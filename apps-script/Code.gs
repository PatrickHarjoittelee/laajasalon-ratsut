var MAX_PLAYERS = 250;
var PRESET_COUNT = 14;
var ALIAS_ADJ = ['Nopea', 'Utelias', 'Rohkea', 'Iloinen', 'Hiljainen', 'Tuulinen', 'Kultainen', 'Reipas', 'Utuinen', 'Aurinkoinen', 'Hurja', 'Sininen', 'Punainen', 'Vihreä', 'Pieni', 'Viisas', 'Pirteä', 'Lempeä', 'Kiltti', 'Sulava', 'Rento', 'Hassu', 'Tähtinen', 'Lumoava', 'Salaperäinen', 'Kimmeltävä'];
var ALIAS_ANI = ['Kettu', 'Pöllö', 'Saukko', 'Hylje', 'Joutsen', 'Siili', 'Kärppä', 'Lokki', 'Ilves', 'Majava', 'Hirvi', 'Orava', 'Kotka', 'Sorsa', 'Jänis', 'Kurki', 'Näätä', 'Peura', 'Susi', 'Karhu', 'Metso', 'Varis', 'Pöllönen', 'Taimen', 'Delfiini', 'Lunni'];
var MAX_EDGES = 2000;
var MAX_FRIENDS = 50;
// Maastokisojen tulostaulu: lyhin uskottava aika (ms) rataa kohti
var RACE_MIN_MS = {tullisaari:120000, jollas:120000, rantaralli:75000};
var RACE_MAX_MS = 900000;
var BOARD_SIZE = 10;
function doPost(e) {
var lock = LockService.getScriptLock();
if (!lock.tryLock(8000)) return json_({ error: 'palvelu varattu' });
try {
if (!e || !e.postData || e.postData.contents.length > 4096) return json_({error:'bad request'});
var req = JSON.parse(e.postData.contents);
if (!req || typeof req !== 'object') return json_({error:'bad request'});
var db = database_();
var res;
switch (req.action) {
case 'sync': res = sync_(req, db); break;
case 'addFriend': res = addFriend_(req, db); break;
case 'removeFriend': res = removeFriend_(req, db); break;
case 'deletePlayer': res = deletePlayer_(req, db); break;
case 'race': res = race_(req, db); break;
case 'board': res = boardOf_(req, db); break;
default: res = { error: 'unknown action' };
}
return json_(res);
} catch (err) {
var msg = String(err.message || err);
return json_({error: ['bad identity','auth','sync first','Se on oma koodisi','player limit','friend limit'].indexOf(msg) >= 0 ? msg : 'service error'});
} finally {
lock.releaseLock();
}
}
function doGet() { return json_({ ok: true, service: 'laajasalon-ratsut', storage: 'isolated-v2' }); }
function json_(o) {
return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
// Database belongs exclusively to this script. No external data services.
function database_() {
  var store = PropertiesService.getScriptProperties(), data = store.getProperties();
  var players = [], edges = [], races = [];
  Object.keys(data).forEach(function(k) {
    if (k.indexOf('p:') === 0) players.push(JSON.parse(data[k]));
    else if (k.indexOf('f:') === 0) edges.push(JSON.parse(data[k]));
    else if (k.indexOf('r:') === 0) races.push(JSON.parse(data[k]));
  });
  return {store:store, players:players, edges:edges, races:races};
}
function writePlayer_(db, row) {
  db.store.setProperty('p:' + row[0], JSON.stringify(row));
  var i = db.players.findIndex(function(p) { return p[0] === row[0]; });
  if (i < 0) db.players.push(row); else db.players[i] = row;
}
function edgeKey_(a,b) { return 'f:' + a + ':' + b; }
function clean_(s, n) { return String(s == null ? '' : s).replace(/[<>"&]/g, '').slice(0, n); }
function num_(v, lim) { v = Number(v); return isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0; }
function alias_(s) {
var p = String(s == null ? '' : s).split(' ');
return p.length === 2 && ALIAS_ADJ.indexOf(p[0]) >= 0 && ALIAS_ANI.indexOf(p[1]) >= 0 ? p.join(' ') : 'Ratsastaja';
}
function newCode_(players) {
var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
for (;;) {
var c = '';
for (var i = 0; i < 8; i++) c += chars.charAt(Math.floor(Math.random() * chars.length));
if (!players.some(function (r) { return r[2] === c; })) return c;
}
}
function auth_(req, db) {
  var id = String(req.id || ''), rawSecret = String(req.secret || '');
  if (!/^[a-z0-9]{8,40}$/.test(id) || !/^[a-z0-9]{12,60}$/.test(rawSecret)) throw new Error('bad identity');
  var secret = 'hash:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, rawSecret));
  var p = db.players.find(function(r) { return r[0] === id; });
  if (p && p[1] !== secret) throw new Error('auth');
  return {id:id,secret:secret,p:p};
}
function sync_(req, db) {
var a = auth_(req, db), now = Date.now(), all = db.players;
if (!a.p && all.length >= MAX_PLAYERS) throw new Error('player limit');
var code = a.p ? a.p[2] : newCode_(all);
var wanted = alias_(req.name), aliasTaken = false;
if (wanted !== 'Ratsastaja' && all.some(function (r) { return r[0] !== a.id && r[3] === wanted; })) {
aliasTaken = true;
wanted = a.p ? a.p[3] : 'Ratsastaja';
}
var share = req.share !== false;
var inv = req.inv || {};
var msg = req.msg || {};
var msgOk = Number.isInteger(msg.i) && msg.i >= 0 && msg.i < PRESET_COUNT;
var row = [
a.id, a.secret, code, wanted,
/^#[0-9a-fA-F]{6}$/.test(req.coat) ? req.coat : '#8b5a2b',
share ? num_(req.x, 20000) : '', share ? num_(req.n, 20000) : '', num_(req.h, 10), num_(req.v, 40),
share && inv.t ? num_(inv.x, 20000) : '', share && inv.t ? num_(inv.n, 20000) : '', share && inv.t ? num_(inv.t, 4e12) : '',
msgOk ? msg.i : '', msgOk ? num_(msg.t, 4e12) : '',
now, share ? 1 : 0,
(Number.isInteger(req.look) && req.look >= 0 && req.look < 16384) ? req.look : 0,
];
writePlayer_(db,row);
var byCode = Object.create(null);
db.players.forEach(function (r) { byCode[r[2]] = r; });
var fr = db.edges;
var mine = {}, theirs = {};
fr.forEach(function (r) {
if (r[0] === code) mine[r[1]] = true;
if (r[1] === code) theirs[r[0]] = true;
});
var friends = [], outgoing = [], incoming = [];
Object.keys(mine).forEach(function (c) {
var r = byCode[c];
if (!r) return;
if (theirs[c]) {
var visible = r[15] === 1 || r[15] === '1';
friends.push({
code: c, name: r[3], coat: r[4], look: Number(r[16]) || 0, age: now - r[14],
x: visible ? r[5] : null, n: visible ? r[6] : null, h: r[7], v: r[8],
inv: r[9] !== '' && now - r[11] < 600000 ? { x: r[9], n: r[10], t: r[11] } : null,
msg: r[12] !== '' && now - r[13] < 60000 ? { i: r[12], t: r[13] } : null,
});
} else outgoing.push({ code: c, name: 'Kutsuttu kaveri' });
});
Object.keys(theirs).forEach(function (c) {
if (!mine[c] && byCode[c]) incoming.push({ code: c, name: byCode[c][3] });
});
return { ok: true, code: code, now: now, alias: wanted, aliasTaken: aliasTaken, friends: friends, outgoing: outgoing, incoming: incoming };
}
function addFriend_(req,db) {
  var a=auth_(req,db);
  if (!a.p) throw new Error('sync first');
  var my=a.p[2], target=String(req.code||'').toUpperCase();
  if (!/^[A-Z2-9]{8}$/.test(target)) return {ok:true};
  if (target===my) throw new Error('Se on oma koodisi');
  var t=db.players.find(function(r){return r[2]===target;});
  var mine=db.edges.filter(function(r){return r[0]===my;});
  if (!t || mine.some(function(r){return r[1]===target;})) return {ok:true};
  if (mine.length>=MAX_FRIENDS||db.edges.length>=MAX_EDGES) throw new Error('friend limit');
  db.store.setProperty(edgeKey_(my,target),JSON.stringify([my,target,Date.now()]));
  return {ok:true};
}
function removeFriend_(req,db) {
  var a=auth_(req,db);
  if (!a.p) throw new Error('sync first');
  var target=String(req.code||'').toUpperCase();
  if (!/^[A-Z2-9]{8}$/.test(target)) return {ok:true};
  var my=a.p[2];
  db.store.deleteProperty(edgeKey_(my,target));
  db.store.deleteProperty(edgeKey_(target,my));
  return {ok:true};
}
function deletePlayer_(req,db) {
  var a=auth_(req,db);
  if (!a.p) return {ok:true};
  var my=a.p[2];
  db.edges.forEach(function(r){
    if (r[0]===my||r[1]===my) db.store.deleteProperty(edgeKey_(r[0],r[1]));
  });
  db.races.forEach(function(r){ if (r[1]===a.id) db.store.deleteProperty(raceKey_(r[0],r[1])); });
  db.store.deleteProperty('p:'+a.id);
  return {ok:true};
}
// Tulos = [rata, pelaajan id, aika ms, ajanhetki]. Listalla näkyvät vain alias ja aika, ei koodia eikä tunnistetta.
function raceKey_(course,id) { return 'r:' + course + ':' + id; }
function raceRider_(req,db) {
  var a=auth_(req,db);
  if (!a.p) throw new Error('sync first');
  return a;
}
function board_(db,course,id) {
  return db.races.filter(function(r){return r[0]===course;})
    .sort(function(a,b){return a[2]-b[2]||a[3]-b[3];}).slice(0,BOARD_SIZE)
    .map(function(r){
      var p=db.players.find(function(q){return q[0]===r[1];});
      return {name:p?p[3]:'Ratsastaja', ms:r[2], me:r[1]===id};
    });
}
function course_(req) {
  var c=String(req.course||'');
  return Object.prototype.hasOwnProperty.call(RACE_MIN_MS,c) ? c : '';
}
function race_(req,db) {
  var a=raceRider_(req,db), course=course_(req), ms=req.ms;
  if (!course) return {error:'bad course'};
  if (!Number.isInteger(ms)||ms<RACE_MIN_MS[course]||ms>RACE_MAX_MS) return {error:'bad time'};
  var first=board_(db,course,a.id)[0], record=!first||ms<first.ms;
  var i=db.races.findIndex(function(r){return r[0]===course&&r[1]===a.id;});
  if (i<0||ms<db.races[i][2]) {
    var row=[course,a.id,ms,Date.now()];
    db.store.setProperty(raceKey_(course,a.id),JSON.stringify(row));
    if (i<0) db.races.push(row); else db.races[i]=row;
  }
  return {ok:true, record:record, board:board_(db,course,a.id)};
}
function boardOf_(req,db) {
  var a=raceRider_(req,db), course=course_(req);
  return course ? {ok:true, board:board_(db,course,a.id)} : {error:'bad course'};
}
