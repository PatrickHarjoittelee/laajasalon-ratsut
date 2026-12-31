// Laajasalon Ratsut — pelin pääsilmukka, hoito, kioskit, kaverit ja käyttöliittymä.
import { createAccounts } from './account-menu.mjs';
import { accountEntry, withoutAccountEntry } from './intro-entry.mjs';
import { inviteLink,readInvite,receiveInvite,referralOnSync,approvedInvite } from './invite-links.mjs';
import * as THREE from 'three';
import { loadData, loadElevation, WORLD, project, unproject } from './geo.js';
import { westLandmarkLabels } from './west-landmarks.mjs';
import { buildWorld } from './world.js';
import { createContacts, impactSpeed, carLanding, chargeFine, applyVehicleImpact, retireRecovery } from './traffic-contact.mjs';
import { createTrams } from './trams.js';
import { createSaariTraffic } from './saari-traffic.js';
import { createDogWalkers } from './dog-walkers.js';
import { createParkedCars } from './parked-cars.js';
import { mallInteraction } from './saari-mall.js';
import { schoolInteraction } from './school.js';
import { SUBJECTS, drawHomework } from './homework-questions.mjs';
import { dailySubjects, normalizeHomework, homeworkClock, advanceHomework, homeworkLocked, homeworkProgress, beginHomework, answerHomework } from './homework-state.mjs';
import { saariLabelSize } from './poi-label.mjs';
import { createFlora } from './flora.js';
import { createGrass } from './grass.js';
import { splitIntoTiles } from './tiles.js';
import { DETAIL, LEVELS, defaultLevel, lowerLevel, createFrameWatch } from './detail.mjs';
import { createSky, skyState } from './sky.mjs';
import { drawHeadingArrow } from './map-arrow.mjs';
import { createHorse, createWalker, GAIT_NAME, BREEDS, FACE_NAMES, SOCK_NAMES, BODY_NAMES, PAT_NAMES, MANES, MANE_NAMES, DEFAULT_LOOK, decodeLook, encodeLook, randomLook } from './lumi.js';
import { RIDER_CATALOG, ownsRiderOption, normalizeWardrobe, buyRiderOption } from './rider.mjs';
import { createHomestead, DISHES } from './homestead.js';
import { makeStable, makeKiosk, makeLabel, makeHorseshoe, makeBeacon, makeFlag } from './models.js';
import { CHAINS, chainOf, drawPlaque, markerWidth } from './groceries.mjs';
import { PISARA, buildPisara } from './pisara.js';
import { GROCERY_SITES } from './grocery-sites.mjs';
import { placeStorefront, placeMallSigns } from './storefronts.js';
import { planWestServices, parkCareLocations, parkCareSpot } from './west-services.mjs';
import { makeParkCareStop, makeServiceSign } from './landmark-models.js';
import { kioskWaterOption, parkCareOptions } from './kiosk-care.mjs';
import { createCourses, fmtTime } from './courses.js';
import { createBmxParks } from './bmx-parks.mjs';
import { stepLimit, trackedGroundPose, ridingSupport } from './hoof-ground.mjs';
import { TACK_CATALOG, PET_TYPES, PETS, COLLARS, petProduct, normalizeEquipment, ownsTack, ownsCollar, selectTack, buyTack, petCost, buyPet, choosePetAtHome, buyCollar, selectCollar, collarOf, coatOf, selectPetCoat, followPet } from './pet-state.mjs';
import { createPetModel, petCoatChoices } from './pet-models.mjs';
import { fitCarriedPet } from './pet-carrier-fit.mjs';
import { createGameAudio, soundSettings, hoofContacts, seaDistance } from './game-audio.mjs';
import { regions, district, localScale, regionLoader, approachLoader, buildingBatches } from './regions.mjs';
import { chooseRegions, readBase, readPack, shadeMap } from './region-ui.js';
import { VERSION } from './version.js';
import { slideStep } from './collision.mjs';
import { energyAfterMovement } from './stamina.mjs';
import { createReins } from './horse-reins.mjs';
import { leadStep, LEAD_BREAK } from './leading.mjs';
import { footSignal, readFootSignal, seatSignal } from './foot-signal.mjs';
import { outfitSender, outfitReceiver, outfitSignal, readOutfitSignal } from './outfit-signal.mjs';
import { homeSender, homeReceiver, homeSignal, readHomeSignal, normalizeHomeSharing } from './home-signal.mjs';
import { UNLOCKS, XP, DAILY_CAP, normalizeXp, addXp, addMetres, levelProgress, levelOf, titleOf, ownGear, speedReach, energyThrift, turnBoost } from './experience.mjs';
import { recordRows, recordSender, readRecordSignal, noteFriendRecord, keepFriends, normalizeFriendRecords, newsSignal, readNewsSignal, newsOf, newsText, normalizeFeed, receiveNews, pruneFeed, toMs } from './records.mjs';
import { storeOf, activeFor, posterOf, dealText, today as finDay } from './campaigns.mjs';
import { rangeOf, offerOf, offerPoster, giveText, normalizePair, pairChain, pairSignal, readPairSignal, weekOf, PAIR_VALUE } from './shop-range.mjs';
import { normalizeNews, addNews, noticePlaces } from './town-news.mjs';
import { createPosters } from './posters.js';
import { merchantUrl, merchantCall, loadCampaigns, demoCampaigns } from './merchant-api.mjs';
import { gearSignal, readGearSignal } from './gear-signal.mjs';
import { stickSteer, walkTurn, rideTurn, turnDamper, DAMPING } from './steering.mjs';
import { guardPress } from './press-guard.mjs';
import { traitsOf, gaitSpeeds, gaitAt, topKmh, foodAfter, mealPercent, raceTarget, traitRows } from './breed-traits.mjs';
import { SWIM_SPEED, WATER_Y, swimY, sinkStep, makeWake } from './swimming.mjs';
import { createSplashes, hoofSplashes } from './splash.js';
import { SWIM_DEPTH } from './shallows.mjs';
import { heldHeight } from './shore-rally.mjs';
import { bindTouchLayout, normalizeSteeringSide } from './touch-controls.mjs';
import { fullscreenState, fullscreenControl, toggleFullscreen } from './fullscreen.mjs';
import { nextSpeed, syncSpeedButton } from './speed-button.mjs';
import { vehicleFromLook, vehicleLook, selectedLook, mountChoice, VEHICLES, VEHICLE_SPEED_LABELS, VEHICLE_SPEED_ICONS } from './vehicle-mode.mjs';
import { createVehicleMount } from './vehicle-mount.js';
import { makeZooVisit, buyZooTicket, ZOO_TICKET_PRICE } from './zoo-visit.mjs';

import { createZoo } from './zoo.js';
let zooVisit = null, animals = null, zooIntro = false;
import { BOTS, planLcTalli, buildLcTalli, botHorse } from './lctalli.js';
import { QUESTS, findQuest, raceQuest, questStage, normalizeQuests, followQuest, pickUpQuestItem, deliverQuestItem, recordQuestRace } from './quests.mjs';
import { placeQuestItems, questBearing, makeQuestPickup, makeQuestCharm } from './quest-world.js';
import { createBoard, normalizeQueue, queueResult, RECORD_PRIZE, BOARD_COURSES } from './leaderboard.mjs';
import { api, syncEnabled, liveServer, syncInterval, serverBuiltIn, connectServer, setApiUrl, newIdentity, randomAlias, isAlias, ADJ, ANI, PRESETS } from './sync.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const params = new URLSearchParams(location.search);
// One model factory is used everywhere; vehicles are encoded in the existing look field.
const ownMount = options => {
  const id = vehicleFromLook(options.look);
  return id ? createVehicleMount(id, { ...options, look: DEFAULT_LOOK }) : createHorse(options);
};

// ---------- Paikallinen tallennus ja valinnainen pelitili ----------
const SAVE_KEY = 'laajasalon-ratsut-v1';
const COATS = ['#a8582a', '#8b5a2b', '#3b2a22', '#1d1b1b', '#d8d0c0', '#b9783a', '#6f6a66', '#e6c27a'];
let S = {
  started: false, name: 'Salama', coat: COATS[0], look: DEFAULT_LOOK, coins: 12,
  stats: { food: 80, water: 80, clean: 70, energy: 100, mood: 70 },
  home: null, bonds: {}, shoes: [], dist: 0, alwaysDay: false,
  found: [], best: {}, shadows: null, detail: null, autoDetail: null, steeringSide: 'left', autoGallop: false, share: true, meet: {}, invite: null, msg: null, alias: null, id: null, secret: null,
};
try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* uusi peli */ }
let homeClearTicks = normalizeHomeSharing(S) ? 32 : 0; // Vanhat osoitteeseen perustuvat jaot suljetaan kerran.
retireRecovery(S); // Vanhassa tallennuksessa ollut kolari ei enää lukitse hevosta.
let accounts, staleTab = false;
addEventListener('storage', e => {
  if (e.key !== SAVE_KEY) return;
  const next = JSON.parse(e.newValue || '{}');
  if (next.id !== S.id || next.cloud?.device !== S.cloud?.device) {
    staleTab = true;
    location.reload();
  }
});
const save = () => {
  if (staleTab || accounts?.leaving()) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* ei haittaa */ }
};
const wardrobe = normalizeWardrobe(S.rider, S.riderOwned);
S.rider = wardrobe.look;
S.riderOwned = wardrobe.owned;
S.quests = normalizeQuests(S.quests);
S.raceQueue = normalizeQueue(S.raceQueue);
S.friendRecords = normalizeFriendRecords(S.friendRecords);
S.raceFeed = normalizeFeed(S.raceFeed);
S.townNews = normalizeNews(S.townNews); S.pair = normalizePair(S.pair);
S.realAds = S.realAds === true; S.coupons = Array.isArray(S.coupons) ? S.coupons.filter((c) => typeof c?.code === 'string' && c.to >= finDay()).slice(0, 20) : [];
S.homework = normalizeHomework(S.homework);
Object.assign(S,normalizeEquipment(S.tack,S.pets));
S.xp = normalizeXp(S.xp, S);
S.gear = ownGear(S.gear, levelOf(S.xp));
if (!Number.isInteger(S.look)) S.look = DEFAULT_LOOK;
if (!vehicleFromLook(S.look)) S.horseLook = S.look;
if (!Number.isInteger(S.horseLook) || vehicleFromLook(S.horseLook)) S.horseLook = DEFAULT_LOOK;
S.look = selectedLook(S.look, S.horseLook, location.search);
// Old direct links still work, but must not override later in-game selections on reload.
if (params.has('ajoneuvo')) {
  params.delete('ajoneuvo');
  history.replaceState(history.state, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
}
let rideVehicle = vehicleFromLook(S.look);
if (rideVehicle) document.documentElement.dataset.rideVehicle = rideVehicle;
if (!S.best || typeof S.best !== 'object') S.best = {};
S.steeringSide = normalizeSteeringSide(S.steeringSide);
if (!S.id) Object.assign(S, newIdentity());
if (!isAlias(S.alias)) S.alias = randomAlias(); // vanhat numeroidut aliakset uusitaan
if (S.aliasSet === undefined) S.aliasSet = !!S.started; // jo pelanneet pitävät aliaksensa, uudet valitsevat sen
const firstInvite=readInvite(location.hash);
let parentAccountEntry=accountEntry(location.search, !!firstInvite);
function consumeAccountEntry(){
  parentAccountEntry=false;
  if(params.has('tili')) history.replaceState(history.state,'',withoutAccountEntry(location.href));
}
if(firstInvite){receiveInvite(S,firstInvite);history.replaceState(history.state,'',location.pathname+location.search);}
save();
S.sound = soundSettings(S.sound);
const gameAudio = createGameAudio();
gameAudio.setSettings(S.sound);
gameAudio.setVisible(!document.hidden);
const unlockAudio = () => { if (started) void gameAudio.unlock(); };
addEventListener('pointerup', unlockAudio, true);
addEventListener('keydown', unlockAudio, true);
document.addEventListener('visibilitychange', () => gameAudio.setVisible(!document.hidden && !document.getElementById('videoGuide')?.open));
const isTouch = matchMedia('(pointer: coarse)').matches;
const esc = (t) => String(t).replace(/[<>&"]/g, '');

// ---------- Renderöinti ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
// Tarkkuus: S.detail = käyttäjän valinta, null = automaattinen (autoDetail muistaa kevennetyn tason)
if (!LEVELS.includes(S.detail)) S.detail = null;
if (!LEVELS.includes(S.autoDetail)) S.autoDetail = null;
const detailLevel = () => S.detail || S.autoDetail || defaultLevel(isTouch);
const detail = () => DETAIL[detailLevel()];
let flora = null, grass = null, tiles = null, trams = null, saariTraffic = null, dogWalkers = null, parkedCars = null;
renderer.setPixelRatio(Math.min(devicePixelRatio, detail().pixels));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if (S.shadows === null) S.shadows = !isTouch; // varjot oletuksena vain tietokoneella
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 1, 3500);
const hemi = new THREE.HemisphereLight('#cfe8ff', '#6b7d5a', 1);
const sun = new THREE.DirectionalLight('#fff4dd', 1);
sun.position.set(0.5, 0.9, 0.35);
scene.add(hemi, sun);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

// Taivas: yhteinen pilvikerros, aurinko sekä kuun hohde kaikilla kartta-alueilla.
const sky = createSky(scene);
scene.add(sun.target);

const SKY = {
  nightH: new THREE.Color('#162441'), nightT: new THREE.Color('#050a16'),
  dayH: new THREE.Color('#cfe6f2'), dayT: new THREE.Color('#4f90cf'),
  duskH: new THREE.Color('#f0a878'), duskT: new THREE.Color('#5b6fa6'),
};
const lightDir = new THREE.Vector3(0.5, 0.8, 0.3);
let waterDaylight = 1;
function updateLighting() {
  const st = skyState(new Date(), S.alwaysDay);
  const { elDeg, daylight: d, dusk } = st;
  waterDaylight = d;
  const horizon = SKY.nightH.clone().lerp(SKY.dayH, d).lerp(SKY.duskH, dusk * 0.6);
  const top = SKY.nightT.clone().lerp(SKY.dayT, d).lerp(SKY.duskT, dusk * 0.3);
  sky.update(st, horizon, top);
  scene.background = horizon;
  scene.fog = new THREE.Fog(horizon, ...detail().fog);
  // At night the existing cool light and water glints follow the visible moon.
  lightDir.fromArray(st.sunLight); lightDir.y = Math.max(lightDir.y, 0.3);
  lightDir.lerp(new THREE.Vector3().fromArray(st.moon), st.moonVisibility).normalize();
  hemi.intensity = 0.8 + 0.5 * d;
  hemi.color.set('#9fb6e8').lerp(new THREE.Color('#d8ecff'), d);
  sun.color.set('#9bb4ff').lerp(new THREE.Color('#fff1d6'), d).lerp(new THREE.Color('#ffc58a'), dusk * 0.5);
  sun.intensity = 0.25 + 1.0 * d;
  const t = new Date().toLocaleTimeString('fi-FI', { timeZone: 'Europe/Helsinki', hour: '2-digit', minute: '2-digit' });
  $('#clock').textContent = S.alwaysDay ? 'Valo: aina päivä' : `Helsingin aika ${t} · aurinko ${Math.round(elDeg)}°`;
}
function applyDetail() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, detail().pixels)); resize();
  updateLighting();
  flora?.setDetail(detail()); grass?.setDetail(detail());
}
const slowFrames = createFrameWatch();
function watchSpeed(dt) {
  if (S.detail || detailLevel() === LEVELS[0] || !slowFrames(dt)) return;
  S.autoDetail = lowerLevel(detailLevel());
  applyDetail(); save();
  toast(`Kuva kevennettiin, jotta peli pysyy sujuvana (${detail().title.toLowerCase()})`);
}
function applyShadows() {
  renderer.shadowMap.enabled = !!S.shadows;
  sun.castShadow = !!S.shadows;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -150; cam.right = 150; cam.top = 150; cam.bottom = -150; cam.near = 20; cam.far = 600;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.35;
  cam.updateProjectionMatrix();
  scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
}

// ---------- Käyttöliittymä ----------
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
}
const modal = $('#modal'), card = $('#card');
let menuBuild = null, menuLive = false;
const menuPress = guardPress(modal);
function openMenu(build, opts = {}) { if (!menuBuild) menuPress.reset(); menuBuild = build; menuLive = !!opts.live; homeworkView=!!opts.homework; renderMenu(); modal.classList.add('open'); }
function closeMenu() {
  menuBuild = null;
  menuLive = false;
  homeworkView=false;
  if (card.contains(document.activeElement)) document.activeElement.blur();
  modal.classList.remove('open');
  for (const k in keys) keys[k] = false;
}
function renderMenu() {
  if (!menuBuild) return;
  const m = menuBuild();
  card.innerHTML = '';
  const header = document.createElement('div'); header.className = 'card-head';
  const h = document.createElement('h2'); h.textContent = m.title; header.append(h);
  if (m.closable !== false) {
    const close = document.createElement('button'); close.type = 'button'; close.className = 'card-x';
    close.setAttribute('aria-label', 'Sulje valikko'); close.textContent = '×';
    close.onclick = closeMenu; header.append(close);
  }
  card.append(header);
  if (m.sub) { const p = document.createElement('p'); p.className = 'sub'; p.textContent = m.sub; card.append(p); }
  if (m.node) card.append(m.node);
  for (const it of m.items || []) {
    const b = document.createElement('button');
    b.className = 'item'; b.disabled = !!it.disabled;
    const l = document.createElement('span');
    l.textContent = it.label;
    if (it.note) { const s = document.createElement('small'); s.textContent = it.note; l.append(s); }
    b.append(l);
    if (it.cost) { const c = document.createElement('span'); c.className = 'cost'; c.textContent = `🪙 ${it.cost}`; b.append(c); }
    b.onclick = () => { it.run(); if (menuBuild) renderMenu(); };
    card.append(b);
  }
}
modal.addEventListener('pointerdown', (e) => { if (e.target === modal && menuBuild && menuBuild().closable !== false) closeMenu(); });

const statEls = {};
document.querySelectorAll('.stat').forEach((el) => { statEls[el.dataset.k] = el; });
function refreshHud() {
  if (foot) $('#hGait').textContent = foot.calling ? 'Hevonen tulee luoksesi' : foot.leading ? 'Taluttaa' : 'Jalan';
  else $('#hGait').textContent = Math.abs(player.v) < 0.4 ? (player.swim ? 'Kelluu' : 'Seisoo') : player.swim ? 'Ui' : `${rideVehicle ? VEHICLE_SPEED_LABELS[['walk','trot','canter','gallop'].indexOf(gaitAt(player.v, traits()))] : GAIT_NAME[gaitAt(player.v, traits())]} · ${Math.round(Math.abs(player.v) * 3.6)} km/h`;
  $('#hName').textContent = S.name;
  $('#hCoins').textContent = Math.floor(S.coins);
  refreshLevel();
  for (const k in statEls) {
    const v = clamp(S.stats[k], 0, 100);
    statEls[k].querySelector('i').style.width = v + '%';
    statEls[k].classList.toggle('low', v < 20);
  }
}
const traits = () => traitsOf(mountChoice(S.look, decodeLook(S.look).breed)); // valitun kulkupelin ominaisuudet
const feed = (pct) => addStat('food', mealPercent(pct, traits()));
const addStat = (k, v) => {
  if (v > 0 && S.stats[k] < 90 && ['food', 'water', 'clean'].includes(k)) gainXp(XP.care, 'care');   // hoito kartuttaa, kun sille on tarve
  S.stats[k] = clamp(S.stats[k] + v, 0, 100);
};

// ---------- Kokemus ----------
const level = () => levelOf(S.xp);
const gearOf = () => ownGear(S.gear, level());
const today = () => homeworkClock().day;
function gainXp(amount, kind = null) { showLevelUp(addXp(S.xp, amount, today(), kind)); }
function showLevelUp(res) {
  if (!res?.level) return;
  S.newGear = true; save(); refreshRaceTargets(); refreshLevel();
  const text = `⭐ Taso ${res.level}: ${titleOf(res.level)}! Sait: ${res.unlocked.map((u) => u.label.toLowerCase()).join(' ja ')}. Ota käyttöön ⭐-napista.`;
  setTimeout(() => toast(text), 2600);                   // vasta palkinnon oman ilmoituksen jälkeen
}
function refreshLevel() {
  const el = $('#levelHud'), p = levelProgress(S.xp);
  el.hidden = !started;
  el.classList.toggle('new', !!S.newGear);
  el.querySelector('span').textContent = `⭐ Taso ${p.level}${S.newGear ? ' · uutta!' : ''}`;
  el.querySelector('i').style.width = Math.round(p.share * 100) + '%';
}
function levelMenu() {
  S.newGear = false; save(); refreshLevel();
  let side = false;
  const node = document.createElement('div'); node.className = 'rider-panel';
  const cv = document.createElement('canvas'); cv.className = 'hprev'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Ratsastaja ja hevonen varusteissaan');
  const turn = document.createElement('div'); turn.className = 'chips';
  const flip = document.createElement('button'); flip.type = 'button'; flip.textContent = '🔍 Lähikuva / koko hevonen'; flip.onclick = () => { side = !side; draw(); }; turn.append(flip);
  const draw = () => renderPreview(cv, S.coat, S.look, S.rider, side ? 'gear' : 'whole', {mountFactory:ownMount});
  const info = document.createElement('details'), how = document.createElement('p'); how.className = 'note';
  info.innerHTML = '<summary>Mistä kokemusta saa ja mitä se tekee?</summary>'; info.append(how);
  node.append(cv, turn, info);
  draw();
  openMenu(() => {
    const p = levelProgress(S.xp), mine = gearOf(), left = (k) => Math.max(0, DAILY_CAP[k] - (S.xp.day === today() ? S.xp.used[k] || 0 : 0));
    how.innerHTML = `<b>Kokemusta saa:</b> läksyt ${XP.answer}/oikea vastaus ja ${XP.subject}/aine · tehtävä ${XP.quest} · uusi paikka ${XP.place} · kultakenkä ${XP.shoe} · läpäisty kisa ${XP.race} · oma ennätys ${XP.record} · hoito ${XP.care} · 100 m ratsastusta ${XP.ride} · kaverin tapaaminen ${XP.friend}.<br>Tänään vielä saatavilla: kisoista ${left('race')}, hoidosta ${left('care')}, ratsastuksesta ${left('ride')} ja kavereista ${left('friend')}. Muilla ei ole päivärajaa.<br><b>Taito:</b> kiitolaukka ${Math.round(speedReach(p.level) * 100)} % rodun huipusta, energiaa kuluu ${Math.round((1 - energyThrift(p.level)) * 100)} % vähemmän, kääntyy ${Math.round((turnBoost(p.level) - 1) * 100)} % herkemmin.`;
    return {
      title: `⭐ Taso ${p.level} · ${titleOf(p.level)}`,
      sub: p.next ? `${p.total} kokemusta · seuraavaan tasoon ${p.next - p.total}` : `${p.total} kokemusta · korkein taso saavutettu!`,
      node,
      items: [...UNLOCKS.map((u) => {
        const open = p.level >= u.level, on = mine[u.slot] === u.value;
        return { label: `${open ? u.icon : '🔒'} ${u.label}${on ? ' ✓' : ''}`, note: !open ? `Avautuu tasolla ${u.level}` : on ? 'Käytössä · riisu napauttamalla' : 'Ota käyttöön', disabled: !open,
          run: () => { S.gear = { ...mine, [u.slot]: on ? 'none' : u.value }; if (started) rebuildHorse(); save(); side = ['outer', 'gloves', 'whip'].includes(u.slot); draw(); } };
      }), { label: '← Pelivalikko', run: openMainMenu }],
    };
  });
}
function refreshRaceTargets() {
  for (const c of courses?.list || []) c.target = raceTarget(raceQuest(c.id), c, traits(), speedReach(level()));
}
function pay(cost) {
  if (!homeworkGuard()) return false;
  if (S.coins < cost) { toast('Ei tarpeeksi kolikoita 🪙'); return false; }
  S.coins -= cost; return true;
}

// ---------- Näppäimet ----------
const keys = {};
let jumpReq = -1e9;
// Nappien kuvakkeet: assets/ikonit.webp (tools/ikonit.mjs). Järjestys: 0–3 askellajit, 4 hyppy
const ICON = { up: 5, down: 6, near: 7, lead: 8, release: 9, call: 10 };
function setIcon(button, index, label) {
  if (['tMount','mmUp','mmLead'].includes(button.id)) {
    const icon = button.querySelector('.ic');
    if (icon && rideVehicle) icon.dataset.rideIcon = ({5:'↑',6:'↓',7:VEHICLES[rideVehicle].icon,8:'⇄',9:'↔',10:'↶'})[index] || VEHICLES[rideVehicle].icon;
    else if (icon) delete icon.dataset.rideIcon;
  }
  if (button.getAttribute('aria-label') === label) return;
  button.setAttribute('aria-label', label);
  button.querySelector('.ic').style.setProperty('--i', index);
}
let gaitSel = 1; // 0 kävely, 1 ravi, 2 laukka, 3 kiitolaukka
function refreshSpeedButton() {
  const button = $('#tGallop'), state = syncSpeedButton(button, gaitSel, foot ? foot.fast : null);
  const icon = button.querySelector('.ic');
  if (!rideVehicle || foot) { delete icon.dataset.rideIcon; return state; }
  const label = VEHICLE_SPEED_LABELS[gaitSel];
  icon.dataset.rideIcon = VEHICLE_SPEED_ICONS[gaitSel];
  button.setAttribute('aria-label', 'Vauhti: ' + label);
  button.querySelector('.speed-name').textContent = label;
  return {...state,label};
}
function cycleGait() {
  const next = nextSpeed(gaitSel, foot ? foot.fast : null);
  gaitSel = next.gait;
  if (foot) foot.fast = next.fast;
  toast('Vauhti: ' + refreshSpeedButton().label);
}
// Autolaukka: kisassa hevonen laukkaa itse. Oletuksena pois; valinta asetuksissa ja radan valikossa.
function toggleAuto(tell = true) {
  S.autoGallop = !S.autoGallop; save();
  if (tell) toast(S.autoGallop ? 'Autolaukka päällä: hevonen laukkaa kisassa itse' : 'Autolaukka pois: ratsasta itse');
}
const autoItem = () => ({ label: `🐎 Autolaukka kisoissa: ${S.autoGallop ? 'päällä' : 'pois'}`, note: S.autoGallop ? 'Hevonen laukkaa itse, sinä ohjaat ja hyppäät' : 'Ratsastat itse ja säädät vauhdin', run: () => toggleAuto(false) });
let camDrag = false, camOffYaw = 0, camPitch = 0.38, camDist = 9;
addEventListener('keydown', (e) => {
  if (document.getElementById('videoGuide')?.open) return;
  if (loadingArea || !started && !$('#regions').hidden) return;
  if (e.code === 'Escape') { if (menuBuild && menuBuild().closable !== false) closeMenu(); else if (!menuBuild && big.open) closeBigMap(); return; }
  if (menuBuild || e.target.matches?.('input, select, textarea')) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (!started) return;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyR' && !e.repeat) toggleMount();
  if (!$('#mountMenu').hidden && e.code === 'Digit1') mountFromGround();
  else if (!$('#mountMenu').hidden && e.code === 'Digit2') toggleLead();
  if (e.code === 'Space') jumpReq = performance.now();
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) cycleGait();
  if (e.code === 'KeyG' && !e.repeat && courses?.racing) toggleAuto();
  if (e.code === 'KeyH') { if (S.home) openSettings(); else chooseHomeMap(); }
  if (e.code === 'KeyT' || e.code === 'Tab') openMainMenu();
  if (e.code === 'KeyQ') questMenu();
  if (e.code === 'KeyF') friendsMenu();
  if (e.code === 'KeyC') chatMenu();
  if (e.code === 'KeyM') { if (big.open) closeBigMap(); else openBigMap(); }
  if (e.key === '+') zoomTo(camDist * 0.85);
  if (e.key === '-') zoomTo(camDist / 0.85);
  if (e.code === 'KeyL') { S.alwaysDay = !S.alwaysDay; updateLighting(); save(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
let lastPX = 0, lastPY = 0;
const ZOOM = [4, 26];                        // m, kameran etäisyys
const zoomTo = (d) => { camDist = clamp(d, ...ZOOM); };
const fingers = new Map();                   // sormet pelinäkymällä: yksi kääntää, kaksi nipistää zoomin
const spread = () => { const [a, b] = [...fingers.values()]; return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };
canvas.addEventListener('pointerdown', (e) => {
  if (fingers.size < 2) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  camDrag = true; lastPX = e.clientX; lastPY = e.clientY; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!camDrag || !f) return;
  if (fingers.size === 2) {
    const before = spread(); f.x = e.clientX; f.y = e.clientY;
    zoomTo(camDist * before / spread());
    return;
  }
  camOffYaw -= (e.clientX - lastPX) * 0.006;
  camPitch = clamp(camPitch + (e.clientY - lastPY) * 0.004, 0.08, 1.2);
  lastPX = f.x = e.clientX; lastPY = f.y = e.clientY;
});
const liftFinger = (e) => {
  fingers.delete(e.pointerId);
  camDrag = fingers.size > 0;
  for (const f of fingers.values()) { lastPX = f.x; lastPY = f.y; }   // jäljelle jäänyt sormi jatkaa kääntämistä ilman hyppäystä
};
canvas.addEventListener('pointerup', liftFinger);
canvas.addEventListener('pointercancel', liftFinger);
canvas.addEventListener('wheel', (e) => { zoomTo(camDist + e.deltaY * 0.01); e.preventDefault(); }, { passive: false });

// Kosketusohjaus
const touch = { x: 0, y: 0, gallop: false };
const touchLayout = bindTouchLayout($('#touch'), touch, S.steeringSide);
{
  $('#tGallop').addEventListener('pointerdown', () => cycleGait());
  $('#tJump').addEventListener('pointerdown', () => { jumpReq = performance.now(); });
  $('#tAct').addEventListener('pointerdown', () => interact());
  $('#tMount').addEventListener('pointerdown', () => toggleMount());
  $('#mmUp').addEventListener('click', () => mountFromGround());
  $('#mmLead').addEventListener('click', () => toggleLead());
  $('#tMenu').addEventListener('pointerdown', () => openMainMenu());
}

// ---------- Pelitila ----------
let started = false, world = null, data = null;
const player = { x: 0, n: 0, h: Math.PI, v: 0, dist: 0, y: 0, vy: 0 };
let horse = null;
const pois = [];            // { type, name, x, n, r, group, label }
const shoes = [];           // { id, x, n, group }
let friends = [];           // paikalla olevat kaverit
let followUntil = 0, lastFriendSpawn = -99;
const miniZoom = 1;
let nearest = null;
let homestead = null;         // oma koti ja kotitalli (homestead.js)
let courses = null;
let bmxParks = [];
let lc = null;                // LC - Talli (botit, kentät, talli)
let questSpots = new Map(), questPickup = null, questCharm = null;

const gh = (x, n) => (world ? world.heightAt(x, n) : 0);           // maanpinnan korkeus
const toWorld = (obj, x, n, h = 0, y = 0) => { obj.position.set(x, 0.05 + y + gh(x, n), -n); obj.rotation.y = h; };
const rand = (a, b) => a + Math.random() * (b - a);

const LM = {
  school: { name: 'Koulu', emoji: '🏫', color: '#e5a13a' },
  church: { name: 'Kirkko', emoji: '⛪', color: '#b89be0' },
  mall: { name: 'Kauppakeskus', emoji: '🛍️', color: '#4aa3df' },
  beach: { name: 'Uimaranta', emoji: '🏖️', color: '#f2d16b' },
  marina: { name: 'Venesatama', emoji: '⛵', color: '#2f9d9d' },
  library: { name: 'Kirjasto', emoji: '📚', color: '#9bd17a' },
};
const FOOD = { pizza: ['🍕', 'Pizzeria', '#e0793a'], cafe: ['☕', 'Kahvila', '#a97c50'], ice_cream: ['🍦', 'Jäätelökioski', '#f08fb0'], fast_food: ['🍔', 'Pikaruoka', '#d9534f'], restaurant: ['🍽️', 'Ravintola', '#c0475a'], supermarket: ['🛒', 'Kauppa', '#4aa36a'], convenience: ['🛒', 'Kauppa', '#4aa36a'], kiosk: ['🍦', 'Kioski', '#f2c14e'] };

function addPoi(type, name, x, n, group, extra = {}) {
  toWorld(group, x, n, extra.h ?? 0);
  scene.add(group);
  const emoji = extra.emoji || (type === 'stable' || type === 'homestable' ? '🐴' : type === 'home' ? '🏠' : '🍦');
  const label = makeLabel(emoji + ' ' + name);
  const labelY = extra.mall ? extra.mall.floor + 7.8 : gh(x, n) + (type === 'home' ? 12 : extra.cat === 'dog_park' ? 5 : type === 'landmark' ? 33 : 9);
  label.position.set(x, labelY, -n);
  if (extra.shop) label.scale.set(7.5, 7.5 * 112 / 512, 1);
  scene.add(label);
  const p = { type, name, x, n, r: extra.r ?? 13, group, label, emoji, color: extra.color, key: extra.key || `${type}|${name}`, cat: extra.cat, shop: extra.shop === true, mallId: extra.mall?.id || null, schoolId: extra.school?.id || null };
  pois.push(p);
  return p;
}
function facing(x, n, tx, tn) { return Math.atan2(tx - x, -(tn - n)); }

let pisara = null;
let groceries = [];                                       // kaikki ruokakaupat, myös kauppakeskuksissa olevat
function placePois() {
  const spots = (arr, min) => {
    const out = [];
    for (const s of arr) {
      if (out.some((o) => Math.hypot(o.x - s.x, o.n - s.n) < min)) continue;
      const f = world.findFree(s.x, s.n, 120, 5);
      if (f) out.push({ ...f, name: s.name, kind: s.kind, cat: s.cat, key: `${s.tag || 'x'}|${s.name}|${Math.round(s.x / 25)},${Math.round(s.n / 25)}` });
    }
    return out;
  };
  const defSpot = (name, la, lo, clear, tag) => {
    const p = project(la, lo);
    const f = world.findFree(p.x, p.n, 500, clear);
    return f ? { ...f, name, key: `${tag}|${name}|${Math.round(p.x / 25)},${Math.round(p.n / 25)}` } : null;
  };
  // LC - Talli: pelin koti ja bottien talli (ensimmäinen talli, josta peli alkaa)
  lc = buildLcTalli(scene, world, data, { makeLabel });
  addPoi('stable', 'LC - Talli', lc.yard.x, lc.yard.n, new THREE.Group(), { r: 18, key: 'stable|lc-talli' });

  // Tallit: OpenStreetMapin tallit + omat pelitallit
  const osmStables = spots(data.stables.map((s) => ({ ...s, name: s.name || 'Laajasalon talli', tag: 'stable' })), 150).slice(0, 3);
  const stables = [...osmStables];
  for (const [name, la, lo] of [['Pohjoistalli', 60.1805, 25.0585], ['Keskustalli', 60.1695, 25.0505], ['Rantatalli', 60.1585, 25.0465]]) {
    if (stables.length >= 3) break;
    const f = defSpot(name, la, lo, 8, 'stable');
    if (f && !stables.some((o) => Math.hypot(o.x - f.x, o.n - f.n) < 200)) stables.push(f);
  }
  for (const s of stables) addPoi('stable', s.name, s.x, s.n, makeStable(), { r: 14, key: s.key });

  // Kioskit, kaupat ja pizzeriat (oikeat OSM-paikat ensin)
  const prio = ['kiosk', 'pizza', 'ice_cream', 'convenience', 'fast_food', 'cafe', 'supermarket', 'restaurant'];
  const sorted = [...data.kiosks].filter(k => data.demo || (!chainOf(k.name) && !/pisara stansvik/i.test(k.name || ''))).sort((a, b) => prio.indexOf(a.kind) - prio.indexOf(b.kind));
  const osmKiosks = spots(sorted.map((s) => ({ ...s, name: s.name || (FOOD[s.kind] || FOOD.kiosk)[1], tag: 'kiosk' })), 60).slice(0, 12);
  const kiosks = [...osmKiosks];
  for (const [name, la, lo] of [['Rantakioski', 60.1745, 25.0525], ['Puistokioski', 60.1655, 25.0565], ['Satamakioski', 60.1615, 25.0425]]) {
    if (kiosks.length >= 3) break;
    const f = defSpot(name, la, lo, 6, 'kiosk');
    if (f && !kiosks.some((o) => Math.hypot(o.x - f.x, o.n - f.n) < 80)) kiosks.push({ ...f, kind: 'kiosk' });
  }
  for (const k of kiosks) {
    const [emoji, , color] = FOOD[k.kind] || FOOD.kiosk;
    addPoi('kiosk', k.name, k.x, k.n, makeKiosk(color), { r: 11, emoji, key: k.key });
  }

  if (!data.demo) {
    pisara = buildPisara(scene, world);
    const p = addPoi('kiosk', PISARA.name, pisara.stop.x, pisara.stop.n, new THREE.Group(), { r: 11, emoji: '🍽️', color: PISARA.color, cat: 'restaurant', key: PISARA.key });
    p.restaurant = true;
  }

  // Ruokakaupat: julkisivu oikeaan seinään, ovi kadulle. Kauppakeskusten kaupoista tulee kyltit pääoven päälle.
  groceries = [];
  if (!data.demo) {
    for (const s of GROCERY_SITES) {
      const chain = CHAINS[chainOf(s.name)], mall = s.mall && world.malls.find((m) => m.id === s.mall);
      if (s.mall) { if (mall) groceries.push({ ...s, chain, mall, goto: mall.hitchValid ? mall.hitch : mall.entry }); continue; }
      const [x, n] = s.stop, front = placeStorefront(scene, world, s);
      const poi = addPoi('kiosk', s.name, x, n, new THREE.Group(), { r: 9, emoji: '🛒', color: chain.back, cat: 'grocery', key: s.key });
      poi.label.position.y = front.position.y + 5;
      Object.assign(poi, { chain, front, door: s.door }); groceries.push(poi);
    }
    for (const mall of world.malls) { const names = groceries.filter((g) => g.mall === mall).map((g) => g.name); if (names.length) placeMallSigns(scene, mall, names); }
  }
  // Park labels use real location points; enclosure geometry is rendered by the city fence layer.
  const parks = parkCareLocations(data);
  for (const park of parks) {
    const f = parkCareSpot(park, world, parks, pois);
    if (f) addPoi('landmark', park.name, f.x, f.n, makeParkCareStop(), {
      r: 14, emoji: '🐕', color: '#79c9dd', cat: 'dog_park',
      key: `lm|dog_park|${park.osm[0]}`,
    });
  }

  // The actual ground-floor mall footprints share the same shopping
  // functions. Preserve existing discovery keys and the old demo fallback.
  const landmarks = [...(data.landmarks || [])];
  if (!data.demo && !landmarks.some((l) => /deger/i.test(l.name || ''))) landmarks.push({ cat: 'school', name: 'Degerö lågstadieskola', ...project(60.18681, 25.04394) });
  const saari = landmarks.find(l => l.cat==='mall' && (data.demo || /\bsaari\b/i.test(l.name || '')));
  const placed=new Set();
  for (const l of landmarks) {
    const def = LM[l.cat]; if (!def) continue;
    const landmarkName=(l.name||'').toLocaleLowerCase('fi');
    const mall=l.cat==='mall'?world.malls.find(m=>m.contains(l.x,l.n)||
      m.name.toLocaleLowerCase('fi')===landmarkName||
      landmarkName.includes(m.id.toLocaleLowerCase('fi'))||
      m.plan?.landmarkNames?.some(name=>name.toLocaleLowerCase('fi')===landmarkName)):null;
    const school=l.cat==='school'?(world.schools||[]).filter(m=>m.matches?.(l)||m.name.toLocaleLowerCase('fi')===landmarkName).sort((a,b)=>Math.hypot(a.plan.x-l.x,a.plan.n-l.n)-Math.hypot(b.plan.x-l.x,b.plan.n-l.n))[0]:null;
    if(school&&placed.has(school.id))continue;
    const shop = !!mall || l===saari;
    if(mall&&placed.has(mall.id))continue;
    const f = mall?.hitchValid ? mall.hitch : school?.hitchValid ? school.hitch : world.findFree(l.x,l.n,150,5);
    if (!f) continue;
    addPoi('landmark', mall?.name || school?.name || (l===saari?'Kauppakeskus Saari':l.name||def.name), f.x,f.n, (mall||school)?new THREE.Group():makeBeacon(def.color),{
      r:shop?20:18,emoji:def.emoji,color:def.color,cat:l.cat,shop,mall,school,
      key:`lm|${l.cat}|${l.name||''}|${Math.round(l.x/25)},${Math.round(l.n/25)}`,
    });
    if(mall)placed.add(mall.id);
    else if(school)placed.add(school.id);
    else if(l===saari)placed.add('saari');
  }
  for(const mall of world.malls){
    if(placed.has(mall.id))continue;
    const f=mall.hitchValid?mall.hitch:world.findFree(mall.entry.x,mall.entry.n,75,1.5);if(!f)continue;
    addPoi('landmark',mall.name,f.x,f.n,new THREE.Group(),{
      r:20,emoji:LM.mall.emoji,color:LM.mall.color,cat:'mall',shop:true,mall,key:'lm|mall|'+mall.id,
    });
    placed.add(mall.id);
  }
  if (!placed.has('saari')) {
    const pos = data.demo ? { x: 50, n: -300 } : project(60.1793,25.0514);
    const f=world.findFree(pos.x,pos.n,500,5);
    if(f)addPoi('landmark','Kauppakeskus Saari',f.x,f.n,makeBeacon(LM.mall.color),{
      r:20,emoji:LM.mall.emoji,color:LM.mall.color,cat:'mall',shop:true,key:'lm|mall|saari',
    });
  }
  for(const school of world.schools||[]){
    if(placed.has(school.id)||!school.hitchValid)continue;
    addPoi('landmark',school.name,school.hitch.x,school.hitch.n,new THREE.Group(),{r:18,emoji:LM.school.emoji,color:LM.school.color,cat:'school',school,key:'lm|school|'+school.id});
  }
  // Esteradat ja maastoradat
  courses = createCourses(scene, world, data, { makeLabel, makeFlag, toast, onFinish: courseFinished, extraDefs: lc ? lc.courseDefs : [] });
  for (const c of courses.list) {
    c.target = raceTarget(raceQuest(c.id), c, traits(), speedReach(level()));
    const p = addPoi('course', c.name, c.start.x, c.start.n, c.gate, { emoji: c.emoji, color: c.color, r: 11, h: c.start.h, key: 'course|' + c.id });
    p.course = c;
  }
  // The western map has its own uncapped, sparse selection of actual service
  // locations; legacy kiosk slots, quest anchors and saved keys remain unchanged.
  for (const p of planWestServices(data, world, pois)) {
    if (chainOf(p.name)) continue;                       // ruokakaupoilla on jo oma julkisivu
    if (p.type === 'stable') {
      const model = makeStable({wall:'#9f5240', roof:'#43555a'}); model.scale.setScalar(.72);
      addPoi('stable', p.name, p.x, p.n, model, { r: 14, key:p.key, cat:'game_stable' });
      continue;
    }
    const [emoji,,color] = FOOD[p.kind] || FOOD.kiosk;
    addPoi('kiosk', p.name, p.x, p.n, makeServiceSign(color), { r: 11, emoji, color, cat: 'west_service', key: p.key });
  }
  // BMX is free practice, independent of the existing horse races and quests.
  const raceAvoid = courses.list.flatMap(c => coursePath(c).map(p=>({...p,r:5})));
  bmxParks = createBmxParks(scene, world, data, [...pois,...raceAvoid]);
  for (const park of bmxParks) {
    const poi = addPoi('bmx', park.name, park.entry.x, park.entry.n, new THREE.Group(),
      { r: 12, emoji: '🚲', color: park.color, key: 'bmx|' + park.id });
    poi.park = park;
  }
  if (data.demo) toast('Demoalue: oikeaa karttaa ei saatu ladattua');
}

const raceTime = (time) => fmtTime(time) + ',' + String(Math.floor((time % 1) * 100)).padStart(2, '0');

function startRace(c) {
  if(!homeworkGuard())return;
  closeMenu();
  closeBigMap();
  roofRide=null;
  mountUp();
  Object.assign(player, { ...c.start, v: 0, y: 0, vy: 0 });
  cameraJump = true;
  if (c.kind === 'xc') { gaitSel = 3; refreshSpeedButton(); }
  gallopCharge = 0;
  camOffYaw = 0;
  jumpReq = -1e9;
  courses.start(c);
  if (courses.racing && !S.autoGallop) toast(`${isTouch ? 'Työnnä sauvaa eteen' : 'Pidä W pohjassa'} ja seuraa punaista viivaa!`);
}

function recordPractice(id, total) {
  if (!Number.isFinite(total) || total < 0) return null;
  const old = S.best[id], record = !(old <= total);
  if (record) S.best[id] = total;
  return { record, passed: true, best: S.best[id], reward: 0 };
}
const board = createBoard({
  api, identity: () => ({ id: S.id, secret: S.secret }), queue: S.raceQueue,
  onRecord(course, prize) { S.coins += prize; if (S.quests.best[course]) S.raceNews = { kind: 'course', course, ms: toMs(S.quests.best[course]), t: Date.now() }; save(); refreshHud(); toast(`🏆 Listan ykkösaika: ${courses.list.find((c) => c.id === course)?.name || ''}! +${prize} 🪙`); },
});
// Tulostaulu valikkoon; täyttyy, kun palvelin vastaa
function boardNode(c, sent = null, tip = true) {
  const el = document.createElement('div');
  const draw = (state) => {
    el.replaceChildren();
    const head = document.createElement('p'), b = document.createElement('b'); b.textContent = '🏆 Tulostaulu'; head.append(b); el.append(head);
    const shared = BOARD_COURSES.includes(c.id) && syncEnabled() && !board.outdated ? board.boards[c.id] : null;
    const rows = recordRows({ course: c.id, alias: S.alias, best: S.quests.best[c.id], friends: S.friendRecords, rows: shared });
    if (rows.length) {
      const list = document.createElement('ol'); list.className = 'board';
      for (const r of rows) {
        const li = document.createElement('li'), name = document.createElement('span'), t = document.createElement('span');
        li.value = r.place; if (r.me) li.className = 'me';
        name.textContent = (['🥇 ', '🥈 ', '🥉 '][r.place - 1] || '') + r.name + (r.me ? ' (sinä)' : ''); t.textContent = raceTime((r.ms + .5) / 1000);
        li.append(name, t); list.append(li);
      }
      el.append(list);
    }
    const note = document.createElement('p'); note.className = 'note';
    note.textContent = !syncEnabled() ? 'Kaverien ajat näkyvät, kun peli on yhdistetty palvelimeen (T > Kaverit).'
      : shared ? (S.raceQueue[c.id] ? 'Tuloksesi lähetetään, kun yhteys toimii.' : `Kaikkien pelaajien lista. Ykkösajan rikkomisesta saa ${RECORD_PRIZE} 🪙.`)
      : BOARD_COURSES.includes(c.id) && state === 'load' ? 'Haetaan tuloksia…'
      : (rows.length ? '' : 'Ei vielä aikoja. ') + (tip ? 'Listalla olet sinä ja kaverisi. Kaverin aika tulee näkyviin, kun olette yhtä aikaa ratsain ja sijainnin jako on päällä.' : 'Sinä ja kaverisi.');
    el.append(note);
  };
  draw('load');
  if (syncEnabled() && BOARD_COURSES.includes(c.id)) Promise.resolve(sent || board.send(c.id)).then((res) => res || board.load(c.id)).then(() => draw('done'));
  return el;
}
// Kaikkien kisojen ennätykset yhdessä paikassa
function recordsMenu() {
  const node = document.createElement('div'), tip = document.createElement('p'); node.className = 'records'; tip.className = 'note';
  tip.textContent = 'Kaverin ajat tulevat näkyviin, kun olette yhtä aikaa ratsain ja sijainnin jako on päällä.'; node.append(tip);
  if (S.raceFeed.items.length) {
    const part = document.createElement('section'), head = document.createElement('h3'); head.textContent = '📣 Kaverien uutiset'; part.append(head);
    for (const n of S.raceFeed.items) { const p = document.createElement('p'); p.textContent = raceNewsText(n); part.append(p); }
    node.append(part);
  }
  const races = QUESTS.filter((q) => q.kind === 'race').map((q) => courses?.list.find((c) => c.id === q.course)).filter(Boolean);
  for (const c of races) {
    const part = document.createElement('section'), head = document.createElement('h3');
    head.textContent = `${c.emoji} ${c.name}`; part.append(head, boardNode(c, null, false)); node.append(part);
  }
  openMenu(() => ({ title: '🏆 Ennätykset', sub: 'Kisojen parhaat ajat', node,
    items: [{ label: '📒 Aikakisat', run: () => questMenu('race') }, { label: '← Valikkoon', run: openMainMenu }, { label: 'Sulje', run: closeMenu }] }));
}
function courseFinished({ c, time, faults, hits, total, penaltySeconds }) {
  if(!homeworkGuard())return;
  const practice = c.fallback || !raceQuest(c.id);                     // LC - Tallin kentät: ei aikarajaa eikä palkintoa
  const quest = raceQuest(c.id), before = practice ? null : { previous: S.quests.best[c.id], passedBefore: questStage(S.quests, quest.id) === 'done' };
  const result = practice ? recordPractice(c.id, total) : recordQuestRace(S.quests, c.id, total, c.target);
  if (!result) return;
  S.coins += result.reward;
  if (result.passed) addStat('mood', 15);
  if (result.passed && !practice) gainXp(XP.race, 'race');
  if (result.record) gainXp(XP.record, 'race');
  let news = null;
  if (!practice) {
    const others = recordRows({ course: c.id, friends: S.friendRecords, rows: board.boards[c.id] }).filter((r) => !r.me);
    news = newsOf({ course: c.id, seconds: total, record: result.record, passed: result.passed, ...before, othersBest: others[0]?.ms ?? null });
    if (news) S.raceNews = { ...news, t: Date.now() };
  }
  save(); refreshHud();
  const lines = document.createElement('div');
  const cause = c.kind === 'show' ? `Pudotuksia: ${faults}` : `Kolautuksia: ${hits} · ohitettuja: ${faults}`;
  if (BOARD_COURSES.includes(c.id) && c.long && !practice && queueResult(S.raceQueue, c.id, total)) save();
  lines.innerHTML = `<p>Ratsastusaika: ${raceTime(time)}<br>${cause} (+${penaltySeconds.toFixed(0)} s)<br><b>Loppuaika: ${raceTime(total)}</b>${practice ? '' : ` · aikaraja ${fmtTime(c.target)}`}</p><p>${result.record ? '🏆 Uusi oma ennätys' : 'Oma ennätys: ' + raceTime(result.best)}</p><p>${practice ? 'Harjoitusrata: täältä ei saa kolikoita.' : result.reward ? 'Palkinto: +' + result.reward + ' kolikkoa 🪙' : result.passed ? 'Ensimmäisen läpäisyn palkinto on jo saatu.' : 'Yritä uudestaan. Palkinnon saa, kun loppuaika on enintään aikaraja.'}</p>`;
  if (news && syncEnabled() && S.share && net.friends.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = '📣 Kaverisi saavat tiedon tästä.'; lines.append(p); }
  if (!practice) lines.append(boardNode(c));
  openMenu(() => ({
    title: practice ? 'Rata ratsastettu! 🎉' : result.passed ? 'Aikakisa läpäisty! 🎉' : 'Aikaraja ylittyi', sub: c.name, node: lines,
    items: [{ label: 'Uusi yritys', run: () => startRace(c) }, { label: '📒 Tehtäväkirja', run: () => questMenu('race') }, { label: 'Sulje', run: closeMenu }],
  }));
}

function courseMenu(c) {
  const quest = raceQuest(c.id), best = quest ? S.quests.best[c.id] : S.best[c.id];
  const node = document.createElement('div');
  node.innerHTML = `<p>${c.kind === 'show'
    ? 'Esterata: hyppää numeroidut esteet järjestyksessä. Jokainen pudotettu rima lisää aikaan 2 sekuntia.'
    : c.trail ? `Pururatakisa: ${(c.length / 1000).toFixed(2).replace('.', ',')} km. Seuraa punaista viivaa 15 portin kautta maaliin. Ohitettu portti +10 s. ${S.autoGallop ? 'Autolaukka on päällä: hevonen laukkaa itse, sinä ohjaat' : `Ratsasta itse: ${isTouch ? 'työnnä sauvaa eteen' : 'pidä W pohjassa'} ja säädä vauhtia ${isTouch ? 'vauhtinapilla' : 'Shiftillä'}`}.`
    : c.shore ? `Rantaralli: ${(c.length / 1000).toFixed(1).replace('.', ',')} km hiekkarantaa, matalikkoa ja niemen polkuja. ${S.autoGallop ? 'Autolaukka on päällä: hevonen laukkaa itse, sinä ohjaat' : `Ratsasta itse: ${isTouch ? 'työnnä sauvaa eteen' : 'pidä W pohjassa'} ja säädä vauhtia ${isTouch ? 'vauhtinapilla' : 'Shiftillä'}`}. Hyppää ${isTouch ? 'Hyppy-napilla' : 'välilyönnillä'}. Pysy rannan tuntumassa: syvässä vedessä hevonen ui ja vauhti putoaa. Jarruta niemen kärjen käännöksiin vetämällä taakse. Maali on venevajan laiturilla, hyppää sille vedestä. Kolautettu este lisää 3 sekuntia ja ohitettu este tai portti 10 sekuntia.`
    : c.long ? `Maastokisa: ${(c.length / 1000).toFixed(1).replace('.', ',')} km kiitolaukkaa. ${S.autoGallop ? 'Autolaukka on päällä: hevonen laukkaa itse, sinä ohjaat' : `Ratsasta itse: ${isTouch ? 'työnnä sauvaa eteen' : 'pidä W pohjassa'} ja säädä vauhtia ${isTouch ? 'vauhtinapilla' : 'Shiftillä'}`}. Hyppää ${isTouch ? 'Hyppy-napilla' : 'välilyönnillä'}. Seuraa punaista viivaa maaliin. Kolautettu este lisää 3 sekuntia ja ohitettu este tai portti 10 sekuntia.`
    : 'Maastorata: ratsasta 15 numeroidun portin läpi nuolen osoittamaan suuntaan ja ylitä maaliviiva. Ohitetusta portista lisätään 10 sekuntia.'}</p>
    <p>${quest ? `Aikaraja <b>${fmtTime(c.target)}</b> · ${quest.repeat ? 'jokaisesta läpäisystä' : 'ensimmäisestä läpäisystä'} saat ${quest.reward} kolikkoa 🪙` : 'Harjoitusrata: ei aikarajaa eikä palkintoa.'}</p>
    <p>${best != null ? '🏆 Oma ennätys ' + raceTime(best) : 'Ei vielä aikaa'}</p>${c.found ? '' : '<p class="note">Rata on sijoitettu pelimaailmassa alueen lähelle.</p>'}`;
  if (quest) node.append(boardNode(c));
  openMenu(() => ({
    title: c.emoji + ' ' + c.name, sub: quest ? 'Aikakisa' : 'Harjoitusrata', node,
    items: [{ label: quest ? 'Aloita aikakisa' : 'Aloita rata', run: () => startRace(c) },
      ...(c.kind === 'xc' ? [autoItem()] : []),
      ...(courses.active === c ? [{ label: 'Keskeytä nykyinen yritys', run: () => { closeMenu(); courses.cancel('Rata keskeytetty'); } }] : []),
      { label: 'Sulje', run: closeMenu }],
  }));
}

function clearQuestCharm() {
  if (!questCharm) return;
  questCharm.removeFromParent();
  questCharm.traverse((o) => o.geometry?.dispose());
  questCharm.children[0]?.material?.dispose();
  questCharm = null;
}

function applyQuestCharm() {
  clearQuestCharm();
  const q = findQuest(S.quests.equipped);
  if (!q || !horse) return;
  questCharm = makeQuestCharm(q);
  horse.body.add(questCharm);
}

const questStatus = (q) => {
  const stage = questStage(S.quests, q.id);
  if (stage === 'done') return '✓ Valmis';
  if (stage === 'carrying') return 'Toimitus odottaa';
  if (stage === 'hunting') return 'Etsintä kesken';
  return '';
};

function questMenu(filter = 'find') {
  if(!homeworkGuard())return homeworkMenu();
  const tabs = [['find', 'Löydöt'], ['deliver', 'Toimitukset'], ['race', 'Aikakisat'], ['inventory', 'Omat löydöt']];
  const tabsNode = document.createElement('div');
  tabsNode.className = 'chips quest-tabs';
  tabsNode.setAttribute('aria-label', 'Tehtäväkirjan osiot');
  for (const [id, label] of tabs) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.classList.toggle('sel', filter === id);
    b.setAttribute('aria-pressed', String(filter === id));
    b.onclick = () => questMenu(id);
    tabsNode.append(b);
  }
  const done = QUESTS.filter((q) => questStage(S.quests, q.id) === 'done').length;
  const items = filter === 'inventory'
    ? QUESTS.filter((q) => q.kind === 'find' && questStage(S.quests, q.id) === 'done').map((q) => ({
      label: `${q.icon} ${q.item}`, note: S.quests.equipped === q.id ? 'Käytössä · paina ottaaksesi pois' : 'Paina kiinnittääksesi tämän värisen onnenkorun satulaan',
      run: () => { S.quests.equipped = S.quests.equipped === q.id ? null : q.id; applyQuestCharm(); save(); questMenu('inventory'); },
    }))
    : QUESTS.filter((q) => q.kind === filter).map((q) => ({
      label: `${S.quests.active === q.id ? '📌 ' : ''}${q.title}`, note: questStatus(q) || `Palkinto ${q.reward} 🪙`,
      run: () => questDetails(q),
    }));
  if (animals && ['find','deliver'].includes(filter)) items.unshift({
    label: '🐒 Korkeasaaren karkulaiset · '+animals.quest.count+'/15',
    note: animals.quest.carrying ? 'Yksi selässä · vie apinatarhan ovelle' : '100 € jokaisesta palautuksesta',
    run: () => openMenu(() => ({
      title: 'Korkeasaaren karkulaiset',
      sub: animals.quest.count===15 ? 'Kaikki 15 kotona! Ovi on lukittu.' :
        'Apinatarhan ovi jäi lukitsematta! Seuraa saarella minikartan keltaista viivaa. Nosta yksi apina selkään toimintopainikkeella (E) ja palauta se samalla painikkeella tarhan ovelle. Saat 100 € per apina.',
      items: [{label:'Takaisin',run:()=>questMenu(filter)},{label:'Sulje',run:closeMenu}],
    })),
  });
  if (filter === 'inventory' && !items.length) {
    const hint = document.createElement('p');
    hint.textContent = 'Tänne kertyvät löytötehtävistä itselle saadut esineet.';
    tabsNode.append(hint);
  }
  openMenu(() => ({
    title: '📒 Tehtäväkirja', sub: `${done+Number(animals?.quest.count===15)}/${QUESTS.length+Number(!!animals)} valmiina · sinulla on ${Math.floor(S.coins)} 🪙`, node: tabsNode,
    items: [...items, { label: '← Valikkoon', run: openMainMenu }, { label: 'Sulje tehtäväkirja', run: closeMenu }],
  }));
}

function questDetails(q) {
  if(!homeworkGuard())return homeworkMenu();
  if (q.kind === 'race') {
    const c = courses?.list.find((item) => item.id === q.course);
    if (c) return courseMenu(c);
    return openMenu(() => ({
      title: q.title, sub: 'Rata ei ole käytettävissä tällä kartalla.',
      items: [{ label: '← Tehtäväkirjaan', run: () => questMenu('race') }],
    }));
  }
  const spot = questSpots.get(q.id);
  const stage = questStage(S.quests, q.id);
  const node = document.createElement('div');
  const lead = document.createElement('p');
  lead.textContent = stage === 'done' ? (q.deliver ? 'Esine toimitettu.' : 'Esine on nyt kokoelmassasi.') :
    stage === 'carrying' ? `${q.item} on mukana. Vie se perille ja paina E luovuttaaksesi sen.` : q.clue;
  node.append(lead);
  const help = document.createElement('p');
  help.className = 'note';
  if (spot && stage !== 'done') {
    const clue = questBearing(spot.anchor, spot);
    help.textContent = stage === 'carrying' ? `Vastaanottaja: ${spot.recipient?.name || 'ei tällä kartalla'}.` :
      `Etsi paikasta ${spot.anchor.name}. Tarkempi vihje: noin ${clue.distance} m ${clue.direction} karttamerkistä. Nouda esine painamalla E.`;
  }
  node.append(help);
  const items = [];
  if (spot && stage !== 'done') {
    items.push({ label: S.quests.active === q.id ? 'Jatka tehtävää' : 'Seuraa tehtävää', run: () => {
      if(!homeworkGuard())return;
      followQuest(S.quests, q.id); save(); closeMenu();
    } });
    const destination = stage === 'carrying' ? spot.recipient : spot.anchor;
    if (destination) {
      items.push({ label: `🧭 Pikamatka: ${destination.name}`, note: stage === 'carrying' ? 'Vie esine perille' : 'Matka vihjeen maamerkille, ei esineen luo',
        cost: TRAVEL_COST, run: () => { if(!homeworkGuard())return; followQuest(S.quests, q.id); save(); teleport(destination.x, destination.n, destination.name, true); } });
    }
  }
  items.push({ label: '← Tehtäväkirjaan', run: () => questMenu(q.kind) });
  openMenu(() => ({ title: q.title, sub: `${q.icon} ${q.item} · palkinto ${q.reward} 🪙`, node, items }));
}

function questInteraction() {
  if(homeworkDue())return null;
  const q = findQuest(S.quests.active);
  if (!q || courses?.active) return null;
  const spot = questSpots.get(q.id);
  if (!spot) return null;
  const stage = questStage(S.quests, q.id);
  const dist = (p) => Math.hypot(p.x - player.x, p.n - player.n);
  if (stage === 'hunting' && dist(spot) <= 3.8) return { q, pickup: true, label: `Nouda: ${q.item}` };
  if (stage === 'carrying' && spot.recipient && dist(spot.recipient) <= spot.recipient.r) {
    return { q, pickup: false, label: `Toimita: ${q.item} → ${spot.recipient.name}` };
  }
  return null;
}

function doQuestInteraction(action) {
  if(!homeworkGuard())return;
  const { q, pickup } = action;
  const result = pickup ? pickUpQuestItem(S.quests, q.id) : deliverQuestItem(S.quests, q.id, true);
  if (!result) return;
  S.coins += result.reward;
  if (questStage(S.quests, q.id) === 'done') gainXp(XP.quest);
  save(); refreshHud();
  toast(result.reward ? (pickup ? `Löysit: ${q.item}` : `Toimitettu: ${q.item}`) + ` · +${result.reward} 🪙` :
    `Löysit: ${q.item}. Vie esine paikkaan ${questSpots.get(q.id).recipient.name}.`);
}

function refreshQuestWorld(dt) {
  const q = homeworkDue()?null:findQuest(S.quests.active);
  const spot = q && questSpots.get(q.id);
  const stage = q && questStage(S.quests, q.id);
  const hungry = q && stage === 'hunting' && spot && !courses?.active;
  questPickup?.update(hungry ? q : null, spot, spot ? Math.hypot(spot.x - player.x, spot.n - player.n) : 0, world, player, dt);
  const hud = $('#questHud');
  const line = !q || courses?.active || !spot ? '' :
    stage === 'carrying' ? `📦 Toimita: ${q.item} → ${spot.recipient?.name || 'vastaanottaja'}` : `📌 Etsi: ${q.item} · ${spot.anchor.name}`;
  if (hud.textContent !== line) hud.textContent = line;
  hud.hidden = !line;
}
// Kaupungin puut ja istutukset; ilman tiedostoa kasvit tulevat pelkästä OSM-datasta
async function loadCity(file) {
  try { const r = await fetch(`./data/${file}.json`, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch { return null; }
}
// Radan kulku kasvien ja parkkeerattujen autojen raivausta varten
const coursePath = (c) => (c.long ? c.route.filter((_, i) => i % 4 === 0) : [c.start, ...c.items, c.start]).filter((o) => Number.isFinite(o?.x) && Number.isFinite(o?.n));
function clearingsForPlants() {
  const clearings = pois.map((p) => [p.x, p.n, p.type === 'landmark' || p.type === 'stable' ? 14 : 11]);
  clearings.push(...(lc?.paddocks?.clearings || []), ...(pisara?.clearings || []), ...bmxParks.flatMap(p=>p.clearings));
  for(const mall of [...world.malls,...(world.schools||[])])for(const p of [mall.entry,mall.hitch,mall.bar])clearings.push([p.x,p.n,5]);
  for (const s of [...shoes, ...questSpots.values?.() ?? []]) if (Number.isFinite(s?.x) && Number.isFinite(s?.n)) clearings.push([s.x, s.n, 4]);
  for (const c of courses.list) {                        // radat pysyvät avoimina esteeltä esteelle
    const path = coursePath(c);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.n - a.n) / 4));
      for (let k = 0; k <= steps; k++) clearings.push([a.x + (b.x - a.x) * k / steps, a.n + (b.n - a.n) * k / steps, c.trail ? 3.2 : 6]);
    }
  }
  return clearings;
}

const activeAreas=new Set(), layers=[];
let mapBase=null, loadingArea=false, loadingRegionId=null;
function missing(x,n){
  if(!data?.regional || activeAreas.size===regions.length)return null;
  const r=district(x,n);
  return r&&!activeAreas.has(r.id)?r:null;
}
function validateArea(part){
  if(part.revision!==data.revision)throw Error('Kartta on päivittynyt. Käynnistä peli uudelleen.');
}
function installArea(part){
  validateArea(part);
  const group=new THREE.Group();
  world.addDistrict(group,part);
  finishArea(part,group,splitIntoTiles(group));
}
function finishArea(part,group,chunks){
  const planting={trailForestRegion:part.id,trees:part.trees,green:part.green.map(i=>data.green[i]),sharedGreen:data.green,wood:part.wood.map(i=>data.wood[i])};
  const plants=createFlora(group,planting,part.city,world.flora,{clearings:clearingsForPlants(),detail:detail()});
  layers.push({plants,chunks});
  scene.add(group);
  mapBase=null;
}
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
// Anna selaimen piirtää lähde- ja vaiheteksti ennen raskasta mallinnustyötä.
async function loadingStage(text){
  $('#status').textContent=text;
  await nextFrame();
  await nextFrame();
}
async function buildOnApproach(part){
  validateArea(part);
  const group=new THREE.Group(), chunks=[];
  if(loadingRegionId===part.id)await loadingStage('Rakennetaan alueen taloja ja katuvaloja · OpenStreetMap ja Helsingin kaupunki');
  for(const batch of buildingBatches(part,data.buildings)){
    await nextFrame();
    const cell=new THREE.Group();
    world.addDistrict(cell,batch);
    chunks.push(splitIntoTiles(cell));
    group.add(cell);
  }
  await nextFrame();
  if(loadingRegionId===part.id)await loadingStage('Istutetaan puut ja kasvillisuus · Helsingin kaupunki ja OpenStreetMap');
  finishArea(part,group,{update:(...args)=>chunks.forEach(c=>c.update(...args))});
}
const ensureArea=regionLoader(activeAreas,readPack,buildOnApproach);
const prefetchNearby=approachLoader(activeAreas,ensureArea,(err,r)=>{
  console.warn(r.name,err);
  if(!loadingArea && missing(player.x,player.n)===r)
    toast(err.message.startsWith('Kartta on')?err.message:'Alueen lataus viivästyi. Yritetään uudelleen.');
});
async function loadArea(r,after){
  if(loadingArea)return;
  loadingArea=true;
  loadingRegionId=r.id;
  const screen=$('#loading');
  screen.style.display='flex';
  $('#status').textContent='Ladataan aluetta · '+r.name+' · OpenStreetMap ja Helsingin kaupunki';
  try {
    await ensureArea(r);
    loadingArea=false;
    after?.();
  } catch(err){
    console.warn(err);
    toast(err.message.startsWith('Kartta on')?err.message:'Lataus epäonnistui. Yritä uudelleen. Matkaa ei veloitettu.');
  } finally {
    screen.style.display='none';
    loadingArea=false;loadingRegionId=null;
    last=performance.now();
  }
}
function plantWorld(city,parts) {
  if(parts){
    for(const part of parts){installArea(part);activeAreas.add(part.id);}
    flora={
      update:(...a)=>layers.forEach(l=>l.plants.update(...a)),
      setDetail:d=>layers.forEach(l=>l.plants.setDetail(d)),
      clear:(...a)=>layers.forEach(l=>l.plants.clear(...a)),
    };
  }else flora = createFlora(scene,data.demo?data:{...data,trailForestRegion:"all"},city,world.flora,{clearings:clearingsForPlants(),detail:detail()});
  grass = createGrass(scene, world.flora, detail());
  tiles = splitIntoTiles(scene);
}
function placeHome() {
  homestead?.remove(); homestead = null;
  for (const p of pois) if (p.type === 'home' || p.type === 'homestable') scene.remove(p.group, p.label);
  pois.splice(0, pois.length, ...pois.filter((p) => p.type !== 'home' && p.type !== 'homestable'));
  if (!S.home) return;
  homestead = createHomestead(scene, world, S.home, S.name);
  addPoi('home', 'Koti', S.home.x, S.home.n, new THREE.Group(), { r: 12 });
  addPoi('homestable', 'Kotitalli', S.home.sx, S.home.sn, new THREE.Group(), { r: 14 });
  flora?.clear(S.home.x, S.home.n, 11); flora?.clear(S.home.sx, S.home.sn, 11);
  if (homestead.paddock) flora?.clear(S.home.sx + homestead.paddock * 8.5, S.home.sn, 6);
  grass?.refresh();
}
// Uusi talo ei saa jättää ratsastajaa tai hevosta seinien sisään
function stepOutside(who) {
  const at = homestead.inHouse(who.x, who.n, 1.5) ? homestead.houseFront : homestead.inBarn(who.x, who.n, 1.5) ? homestead.barnFront : null;
  if (at && who === player && foot) foot.seat = null;
  if (at) Object.assign(who, { ...at, ...(world.findFree(at.x, at.n, 30, 1.2) || {}), v: 0 });
}

// ---------- Oma koti ----------
// Oma koti tai kaverin koti, jonka ovella tai sisällä pelaaja on
const steadHere = () => (homestead?.doorAt(player.x, player.n) ? homestead : friendSteads().find((s) => s.doorAt(player.x, player.n)) || homestead);
const homeDoor = () => steadHere()?.doorAt(player.x, player.n) ?? null;
const COOK_TIME = 5, EAT_TIME = 4;   // s
let kitchen = null;                  // { dish, left }: left > 0 = kokataan, muuten ruoka odottaa pöydässä
// Mitä E tekee kodin ovella ja sisällä: { label, run } tai null
function homeAction() {
  const door = homeDoor(), here = steadHere(), own = here === homestead;
  if (door === 'in') return { label: own ? 'Mene kotiin sisälle' : 'Mene kaverin luo kylään', run: () => useHomeDoor('in') };
  if (!door || !foot) return null;
  if (foot.cooking) return { label: `Kokataan: ${DISHES[kitchen.dish].name} ${DISHES[kitchen.dish].emoji}`, busy: true };
  if (foot.seat?.eat > 0 && !homeworkDue()) return { label: 'Syödään…', busy: true };
  if (foot.seat?.desk) return { label: 'Jatka läksyjä / nouse pöydästä', run: homeworkMenu };
  if (foot.seat) return { label: 'Nouse ylös', run: standUp };
  const at = here.spotAt(player.x, player.n, own), served = kitchen && kitchen.left <= 0, spot = own || at?.kind === 'sofa' ? at : null;
  if (spot?.kind === 'stove') return { label: 'Laita ruokaa', run: () => cookMenu(spot) };
  if (spot?.kind === 'table' && (homeworkDue() || !served)) return { label: '📚 Istu pöytään tekemään läksyjä', run: () => { sitDown(spot); foot.seat.desk = true; homeworkMenu(); } };
  if (spot?.kind === 'table') return { label: `Istu syömään ${DISHES[kitchen.dish].emoji}`, run: () => {if(homeworkGuard())sitDown(spot,EAT_TIME);} };
  if (spot?.kind === 'sofa') return { label: 'Istu sohvalle', run: () => { sitDown(spot); toast('Televisiossa on heppaohjelma 📺 Hevonen lepää pihalla.'); } };
  return { label: 'Mene ulos', run: () => useHomeDoor('out') };
}
function sitDown(spot, eat = 0) {
  foot.seat = { y: spot.y, eat, back: { x: player.x, n: player.n } };
  Object.assign(player, { x: spot.x, n: spot.n, h: spot.h, v: 0, y: 0, vy: 0 });
  camOffYaw = 0; jumpReq = -1e9;
}
function standUp() { Object.assign(player, foot.seat.back, { v: 0 }); foot.seat = null; }
function cookMenu(spot) {
  if(!homeworkGuard())return;
  if (kitchen) return toast(`${DISHES[kitchen.dish].name} odottaa jo pöydässä ${DISHES[kitchen.dish].emoji}`);
  openMenu(() => ({
    title: 'Hella', sub: 'Mitä laitetaan ruoaksi?',
    items: Object.entries(DISHES).map(([id, d]) => ({ label: `${d.emoji} ${d.name}`, note: d.note, cost: d.cost, run: () => {
      if (!foot || !pay(d.cost)) return;
      kitchen = { dish: id, left: COOK_TIME }; foot.cooking = true;
      Object.assign(player, { x: spot.x, n: spot.n, h: spot.h, v: 0, y: 0, vy: 0 });
      camOffYaw = 0; closeMenu(); save(); refreshHud();
    } })),
  }));
}
function updateHome(dt) {
  if (!homestead) return;
  if (kitchen?.left > 0 && (kitchen.left -= dt) <= 0) {
    if (foot) foot.cooking = false;
    toast(`${DISHES[kitchen.dish].name} on valmis ${DISHES[kitchen.dish].emoji} Mene pöytään syömään.`);
  }
  if (!homeworkDue() && foot?.seat?.eat > 0 && (foot.seat.eat -= dt) <= 0 && kitchen) {
    const d = DISHES[kitchen.dish];
    for (const k in d.gives) addStat(k, d.gives[k]);
    kitchen = null; toast(`Nam, olipa hyvää! ${d.note} ${d.emoji}`); save(); refreshHud();
  }
  homestead.showKitchen(dt, kitchen, !!foot?.seat);
}
function useHomeDoor(door) {
  const here = steadHere();
  if (door === 'in' && !foot) { dismount(); if (!foot) return; }       // hevonen jää pihalle
  if (foot.leading) setLeading(false);
  foot.calling = false;
  Object.assign(player, door === 'in' ? here.inside : here.outside, { v: 0, y: 0, vy: 0 });
  camOffYaw = 0; showMountMenu(false); here.swingDoor();
  toast(door === 'in' ? here === homestead ? 'Tervetuloa kotiin! Hevonen odottaa pihalla.' : 'Olet kaverin luona kylässä. Hevonen odottaa pihalla.' : 'Takaisin ulos');
}
function toOwnStall() {
  if (courses?.active) return toast('Radan aikana pysytään satulassa');
  if (horseAway() > 40) return toast('Kutsu hevonen ensin lähemmäs');
  mountUp(); closeMenu();
  Object.assign(player, homestead.stall, { v: 0, y: 0, vy: 0, sink: 0, swim: false });
  camOffYaw = 0; dismount();
  toast(`${S.name} on omassa karsinassaan 🐴`);
}

// Lähin vapaa paikka, mieluiten tasainen ja tien ulkopuolella
function homeSpot(x, n, maxR) {
  for (let r = 0; r <= Math.min(maxR, 40); r += 4) for (let k = 0, m = r ? Math.round(r * 1.6) : 1; k < m; k++) {
    const px = x + Math.cos((k / m) * 6.283) * r, pn = n + Math.sin((k / m) * 6.283) * r;
    if (missing(px,pn) || !world.onLand(px, pn) || !world.walkable(px, pn, 8) || bmxParks.some(p=>p.rows.some(q=>Math.hypot(q.x-px,q.n-pn)<13))) continue;
    let hi = -Infinity, lo = Infinity, road = false;
    for (let dx = -6; dx <= 6; dx += 2) for (let dn = -8; dn <= 6; dn += 2) { const y = gh(px + dx, pn + dn); hi = Math.max(hi, y); lo = Math.min(lo, y); road ||= world.roadHeightAt(px + dx, pn + dn) > -Infinity; }
    if (!road && hi - lo < 1.3) return { x: px, n: pn };
  }
  const free = world.findFree(x, n, maxR, 8);
  return free && !missing(free.x,free.n) && !bmxParks.some(p=>p.rows.some(q=>Math.hypot(q.x-free.x,q.n-free.n)<13)) ? free : null;
}
function setHomeAt(x, n) {
  homestead?.remove(); homestead = null;           // vanha koti ei ole uuden tiellä
  const f = homeSpot(x, n, 80);
  if (!f) { placeHome(); toast('Tähän ei mahdu kotia — kokeile aukeammassa paikassa'); return false; }
  let sf = null;
  for (const [dx, dn] of [[22, 0], [-22, 0], [0, 22], [0, -22], [30, 12], [-30, -12]]) {
    sf = homeSpot(f.x + dx, f.n + dn, 18);
    if (sf && Math.hypot(sf.x - f.x, sf.n - f.n) > 17) break; else sf = null;
  }
  if (!sf) { placeHome(); toast('Kotitallille ei löytynyt tilaa tästä'); return false; }
  if (zooVisit && (zooVisit.contains(f.x, f.n) || zooVisit.contains(sf.x, sf.n))) {
    placeHome(); toast('Kotia ei voi rakentaa eläintarhan pelialueelle.'); return false;
  }
  // Jokainen uusi tai siirretty koti on yksityinen ennen tallennusta.
  if (S.shareHome) homeClearTicks = 32;
  S.shareHome = false;
  S.home = { x: f.x, n: f.n, sx: sf.x, sn: sf.n };
  placeHome(); stepOutside(player); if (foot) stepOutside(foot); save();
  toast('Koti ja kotitalli asetettu 🏠');
  return true;
}
function chooseHomeMap() { closeMenu(); openBigMap(true); }

// ---------- Keräiltävät hevosenkengät ----------
function placeShoes() {
  let seed = 99;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let tries = 0;
  const oldMinX = project(60.145, 25.010).x; // vanhojen 24 kengän tunnisteet ja arvonta säilyvät kartan laajentuessa
  while (shoes.length < 24 && tries++ < 600) {
    const x = oldMinX + 40 + r() * (WORLD.maxX - oldMinX - 80), n = WORLD.minN + 40 + r() * (WORLD.maxN - WORLD.minN - 80);
    if (!world.onLand(x, n) || !world.walkable(x, n, 3)) continue;
    const id = shoes.length;
    const g = makeHorseshoe(); toWorld(g, x, n); scene.add(g);
    if (S.shoes.includes(id)) g.visible = false;
    shoes.push({ id, x, n, group: g });
  }
}

// ---------- Hoito ----------
function stableMenu(poi) {
  if(!homeworkGuard())return;
  const own = poi.type === 'homestable';
  const price = (c) => (own ? 0 : c);
  openMenu(() => ({
    title: own ? 'Kotitalli' : poi.name,
    sub: `${S.name} · ${own ? 'Oman tallin hoito on ilmaista' : poi.cat === 'game_stable' ? 'Pelin oma talli · hoito pelieuroilla' : 'Hoitopalvelut maksavat kolikoita'}`,
    items: [
      ...(own && homestead ? [{ label: '🏠 Vie omaan karsinaan', note: `${S.name} jää karsinaan ja sinä tulet alas selästä`, run: toOwnStall }] : []),
      { label: 'Ruoki', note: 'Heinää ja kauraa', cost: price(5), run: () => { if (pay(price(5))) { feed(45); addStat('mood', 3); toast('Nam! Ruokatilanne parani 🌾'); save(); refreshHud(); } } },
      { label: 'Juota', note: 'Raikasta vettä', run: () => { if(!homeworkGuard())return; addStat('water', 60); toast('Vesi maistui 💧'); save(); refreshHud(); } },
      { label: 'Harjaa ja putsaa kaviot', cost: price(10), run: () => { if (pay(price(10))) { addStat('clean', 55); addStat('mood', 8); toast('Hevonen kiiltää ✨'); save(); refreshHud(); } } },
      { label: 'Anna levätä', note: 'Palauttaa energiaa', cost: price(5), run: () => { if (pay(price(5))) { addStat('energy', 50); addStat('mood', 4); toast('Hyvä lepo 😴'); save(); refreshHud(); } } },
    ],
  }));
}

// ---------- Kioski ja kaverit ----------
const FRIEND_NAMES = ['Aino', 'Veeti', 'Ellen', 'Onni', 'Sofia', 'Eetu', 'Helmi', 'Aaro', 'Siiri', 'Leevi'];
const FRIEND_LINES = [
  'Moi! Mihin ratsastetaan tänään?',
  'Mun hevonen tykkää ihan hurjasti rantareiteistä.',
  'Tää on paras paikka istua hetkeksi.',
  'Kävitkö jo keräämässä ne kultaiset hevosenkengät?',
  'Pidetään huoli, että hevoset saavat vettä ennen lähtöä.',
  'Laukataanko kisa seuraavaan kioskiin?',
];
const RIDER_COLORS = ['#c0475a', '#4a7dbf', '#e0a23c', '#5aa05a', '#8a5fb0', '#2f9d9d'];

function spawnFriends(poi) {
  clearFriends();
  const count = 2 + Math.floor(Math.random() * 2);
  const pool = BOTS.filter((b) => b.where === 'stall').sort(() => Math.random() - 0.5).slice(0, count);
  const names = pool.map((b) => b.name);
  names.forEach((name, i) => {
    const bot = pool[i];
    const a = (i / count) * Math.PI * 1.2 + 0.4 + Math.random() * 0.3;
    const f = world.findFree(poi.x + Math.cos(a) * 9, poi.n + Math.sin(a) * 9, 14, 2) || { x: poi.x + 8, n: poi.n };
    const h = botHorse(bot, true);
    if (lc) lc.setAway(name, true);
    const fr = { name, horse: h, x: f.x, n: f.n, h: facing(f.x, f.n, poi.x, poi.n), v: 0, home: poi, following: false, stuck: 0 };
    toWorld(h.group, fr.x, fr.n, fr.h);
    scene.add(h.group);
    fr.label = makeLabel(name); fr.label.scale.set(6, 1.3, 1);
    scene.add(fr.label);
    friends.push(fr);
  });
  lastFriendSpawn = performance.now() / 1000;
  toast(`${friends.map((f) => f.name).join(', ')} odottaa ${poi.restaurant ? 'terassilla' : 'kioskilla'} 👋`);
}
function clearFriends() {
  for (const f of friends) { scene.remove(f.horse.group, f.label); f.horse.dispose(); if (lc) lc.setAway(f.name, false); }
  friends = [];
}

function discoveredCount() { return S.found.length; }
function discoverTotal() { return pois.filter((p) => p.type === 'kiosk' || p.type === 'landmark').length; }

// ---------- Valikoimat, tarjoukset ja kampanjat ----------
const merchantDemo = new URLSearchParams(location.search).has('kauppiasdemo');       // esittely: Kauppias-sivun harjoituskampanjat
let campaigns = [], posters = null, lastOffer = -1e9;
const offered = new Set(), adSeen = {}, pairSeen = new Set();
// Usean kampanjan kauppa näyttää niitä vuorotunnein
const adFor = (store) => { const all = activeFor(campaigns, store); return all[Math.floor(Date.now() / 36e5) % all.length]; };
const storeFor = (poi) => storeOf(poi.name, poi.key, !poi.chain);
function mallStore(mall, name) {
  const probe = storeOf(name, `${mall.id}|${name}`), g = probe.chain && groceries.find((q) => q.mall === mall && storeOf(q.name).chain === probe.chain);
  return g ? storeFor(g) : probe;
}
async function refreshCampaigns() {
  try { campaigns = merchantDemo ? demoCampaigns() : S.realAds ? await loadCampaigns() : []; } catch { campaigns = []; }
  posters?.refresh();
}
function buildPosters() {
  posters = createPosters(scene, (store) => { const ad = adFor(store); return ad ? posterOf(ad, store) : offerPoster(store); });
  for (const p of pois) {
    if (p.type !== 'kiosk' || p.restaurant) continue;
    if (p.front) {
      const at = new THREE.Vector3(-Math.max(1.95, (p.half || 3) - .6), 0, .62).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.front.rotation.y).add(p.front.position);
      posters.add(storeFor(p), at.x, at.y, at.z, p.front.rotation.y);
    } else for (const [dx, dn] of [[-3, -1.5], [3, -1.5], [-3, 2], [3, 2]]) {
      const x = p.x + dx, n = p.n + dn;
      if (!world.walkable(x, n, .6)) continue;
      posters.add(storeFor(p), x, gh(x, n), -n, 0); break;
    }
  }
  const beside = new Map();
  for (const g of groceries) if (g.mall) {
    const k = beside.get(g.mall) || 0, { point, out } = g.mall.plan.door, u = (k % 2 ? -1 : 1) * (3.1 + (k >> 1) * 1.6); beside.set(g.mall, k + 1);
    posters.add(storeFor(g), point[0] + out[0] * .5 - out[1] * u, g.mall.floor, -(point[1] + out[1] * .5 + out[0] * u), Math.atan2(out[0], -out[1]));
  }
}
function buyItems(store) {
  const offer = offerOf(store);
  const buy = (p, cost) => () => {
    if (!pay(cost)) return;
    for (const [k, v] of Object.entries(p.gives)) k === 'food' ? feed(v) : addStat(k, v);
    toast(`${p.label} ${p.emoji} maistui!`.replace(/(setti|paketti) (\S+) maistui!/, '$1 $2 käytössä: hevonen kiiltää!')); save(); refreshHud();
  };
  const rows = rangeOf(store).filter((p) => p !== offer.product).map((p) => ({ label: `${p.label} ${p.emoji}`, note: giveText(p.gives), cost: p.cost, run: buy(p, p.cost) }));
  return [{ label: `🏷️ −${offer.percent} % ${offer.product.label} ${offer.product.emoji}`, note: `Päivän pelitarjous, ennen ${offer.product.cost} 🪙 · ${giveText(offer.product.gives)}`, cost: offer.price, run: buy(offer.product, offer.price) }, ...rows];
}
function pairItems(store) {
  if (!store.chain) return [];
  S.pair = normalizePair(S.pair);
  const home = pairChain(S.pair.week), label = CHAINS[home].label;
  if (S.pair.used) return [];
  if (!S.pair.half) return [{ label: '🎟️ Ota puolikas kaverikuponki', note: `Kaveri ottaa toisen puolikkaan. Yhdessä: ${PAIR_VALUE} 🪙 kummallekin (${label})`, run: () => { S.pair.half = true; save(); toast('Puolikas kuponki on tallessa 🎟️'); } }];
  if (store.chain !== home) return [{ label: '🎟️ Puolikas kaverikuponki', note: `Yhdistetään tällä viikolla kaupassa: ${label}`, run: () => {} }];
  const mate = [...remote.values()].find((r) => pairSeen.has(r.code) && Math.hypot(r.x - player.x, r.n - player.n) < 40);
  return [mate ? { label: `🎟️ Yhdistä puolikkaat: ${mate.name}`, note: `Saat ${PAIR_VALUE} 🪙`, run: () => { if (S.pair.used) return; S.pair.used = true; S.coins += PAIR_VALUE; save(); refreshHud(); toast(`Puolikkaat sopivat yhteen! +${PAIR_VALUE} 🪙 🎉`); } }
    : { label: '🎟️ Puolikas kaverikuponki', note: 'Tarvitset viereesi kaverin, jolla on toinen puolikas. Kaverin pitää käydä ratsain, jotta puolikas näkyy.', run: () => {} }];
}
// Oikeat kauppiaat: näkyvät vain aikuisen luvalla tai esittelytilassa
function adItems(store) {
  return activeFor(campaigns, store).map((c) => {
    const own = S.coupons.find((k) => k.id === c.id), deal = dealText(c.deal);
    return { label: `${c.emoji} ${c.title}${deal ? ' · ' + deal : ''}`, note: `MAINOS · ${c.sponsor}${c.text ? ' · ' + c.text : ''}${c.deal.type === 'tieto' ? '' : own ? ' · kuponki tallessa' : ' · avaa kuponki aikuisen kanssa'}`,
      run: () => (c.deal.type === 'tieto' ? undefined : own ? couponMenu(own) : claimCoupon(c)) };
  });
}
async function claimCoupon(c) {
  try {
    if (!S.adDevice) { S.adDevice = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); save(); }
    const { code } = merchantDemo ? { code: 'MALLI-KOODI' } : await merchantCall('claim', { campaign: c.id, device: S.adDevice });
    const coupon = { id: c.id, code, title: c.title, sponsor: c.sponsor, emoji: c.emoji, deal: c.deal, to: c.to };
    if (!merchantDemo) { S.coupons = [coupon, ...S.coupons].slice(0, 20); save(); }
    couponMenu(coupon);
  } catch (e) { toast(String(e.message || e).slice(0, 100)); }
}
function couponMenu(k) {
  const node = document.createElement('div'); node.className = 'coupon' + (k.deal.type === 'puolikas' ? ' half' : '');
  for (const [tag, text] of [['small', 'MAINOS · ' + k.sponsor], ['strong', `${k.emoji} ${dealText(k.deal)}`], ['span', k.title], ['code', k.code], ['small', `Voimassa ${k.to.slice(8)}.${k.to.slice(5, 7)}. asti · kertakäyttöinen`]]) { const el = document.createElement(tag); el.textContent = text; node.append(el); }
  openMenu(() => ({ title: k.deal.type === 'puolikas' ? 'Puolikas kaverikuponki' : 'Kuponki', sub: k.deal.type === 'puolikas' ? 'Toinen puolikas on kaverilla. Näyttäkää molemmat koodit kassalla aikuisen kanssa.' : 'Näytä koodi kassalla aikuisen kanssa.', node,
    items: [{ label: '← Uutiset ja tarjoukset', run: newsMenu }, { label: 'Sulje', run: closeMenu }] }));
}
function newsMenu() {
  S.townNews.unread = 0; save();
  const node = document.createElement('div'); node.className = 'records';
  const part = (title, rows) => { const s = document.createElement('section'), h = document.createElement('h3'); h.textContent = title; s.append(h); for (const r of rows) { const p = document.createElement('p'); p.textContent = r; s.append(p); } node.append(s); };
  part('🆕 Uutta Laajasalossa', S.townNews.items.length ? S.townNews.items.slice(0, 8).map((n) => n.text) : ['Uudet kaupat, kioskit ja radat ilmestyvät tähän.']);
  const near = [...pois.filter((p) => p.type === 'kiosk' && !p.restaurant), ...groceries.filter((g) => g.mall)].map((p) => ({ p, d: Math.hypot(p.x - player.x, p.n - player.n) })).sort((a, b) => a.d - b.d).slice(0, 5);
  part('🏷️ Lähimmät pelitarjoukset tänään', near.map(({ p, d }) => { const o = offerOf(storeFor(p)); return `${p.name} (${d < 950 ? Math.round(d / 50) * 50 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km'}): −${o.percent} % ${o.product.label} ${o.product.emoji}, ${o.price} 🪙`; }));
  if (S.raceFeed.items.length) part('📣 Kaverien uutiset', S.raceFeed.items.map(raceNewsText));
  openMenu(() => ({ title: '📣 Uutiset ja tarjoukset', sub: 'Pelitarjoukset maksetaan pelikolikoilla', node, items: [
    ...S.coupons.map((k) => ({ label: `🎟️ ${k.sponsor}: ${k.title}`, note: dealText(k.deal), run: () => couponMenu(k) })),
    { label: `🔔 Tarjousviestit kaupan lähellä: ${S.townNews.offers ? 'päällä' : 'pois'}`, run: () => { S.townNews.offers = !S.townNews.offers; save(); newsMenu(); } },
    ...(merchantUrl() ? [{ label: `👪 Oikeiden kauppojen mainokset: ${S.realAds ? 'päällä' : 'pois'}`, note: 'Vain aikuisen valinta', run: () => { if (S.realAds) { S.realAds = false; save(); void refreshCampaigns(); newsMenu(); } else adultMenu(); } }] : []),
    { label: '← Valikkoon', run: openMainMenu }, { label: 'Sulje', run: closeMenu }] }));
}
function adultMenu() {
  const node = document.createElement('div'), p = document.createElement('p'), input = document.createElement('input');
  p.textContent = 'Kun tämä on päällä, pelin kauppojen plakaateissa näkyy oikeiden kauppojen mainoksia ja kuponkeja. Ne on merkitty sanalla MAINOS. Syntymävuotta ei tallenneta.';
  input.type = 'text'; input.inputMode = 'numeric'; input.maxLength = 4; input.placeholder = 'Aikuisen syntymävuosi'; input.setAttribute('aria-label', 'Aikuisen syntymävuosi'); node.append(p, input);
  openMenu(() => ({ title: '👪 Aikuisen valinta', sub: 'Oikeiden kauppojen mainokset', node, items: [
    { label: 'Salli mainokset', run: () => { const age = new Date().getFullYear() - Number(input.value); if (!(age > 18 && age < 110)) return toast('Tämän valinnan tekee aikuinen.'); S.realAds = true; save(); void refreshCampaigns(); newsMenu(); } },
    { label: 'Takaisin', run: newsMenu }] }));
}
// Yksi viesti kauppaa ja päivää kohti, enintään kahden minuutin välein, ei kisassa eikä läksyjen aikaan
function offerNear(p, d) {
  if (d > 70 || p.restaurant || menuBuild || courses?.racing || !S.townNews.offers || $('#toast').classList.contains('show')) return;   // ei peitä toista viestiä
  const now = performance.now() / 1000, id = p.key + finDay(); if (now - lastOffer < 120 || offered.has(id)) return;
  offered.add(id); lastOffer = now;
  const store = storeFor(p), ad = adFor(store), o = offerOf(store);
  if (ad) adSeen[ad.id] = (adSeen[ad.id] || 0) + 1;
  toast(ad ? `MAINOS · ${ad.sponsor}: ${ad.emoji} ${ad.title} ${dealText(ad.deal)}` : `🏷️ ${p.name}: tänään −${o.percent} % ${o.product.label} ${o.product.emoji}`);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || merchantDemo || !merchantUrl() || !Object.keys(adSeen).length) return;
  const seen = { ...adSeen }; for (const k in adSeen) delete adSeen[k];
  void merchantCall('count', { seen }).catch(() => {});
});
// Kaupan omat rivit; läksylukko koskee näitäkin
const shopItems = (store) => guardCare([...adItems(store), ...buyItems(store), ...pairItems(store)]);

function guardCare(items){return items.map(item=>({...item,run:()=>{if(homeworkGuard())item.run();}}));}
function snackItems() {
  return [
    { label: 'Osta herkku 🍦', note: 'Hevosen mieliala +14', cost: 3, run: () => {
      if (!pay(3)) return;
      addStat('mood', 14); toast('Maistuu! 🍦'); save(); refreshHud();
    } },
    ...guardCare([kioskWaterOption({addStat, toast, save, refreshHud})]),
    { label: 'Osta porkkana 🥕', note: `Syötä heti: hevosen ruoka +${mealPercent(12, traits())} ja mieliala +6`, cost: 1, run: () => {
      if (!pay(1)) return;
      feed(12); addStat('mood', 6); toast('Hevonen rouskuttaa porkkanaa 🥕'); save(); refreshHud();
    } },
  ];
}

function hangoutMenu(poi) {
  const isKiosk = poi.type === 'kiosk', isCare = poi.cat === 'dog_park';
  if((isKiosk||isCare)&&!homeworkGuard())return;
  if (!friends.length || friends[0].home !== poi) spawnFriends(poi);
  openMenu(() => {
    const real = [...remote.values()].filter((r) => Math.hypot(r.x - poi.x, r.n - poi.n) < 40).map((r) => r.name);
    const sub = [
      isCare ? 'Pelin hoitopaikka aidan ulkopuolella' : poi.chain ? 'Ruokakauppa' : poi.restaurant ? 'Rantaravintola' : isKiosk ? 'Pysähdyspaikka' : 'Maamerkki',
      friends.length ? `Paikalla: ${friends.map((f) => f.name).join(', ')}` : null,
      real.length ? `Oikeat kaverit täällä: ${real.join(', ')}` : null,
    ].filter(Boolean).join(' · ');
    const items = [];
    if (isCare) items.push(...guardCare(parkCareOptions({addStat, toast, save, refreshHud})));
    if (isKiosk) {
      if (poi.restaurant) items.push({ label: 'Syö lohikeittoa terassilla 🍲', note: 'Hevonen lepää puomilla: mieliala +24', cost: 8, run: () => { if (pay(8)) { addStat('mood', 24); toast('Lohikeittoa ja merituulta! 🍲'); save(); refreshHud(); } } });
      items.push(
        ...(poi.restaurant ? [] : shopItems(storeFor(poi))),
        ...snackItems(),
        { label: 'Tarjoa kavereille ☕', note: 'Vahvistaa ystävyyttä', cost: 12, run: () => { if (pay(12)) { friends.forEach((f) => { S.bonds[f.name] = (S.bonds[f.name] || 0) + 1; }); addStat('mood', 18); toast('Kaverit tykkäsivät! 💛'); save(); refreshHud(); } } },
      );
    }
    items.push(
      { label: 'Juttele kavereiden kanssa 💬', run: () => { const f = friends[Math.floor(Math.random() * friends.length)]; if (f) { S.bonds[f.name] = (S.bonds[f.name] || 0) + 1; addStat('mood', 4); toast(`${f.name}: "${FRIEND_LINES[Math.floor(Math.random() * FRIEND_LINES.length)]}"`); save(); refreshHud(); } } },
      { label: 'Kutsu paikalliset kaverit mukaan ratsastamaan 🐎', note: 'He seuraavat sinua pari minuuttia', run: () => { friends.forEach((f) => { f.following = true; }); followUntil = performance.now() / 1000 + 150; closeMenu(); toast('Kaverit lähtevät mukaan!'); } },
    );
    if (syncEnabled()) items.push({ label: '📣 Kutsu oikeat kaverit tänne', note: 'He näkevät kutsun ja suunnan kartalla', run: () => sendInvite(poi) });
    items.push({ label: `🗺️ Löydetyt paikat ${discoveredCount()}/${discoverTotal()}`, run: () => {} });
    return { title: `${poi.emoji} ${poi.name}`, sub, items };
  }, { live: true });
}

function updateFriends(dt) {
  const now = performance.now() / 1000;
  if (followUntil && now > followUntil) { followUntil = 0; friends.forEach((f) => { f.following = false; }); toast('Kaverit lähtivät kotiin'); }
  friends.forEach((f, i) => {
    let tx = f.x, tn = f.n, speed = 0;
    if (f.following) {
      const side = (i % 2 ? 1 : -1) * (2.8 + Math.floor(i / 2) * 2.6);
      const back = 5 + i * 1.6;
      const fx = Math.sin(player.h), fn = -Math.cos(player.h);
      tx = player.x - fx * back + (-fn) * side * -1; tn = player.n - fn * back + fx * side * -1;
      const d = Math.hypot(tx - f.x, tn - f.n);
      speed = clamp(d * 1.1, 0, Math.max(8, Math.abs(player.v) * 1.05));
      if (d < 1.5) speed = 0;
      if (Math.hypot(player.x - f.x, player.n - f.n) > 90) { const nf = world.findFree(player.x - fx * 8, player.n - fn * 8, 30, 2); if (nf) { f.x = nf.x; f.n = nf.n; } }
      const want = Math.atan2(tx - f.x, -(tn - f.n));
      let dh = want - f.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      if (speed > 0.5) f.h += clamp(dh, -3 * dt, 3 * dt);
    } else {
      const want = facing(f.x, f.n, f.home.x, f.home.n);
      let dh = want - f.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      f.h += clamp(dh, -2 * dt, 2 * dt);
    }
    f.v += (speed - f.v) * Math.min(1, dt * 3);
    const nx = f.x + Math.sin(f.h) * f.v * dt, nn = f.n - Math.cos(f.h) * f.v * dt;
    if (world.walkable(nx, nn, 1.0)) { f.x = nx; f.n = nn; f.stuck = 0; }
    else if (world.walkable(nx, f.n, 1.0)) f.x = nx;
    else if (world.walkable(f.x, nn, 1.0)) f.n = nn;
    else if (f.following && speed > 1 && (f.stuck += dt) > 2) { const nf = world.findFree(player.x, player.n, 30, 2); if (nf) { f.x = nf.x + 3; f.n = nf.n; } f.stuck = 0; }
    toWorld(f.horse.group, f.x, f.n, f.h);
    f.horse.animate(f.v, dt);
    f.label.position.set(f.x, gh(f.x, f.n) + 4.6, -f.n);
  });
  // Poista kaverit, kun pelaaja on kaukana
  if (friends.length && !friends.some((f) => f.following) && friends[0].home && Math.hypot(player.x - friends[0].home.x, player.n - friends[0].home.n) > 140) clearFriends();
}

// ---------- Oikeat kaverit (Apps Script / eristetty pelidata) ----------
const outfits = new Map();                                // koodi -> { read, look }: kaverin asu säilyy, vaikka hän käy poissa
const remote = new Map(); // koodi -> { horse, label, x, n, h, v, tx, tn, th, name, inv }
const net = { code: null, friends: [], incoming: [], outgoing: [], ok: false, err: '' };
let netBusy = false, aliasWarned = false;
const seenInv = {}, seenMsg = {};
let lastMsgSent = 0;

const nextRecord = recordSender(), nextOutfitPart = outfitSender(), nextHomePart = homeSender();
let partTurn = 0, seatTurn = 0;
// Asu ja koti vuorotellen. Koti lähtee vain luvalla; kielto lähettää tyhjän, jolloin koti poistuu kavereilta.
function detailSignal(onFoot) {
  // Lähetä tyhjä koti ensin, kun vanha jako peruttiin. Sama verkkomuoto myös vanhoille asiakkaille.
  if (!S.shareHome && homeClearTicks > 0) { homeClearTicks--; return homeSignal(nextHomePart(null), onFoot); }
  if (!onFoot && S.pair.half && S.pair.week === weekOf() && Math.random() < (nearest?.chain ? .5 : .1)) return pairSignal(S.pair.week);   // kaverikupongin puolikas
  if (!onFoot && S.raceNews) {                            // tuore kisauutinen tiheästi, myöhemmin harvakseltaan vuorokauden ajan
    const v = newsSignal(S.raceNews);
    if (v === null) S.raceNews = null;
    else if (Math.random() < (Date.now() - S.raceNews.t < 90000 ? .5 : .12)) return v;
  }
  if (Math.random() < .2) return gearSignal(level(), gearOf(), onFoot);   // taso ja kokemusvarusteet
  if (!onFoot && Math.random() < .2) { const v = nextRecord(S.quests.best); if (v !== null) return v; }   // omat kisaennätykset
  if (typeof S.shareHome === 'boolean' && ++partTurn % 2) return homeSignal(nextHomePart(S.shareHome ? S.home : null), onFoot);
  return outfitSignal(nextOutfitPart(S.rider, S.tack, S.pets), onFoot);
}
let footSent = null;                                     // viimeksi lähetetty jalan-tila, null = ratsain
// Ratsain kenttä kuljettaa aina asua, jalan vuorotellen asua ja hevosen paikkaa. Muuttunut tila lähtee heti.
function motionSignal() {
  if (!foot) { footSent = null; return detailSignal(false); }
  const seat = foot.seat && { y: foot.seat.y, eat: foot.seat.eat > 0, home: !foot.seat.school };
  const state = seat ? 'istuu' + seat.eat : foot.leading ? 'talutus' : foot.calling ? 'kutsu' : 'odottaa';
  if (footSent === state) { footSent = state + '+tiedot'; return detailSignal(true); }
  // Istuessa joka toinen tilaviesti kertoo hevosen paikan, jotta myöhemmin tuleva kaveri näkee senkin.
  const seated = seat && (footSent !== state + '+tiedot' || ++seatTurn % 2);
  footSent = state;
  if (seated) return seatSignal(seat);
  return footSignal(player, foot, foot.leading);
}

async function netTick() {
  if (!syncEnabled() || netBusy || !started || document.hidden) return;
  netBusy = true;
  const sharing = S.share, sharingHome = S.shareHome;
  try {
    const inv = S.invite && Date.now() - S.invite.t < 600000 ? S.invite : null;
    const msg = S.msg && Date.now() - S.msg.t < 60000 ? S.msg : null;
    const { x, n } = player, h = Math.atan2(Math.sin(player.h), Math.cos(player.h)), v = motionSignal();   // jalan: pelaajan oma paikka, hevonen erikseen
    const res = await api('sync', { id: S.id, secret: S.secret, name: S.alias, msg, coat: S.coat, look: S.look,
      share: sharing, invites:liveServer, ...referralOnSync(S), ...(sharing ? { x, n, h, v, inv } : {}) });
    if (!syncEnabled()) return;
    if (res.aliasTaken && !aliasWarned) { aliasWarned = true; if (isAlias(res.alias)) S.alias = res.alias; save(); toast('Aliasisi on jo toisella pelaajalla – valitse uusi'); setTimeout(() => { if (!menuBuild) aliasMenu(); }, 1200); }
    net.code = res.code; net.friends = res.friends || []; net.incoming = res.incoming || []; net.outgoing = res.outgoing || [];
    net.ok = true; net.err = '';
    net.invites=res.invites===true;
    if(S.cloud&&res.pendingInvites>0)void accounts?.upload(true);
    const join=approvedInvite(S);
    if(join){
      if(join!==res.code){
        await api('addFriend',{id:S.id,secret:S.secret,code:join});
        toast('Kaveripyyntö lähetetty. Kaveri hyväksyy sen Kaverit-valikosta.');
      }else toast('Tämä on oma kaverikoodisi.');
      if(approvedInvite(S)===join){delete S.pendingJoin;save();}
    }
    void board.flush();                                  // aiemmin lähettämättä jääneet kisatulokset
    applyRemote(net.friends);
  } catch (e) { net.ok = false; net.err = String(e.message || e).slice(0, 60); }
  finally {
    netBusy = false;
    if (sharing !== S.share || sharingHome !== S.shareHome) void netTick();
  }
}

const raceNewsText = (n) => newsText(n.kind, n.name, courses?.list.find((c) => c.id === n.course)?.name || 'aikakisa', raceTime((n.ms + .5) / 1000));
function noteFriendRecordIfBetter(f, { course, ms }) {
  const old = S.friendRecords[f.code]?.times[course];
  if (!old || ms < old) noteFriendRecord(S.friendRecords, f, { course, ms });
}
function applyRemote(list) {
  for (const f of list) if (readPairSignal(f.v)) pairSeen.add(f.code);
  let noted = keepFriends(S.friendRecords, list);
  for (const f of list) { const r = readRecordSignal(f.v); if (r && noteFriendRecord(S.friendRecords, f, r)) noted = true; }
  if (pruneFeed(S.raceFeed, list)) noted = true;
  for (const f of list) {
    const news = readNewsSignal(f.v), item = news && receiveNews(S.raceFeed, f, news);
    if (!item) continue;
    noted = true; noteFriendRecordIfBetter(f, item); toast(raceNewsText(item));
  }
  if (noted) save();
  const live = new Set();
  for (const code of friendHomes.keys()) if (!list.some((f) => f.code === code && f.x != null && f.age <= 90000)) dropFriendHome(code);
  for (const f of list) {
    if (f.x == null || f.age > 90000) continue;
    live.add(f.code);
    let r = remote.get(f.code), outfit = outfits.get(f.code);
    if (!outfit) outfits.set(f.code, outfit = { read: outfitReceiver(), look: null });
    const homePart = readHomeSignal(f.v), gearPart = readGearSignal(f.v), part = homePart || gearPart || readOutfitSignal(f.v);
    const fresh = part && !homePart && !gearPart && outfit.read(part);
    if (gearPart && gearPart.code !== outfit.gear?.code) { outfit.gear = gearPart; if (r && outfit.look) dressRemote(r, f, outfit.look); }
    if (homePart) readFriendHome(f, homePart);
    if (fresh) { outfit.look = fresh; if (r) dressRemote(r, f, fresh); }
    if (!r) {
      const h = ownMount(remoteStyle(f, outfit.look));
      scene.add(h.group);
      const label = makeLabel('👤 ' + f.name); label.scale.set(7, 1.5, 1); scene.add(label);
      r = { horse: h, look: f.look, coat: f.coat, label, x: f.x, n: f.n, h: f.h, v: 0, tx: f.x, tn: f.n, th: f.h, name: f.name, code: f.code };
      remote.set(f.code, r);
      petRemote(r, outfit.look?.pet);
      toast(`👤 ${f.name} on paikalla`);
    }
    if (r.look !== f.look || r.coat !== f.coat) dressRemote(r, f, outfit.look);
    r.tx = f.x; r.tn = f.n; r.th = f.h; r.name = f.name; r.inv = f.inv;
    // Asupala jalan ei kerro hevosesta mitään uutta: talutus ja paikka pysyvät ennallaan.
    setRemoteFoot(r, part ? (part.onFoot ? { leading: !!r.foot?.leading, horse: null, seat: r.foot?.seat } : null) : readFootSignal(f.v, f.x, f.n), f);
    r.invPoi = f.inv ? nearestPoi(f.inv.x, f.inv.n) : null;
    if (f.msg && PRESETS[f.msg.i] && seenMsg[f.code] !== f.msg.t) {
      seenMsg[f.code] = f.msg.t;
      showBubble(r, PRESETS[f.msg.i]);
      toast(`💬 ${f.name}: ${PRESETS[f.msg.i]}`);
    }
    if (f.inv && seenInv[f.code] !== f.inv.t) { seenInv[f.code] = f.inv.t; toast(`📣 ${f.name} kutsuu: ${r.invPoi ? r.invPoi.name : 'tapaamispaikalle'}`); }
  }
  for (const [c, r] of remote) if (!live.has(c)) { dropRemote(c, r); }
}
const remoteStyle = (f, outfit) => ({ coat: /^#[0-9a-f]{6}$/i.test(f.coat) ? f.coat : '#8b5a2b', look: f.look,
  gear: outfits.get(f.code)?.gear?.gear, ...(outfit ? { riderLook: outfit.rider, tack: outfit.tack } : { rider: '#2f9d9d' }) });
// Kaverin asu selvisi tai vaihtui: uusi hevonen ja kävelijä vanhojen tilalle samaan paikkaan.
function dressRemote(r, f, outfit) {
  const old = r.horse, style = remoteStyle(f, outfit);
  r.horse = ownMount(style); r.look = f.look; r.coat = f.coat; petRemote(r, outfit?.pet);
  r.horse.group.position.copy(old.group.position); r.horse.group.rotation.copy(old.group.rotation);
  scene.remove(old.group); old.dispose(); scene.add(r.horse.group);
  if (!r.foot) return;
  r.horse.setRider(false);
  const was = r.foot.figure;
  r.foot.figure = createWalker(style);
  r.foot.figure.group.position.copy(was.group.position); r.foot.figure.group.rotation.copy(was.group.rotation);
  scene.remove(was.group); was.dispose(); scene.add(r.foot.figure.group);
}
// Kaveri laskeutui satulasta, nousi takaisin tai siirsi hevosensa.
function setRemoteFoot(r, foot, f) {
  if (!foot) {
    if (r.foot) { scene.remove(r.foot.figure.group); r.foot.figure.dispose(); r.foot = null; r.horse.setRider(true); r.horse.group.visible = true; }
    return;
  }
  if (!r.foot) {
    const figure = createWalker(remoteStyle(f, outfits.get(f.code)?.look));
    scene.add(figure.group);
    r.horse.setRider(false);
    // Hevonen jää siihen, missä kaveri viimeksi ratsasti. Vasta paikalle tulleesta kaverista sitä ei tiedetä.
    r.foot = { figure, horse: r.seen ? { x: r.x, n: r.n, h: r.h, v: 0 } : null };
  }
  const at = foot.horse, h = r.foot.horse;
  // Hevosen paikka kesken istumisen: kaveri istuu yhä, jos hän ei ole liikkunut istuimeltaan.
  const stays = !foot.seat && !foot.leading && r.foot.seat && Math.hypot(f.x - r.foot.seat.x, f.n - r.foot.seat.n) < .05;
  r.foot.leading = foot.leading;
  if (!stays) r.foot.seat = foot.seat ? { ...foot.seat, x: f.x, n: f.n } : null;
  if (at && !h) r.foot.horse = { ...at, v: 0 };
  else if (at && Math.hypot(at.x - h.x, at.n - h.n) > 2.5) h.to = at;
  if (foot.leading && !h) r.foot.horse = { x: f.x - Math.sin(f.h) * 2.7, n: f.n + Math.cos(f.h) * 2.7, h: f.h, v: 0 };
}
// Kutsun kohde haetaan omasta datasta koordinaattien perusteella, joten verkossa ei kulje tekstiä.
function nearestPoi(x, n) {
  let best = null, bd = 80;
  for (const p of pois) { const d = Math.hypot(p.x - x, p.n - n); if (d < bd) { bd = d; best = p; } }
  return best;
}
function dropRemote(c, r) { setRemoteFoot(r, null); petRemote(r, null); if (r.stool) scene.remove(r.stool); if (r.leash) { scene.remove(r.leash.mesh); r.leash.mesh.geometry.dispose(); } scene.remove(r.horse.group, r.label); r.horse.dispose(); if (r.bubble) scene.remove(r.bubble); remote.delete(c); }
function showBubble(r, text) {
  if (r.bubble) scene.remove(r.bubble);
  const b = makeLabel(text, { accent: '#35d0ff' }); b.scale.set(10, 2.2, 1);
  r.bubble = b; r.bubbleUntil = Date.now() + 7000;
  scene.add(b);
}

function updateRemote(dt) {
  const now = Date.now();
  for (const r of remote.values()) {
    const dx = r.tx - r.x, dn = r.tn - r.n, d = Math.hypot(dx, dn);
    if (d > 150) { r.x = r.tx; r.n = r.tn; }
    else if (d > 0.4) {
      const sp = Math.min(d * 1.2, 18), st = Math.min(d, sp * dt);
      r.x += (dx / d) * st; r.n += (dn / d) * st; r.v += (sp - r.v) * Math.min(1, dt * 4);
    } else r.v *= 0.9;
    const wantH = d > 1.5 ? Math.atan2(dx, -dn) : r.th;
    let dh = wantH - r.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); r.h += dh * Math.min(1, dt * 4);
    r.seen = true;
    if (!r.foot?.seat && r.stool) r.stool.visible = false;
    if (r.foot) updateRemoteFoot(r, dt);
    else {
      toWorld(r.horse.group, r.x, r.n, r.h);
      const ground = trackedGroundPose(world, r, r.horse.group.scale.x);
      r.sink = sinkStep(r.sink, world.deepWater(r.x, r.n, stepLimit(r)), dt);
      r.horse.group.position.y = swimY(ground.y, r.horse.bodyCenter, r.sink);
      r.mask = wadeSplash(r.horse, r.mask, r.horse.animate(r.v, dt, 0, 0, r.sink > .3 ? null : ground.at), r, r.sink);
    }
    if (r.pet) updateRemotePet(r, dt);
    r.label.position.set(r.x, gh(r.x, r.n) + (r.foot ? 3.2 : 4.6), -r.n);
    if (r.bubble) { if (now > r.bubbleUntil) { scene.remove(r.bubble); r.bubble = null; } else r.bubble.position.set(r.x, gh(r.x, r.n) + 7.2, -r.n); }
    // Tapaamisbonus: lähelle ratsastaneet kaverit (30 min välein)
    if (Math.hypot(r.x - player.x, r.n - player.n) < 12 && now - (S.meet[r.code] || 0) > 1800000) {
      S.meet[r.code] = now; S.coins += 5; addStat('mood', 10); gainXp(XP.friend, 'friend'); save();
      toast(`Tapasit kaverin: ${r.name}! +5 🪙`);
    }
  }
}

// Kavereiden kodit: rakennetaan vasta, kun pelaaja on lähellä ja kartta-alue on ladattu.
const friendHomes = new Map();                            // koodi -> { read, home, name, stead, world, label }
const friendSteads = () => [...friendHomes.values()].flatMap((h) => h.stead || []);
function toggleHomeShare() {
  if (S.shareHome) {
    S.shareHome = false; homeClearTicks = 32; save(); void netTick();
    toast('🏠 Pelikotisi näkyy vain sinulle'); return;
  }
  openMenu(() => ({ title: '🏠 Jaetaanko kuvitteellinen pelikoti?',
    sub: 'Varmista, ettei koti ole oikean kotisi kohdalla. Jaettuna hyväksytyt kaverit näkevät pelikodin ja kotitallin kartalla. Voit piilottaa ne milloin tahansa.',
    items: [{ label: 'Pidä pelikoti yksityisenä', run: friendsMenu },
      { label: 'Jaa kuvitteellinen pelikoti', run: () => { S.shareHome = true; homeClearTicks = 0; save(); void netTick(); friendsMenu(); } }]
  }));
}
function readFriendHome(f, part) {
  let h = friendHomes.get(f.code);
  if (!h) friendHomes.set(f.code, h = { read: homeReceiver(), home: null });
  h.name = f.name;
  const fresh = h.read(part);
  if (fresh) { clearFriendStead(h); h.home = fresh.home; }
}
function clearFriendStead(h) {
  if (!h.stead) return;
  if (foot?.seat && h.stead.inHouse(player.x, player.n)) foot.seat = null;
  h.stead.remove(); scene.remove(h.label); h.stead = h.label = null;
}
function dropFriendHome(code) { clearFriendStead(friendHomes.get(code)); friendHomes.delete(code); }
const homeSpots = (h) => [{ x: h.x, n: h.n }, { x: h.sx, n: h.sn }];
function canBuildFriendHome(me) {
  const spots = homeSpots(me.home), clear = (list, gap) => list.every((a) => spots.every((b) => Math.hypot(a.x - b.x, a.n - b.n) > gap));
  return spots.every((p) => !missing(p.x, p.n) && world.onLand(p.x, p.n) && !zooVisit?.contains(p.x, p.n)) &&
    clear([player, ...(foot ? [foot] : [])], 12) &&
    clear([S.home, ...[...friendHomes.values()].filter((h) => h !== me && h.stead).map((h) => h.home)].filter(Boolean).flatMap(homeSpots), 17);
}
function updateFriendHomes(dt) {
  const eye = friendHomes.size ? eyeOnGround() : null;
  for (const h of friendHomes.values()) {
    if (!h.home) continue;
    const d = Math.hypot(h.home.x - player.x, h.home.n - player.n);
    if (h.stead && (d > 900 || h.world !== world)) clearFriendStead(h);
    if (!h.stead && d < 700 && canBuildFriendHome(h)) {
      h.stead = createHomestead(scene, world, h.home, h.name); h.world = world;
      h.stead.showKitchen(0, null, false);
      for (const p of homeSpots(h.home)) flora?.clear(p.x, p.n, 11);
      if (h.stead.paddock) flora?.clear(h.home.sx + h.stead.paddock * 8.5, h.home.sn, 6);
      grass?.refresh();
      h.label = makeLabel('🏠 ' + h.name); h.label.scale.set(8, 1.7, 1);
      h.label.position.set(h.home.x, gh(h.home.x, h.home.n) + 8.2, -h.home.n); scene.add(h.label);
    }
    if (h.stead) { h.stead.update(dt, player, eye, h.name); h.label.visible = d < 160 && !h.stead.inHouse(player.x, player.n); }
  }
}
// Kaverin mukana oleva lemmikki: ratsain satulalaukussa, jalan hihnassa.
function petRemote(r, pet) {
  const p = pet && petProduct(pet.id), key = p ? `${pet.id}/${pet.collar}/${pet.coat}` : '';
  if (key === (r.petKey || '')) return;
  if (r.pet) removePetModel(r.pet);
  r.petKey = key; r.petAt = null;
  r.pet = p ? createPetModel(p.kind, p.variant, pet.collar, pet.coat) : null;
  if (r.pet) scene.add(r.pet.group);
  else if (r.leash) r.leash.mesh.visible = false;
}
const remoteHand = new THREE.Vector3(), remoteRing = new THREE.Vector3();
function updateRemotePet(r, dt) {
  const m = r.pet, g = m.group;
  if (r.leash) r.leash.mesh.visible = false;
  if (!r.foot) {
    r.petAt = null; m.setCarried(true); m.update(dt, false);
    g.visible = fitCarriedPet(m, r.horse.petCarrier?.());
    return;
  }
  m.setCarried(false); g.scale.setScalar(1);
  const at = r.foot.at, limit = stepLimit(at);
  r.petAt = followPet(r.petAt, at, dt, (x, n) => (world.walkable(x, n, .18) && !world.inWater(x, n, limit)) || world.wadeable(x, n, .18, limit));
  g.visible = !!r.petAt;
  if (!r.petAt) return;
  g.position.set(r.petAt.x, petLevel(r.petAt, limit), -r.petAt.n); g.rotation.set(0, r.petAt.h, 0);
  m.update(dt, r.petAt.v);
  if (!r.leash) { r.leash = createReins({ color: '#a64b37', half: .012, tall: .012, sag: 2 }); r.leash.mesh.frustumCulled = false; scene.add(r.leash.mesh); }
  r.leash.mesh.visible = true;
  g.updateWorldMatrix(true, true); r.foot.figure.group.updateWorldMatrix(true, true);
  m.leashAnchor.getWorldPosition(remoteRing);
  r.leash.update(0, r.foot.figure.petHand?.(remoteHand) || r.foot.figure.leadHand(remoteHand), remoteRing);
}
// Kaverin koti näkyy vain hänen omassa pelissään: sohvan tilalle piirretään yksinkertainen tuoli.
const stoolParts = () => stoolParts.made ||= { box: new THREE.BoxGeometry(1, 1, 1), wood: new THREE.MeshStandardMaterial({ color: '#8a5a35', roughness: .8 }), cloth: new THREE.MeshStandardMaterial({ color: '#2f7f8c', roughness: .9 }) };
function remoteStool(r, seat, y) {
  if (!seat?.home || friendSteads().some((s) => s.inHouse(r.x, r.n))) { if (r.stool) r.stool.visible = false; return; }
  if (!r.stool) {
    const { box, wood, cloth } = stoolParts(), part = (m, x, py, z, w, h, d) => { const b = new THREE.Mesh(box, m); b.position.set(x, py, z); b.scale.set(w, h, d); b.castShadow = true; r.stool.add(b); };
    r.stool = new THREE.Group(); r.stool.name = 'Kaverin tuoli';
    part(cloth, 0, .95, 0, .52, .1, .5);
    for (const x of [-.21, .21]) for (const z of [-.2, .2]) part(wood, x, .45, z, .06, .9, .06);
    scene.add(r.stool);
  }
  r.stool.visible = true;
  r.stool.position.set(r.x, y, -r.n); r.stool.rotation.y = r.h; r.stool.scale.y = Math.max(.2, seat.y);
}

function updateRemoteFoot(r, dt) {
  const { figure, leading, horse: h, seat } = r.foot;
  if (seat && Math.hypot(r.tx - r.x, r.tn - r.n) < 4) { r.x = r.tx; r.n = r.tn; r.h = r.th; r.v = 0; }   // tarkalleen istuimelle
  r.foot.at ||= {};
  Object.assign(r.foot.at, { x: r.x, n: r.n, h: r.h });
  const floor = trackedGroundPose(world, r.foot.at, 1).y;
  remoteStool(r, seat, floor);
  figure.group.position.set(r.x, floor, -r.n);
  figure.group.rotation.y = r.h;
  walkSplash(r.foot, r.x, r.n, r.h, r.v, dt);
  figure.animate(r.v, dt, leading, seat ? (seat.eat ? 'eat' : 'sit') : null, seat?.y);
  r.horse.group.visible = !!h;
  if (!h) return;
  if (leading) {
    Object.assign(h, leadStep(h, r, Math.abs(r.v), dt));
    h.x += Math.sin(h.h) * h.v * dt; h.n -= Math.cos(h.h) * h.v * dt;
    if (Math.hypot(r.x - h.x, r.n - h.n) > LEAD_BREAK) { h.x = r.x - Math.sin(r.h) * 2.7; h.n = r.n + Math.cos(r.h) * 2.7; }
  } else if (h.to) {                                     // kutsuttu hevonen ravaa uuteen paikkaan
    const dx = h.to.x - h.x, dn = h.to.n - h.n, d = Math.hypot(dx, dn), step = Math.min(d, Math.min(9, Math.max(1.5, d)) * dt);
    if (d > 80 || d < .3) { Object.assign(h, d > 80 ? h.to : {}, { v: 0 }); h.to = null; }
    else { h.x += dx / d * step; h.n += dn / d * step; h.h = Math.atan2(dx, -dn); h.v = step / Math.max(dt, .001); }
  } else h.v = 0;
  const ground = trackedGroundPose(world, h, r.horse.group.scale.x);
  r.horse.group.position.set(h.x, ground.y, -h.n);
  r.horse.group.rotation.y = h.h;
  h.mask = wadeSplash(r.horse, h.mask, r.horse.animate(h.v, dt, 0, 0, ground.at), h);
}

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
function drawFriendsHud() {
  const el = $('#friendsHud');
  const lines = [];
  const heading = Math.atan2(Math.sin(player.h), -Math.cos(player.h));
  for (const r of remote.values()) {
    const dx = r.x - player.x, dn = r.n - player.n, d = Math.hypot(dx, dn);
    let rel = Math.atan2(dx, dn) - heading; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const arrow = ARROWS[(Math.round(rel / (Math.PI / 4)) + 8) % 8];
    lines.push(`<div><b>${esc(r.name)}</b> ${arrow} ${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'}${r.inv ? ' 📣 ' + esc(r.invPoi ? r.invPoi.name : 'kutsu') : ''}</div>`);
  }
  el.innerHTML = lines.length ? '<div class="ttl">Kaverit kartalla</div>' + lines.join('') : '';
  el.style.display = lines.length && started ? 'block' : 'none';
}

function sendInvite(poi) {
  S.invite = { x: poi.x, n: poi.n, t: Date.now() }; // vain koordinaatit, ei tekstiä
  save(); netTick();
  toast(`📣 Kutsu lähetetty: ${poi.name}`);
}

async function addByCode(code) {
  try {
    await api('addFriend', { id: S.id, secret: S.secret, code });
    toast('Pyyntö lähetetty. Jos koodi on voimassa, näette toisenne, kun kaveri lisää sinut takaisin.');
    netTick();
  } catch (e) { toast(String(e.message || e)); }
}

const friendLevel = (f) => { const l = outfits.get(f.code)?.gear?.level; return l ? `⭐ Taso ${l} ${titleOf(l)} · ` : ''; };
function friendsMenu() {
  if (!syncEnabled()) return connectMenu();
  netTick();
  openMenu(() => {
    const items = [];
    for (const f of net.incoming) items.push({ label: `🔔 Kaveripyyntö: ${f.name}`, note: 'Hyväksy vain, jos tunnet hänet ja hän on kertonut aliaksensa', run: () => incomingMenu(f) });
    for (const f of net.friends) {
      const on = f.age < 45000;
      items.push({
        label: `${on ? '🟢' : '⚪'} ${f.name}`,
        note: friendLevel(f) + (on ? (f.x == null ? 'Sijainti ei jaossa' : `${Math.round(Math.hypot(f.x - player.x, f.n - player.n))} m päässä`) : `Viimeksi nähty ${Math.max(1, Math.round(f.age / 60000))} min sitten`),
        run: () => friendMenu(f),
      });
    }
    for (const f of net.outgoing) items.push({ label: `⏳ ${f.name}`, note: 'Odottaa, että hän lisää sinut takaisin', run: () => {}, disabled: true });
    if (!items.length) items.push({ label: 'Ei vielä kavereita', note: 'Lisää kaveri koodilla alta', run: () => {}, disabled: true });
    items.push(
      { label: '💬 Pikaviestit (C)', run: () => chatMenu() },
      { label: '📨 Kutsu kaveri peliin', note:'Jaa kutsulinkki', disabled:!net.code, run: () => inviteShareMenu() },
      ...(S.pendingJoin&&!S.pendingJoin.approved?[{label:'Avaa saapunut kutsu',run:()=>inviteJoinMenu()}]:[]),
      { label: '➕ Lisää kaveri koodilla', run: () => addFriendMenu() },
      { label: S.share ? '📍 Sijainnin jako: päällä' : '🙈 Sijainnin jako: pois', note: 'Vain molemminpuolin lisätyt kaverit näkevät sinut', run: () => { S.share = !S.share; save(); netTick(); } },
      ...(S.home ? [{ label: S.shareHome ? '🏠 Koti näkyy kavereille: kyllä' : '🏠 Koti näkyy kavereille: ei', note: 'Jaa vain kuvitteellinen pelikoti', run: toggleHomeShare }] : []),
      { label: '✏️ Vaihda alias', note: `Nykyinen: ${S.alias}. Kaverit näkevät muutoksen. Kahdella pelaajalla ei voi olla samaa.`, run: () => aliasMenu() },
      { label: '⚙️ Yhteys', run: () => connectMenu() },
      { label: '← Takaisin', run: () => openMainMenu() },
    );
    return { title: 'Kaverit', sub: `Aliasisi: ${S.alias} · kaverikoodisi: ${net.code || (net.err ? '—' : 'haetaan…')}${net.err ? ' · ' + net.err : ''}`, items };
  }, { live: true });
}

function inviteShareMenu(){
  const url=inviteLink(net.code);
  if(!url){toast('Odota, että kaverikoodisi on haettu.');return;}
  const field=document.createElement('input');field.type='text';field.value=url;field.readOnly=true;
  field.setAttribute('aria-label','Jaettava kaverikutsulinkki');field.onclick=()=>field.select();
  const bonus=liveServer&&net.invites;
  openMenu(()=>({title:'Kutsu kaveri peliin',sub:bonus?(S.cloud?
    'Kun uusi pelaaja aloittaa tällä linkillä ja suojaa oman pelitilinsä, molemmat saavat 500 pelieuroa (enintään 5 palkittua kutsua / 24 h).':
    'Voit jakaa linkin heti. Jos haluat 500 pelieuron kutsupalkinnot, suojaa oma pelitilisi ennen kuin kaveri aloittaa.'):
    'Kaveri voi avata pelin linkillä ja lähettää sinulle kaveripyynnön.',
    node:field,items:[
      ...(navigator.share?[{label:'Jaa kaverikutsu',run:async()=>{try{await navigator.share({title:'Laajasalon Ratsut',text:'Tule ratsastamaan kanssani!',url});}catch(e){if(e.name!=='AbortError')field.select();}}}]:[]),
      {label:'Kopioi kutsulinkki',run:async()=>{try{await navigator.clipboard.writeText(url);toast('Kutsulinkki kopioitu!');}catch{field.focus();field.select();toast('Kopioi valittu linkki.');}}},
      ...(bonus&&!S.cloud?[{label:'Suojaa oma pelitili',run:accounts.open}]:[]),
      {label:'← Takaisin',run:friendsMenu}
    ]}));
}
function inviteJoinMenu(){
  const p=S.pendingJoin;
  if(!p||p.approved)return;
  openMenu(()=>({title:'Kaverikutsu',sub:'Kaverikoodi: '+p.code+'. Lähetä pyyntö vain tuntemallesi kaverille. Sijainti näkyy vasta molemminpuolisen hyväksynnän jälkeen, jos sijainnin jako on päällä.',
    items:[{label:'Lähetä kaveripyyntö',run:()=>{p.approved=true;save();if(!syncEnabled()){connectMenu();return;}friendsMenu();}},
      {label:'Ohita kutsu',run:()=>{delete S.pendingJoin;save();closeMenu();}}]}));
}
function incomingMenu(f) {
  openMenu(() => ({
    title: f.name,
    sub: 'Kaveripyyntö. Näet toisenne vasta, kun hyväksyt.',
    items: [
      { label: '✅ Hyväksy', run: async () => { await addByCode(f.code); friendsMenu(); } },
      { label: '🚫 Hylkää', run: async () => { try { await api('removeFriend', { id: S.id, secret: S.secret, code: f.code }); } catch (e) { toast(String(e.message || e)); } await netTick(); friendsMenu(); } },
      { label: '← Takaisin', run: () => friendsMenu() },
    ],
  }));
}

function sendPreset(i) {
  if (Date.now() - lastMsgSent < 3000) { toast('Odota hetki ennen seuraavaa viestiä'); return; }
  lastMsgSent = Date.now();
  S.msg = { i, t: Date.now() }; save(); netTick();
  toast('💬 Lähetetty: ' + PRESETS[i]);
  closeMenu();
}
function chatMenu() {
  if (!syncEnabled()) { toast('Pikaviestit vaativat yhteyden kavereihin'); return friendsMenu(); }
  openMenu(() => ({
    title: 'Pikaviestit', sub: 'Valmiita viestejä. Vapaata kirjoitusta ei ole.',
    items: [...PRESETS.map((t, i) => ({ label: t, run: () => sendPreset(i) })), { label: '← Takaisin', run: () => friendsMenu() }],
  }));
}

function friendMenu(f) {
  openMenu(() => ({
    title: f.name,
    sub: f.age < 45000 ? 'Paikalla' : 'Ei paikalla juuri nyt',
    items: [
      { label: '🧭 Pikamatka kaverin luo', disabled: f.x == null || f.age > 90000, note: f.x == null ? 'Sijainti ei jaossa' : undefined, cost: TRAVEL_COST, run: () => teleport(f.x, f.n, f.name) },
      { label: '🗑️ Poista kaveri', run: async () => { try { await api('removeFriend', { id: S.id, secret: S.secret, code: f.code }); } catch (e) { toast(String(e.message || e)); } await netTick(); friendsMenu(); } },
      { label: '← Takaisin', run: () => friendsMenu() },
    ],
  }));
}

function addFriendMenu() {
  const node = document.createElement('div');
  node.innerHTML = `<input type="text" id="fc" maxlength="10" placeholder="Kaverin koodi" autocapitalize="characters" autocomplete="off"><p class="note">Sinun koodisi: <b>${esc(net.code || '…')}</b>. Anna koodisi ja aliaksesi (<b>${esc(S.alias)}</b>) vain sellaiselle kaverille, jonka kanssa muutenkin viestit tai soitat, ja pyydä hänen koodinsa samalla tavalla. Pelissä ei ole vapaata chattia, vain valmiita viestejä.</p>`;
  const go = document.createElement('button');
  go.className = 'item'; go.textContent = 'Lähetä kaveripyyntö';
  go.onclick = async () => { const c = node.querySelector('#fc').value.trim(); if (c) { await addByCode(c); friendsMenu(); } };
  node.append(go);
  openMenu(() => ({ title: 'Lisää kaveri', sub: 'Syötä kaverin koodi', node, items: [{ label: '← Takaisin', run: () => friendsMenu() }] }));
}

function connectMenu() {
  const node = document.createElement('div');
  node.innerHTML = `${serverBuiltIn ? '' : '<input type="password" id="au" placeholder="Yhteysosoite" autocomplete="off">'}<p class="note">${serverBuiltIn ? 'Ilman yhteyttä' : 'Kavereiden löytämiseen tarvitaan pelin oma yhteysosoite. Ilman osoitetta'} peli toimii yksin. Palvelussa ovat vain pelitunnus, alias, kaveruudet, maastokisojen ajat, hahmon ulkonäkö, valmiit pikaviestit ja jaettu pelimaailman sijainti (ei GPS:ää). Sijainnin voi piilottaa. Jos suojaat pelitilin, myös pelin edistyminen tallentuu pilveen. Kotipaikka jää laitteelle.</p>`;
  openMenu(() => ({
    title: 'Yhteys kavereihin', sub: syncEnabled() ? 'Yhteys on käytössä' : 'Yhteys ei ole käytössä', node,
    items: [
      { label: serverBuiltIn ? 'Yhdistä' : 'Tallenna ja yhdistä', disabled: serverBuiltIn && syncEnabled(), run: () => { const own = node.querySelector('#au')?.value.trim(); if (serverBuiltIn) connectServer(); else if (own) setApiUrl(own); toast(syncEnabled() ? 'Yhdistetään…' : 'Anna ensin yhteysosoite'); closeMenu(); if (syncEnabled()) { netT = 5; setTimeout(friendsMenu, 400); } } },
      { label: 'Katkaise yhteys', disabled: !syncEnabled(), run: () => { setApiUrl(''); Object.assign(net, { code: null, friends: [], incoming: [], outgoing: [], ok: false, err: '' }); for (const [c, r] of remote) dropRemote(c, r); toast('Yhteys katkaistu'); closeMenu(); } },
      { label: '← Takaisin', run: () => openMainMenu() },
    ],
  }));
}

// ---------- Valikot ----------
function zooGateAction() {
  if (!zooVisit || player.swim || zooVisit.hasAccess(S)) return null;
  if (!zooVisit.boothNear(player)) return zooVisit.boundaryNear(player)
    ? { label: 'Korkeasaari · lippu portilta', run: () => toast('Osta pelilippu Korkeasaaren karttamerkiltä.') } : null;
  if (!foot) return { label: 'Korkeasaari · nouse satulasta ostaaksesi lipun', run: () => toast('Nouse satulasta (R tai satulapainike).') };
  return { label: 'Korkeasaari · liput', run: () => openMenu(() => ({
    title: 'Korkeasaaren portti', sub: `Pelilippu ${ZOO_TICKET_PRICE} pelieuroa · saldo ${Math.floor(S.coins)} pelieuroa`,
    items: [
      { label: `Osta lippu · ${ZOO_TICKET_PRICE} pelieuroa`, run: () => {
        if (!foot || !zooVisit?.boothNear(player) || !homeworkGuard()) return;
        if (buyZooTicket(S) === 'short') { toast('Ei tarpeeksi pelieuroja Korkeasaaren lippuun.'); return; }
        save(); closeMenu(); refreshHud(); toast('Korkeasaaren pelilippu on voimassa!');
      } },
      { label: 'Peruuta', run: () => closeMenu() },
    ],
  })) };
}

// ---------- Koulu ja päivittäiset läksyt ----------
// Suomen kellonaika on yhteinen kaikille pelaajille. Edistymistä ei
// lähetetä kaveripalveluun eikä oikeaa ikää kysytä.
function homeworkDue(){return !!world?.schools?.some(s=>s.hitchValid)&&homeworkLocked(S.homework);}
let homeworkTickAt=-1, homeworkView=false, lastHomeworkDue=null;
function tickHomework(){
  const now=Date.now(), second=Math.floor(now/1000);
  if(second===homeworkTickAt)return;
  homeworkTickAt=second;
  const before=lastHomeworkDue,day=S.homework.day;
  if(advanceHomework(S.homework,now))save();
  const due=homeworkDue();lastHomeworkDue=due;
  if(due&&(!before||day!==S.homework.day)){
    if(courses?.active)courses.cancel('Läksyt aktivoituivat. Tee ne kotona tai koulussa ja aloita kisa uudelleen.');
    if(menuBuild&&!homeworkView&&started)closeMenu();
    toast('📚 Läksyt odottavat! Tee yksi aine, niin muut toiminnot avautuvat.');
  }
  const b=$('#homeworkHud'),count=homeworkProgress(S.homework);
  b.hidden=!world?.schools?.some(s=>s.hitchValid);
  b.textContent=(due?'🔒 ':'📚 ')+'Läksyt '+count+'/3'+(due?' · tee yksi aine':'');
  b.classList.toggle('due',due);
}
function homeworkGuard(){
  // Check again inside every purchase/action, including at the hour boundary
  // with an old menu open.
  if(advanceHomework(S.homework))save();
  if(!homeworkDue())return true;
  if(courses?.active)courses.cancel('Läksyt aktivoituivat.');
  toast('🔒 Tee läksyt ensin kotona tai koulussa. Avaa pelivalikon Läksyt.');
  return false;
}
function schoolContext(){
  if(!world)return null;
  const inside=world.schoolAt?.(player.x,player.n);
  if(inside)return {school:inside,action:schoolInteraction(inside,player,foot)};
  for(const school of world.schools||[]){
    const action=schoolInteraction(school,player,foot);
    if(action)return {school,action};
  }
  return null;
}
function schoolAction(){
  const match=schoolContext(),school=match?.school,action=match?.action;
  if(!action)return null;
  if(foot?.seat?.school===school?.id && foot?.seat?.school)return {label:'Jatka läksyjä / nouse pulpetista',run:()=>homeworkMenu()};
  return {label:action.label,run:()=>{
    if(action.type==='guide')return toast(action.label);
    if(action.type==='tie'&&foot&&!foot.tiedSchool&&!foot.tiedMall){
      setLeading(false);
      Object.assign(foot,{x:school.hitch.x,n:school.hitch.n,h:school.hitch.h,v:0,calling:false,tiedSchool:school.id});
      toast('Hevonen on kiinni. Kävele luokkaan ja valitse pulpetti.');showMountButton();
    }else if(action.type==='untie'&&foot?.tiedSchool===school.id){
      foot.tiedSchool=null;setLeading(true,'Hevonen irrotettu.');
    }else if(action.type==='desk'&&foot&&!foot.leading){
      sitDown(action.desk.spot||action.desk.seat||action.desk);
      foot.seat.school=school.id;
      homeworkMenu();
    }
  }};
}
function travelToSchool(school){
  if(advanceHomework(S.homework))save();
  if(loadingArea||!school.hitchValid)return false;
  const p=school.hitch,area=missing(p.x,p.n);
  if(area){void loadArea(area,()=>{if(travelToSchool(school)&&big.open)closeBigMap();});return false;}
  if(!homeworkDue())return teleport(p.x,p.n,school.name,true);
  courses?.cancel();roofRide=null;
  mountUp();Object.assign(player,p,{v:0,y:0,vy:0,swim:false,sink:0});
  cameraJump=true;camOffYaw=0;closeMenu();closeBigMap();save();
  toast('🏫 '+school.name+' · kiinnitä hevonen ja mene luokkaan.');
  return true;
}
// Läksypaikka: koulun pulpetti tai oman kodin ruokapöytä
function homeworkDesk(){
  const seat=foot?.seat;
  if(seat?.school&&world.schoolAt?.(player.x,player.n))return 'school';
  return seat?.desk&&homestead?.inHouse(player.x,player.n)?'home':null;
}
function travelHomeToStudy(){
  if(advanceHomework(S.homework))save();
  if(loadingArea||!S.home||!homestead)return false;
  if(!homeworkDue())return teleport(S.home.x,S.home.n,'Koti');
  const area=missing(S.home.x,S.home.n);
  if(area){void loadArea(area,travelHomeToStudy);return false;}
  const front=homestead.houseFront;
  courses?.cancel();roofRide=null;
  mountUp();Object.assign(player,front,world.findFree(front.x,front.n,40,1.2)||{},{v:0,y:0,vy:0,swim:false,sink:0});
  cameraJump=true;camOffYaw=0;closeMenu();closeBigMap();save();
  toast('🏠 Kotona! Mene ovesta sisään ja istu ruokapöytään.');
  return true;
}
function homeworkMenu(){
  if(advanceHomework(S.homework))save();
  const desk=homeworkDesk(),atHome=!!homestead?.inHouse(player.x,player.n);
  const schools=(world.schools||[]).filter(s=>s.hitchValid).sort((a,b)=>Math.hypot(a.hitch.x-player.x,a.hitch.n-player.n)-Math.hypot(b.hitch.x-player.x,b.hitch.n-player.n));
  openMenu(()=>({
    title: '📚 Päivän läksyt · 3. luokka',
    sub: homeworkProgress(S.homework)===3?'Kaikki päivän läksyt tehty!':homeworkDue()?'🔒 Tee yksi 20 kysymyksen aine, niin muut tehtävät, ostokset ja huolto avautuvat.':'Seuraava velvoite tasatunnilla. Voit tehdä loput jo nyt.',
    items:[
      ...SUBJECTS.filter(sub=>dailySubjects(S.homework).includes(sub.id)).map(sub=>{
        const progress=S.homework.subjects[sub.id]?.index||0;
        return {label:sub.label+' · '+progress+'/20',note:progress===20?'✓ Tehty tänään':desk?'Oikein +2 €, väärin −1 €':'Istu kotona ruokapöytään tai koulussa pulpettiin',disabled:!desk||progress===20,run:()=>homeworkQuiz(sub.id)};
      }),
      ...(desk?[{label:desk==='home'?'Nouse pöydästä':'Nouse pulpetista',run:()=>{standUp();closeMenu();}}]:[...(S.home&&!atHome?[{label:'🏠 Koti',note:homeworkDue()?'Ilmainen kotimatka':'Pikamatka 3 €',run:()=>travelHomeToStudy()}]:[]),...schools.map(s=>({label:'🏫 '+s.name,note:homeworkDue()?'Ilmainen koulumatka':'Pikamatka 3 €',run:()=>travelToSchool(s)}))]),
      {label:'Sulje',run:closeMenu},
    ]
  }),{homework:true});
}
function homeworkQuiz(id,feedback=null){
  if(!homeworkDesk())return homeworkMenu();
  const sub=SUBJECTS.find(s=>s.id===id);
  if(!sub)return homeworkMenu();
  const attempt=beginHomework(S.homework,id,drawHomework);save();
  const day=S.homework.day;
  openMenu(()=>{
    if(day!==S.homework.day)return {title:'📚 Uusi päivä',sub:'Päivän läksyt ovat vaihtuneet.',items:[{label:'Valitse aine',run:homeworkMenu}]};
    const index=attempt.index,done=index===20,q=attempt.questions[index];
    const node=document.createElement('div');node.className='homework-question';
    if(feedback){
      const f=document.createElement('p');f.className=feedback.correct?'correct':'wrong';
      f.textContent=feedback.correct?'✓ Oikein! +2 €':'Oikea vastaus: '+feedback.answer+' · −'+(-feedback.delta)+' €';node.append(f);
    }
    const p=document.createElement('h3');
    p.textContent=done?'Valmis! '+attempt.correct+'/20 oikein':q.question;node.append(p);
    return {title:'📚 '+sub.label,sub:'3. luokka · '+index+'/20 · saldo '+Math.floor(S.coins)+' €',node,
      items:done?[{label:'Tehty · '+(attempt.earned>=0?'+':'')+attempt.earned+' €',disabled:true,run:()=>{}},{label:'← Valitse toinen aine',run:homeworkMenu}]:
      [...q.choices.map((choice,i)=>({label:choice,run:()=>{
        const result=answerHomework(S.homework,id,day,index,i,S.coins);
        if(!result)return homeworkMenu();
        S.coins=result.coins;
        gainXp((result.correct?XP.answer:0)+(result.done?XP.subject:0));save();refreshHud();homeworkTickAt=-1;tickHomework();
        homeworkQuiz(id,result);
      }})),{label:'← Keskeytä ja jatka myöhemmin',run:homeworkMenu}]};
  },{homework:true});
}
$('#homeworkHud').addEventListener('click',homeworkMenu);
$('#levelHud').addEventListener('click',levelMenu);

function mallContext(){
  if(!world)return null;
  const inside=world.mallAt(player.x,player.n);
  if(inside)return {mall:inside,action:mallInteraction(inside,player,foot)};
  for(const mall of world.malls){
    const action=mallInteraction(mall,player,foot);
    if(action)return {mall,action};
  }
  return null;
}
function currentMallName(){return mallContext()?.mall.name||nearest?.name||'Kauppakeskus';}
function mallAction() {
  const match=mallContext(),mall=match?.mall,action=match?.action;
  if (!action) return null;
  return { label:action.label, run: () => {
    if (action.type === 'guide') return toast(action.label);
    if (action.type === 'tie' && foot && !foot.tiedMall && !foot.tiedSchool) {
      setLeading(false);
      Object.assign(foot,{x:mall.hitch.x,n:mall.hitch.n,h:mall.hitch.h,v:0,calling:false,tiedMall:mall.id});
      toast('Hevonen on kiinni. Voit kävellä kauppakeskukseen lasiovista.'); showMountButton();
    } else if (action.type === 'untie' && foot?.tiedMall===mall.id) {
      foot.tiedMall=null; setLeading(true,'Hevonen irrotettu. Voit taluttaa sen tai nousta satulaan.');
    } else if (action.type === 'equipment' && homeworkGuard()) riderShop('Ratsastustarvikkeet · '+mall.name,false);
    else if (action.type === 'pets' && homeworkGuard()) petStore();
    else if (action.type === 'food' && homeworkGuard()) openMenu(() => ({
      title: '🛒 '+action.shop.name+' · '+mall.name,
      sub: 'Herkkuja, porkkanoita ja vettä. Sama pelikassa kuin kioskeilla.',
      items: [...shopItems(mallStore(mall, action.shop.name)), ...snackItems(), { label: 'Takaisin käytävälle', run: closeMenu }],
    }), { live: true });
  }};
}
function interact() {
  if (menuBuild) return;
  if(advanceHomework(S.homework))save();
  const school=schoolAction();if(school)return school.run();
  if(world.schoolAt?.(player.x,player.n))return toast('Valitse vapaa pulpetti ja paina toimintopainiketta.');
  if(homeworkDue()){
    const mall=mallContext();if(['tie','untie','guide'].includes(mall?.action?.type))return mallAction()?.run();
    const home=homeAction();if(home)return home.run?.();
    return homeworkMenu();
  }
  const zoo = zooGateAction(); if (zoo) return zoo.run();
  const rescue = animals?.action(player);
  if (rescue) {
    const message = rescue.run();
    if (message) { save(); refreshHud(); toast(message); }
    return;
  }
  const home = homeAction();
  if (home) return home.run?.();
  const task = questInteraction();
  if (task) return doQuestInteraction(task);
  const mall=mallAction(); if (mall) return mall.run();
  if (world.mallAt(player.x,player.n)) return toast('Kulje keskikäytävältä haluamasi myymälän ovelle.');
  if (!nearest) return;
  if(nearest.cat==='school'&&!nearest.schoolId)return toast('Tämän koulun luokka ei ole käytettävissä kartan rajojen sisällä. Valitse Läksyt-valikosta toinen koulu.');
  if (nearest.type === 'stable' || nearest.type === 'homestable') stableMenu(nearest);
  else if (nearest.shop) {
    if (nearest.mallId) return toast('Ratsastusliike on kauppakeskuksen sisällä. Kulje sisään jalan.');
    riderShop();
  }
  else if (nearest.type === 'kiosk' || nearest.type === 'landmark') hangoutMenu(nearest);
  else if (nearest.type === 'home') openMainMenu();
  else if (nearest.type === 'course') courseMenu(nearest.course);
  else if (nearest.type === 'bmx') toast('Vapaa harjoittelu · aja radalle ja hyppää tavallisella hyppypainikkeella.');
}

const TRAVEL_COST = 3;   // kolikkoa / pikamatka
function teleport(x, n, label, exact = false, cost = TRAVEL_COST) {
  if(advanceHomework(S.homework))save();
  const school=(world?.schools||[]).find(m=>m.hitchValid&&Math.hypot(m.hitch.x-x,m.hitch.n-n)<.1);
  if(homeworkDue()){if(school)return travelToSchool(school);if(!homeworkGuard())return false;}
  if (S.coins < cost) { toast(`Pikamatka maksaa ${cost} 🪙. Kolikoita saa ratsastamalla.`); return false; }
  if(loadingArea)return false;
  const area=missing(x,n);
  if(area){
    void loadArea(area,()=>{
      if(teleport(x,n,label,exact,cost) && big.open)closeBigMap();
    });
    return false;
  }
  S.coins -= cost;
  if (courses?.active) courses.cancel('Aikakisa keskeytettiin pikamatkan vuoksi');
  mountUp();   // hevonen tulee mukaan
  // Kotona perille tullaan oven eteen, kasvot taloon päin; kaupalla ovi on edessä
  const store = exact && groceries.find((g) => g.door && g.x === x && g.n === n);
  const front = !homestead ? null : x === S.home.x && n === S.home.n ? homestead.houseFront : x === S.home.sx && n === S.home.sn ? homestead.barnFront : null;
  const f = exact ? { x, n } : front ? world.findFree(front.x, front.n, 40, 1.2) || front : world.findFree(x + 12, n + 6, 40, 1.5) || { x, n };
  const destination = zooVisit?.travelDestination(f, S) || f;
  const gateRedirect = destination !== f;
  roofRide=null; player.y=player.vy=0;
  player.x = destination.x; player.n = destination.n; player.v = 0;
  player.h = gateRedirect ? 0 : store ? facing(x, n, ...store.door) : facing(f.x, f.n, x, n) + (front ? 0 : Math.PI);
  camOffYaw = 0;
  closeMenu();
  toast('Perillä: ' + (gateRedirect ? 'Korkeasaaren portti' : label) + (cost ? ` · −${cost} 🪙` : ''));
  save();
  return true;
}

function travelMenu() {
  openMenu(() => ({
    title: 'Pikamatka',
    sub: `Valitse määränpää · matka maksaa ${TRAVEL_COST} 🪙`,
    items: [
      ...(S.home ? [{ label: '🏠 Koti', cost: TRAVEL_COST, run: () => teleport(S.home.x, S.home.n, 'koti') }, { label: '🐴 Kotitalli', cost: TRAVEL_COST, run: () => teleport(S.home.sx, S.home.sn, 'kotitalli') }] : []),
      ...pois.filter((p) => p.type === 'stable').map((p) => ({ label: '🐴 ' + p.name, cost: TRAVEL_COST, run: () => teleport(p.x, p.n, p.name) })),
      ...pois.filter((p) => p.type === 'course' || p.type === 'bmx').map((p) => ({ label: p.emoji + ' ' + p.name, cost: TRAVEL_COST, run: () => teleport(p.x, p.n, p.name, p.type === 'bmx') })),
      ...pois.filter((p) => ['kiosk', 'landmark', 'zoo-gate'].includes(p.type)).map((p) => ({ label: p.emoji + ' ' + p.name, cost: p.schoolId&&homeworkDue()?0:TRAVEL_COST, run: () => teleport(p.x, p.n, p.name, p.shop || !!p.schoolId || p.type === 'zoo-gate') })),
      { label: '← Takaisin', run: () => openMainMenu() },
    ],
  }));
}

// ---------- Hevosen muokkaus: rotu, merkit, värit + esikatselu ----------
let prev = null;
function renderPreview(cv, coat, look, riderLook = null, inspect = '', previewOptions = null) {
  const W = 320, Hh = 200;
  if (!prev) {
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#bcd6e6');
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a9a7a, 1.5));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 7, 5); sc.add(d);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshLambertMaterial({ color: '#7f9a62' }));
    ground.rotation.x = -Math.PI / 2; sc.add(ground);
    const cam = new THREE.PerspectiveCamera(34, W / Hh, 0.1, 50);
    const rt = new THREE.WebGLRenderTarget(W, Hh, { samples: 4 });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    prev = { sc, cam, rt, buf: new Uint8Array(W * Hh * 4), horse: null };
  }
  if (prev.horse) { prev.sc.remove(prev.horse.group); prev.horse.dispose(); }
  const tackPreview = !!previewOptions?.tack;
  prev.horse = (tackPreview ? createHorse : (previewOptions?.mountFactory || createHorse))({ coat, look, withRider: !tackPreview && !!riderLook, riderLook, gear: gearOf(),
    ...(tackPreview ? {tack: previewOptions.tack} : {}) });
  prev.horse.group.rotation.y = previewOptions?.angle || 0;
  if (tackPreview || (prev.horse.vehicle && !riderLook)) {
    // Show tack unobstructed by the rider. Only the blanket inspection uses
    // the dismounted state; the real horse/equipment never changes.
    if (tackPreview) prev.horse.setTack(previewOptions.tack, previewOptions.mounted);
    // Frame the whole actual model at any rotation, from ponies to tall horses.
    const box = new THREE.Box3().setFromObject(prev.horse.group,true), center = box.getCenter(new THREE.Vector3());
    const out = new THREE.Vector3(-4.65, 1, -1.8).normalize();
    const right = new THREE.Vector3(0,1,0).cross(out).normalize(), up = out.clone().cross(right);
    const v = Math.tan(prev.cam.fov*Math.PI/360)*.90,h=v*prev.cam.aspect;
    let distance=0;
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const p=new THREE.Vector3(x,y,z).sub(center);
      distance=Math.max(distance,p.dot(out)+Math.max(Math.abs(p.dot(right))/h,Math.abs(p.dot(up))/v));
    }
    prev.cam.position.copy(center).addScaledVector(out,distance);
    prev.cam.lookAt(center);
  } else if (inspect === 'whole') {
    prev.cam.position.set(5.1, 2.3, 4.9); prev.cam.lookAt(0, 1.35, .15);
  } else if (riderLook) {
    const focus = prev.horse.riderFocus;
    const hairPreview = ['hairColor', 'hairLength', 'hairStyle'].includes(inspect);
    const facePreview = ['skin', 'eyeColor', 'faceDetail', 'glasses', 'helmet'].includes(inspect);
    const rear = hairPreview && ['tied','braid','pigtails','bun'].includes(riderLook.hairStyle);
    if (hairPreview || facePreview) {
      // The small face and hair details are legible in the wardrobe preview.
      prev.cam.position.set(hairPreview ? 1.45 : .8, focus + .18, rear ? -1.18 : 1.66);
      prev.cam.lookAt(0, focus - (hairPreview ? .12 : .035), .04);
    } else if (['shirtStyle','shirt','shirtPattern'].includes(inspect)) {
      prev.cam.position.set(.9, focus-.15, 1.65); prev.cam.lookAt(0, focus-.29, .06);
    } else {
      prev.cam.position.set(3.35, focus + 0.15, 2.85);
      prev.cam.lookAt(0, focus - 0.42, 0.16);
    }
  } else {
    prev.cam.position.set(-5.4, 2.4, 5.2);
    prev.cam.lookAt(0, 1.35, 0.3);
  }
  prev.sc.add(prev.horse.group);
  renderer.setRenderTarget(prev.rt);
  renderer.render(prev.sc, prev.cam);
  renderer.setRenderTarget(null);
  renderer.readRenderTargetPixels(prev.rt, 0, 0, W, Hh, prev.buf);
  cv.width = W; cv.height = Hh;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(W, Hh);
  for (let y = 0; y < Hh; y++) img.data.set(prev.buf.subarray((Hh - 1 - y) * W * 4, (Hh - y) * W * 4), y * W * 4);
  ctx.putImageData(img, 0, 0);
}

function drawTraits(table, t, vehicle = false) {
  table.replaceChildren(...traitRows(t, vehicle).map((row) => {
    const tr = document.createElement('tr');
    tr.append(...row.map((text, i) => { const cell = document.createElement(i ? 'td' : 'th'); cell.textContent = text; return cell; }));
    return tr;
  }));
}
function horseEditor(withName) {
  const st = { coat: S.coat, ...decodeLook(vehicleFromLook(S.look) ? S.horseLook : S.look), vehicle: vehicleFromLook(S.look) };
  const node = document.createElement('div');
  node.innerHTML = (withName ? `<input type="text" id="hn" maxlength="14" value="${esc(S.name)}">` : '') +
    '<canvas class="hprev"></canvas><p class="note" id="binfo"></p><table class="traits" aria-label="Kulkupelin ominaisuudet"></table><div id="rows"></div>';
  const cv = node.querySelector('canvas'), rows = node.querySelector('#rows'), info = node.querySelector('#binfo');
  const coatNames = ['Punaruskea', 'Ruskea', 'Tummanruskea', 'Musta', 'Vaaleanharmaa', 'Kullanruskea', 'Harmaa', 'Vaalea'];
  const look = () => vehicleLook(st.vehicle) ?? encodeLook(st);
  const refresh = () => {
    const item = st.vehicle ? VEHICLES[st.vehicle] : BREEDS[st.breed];
    info.textContent = `${item.label || item.name}: ${item.info}`;
    drawTraits(node.querySelector('.traits'), traitsOf(st.vehicle || st.breed), !!st.vehicle);
    renderPreview(cv, st.coat, look(), null, '', {mountFactory:ownMount});
  };
  const row = (title, opts, key, color) => {
    const h = document.createElement('div'); h.className = 'rlabel'; h.textContent = title;
    const box = document.createElement('div'); box.className = color ? 'swatches' : 'chips';
    opts.forEach((o, i) => {
      const el = document.createElement(color ? 'span' : 'button');
      if (color) {
        el.style.background = o; el.title = (key === 'coat' ? coatNames : MANE_NAMES)[i];
        el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', title + ': ' + el.title);
        el.onkeydown = (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); el.click(); }
        };
      } else el.textContent = o;
      const val = color && key === 'coat' ? o : i;
      const sel = () => (st[key] === val);
      const mark = (el, selected) => { el.classList.toggle('sel', selected); el.setAttribute('aria-pressed', selected); };
      mark(el, sel());
      el.onclick = () => { st[key] = val; box.querySelectorAll(':scope > *').forEach((x, j) => mark(x, (color && key === 'coat' ? opts[j] : j) === val)); refresh(); };
      box.append(el);
    });
    rows.append(h, box);
  };
  const build = () => {
    rows.textContent = '';
    const breedRow = document.createElement('label');
    breedRow.className = 'rider-filter';
    breedRow.append('Rotu / kulkupeli');
    const breed = document.createElement('select');
    breed.setAttribute('aria-label', 'Rotu / kulkupeli');
    BREEDS.forEach((b, i) => breed.add(new Option(b.name, i)));
    Object.entries(VEHICLES).forEach(([id, v]) => breed.add(new Option(v.label, id)));
    breed.value = st.vehicle || String(st.breed);
    breedRow.append(breed);
    const example = document.createElement('div');
    example.className = 'chips';
    const applyExample = document.createElement('button');
    applyExample.type = 'button'; applyExample.textContent = 'Käytä rodun esimerkkiväritystä';
    applyExample.hidden = !BREEDS[st.breed].example;
    applyExample.onclick = () => { Object.assign(st, BREEDS[st.breed].example); build(); rows.querySelector('.chips button')?.focus(); };
    example.append(applyExample);
    breed.onchange = () => {
      st.vehicle = Object.hasOwn(VEHICLES, breed.value) ? breed.value : null;
      if (!st.vehicle) st.breed = Number(breed.value);
      build();
      rows.querySelector('select')?.focus();
    };
    if (st.vehicle) { rows.append(breedRow); row('Väri', COATS, 'coat', true); refresh(); return; }
    rows.append(breedRow, example);
    row('Turkin väri', COATS, 'coat', true);
    row('Otsa', FACE_NAMES, 'face');
    row('Jalat', SOCK_NAMES, 'socks');
    row('Kuvio', BODY_NAMES, 'body');
    row('Väritys', PAT_NAMES, 'pat');
    row('Harjan ja hännän väri', MANES, 'mane', true);
    const rnd = document.createElement('div'); rnd.className = 'chips'; rnd.style.cssText = 'margin-top:10px';
    rnd.innerHTML = '<button type="button">🎲 Arvo uusi hevonen</button>';
    rnd.firstChild.onclick = () => { Object.assign(st, decodeLook(randomLook()), { coat: COATS[Math.floor(Math.random() * COATS.length)] }); build(); };
    rows.append(rnd);
    refresh();
  };
  build();
  return { node, st, get look() { return look(); } };
}
function saveMountEditor(ed) {
  S.name = (ed.node.querySelector('#hn').value.trim() || 'Salama').slice(0, 14);
  S.coat = ed.st.coat;
  S.horseLook = encodeLook(ed.st);
  S.look = ed.look;
}

function horseMenu() {
  const ed = horseEditor(true);
  openMenu(() => ({
    title: 'Oma kulkupeli', sub: 'Nimi, rotu tai ajoneuvo ja värit', node: ed.node,
    items: [{ label: 'Tallenna', run: () => { saveMountEditor(ed); rebuildHorse(); save(); refreshHud(); closeMenu(); } }],
  }));
}

function replaceRider(look) {
  S.rider = look;
  if (started) rebuildHorse();
  save();
  if (started) refreshHud();
}

function riderPanel({ shop = false, onboarding = null, mountFactory = null } = {}) {
  const view = { ...S.rider };
  const draft = { ...S.rider };
  const groups = shop ? RIDER_CATALOG.filter((g) => g.options.some((opt) => opt.price)) : RIDER_CATALOG;
  let group = shop ? groups.find((g) => g.key === 'shirt') : groups[0];
  let selected = null, angle = 0;
  const node = document.createElement('div');
  node.className = 'rider-panel';
  const cv = document.createElement('canvas');
  cv.className = 'hprev';
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Ratsastajan esikatselu');
  const turn = document.createElement('div'); turn.className = 'chips';
  for (const [label,step] of [['↶ Käännä',-Math.PI/4],['Käännä ↷',Math.PI/4]]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.onclick = () => { angle += step; draw(); }; turn.append(b);
  }
  const label = document.createElement('label');
  label.className = 'rider-filter';
  label.textContent = 'Kategoria';
  const select = document.createElement('select');
  for (const g of groups) select.add(new Option(g.title, g.key));
  select.value = group.key;
  label.append(select);
  const items = document.createElement('div');
  items.className = 'chips rider-options';
  const status = document.createElement('p');
  status.className = 'note';
  status.setAttribute('aria-live', 'polite');
  const buy = document.createElement('button');
  buy.className = 'item rider-buy';
  buy.hidden = true;
  node.append(cv, turn, label, items, status);
  if (shop) node.append(buy);
  const draw = () => renderPreview(cv, onboarding?.st.coat || S.coat, onboarding?.look ?? S.look, view, group.key, {angle,mountFactory});

  const updateSelection = () => {
    for (const btn of items.children) {
      const current = btn.dataset.option === (shop ? selected?.id : draft[group.key]);
      btn.classList.toggle('sel', current);
      btn.setAttribute('aria-pressed', String(current));
    }
    if (!shop) return;
    const owned = ownsRiderOption(S.riderOwned, group.key, selected);
    const equipped = owned && S.rider[group.key] === selected?.id;
    const affordable = selected && S.coins >= selected.price;
    const balance = `Kolikoita: ${Math.floor(S.coins)}.`;
    status.textContent = !selected ? balance + ' Valitse tuote sovittaaksesi.' :
      equipped ? balance + ' Käytössä.' :
      owned ? balance + ' Omistat jo tämän.' :
      affordable ? balance + ' Sovitus on ilmainen.' : balance + ' Tähän ei vielä riitä kolikoita.';
    buy.hidden = !selected;
    buy.disabled = !selected || equipped || (!owned && !affordable);
    buy.textContent = !selected ? '' : equipped ? 'Käytössä' : owned ? 'Ota käyttöön' : `Osta ja ota käyttöön · ${selected.price} 🪙`;
  };
  const populate = () => {
    items.replaceChildren();
    for (const opt of group.options) {
      const owned = ownsRiderOption(S.riderOwned, group.key, opt);
      if (shop && !opt.price) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.option = opt.id;
      btn.textContent = opt.label + (owned ? '' : ` · ${opt.price} 🪙`);
      if (opt.color) btn.style.setProperty('--swatch', opt.color);
      btn.onclick = () => {
        if (shop) {
          selected = opt;
          Object.assign(view, S.rider, { [group.key]: opt.id });
        } else if (owned) {
          draft[group.key] = opt.id;
          Object.assign(view, draft);
          status.textContent = 'Tallenna ottaaksesi muutokset käyttöön.';
        } else {
          status.textContent = `${opt.label} on myynnissä kauppakeskusten ratsastusliikkeissä (${opt.price} 🪙).`;
          return;
        }
        draw();
        updateSelection();
      };
      items.append(btn);
    }
    updateSelection();
  };
  select.onchange = () => {
    group = groups.find((g) => g.key === select.value);
    selected = null; angle = 0;
    if (shop) Object.assign(view, S.rider);
    draw();
    populate();
  };
  buy.onclick = () => {
    if (!shop || !selected || S.rider[group.key] === selected.id) return;
    if (!ownsRiderOption(S.riderOwned,group.key,selected) && !homeworkGuard())return;
    if (!ownsRiderOption(S.riderOwned, group.key, selected)) {
      const result = buyRiderOption(S.riderOwned, S.coins, group.key, selected.id);
      if (!result) return updateSelection();
      S.coins = result.coins;
      S.riderOwned = result.owned;
    }
    replaceRider({ ...S.rider, [group.key]: selected.id });
    populate();
    const active = [...items.children].find((btn) => btn.dataset.option === selected.id);
    active?.focus();
  };
  if (!shop) status.textContent = 'Perusvalinnat ja jo ostetut vaatteet voi vaihtaa ilmaiseksi.';
  draw();
  populate();
  return { node, draft };
}

function riderMenu(onboarding = null) {
  const ed = riderPanel({ onboarding, mountFactory:ownMount });
  const back = () => onboarding ? startMenu(onboarding) : openMainMenu();
  openMenu(() => ({
    title: 'Oma ratsastaja',
    sub: 'Muokkaa ulkonäköä ja vaihda omistamasi vaatteet ja varusteet.',
    node: ed.node,
    closable: !onboarding,
    items: [
      { label: 'Tallenna ratsastaja', run: () => { replaceRider(ed.draft); back(); } },
      { label: '← Takaisin tallentamatta', run: back },
    ],
  }));
}

function riderShop(title='Kauppakeskus Saari', snacks=true) {
  const ed = riderPanel({ shop: true, mountFactory:ownMount });
  openMenu(() => ({
    title: '🛍️ '+title,
    sub: 'Sovita vaatteita, varusteita ja hiustyylejä. Maksa pelissä ansaituilla kolikoilla.',
    node: ed.node,
    items: [{ label: '🐴 Satulahuovat, loimet ja satulalaukut', run: () => tackMenu(true) }, ...(!world.mallAt(player.x,player.n)?[{label:'🐾 Lemmikkikauppa',run:petStore}]:[]), ...(snacks ? snackItems() : []), { label: 'Poistu kaupasta', run: closeMenu }],
  }));
}

// ---------- Hevosen varusteet ja lemmikit (sama pelikassa) ----------
const atPetHome = () => !!(S.home && homestead && (homestead.inHouse(player.x,player.n,0) || Math.hypot(player.x-homestead.houseFront.x,player.n-homestead.houseFront.n)<5));
function atPetStore(){
  const match=mallContext();
  return match?match.action?.type==='pets':!!nearest?.shop&&!nearest.mallId;
}
function atTackStore(){
  const match=mallContext();
  return match?match.action?.type==='equipment':!!nearest?.shop&&!nearest.mallId;
}
function petResult(result,success){
  if(result==='ok'){horse?.setTack?.(S.tack,!foot);save();refreshHud();toast(success);return true;}
  if(result==='short')toast('Ei tarpeeksi pelieuroja 🪙');
  else if(result==='pet')toast('Jätä mukana oleva lemmikki ensin kotiin.');
  else if(result==='home')toast('Vie lemmikki oman kodin luo.');
  else if(result==='owned')toast('Omistat tämän jo.');
  else toast('Valinta ei ole käytettävissä.');
  return false;
}
function tackMenu(shop=false){
  openMenu(()=>({title:shop?'Hevosen varustekauppa':'Hevosen omat varusteet',sub:`Satulahuopa, loimi ja lemmikkilaukku · ${Math.floor(S.coins)} 🪙`,items:[
    ...Object.entries(TACK_CATALOG).map(([key,g])=>({label:g.label,run:()=>tackOptions(key,shop)})),
    {label:'← Takaisin',run:()=>shop?riderShop('Ratsastustarvikkeet · '+currentMallName(),false):openMainMenu()},
  ]}));
}
function tackOptions(key,shop){
  const g=TACK_CATALOG[key];if(!g)return;
  const equippedId=()=>key==='saddlebag'?(S.tack.saddlebag?'bag':'none'):S.tack[key];
  let selected=g.options.find(o=>o.id===equippedId())||g.options[0],angle=0;
  const node=document.createElement('div');node.className='rider-panel';
  const cv=document.createElement('canvas');cv.className='hprev';cv.setAttribute('role','img');cv.setAttribute('aria-label','Hevosen varusteiden esikatselu');
  const turn=document.createElement('div');turn.className='chips';
  for(const [label,step] of [['↶ Käännä',-Math.PI/4],['Käännä ↷',Math.PI/4]]) {
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{angle+=step;draw();};turn.append(b);
  }
  const choices=document.createElement('div');choices.className='chips rider-options';
  const status=document.createElement('p');status.className='note';status.setAttribute('aria-live','polite');
  const buy=document.createElement('button');buy.type='button';buy.className='item rider-buy';
  node.append(cv,turn,choices,status,buy);
  const draw=()=>{
    const tack={...S.tack,[key]:key==='saddlebag'?selected.id==='bag':selected.id};
    // A fitted blanket conceals saddle and pad. In these two fitting views
    // inspect the selected product as it would appear while riding instead.
    if(key!=='blanket')tack.blanket='none';
    renderPreview(cv,S.coat,S.look,S.rider,key,{tack,mounted:key!=='blanket',angle});
  };
  function updateSelection(){
    for(const btn of choices.children){
      const opt=g.options.find(o=>o.id===btn.dataset.option), owned=ownsTack(S.tack,key,opt.id);
      btn.textContent=opt.label+(opt.id===equippedId()?' ✓': '')+(owned?'':` · ${opt.cost} 🪙`);
      const current=selected.id===opt.id;btn.classList.toggle('sel',current);btn.setAttribute('aria-pressed',String(current));
    }
    const owned=ownsTack(S.tack,key,selected.id),equipped=equippedId()===selected.id;
    const blocked=key==='saddlebag'&&selected.id==='none'&&!!S.pets.active;
    const affordable=S.coins>=selected.cost;
    const balance=`Kolikoita: ${Math.floor(S.coins)}. `;
    status.textContent=balance+(equipped?'Käytössä.':blocked?'Jätä mukana oleva lemmikki ensin kotiin.':owned?'Omistat jo tämän.':!shop?'Sovitus on ilmainen. Osta varuste kauppakeskuksen ratsastusliikkeestä.':affordable?'Sovitus on ilmainen.':'Tähän ei vielä riitä kolikoita.')+
      (key==='blanket'?' Loimi näkyy vain ilman ratsastajaa.':'');
    buy.disabled=equipped||blocked||(!owned&&(!shop||!affordable));
    buy.textContent=equipped?'Käytössä':owned?'Ota käyttöön':`Osta ja ota käyttöön · ${selected.cost} 🪙`;
  }
  for(const opt of g.options){
    const b=document.createElement('button');b.type='button';b.dataset.option=opt.id;
    b.onclick=()=>{selected=opt;draw();updateSelection();};choices.append(b);
  }
  buy.onclick=()=>{
    const owned=ownsTack(S.tack,key,selected.id);
    if(equippedId()===selected.id)return;
    if(!owned&&!homeworkGuard())return;
    if(!owned&&(!shop||!atTackStore()))return toast('Osta varuste kauppakeskuksen ratsastusliikkeestä.');
    if(petResult(owned?selectTack(S,key,selected.id):buyTack(S,key,selected.id),selected.label+' valittu.'))draw();
    updateSelection();
  };
  draw();updateSelection();
  openMenu(()=>({title:g.label,sub:key==='blanket'?'Sovita loimea ilman ratsastajaa.':key==='saddlebag'?'Esikatsele satulaa ja takalaukkua.':'Sovita satulahuopaa.',node,items:[
    {label:'← Varusteet',run:()=>tackMenu(shop)},
  ]}));
}
function petStore(){
  if(!homeworkGuard())return;
  if(!atPetStore())return toast('Lemmikkikauppa on kauppakeskuksen sisällä. Kulje sisään jalan.');
  openMenu(()=>({title:'🐾 Lemmikkikauppa · '+currentMallName(),sub:`Valitse uusi kaveri tai juhlapanta · ${Math.floor(S.coins)} 🪙`,items:[
    ...Object.entries(PET_TYPES).map(([kind,t])=>({label:t.emoji+' '+t.name,note:'Kolme vaihtoehtoa',run:()=>petSpecies(kind)})),
    {label:'🎀 Lemmikkien juhlapannat',run:()=>collarStore()},
    {label:'Omat lemmikit',run:()=>petMenu()}, {label:'Poistu kaupasta',run:closeMenu},
  ]}));
}
function petDisplayName(id){
  const p=petProduct(id);if(!p)return '';
  const c=coatOf(S.pets,id);
  if(!c||p.kind==='dog')return p.name;
  return PET_TYPES[p.kind].name+' · '+petCoatChoices(p.kind,p.variant)[c].label;
}
function petSpecies(kind){
  openMenu(()=>({title:PET_TYPES[kind].name+' · valitse lemmikki',sub:'Esikatsele eläintä. Satulalaukku sisältyy hintaan, jos et vielä omista sitä.',items:[
    ...PETS.filter(p=>p.kind===kind).map(p=>({label:p.emoji+' '+petDisplayName(p.id),note:S.pets.owned.includes(p.id)?'Omistettu':'Esikatsele',cost:S.pets.owned.includes(p.id)?0:petCost(S,p.id),run:()=>petDetail(p.id)})),
    {label:'← Lemmikkikauppa',run:petStore},
  ]}));
}
let petPreview=null;
function renderPetPreview(cv,p,collar=0,coat=0,angle=0){
  if(!petPreview){
    const sc=new THREE.Scene();sc.background=new THREE.Color('#d3e2d5');sc.add(new THREE.HemisphereLight('#ffffff','#7c876f',1.8));
    const light=new THREE.DirectionalLight('#fff4da',2.2);light.position.set(3,5,4);sc.add(light);
    const cam=new THREE.PerspectiveCamera(34,1.6,.1,20),rt=new THREE.WebGLRenderTarget(320,200,{samples:4});rt.texture.colorSpace=THREE.SRGBColorSpace;
    petPreview={sc,cam,rt,buf:new Uint8Array(320*200*4),model:null};
  }
  const q=petPreview;if(q.model){q.sc.remove(q.model.group);q.model.dispose();}
  q.model=createPetModel(p.kind,p.variant,collar,coat);q.sc.add(q.model.group);q.model.update(0,false);
  const box=new THREE.Box3().setFromObject(q.model.group),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
  const d=Math.max(1.25,Math.max(size.x,size.y,size.z)*2.65);q.cam.position.copy(center).add(new THREE.Vector3(d*Math.sin(.74+angle),d*.28,d*Math.cos(.74+angle)));q.cam.lookAt(center);
  renderer.setRenderTarget(q.rt);renderer.render(q.sc,q.cam);renderer.setRenderTarget(null);renderer.readRenderTargetPixels(q.rt,0,0,320,200,q.buf);
  const ctx=cv.getContext('2d'),img=ctx.createImageData(320,200);for(let y=0;y<200;y++)img.data.set(q.buf.subarray((199-y)*1280,(200-y)*1280),y*1280);ctx.putImageData(img,0,0);
}
function petFitting(p,{collar=0,coat=0,choices=[],label='',field='collar',onAction=()=>{},actionText=()=>'',actionDisabled=()=>false}={}){
  const node=document.createElement('div');node.className='rider-panel';
  const cv=document.createElement('canvas');cv.className='hprev';cv.width=320;cv.height=200;cv.setAttribute('role','img');cv.setAttribute('aria-label','Lemmikin 3D-esikatselu');
  const turn=document.createElement('div');turn.className='chips';
  let angle=0,selected=choices[0]?.id;
  const draw=()=>renderPetPreview(cv,p,collar,coat,angle);
  for(const [name,delta] of [['↶ Käännä',-Math.PI/4],['Käännä ↷',Math.PI/4]]){
    const btn=document.createElement('button');btn.type='button';btn.textContent=name;btn.onclick=()=>{angle+=delta;draw();};turn.append(btn);
  }
  const title=document.createElement('div');title.className='rlabel';title.textContent=label;
  const list=document.createElement('div');list.className='chips rider-options';
  const status=document.createElement('p');status.className='note';status.setAttribute('aria-live','polite');
  const action=document.createElement('button');action.type='button';action.className='item rider-buy';
  const refresh=()=>{
    for(const btn of list.children){const sel=btn.dataset.option===String(selected);btn.classList.toggle('sel',sel);btn.setAttribute('aria-pressed',String(sel));}
    status.textContent='Valintaa voi sovittaa ilmaiseksi. Pelikassa: '+Math.floor(S.coins)+' 🪙';
    action.textContent=actionText(selected);action.disabled=actionDisabled(selected);
  };
  const select=id=>{selected=id;if(field==='coat')coat=id;else collar=Number(id);draw();refresh();};
  for(const opt of choices){
    const btn=document.createElement('button');btn.type='button';btn.dataset.option=String(opt.id);btn.textContent=opt.label;if(opt.color)btn.style.setProperty('--swatch',opt.color);btn.onclick=()=>select(opt.id);list.append(btn);
  }
  action.onclick=()=>{if(!action.disabled){onAction(selected);refresh();}};
  node.append(cv,turn,title,list,status,action);
  return {node,select};
}
function petDetail(id,back=null){
  const p=petProduct(id);if(!p)return;
  const owned=S.pets.owned.includes(id),cost=petCost(S,id),current=coatOf(S.pets,id);
  const fitting=petFitting(p,{collar:collarOf(S.pets,id),coat:current,label:'Turkin väri',field:'coat',
    choices:petCoatChoices(p.kind,p.variant).map((v,i)=>({...v,id:i})),
    actionText:i=>owned?(coatOf(S.pets,id)===i?'Käytössä':'Tallenna väri'):'Osta ja ota mukaan · '+cost+' 🪙',
    actionDisabled:i=>owned?coatOf(S.pets,id)===i:!atPetStore()||!!S.pets.active||S.coins<cost,
    onAction:i=>{
      if(owned)petResult(selectPetCoat(S,id,i),'Turkin väri vaihdettu.');
      else if(homeworkGuard()&&atPetStore()&&petResult(buyPet(S,id,i),p.name+' tulee mukaasi!'))petStore();
    }
  });
  fitting.select(current);
  openMenu(()=>({title:p.emoji+' '+(p.kind==='dog'?p.name:PET_TYPES[p.kind].name+' · väritys'),sub:owned?'Omistamasi lemmikki · värin vaihto ilmainen':`Lemmikki ${p.cost} pelieuroa${cost>p.cost?` + satulalaukku ${cost-p.cost} pelieuroa`:''}${S.pets.active?' · Jätä nykyinen lemmikki ensin kotiin.':''}`,node:fitting.node,items:[{label:'← Takaisin',run:back||(()=>petSpecies(p.kind))}]}));
}
function collarStore(){
  const id=S.pets.active||S.pets.owned[0],p=petProduct(id)||PETS[0];
  const choices=COLLARS.filter(c=>c.cost).map(c=>({...c,label:c.label+(ownsCollar(S.pets,c.id)?'':' · '+c.cost+' 🪙')}));
  const fitting=petFitting(p,{coat:coatOf(S.pets,id),label:'Juhlapanta',choices,
    actionText:c=>ownsCollar(S.pets,c)?id?(String(collarOf(S.pets,id))===c?'Käytössä':'Ota käyttöön'):'Omistettu':'Osta · '+COLLARS.find(v=>v.id===c).cost+' 🪙',
    actionDisabled:c=>ownsCollar(S.pets,c)?!id||String(collarOf(S.pets,id))===c:!atPetStore()||S.coins<COLLARS.find(v=>v.id===c).cost,
    onAction:c=>{
      if(!atPetStore())return toast('Osta panta lemmikkikaupasta.');
      if(ownsCollar(S.pets,c)){if(id)petResult(selectCollar(S,id,c),'Panta valittu.');}
      else if(homeworkGuard()&&petResult(buyCollar(S,c),'Panta ostettu.')){if(id&&!S.pets.active)petResult(selectCollar(S,id,c),'Panta valittu.');collarStore();}
    }
  });
  fitting.select(choices.some(c=>c.id===String(collarOf(S.pets,id)))?String(collarOf(S.pets,id)):choices[0].id);
  openMenu(()=>({title:'🎀 Juhlapannat',sub:'Sovita pantoja ennen ostamista.',node:fitting.node,items:[{label:'← Lemmikkikauppa',run:petStore}]}));
}
function petCollarMenu(id){
  const p=petProduct(id);if(!p)return;
  const fitting=petFitting(p,{coat:coatOf(S.pets,id),label:'Panta',choices:COLLARS.filter(c=>ownsCollar(S.pets,c.id)),
    actionText:c=>String(collarOf(S.pets,id))===c?'Käytössä':'Ota käyttöön',
    actionDisabled:c=>String(collarOf(S.pets,id))===c,onAction:c=>petResult(selectCollar(S,id,c),'Panta valittu.')
  });
  fitting.select(String(collarOf(S.pets,id)));
  openMenu(()=>({title:petDisplayName(id)+' · pannat',sub:'Vaihda omistamasi juhlapanta.',node:fitting.node,items:[{label:'← Omat lemmikit',run:petMenu}]}));
}
function petMenu(){
  openMenu(()=>({title:'🐾 Omat lemmikit',sub:S.pets.active?`${petDisplayName(S.pets.active)} · ${foot?'Hihnassa':'Satulalaukussa'}`:'Lemmikit odottavat kotona tai voit ostaa ensimmäisen kauppakeskuksen lemmikkikaupasta.',items:[
    ...(S.pets.active?[{label:'🏠 Jätä lemmikki kotiin',note:atPetHome()?'Jää odottamaan kotiin':'Mene ensin oman kodin luo',disabled:!atPetHome(),run:()=>petResult(choosePetAtHome(S,null,atPetHome()),'Lemmikki jäi kotiin.')}]:[]),
    ...S.pets.owned.flatMap(id=>{const p=petProduct(id);return [
      ...(S.pets.active!==id?[{label:p.emoji+' '+petDisplayName(id)+' · Ota mukaan',note:atPetHome()?'Odottaa kotona':'Hae kotoa',disabled:!atPetHome(),run:()=>petResult(choosePetAtHome(S,id,atPetHome()),p.name+' tulee mukaasi!')}]:[]),
      {label:'🎨 '+petDisplayName(id)+' · Turkin väri',run:()=>petDetail(id,petMenu)},
      {label:'🎀 '+petDisplayName(id)+' · Pannat',run:()=>petCollarMenu(id)}];}),
    ...(atPetStore()?[{label:'🛍️ Lemmikkikauppa',run:petStore}]:[]),
    ...pois.filter(p=>p.shop).map(p=>({label:'🛍️ Pikamatka: '+p.name,note:'Lemmikkikauppa on sisällä',cost:TRAVEL_COST,run:()=>teleport(p.x,p.n,p.name,true)})),
    {label:'← Pelivalikko',run:openMainMenu},
  ]}));
}

// The player's own pet. Friends draw their copy in updateRemotePet. The bag anchor comes from the
// animated horse body, not the camera or an unanimated world offset.
let activePetModel=null, activePetKey='', petWalker=null, petRope=null;
const petHand=new THREE.Vector3(),petRing=new THREE.Vector3();
const homePetModels=new Map();
function removePetModel(m){scene.remove(m.group);m.dispose();}
function updateCompanion(dt){
  const id=S.pets.active,p=petProduct(id),key=p?`${id}/${collarOf(S.pets,id)}/${coatOf(S.pets,id)}`:'';
  if(key!==activePetKey){
    if(activePetModel)removePetModel(activePetModel);
    activePetModel=p?createPetModel(p.kind,p.variant,collarOf(S.pets,id),coatOf(S.pets,id)):null;activePetKey=key;petWalker=null;
    if(activePetModel)scene.add(activePetModel.group);
  }
  if(petRope)petRope.mesh.visible=false;
  if(activePetModel){
    const m=activePetModel,g=m.group;g.visible=true;
    if(!foot){
      petWalker=null;m.setCarried(true);
      m.update(dt,false);g.visible=fitCarriedPet(m,horse?.petCarrier?.());
    }else{
      m.setCarried(false);g.scale.setScalar(1);
      const open=(x,n)=>(world.walkable(x,n,.18)&&!world.inWater(x,n,stepLimit(player)))||world.wadeable(x,n,.18,stepLimit(player));
      petWalker=followPet(petWalker,player,dt,open);
      if(petWalker){
        g.position.set(petWalker.x,petLevel(petWalker,stepLimit(player)),-petWalker.n);g.rotation.set(0,petWalker.h,0);m.update(dt,petWalker.v);
        if(!petRope){petRope=createReins({color:'#a64b37',half:.012,tall:.012,sag:2});petRope.mesh.name='Lemmikin hihna';petRope.mesh.frustumCulled=false;scene.add(petRope.mesh);}
        petRope.mesh.visible=true;g.updateWorldMatrix(true,true);m.leashAnchor.getWorldPosition(petRing);
        const hand=foot.figure.petHand?.(petHand)||foot.figure.leadHand(petHand);petRope.update(0,hand,petRing);
      }else g.visible=false;
    }
  }
  // Pets left at home remain in saved ownership. Show up to three in the
  // house when visiting, and keep the full roster accessible in the menu.
  const visiting=!!(homestead&&foot&&homeDoor()==='out'&&homestead.inHouse(player.x,player.n));
  const guests=visiting?S.pets.owned.filter(v=>v!==id).slice(0,3):[];
  for(const [k,m] of homePetModels)if(!guests.some(g=>k===`${g}/${collarOf(S.pets,g)}/${coatOf(S.pets,g)}`)){removePetModel(m);homePetModels.delete(k);}
  const reservedHomeSpots=[];
  guests.forEach((v,i)=>{
    const p=petProduct(v),k=`${v}/${collarOf(S.pets,v)}/${coatOf(S.pets,v)}`;let m=homePetModels.get(k);
    if(!m){m=createPetModel(p.kind,p.variant,collarOf(S.pets,v),coatOf(S.pets,v));homePetModels.set(k,m);scene.add(m.group);}
    const q=homestead.inside,offsets=[[1.35,1.2],[-1.35,1.2],[1.45,2.1],[-1.45,2.1],[.8,2.6],[-.8,2.6]];
    const spot=offsets.slice(i*2).find(([a,b])=>!reservedHomeSpots.some(([x,n])=>Math.hypot(x-a,n-b)<.8)&&homestead.inHouse(q.x+a,q.n+b,.1)&&world.walkable(q.x+a,q.n+b,.18));
    if(spot)reservedHomeSpots.push(spot);
    m.group.visible=!!spot;if(spot){const x=q.x+spot[0],n=q.n+spot[1];m.group.position.set(x,ridingSupport(world,x,n),-n);m.group.rotation.y=Math.PI;m.update(dt,false);}
  });
}

function refreshFullscreenButton() {
  const button = $('#fullScreenButton');
  if (!button) return;
  const control = fullscreenControl(fullscreenState(document, window));
  button.disabled = control.disabled;
  button.querySelector('span').textContent = control.label;
  button.querySelector('small').textContent = control.note;
}
document.addEventListener('fullscreenchange', () => { resize(); refreshFullscreenButton(); });
document.addEventListener('webkitfullscreenchange', () => { resize(); refreshFullscreenButton(); });

function openVideoGuide() {
  const dialog = document.createElement('dialog');
  dialog.id = 'videoGuide';
  dialog.setAttribute('aria-label', 'Video-ohjeet');
  dialog.style.cssText = 'width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;background:#09242c;overflow:hidden';
  const frame = document.createElement('iframe');
  frame.title = 'LC-Tallin video-ohjeet';
  frame.src = './ohje/';
  frame.allowFullscreen = true;
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0;touch-action:auto';
  dialog.append(frame);
  dialog.addEventListener('close', () => {
    dialog.remove();
    gameAudio.setVisible(!document.hidden);
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  gameAudio.setVisible(false);
}

function settingsNode() {
  const box = document.createElement('section');
  box.className = 'game-sounds';
  const screen = document.createElement('button');
  screen.type = 'button'; screen.className = 'item'; screen.id = 'fullScreenButton';
  const caption = document.createElement('div');
  const label = document.createElement('span'), note = document.createElement('small');
  note.setAttribute('aria-live', 'polite');
  const initial = fullscreenControl(fullscreenState(document, window));
  screen.disabled = initial.disabled;
  label.textContent = initial.label; note.textContent = initial.note;
  caption.append(label, note); screen.append(caption);
  screen.onclick = async () => {
    screen.disabled = true;
    const ok = await toggleFullscreen(document, window);
    refreshFullscreenButton();
    if (!ok && screen.isConnected) note.textContent = 'Selaimen koko näytön pyyntö ei onnistunut. Kokeile selaimen valikosta.';
  };
  const guide = document.createElement('button');
  guide.type = 'button';
  guide.className = 'item';
  guide.textContent = '▶ Video-ohjeet';
  guide.setAttribute('aria-haspopup', 'dialog');
  guide.onclick = openVideoGuide;
  box.append(guide, screen);
  for (const [key, title] of [['music', 'Tunnussävel'], ['effects', 'Peliäänet']]) {
    const onKey = key + 'On';
    const row = document.createElement('div');
    row.innerHTML = `<label class="sound-title"><input type="checkbox" checked> ${title}</label>
      <label class="sound-volume"><span>Voimakkuus</span><input type="range" min="0" max="100" step="1" aria-label="${title}: voimakkuus"><output></output></label>`;
    const enabled = row.querySelector('input[type=checkbox]'), slider = row.querySelector('input[type=range]');
    const value = row.querySelector('output');
    enabled.checked = S.sound[onKey];
    slider.value = Math.round(S.sound[key] * 100);
    value.textContent = slider.value + ' %';
    enabled.onchange = () => { S.sound[onKey] = enabled.checked; gameAudio.setSettings(S.sound); void gameAudio.unlock(); save(); };
    slider.oninput = () => { S.sound[key] = Number(slider.value) / 100; value.textContent = slider.value + ' %'; gameAudio.setSettings(S.sound); };
    slider.onchange = () => { void gameAudio.unlock(); save(); };
    box.append(row);
  }
  return box;
}

function openDetailMenu() {
  const pick = (level) => () => { S.detail = level; if (!level) S.autoDetail = null; applyDetail(); save(); openSettings(); };
  openMenu(() => ({
    title: 'Kuvan tarkkuus', sub: 'Kevyempi kuva toimii paremmin vanhoilla laitteilla',
    items: [
      { label: `${S.detail ? '' : '✓ '}Automaattinen`, note: 'Valitsee laitteen mukaan ja keventää, jos peli hidastuu', run: pick(null) },
      ...LEVELS.map((level) => ({ label: `${S.detail === level ? '✓ ' : ''}${DETAIL[level].title}`, note: DETAIL[level].note, run: pick(level) })),
      { label: '← Asetukset', run: openSettings },
    ],
  }));
}
function openSettings() {
  openMenu(() => ({
    title: 'Asetukset', sub: 'Ohjaus, äänet ja kuva', node: settingsNode(),
    items: [
      { label: `🎮 Kosketusohjaus: sauva ${S.steeringSide === 'right' ? 'oikealla' : 'vasemmalla'}`,
        note: 'Vaihda ohjaussauvan ja toimintopainikkeiden puolia',
        run: () => { S.steeringSide = touchLayout.setSide(S.steeringSide === 'right' ? 'left' : 'right'); save(); } },
      autoItem(),
      { label: `🌳 Kuvan tarkkuus: ${S.detail ? detail().title.toLowerCase() : `automaattinen (${detail().title.toLowerCase()})`}`, note: 'Puut, pensaat, ruoho ja näkyvyys', run: openDetailMenu },
      { label: S.shadows ? '🌗 Varjot: päällä' : '🌗 Varjot: pois', note: 'Pois päältä, jos peli nykii', run: () => { S.shadows = !S.shadows; applyShadows(); save(); } },
      { label: S.alwaysDay ? '🌙 Käytä oikeaa valoa' : '☀️ Aina päivä', run: () => { S.alwaysDay = !S.alwaysDay; updateLighting(); save(); } },
      { label: '📖 Palvelukuvaus', note: 'Tarina, pelin sisältö, tietosuoja ja tekniikka · avautuu uuteen välilehteen', run: () => { save(); window.open('./pk/', '_blank', 'noopener'); } },
      { label: '📄 Esite vanhemmille', note: 'Peli yhdellä silmäyksellä', run: () => { save(); window.open('./info/', '_blank', 'noopener'); } },
      ...(S.home ? [
        { label: '🏠 Siirrä pelikoti kartalta', note: 'Valitse uusi kuvitteellinen koti ja kotitalli', run: chooseHomeMap },
      ] : []),
      { label: '← Pelivalikko', run: openMainMenu },
    ],
  }));
}
$('#gameSettings').addEventListener('click', openSettings);

accounts = createAccounts({ s:S, saveKey:SAVE_KEY, persist:save, openMenu, toast,
  back: () => S.started ? openMainMenu() : startMenu() });
const accountItems = () => liveServer ? [{ label:'🔐 Oma pelitili', note:S.cloud?'Pilvitallennus ja laitteet':'Suojaa peli tai kirjaudu', run:accounts.open }] : [];

function openSources(back=openMainMenu, backLabel='← Pelivalikko') {
  openMenu(()=>({
    title:'Karttalähteet ja lisenssit',sub:'Laajasalon Ratsut · '+VERSION,
    node:$('#sourceDetails').content.cloneNode(true),
    items:[{label:backLabel,run:back}],
  }));
}
function openMainMenu() {
  openMenu(() => ({
    title: 'Pelivalikko',
    sub: `${S.name} · 🪙 ${Math.floor(S.coins)} · hevosenkenkiä ${S.shoes.length}/${shoes.length}`,
    items: [
      { label: '📚 Läksyt · '+homeworkProgress(S.homework)+'/3', note:homeworkDue()?'🔒 Tee läksyt kotona tai koulussa ennen muita tehtäviä':'3. luokka · päivän kolme ainetta',run:homeworkMenu },
      { label: `📣 Uutiset ja tarjoukset${S.townNews.unread ? ` · ${S.townNews.unread} uutta` : ''}`, note: 'Uudet kaupat, kioskit ja radat sekä päivän pelitarjoukset', run: newsMenu },
      { label: '🏆 Ennätykset', note: 'Omat, kaverien ja kaikkien pelaajien parhaat ajat', run: recordsMenu },
      { label: '📒 Tehtäväkirja (Q)', note: 'Löytöjä, toimituksia ja aikakisoja', run: () => questMenu() },
      { label: '💬 Pikaviestit (C)', run: () => chatMenu() },
      ...accountItems(),
      { label: '👥 Kaverit (F)', note: syncEnabled() ? 'Löydä oikeat kaverit kartalta' : 'Ota yhteys käyttöön', run: () => friendsMenu() },
      { label: '🧭 Pikamatka', run: () => travelMenu() },
      ...(!S.home ? [
        { label: '🏠 Valitse pelikoti kartalta (H)', note: 'Valitse kuvitteellinen koti ja oma talli, älä oikeaa kotiasi', run: chooseHomeMap },
      ] : []),
      { label: `${rideVehicle ? VEHICLES[rideVehicle].icon : '🐴'} Oma kulkupeli: nimi, rotu ja väri`, run: () => horseMenu() },
      ...(!foot && !player.swim && !courses?.active && horse ? [
        { label: rideVehicle ? 'Nosta etupyörää' : '🐎 Nouse takajaloille', run: () => {
          if (player.y>0 || Math.abs(player.v)>=.4) return toast('Pysähdy ensin');
          closeMenu();horse.play('Pystyyn');
        } },
      ] : []),
      { label: `⭐ Kokemus · taso ${level()} ${titleOf(level())}`, note: 'Avatut varusteet ja miten pisteitä saa', run: levelMenu },
      { label: '👤 Oma ratsastaja', run: () => riderMenu() },
      { label: '🐴 Hevosen varusteet', run: () => tackMenu() },
      { label: '🐾 Omat lemmikit', note: S.pets.active ? petDisplayName(S.pets.active) : 'Lemmikkikauppa kauppakeskuksessa', run: petMenu },
      {label:'ⓘ Karttalähteet ja lisenssit',run:()=>openSources()},
      ...pois.filter((p) => p.shop).map((p) => ({ label: '🛍️ Pikamatka: '+p.name, note: 'Ratsastusvaatteet ja varusteet', cost: TRAVEL_COST, run: () => teleport(p.x, p.n, p.name, true) })),
    ],
  }));
}

// Alias = adjektiivi + eläin. Pelaaja valitsee sen itse; palvelin pitää huolen, ettei kahdella ole samaa.
function aliasPicker(initial) {
  const [a0, n0] = String(initial || '').split(' ');
  const node = document.createElement('div');
  node.className = 'alias-box';
  const opts = (list, sel) => list.map((w) => `<option${w === sel ? ' selected' : ''}>${esc(w)}</option>`).join('');
  node.innerHTML = `<b>Aliasisi (muut näkevät vain tämän)</b><div class="alias-row"><select id="adj">${opts(ADJ, a0)}</select><select id="ani">${opts(ANI, n0)}</select><button type="button" id="dice" aria-label="Arvo">🎲</button></div><p class="note">Valitse adjektiivi ja eläin. Kerro alias vain kavereille, jotka tunnet jo.</p>`;
  const adj = node.querySelector('#adj'), ani = node.querySelector('#ani');
  node.querySelector('#dice').addEventListener('click', () => { const r = randomAlias().split(' '); adj.value = r[0]; ani.value = r[1]; });
  return { node, get: () => `${adj.value} ${ani.value}` };
}

// Varaa alias palvelimelta. Ilman yhteyttä alias hyväksytään, ja palvelin tarkistaa sen myöhemmin.
async function claimAlias(al) {
  if (!isAlias(al)) { toast('Valitse adjektiivi ja eläin'); return false; }
  if (syncEnabled()) {
    try {
      const res = await api('sync', { id: S.id, secret: S.secret, name: al, coat: S.coat, look: S.look, x: 0, n: 0, h: 0, v: 0, share: false, invites:liveServer, ...referralOnSync(S) });
      if (res.aliasTaken) { toast(`"${al}" on jo käytössä – valitse toinen`); return false; }
    } catch { /* ei yhteyttä: hyväksytään */ }
  }
  S.alias = al; S.aliasSet = true; aliasWarned = false; save();
  return true;
}

function aliasMenu() {
  const ap = aliasPicker(S.alias);
  openMenu(() => ({
    title: 'Vaihda alias', sub: 'Adjektiivi + eläin, esim. Tuulinen Hylje', node: ap.node,
    items: [
      { label: 'Vahvista', run: async () => { if (await claimAlias(ap.get())) { toast('Alias: ' + S.alias); netTick(); friendsMenu(); } } },
      { label: '← Takaisin', run: () => friendsMenu() },
    ],
  }));
}

function startMenu(ed = horseEditor(true)) {
  if (!S.aliasSet && !ed.ap) { ed.ap = aliasPicker(S.alias); ed.node.appendChild(ed.ap.node); }
  openMenu(() => ({
    title: 'LC - Talli', sub: (parentAccountEntry && liveServer ? 'Luo oma pelitili · valitse ensin kulkupeli, ratsastaja ja alias. Tämän jälkeen avataan Oma pelitili.':'Laajasalon Ratsut · valitse kulkupelisi, väri ja merkit')+(S.pendingJoin?' · Kaverikutsu '+S.pendingJoin.code+' (suojaa uusi pelitilisi saadaksesi mahdollisen 500 € palkinnon).':''), node: ed.node, closable: false,
    items: [...accountItems(), ...(S.pendingJoin?[{label:'Aloita ilman kaverikutsua',run:()=>{delete S.pendingJoin;save();startMenu(ed);}}]:[]), { label: '👤 Valitse ratsastaja', run: () => riderMenu(ed) }, { label: S.pendingJoin?'Aloita ja lähetä kaveripyyntö':'Aloita peli', run: async () => { if(S.pendingJoin){S.pendingJoin.approved=true;S.share=false;save();} if (ed.ap && !(await claimAlias(ed.ap.get()))) return; saveMountEditor(ed); S.started = true; save(); closeMenu(); beginGame(); void gameAudio.unlock(); if(parentAccountEntry){consumeAccountEntry();if(liveServer)accounts.open();} } }],
  }));
}

// ---------- Pelaaja ----------
let racedBreed = null;
function rebuildHorse() {
  clearQuestCharm();
  const choice = mountChoice(S.look, decodeLook(S.look).breed);
  if (racedBreed !== null && racedBreed !== choice && courses?.active) courses.cancel('Kisa keskeytettiin, koska kulkupeli vaihtui');
  racedBreed = choice;
  rideVehicle = vehicleFromLook(S.look);
  if (rideVehicle) document.documentElement.dataset.rideVehicle = rideVehicle;
  else delete document.documentElement.dataset.rideVehicle;
  const jumpIcon = $('#tJump .ic');
  if (rideVehicle) jumpIcon.dataset.rideIcon = '↗';
  else delete jumpIcon.dataset.rideIcon;
  refreshRaceTargets();
  if (horse) {
    scene.remove(horse.group);
    horse.dispose();
  }
  horse = ownMount({ coat: S.coat, look: S.look, riderLook: S.rider, tack: S.tack, gear: gearOf() });
  scene.add(horse.group);
  applyQuestCharm();
  if (foot) {   // ulkonäkö vaihtui jalan ollessa
    scene.remove(foot.figure.group); foot.figure.dispose();
    foot.figure = createWalker({ riderLook: S.rider, look: S.look, gear: gearOf() });
    scene.add(foot.figure.group);
    horse.setRider(false);
  }
  refreshSpeedButton();
  showMountButton();
  setIcon($('#mmUp'), ICON.up, 'Ylös');
  setIcon($('#mmLead'), foot?.leading ? ICON.release : ICON.lead, foot?.leading ? 'Irrota' : 'Taluta');
}

// ---------- Jalan ----------
const MOUNT_REACH = 4;               // m, tältä etäisyydeltä pääsee selkään
let foot = null;                     // { figure, x, n, h, v, calling, t }: hevosen paikka, kun ratsastaja on maassa
const horseAway = () => (foot ? Math.hypot(foot.x - player.x, foot.n - player.n) : 0);

function toggleMount() {
  if (!started || menuBuild || big.open) return;
  if (!foot) return dismount();
  if (homeDoor() === 'out') return toast('Mene ensin ulos ovesta (E)');
  if (world.mallAt(player.x,player.n)||world.schoolAt?.(player.x,player.n)) return toast('Hevonen odottaa ulkona. Kävele ulos ovesta.');
  if (foot.tiedMall||foot.tiedSchool) return toast('Irrota hevonen ensin kiinnityspaikassa (toimintopainike / E).');
  if (horseAway() <= MOUNT_REACH) { showMountMenu($('#mountMenu').hidden); return; }   // valinta: ylös tai taluta / irrota
  foot.calling = true; foot.t = 0;
  toast('Vihelsit hevosen luoksesi');
}

let mountMenuUntil = 0;
function showMountMenu(open) {
  $('#mmUp').disabled=false;
  const lead = foot?.leading ? 'Irrota' : 'Taluta';
  $('#mmLead span').textContent = lead;
  setIcon($('#mmLead'), foot?.leading ? ICON.release : ICON.lead, lead);
  $('#mountMenu').hidden = !open;
  mountMenuUntil = performance.now() + 6000;
}

function mountFromGround() {
  if (!foot || menuBuild || homeDoor() === 'out' || horseAway() > MOUNT_REACH || foot.tiedMall || foot.tiedSchool || world.mallAt(player.x,player.n) || world.schoolAt?.(player.x,player.n)) return;
  if (zooVisit && !zooVisit.allows(player, foot.x, foot.n, S)) return toast('Ratsasta tästä lipunmyynnin kautta.');
  mountUp();
  toast('Selkään!');
}

let leadRope = null;
const ropeHand = new THREE.Vector3(), ropeRing = new THREE.Vector3();
function toggleLead() {
  if (!foot || menuBuild || homeDoor() === 'out' || foot.tiedMall || foot.tiedSchool || world.mallAt(player.x,player.n) || world.schoolAt?.(player.x,player.n)) return;
  if (foot.leading) setLeading(false, 'Päästit hevosen irti. Se odottaa tässä.');
  else if (horseAway() <= MOUNT_REACH) setLeading(true, 'Talutat hevosta');
}
function setLeading(on, msg) {
  foot.leading = on; foot.calling = false;
  if (!leadRope) {
    leadRope = createReins({ color: '#c8323c', half: .02, tall: .02, sag: 3 });
    leadRope.mesh.name = 'Talutusköysi'; leadRope.mesh.frustumCulled = false;
    scene.add(leadRope.mesh);
  }
  leadRope.mesh.visible = on;
  showMountMenu(false); showMountButton();
  if (msg) toast(msg);
}

function dismount() {
  if (courses?.active) return toast('Radan aikana pysytään satulassa');
  if (player.swim || player.sink > 0.2) return toast('Ratsasta ensin rantaan');
  if (player.y > 0 || Math.abs(player.v) > 4.2) return toast('Hidasta ensin');
  // Alas vasemmalta; ahtaassa paikassa oikealta tai hevosen takaa
  const s = Math.sin(player.h), c = Math.cos(player.h);
  const spot = [[c, s, 1.3], [-c, -s, 1.3], [-s, c, 2.4], [s, -c, 2.4]]
    .map(([dx, dn, d]) => ({ x: player.x + dx * d, n: player.n + dn * d })).find((p) => onFootFree(p.x, p.n, 0.35) && ![homestead, ...friendSteads()].some((s) => s?.inHouse(p.x, p.n, 0.3)) && (!zooVisit || zooVisit.allows(player, p.x, p.n, S)));
  if (!spot) return toast('Tässä on liian ahdasta');
  foot = { figure: createWalker({ riderLook: S.rider, look: S.look, gear: gearOf() }), x: player.x, n: player.n, h: player.h, v: 0, calling: false, t: 0, fast: gaitSel !== 0 };
  scene.add(foot.figure.group);
  horse.setRider(false);
  Object.assign(player, spot || world.findFree(player.x,player.n,3,.35) || {}, { v: 0, sink: 0 });
  showMountButton();
  refreshSpeedButton();
  toast('Olet jalan. Hevonen odottaa tässä.');
}

function mountUp() {
  if (!foot) return;
  showMountMenu(false);
  if (leadRope) leadRope.mesh.visible = false;
  Object.assign(player, { x: foot.x, n: foot.n, h: foot.h, v: 0, y: 0, vy: 0, swim: false, sink: 0 });
  scene.remove(foot.figure.group); foot.figure.dispose();
  foot = null; jumpReq = -1e9;
  horse.setRider(true);
  showMountButton();
  refreshSpeedButton();
}

function showMountButton() {
  const [icon, label] = (foot?.tiedMall||foot?.tiedSchool) ? ['near','Hevonen kiinni'] : !foot ? ['down', 'Alas'] : foot.leading ? ['lead', 'Ylös tai irrota'] : horseAway() <= MOUNT_REACH ? ['near', 'Ylös tai taluta'] : ['call', 'Kutsu'];
  setIcon($('#tMount'), ICON[icon], label);
  if (!$('#mountMenu').hidden && (!foot || menuBuild || horseAway() > MOUNT_REACH || performance.now() > mountMenuUntil)) showMountMenu(false);
}

// Kutsuttu hevonen ravaa luokse; esteen taakse jäänyt siirtyy lähelle
function updateWaitingHorse(dt) {
  const oldX=foot.x,oldN=foot.n;
  const d = horseAway();
  if (foot.tiedMall || foot.tiedSchool || world.mallAt(player.x,player.n) || world.schoolAt?.(player.x,player.n)) { foot.calling=false; foot.v=0; }
  else if (foot.leading) {
    const s = leadStep(foot, player, Math.abs(player.v), dt);
    foot.h = s.h; foot.v = s.v;
    const step = slideStep((x, n) => world.walkable(x, n, BODY_R) || world.wadeable(x, n, BODY_R, stepLimit(foot)), foot.x, foot.n, Math.sin(foot.h) * foot.v * dt, -Math.cos(foot.h) * foot.v * dt);
    if (step) { foot.x = step.x; foot.n = step.n; } else foot.v *= 0.3;
    if (d > LEAD_BREAK) setLeading(false, 'Hevonen jäi jumiin ja köysi irtosi. Kutsu se luoksesi.');
  } else if (foot.calling && d > 2.6) {
    foot.t += dt;
    let turn = Math.atan2(player.x - foot.x, -(player.n - foot.n)) - foot.h;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    foot.h += clamp(turn, -3 * dt, 3 * dt);
    foot.v += (Math.min(SWIM_SPEED, d * 1.2) * Math.max(0.15, Math.cos(turn)) - foot.v) * Math.min(1, dt * 3);
    const step = slideStep((x, n) => world.walkable(x, n, BODY_R) || world.wadeable(x, n, BODY_R, stepLimit(foot)), foot.x, foot.n, Math.sin(foot.h) * foot.v * dt, -Math.cos(foot.h) * foot.v * dt);
    if (step) { foot.x = step.x; foot.n = step.n; } else foot.v *= 0.3;
    if (d > 70 || foot.t > 12) {
      const near = world.findFree(player.x + 2.5, player.n + 1, 30, BODY_R + 0.1);
      if (near) { foot.x = near.x; foot.n = near.n; }
      foot.calling = false;
    }
  } else { foot.calling = false; foot.v = 0; }
  const ground = trackedGroundPose(world, foot, horse.group.scale.x);
  if (!menuBuild && !big.open && (foot.leading || foot.calling)) trafficStep(ground.y,impactSpeed(foot,oldX,oldN,dt),oldX,oldN);
  horse.group.position.set(foot.x, ground.y, -foot.n);
  horse.group.rotation.y = foot.h;
  foot.mask = wadeSplash(horse, foot.mask, horse.animate(foot.v, dt, 0, 0, ground.at), foot);
}

const turning = turnDamper();
function updateOnFoot(dt, fwd, steer) {
  if (foot.seat && (fwd || performance.now() - jumpReq < 220)) { standUp(); jumpReq = -1e9; }
  const still = !!foot.seat || foot.cooking;            // istuu tai kokkaa
  if (still) { fwd = steer = 0; jumpReq = -1e9; turning.reset(); }
  const depth = world.wadeDepth(player.x, player.n, stepLimit(player));
  const target = (fwd > 0 ? fwd * (foot.fast ? 4.4 : 1.8) : fwd * 1.3) * (1 - .45 * clamp(depth / SWIM_DEPTH, 0, 1));   // vesi hidastaa kahlaajaa
  player.v += (target - player.v) * Math.min(1, dt * 8);
  if (Math.abs(player.v) < 0.05 && !target) player.v = 0;
  player.h += turning.step(steer * walkTurn(player.v), dt, DAMPING.walk);
  if (performance.now() - jumpReq < 220 && player.y <= 0) { player.vy = 4.6; jumpReq = -1e9; }
  if (player.y > 0 || player.vy > 0) {
    player.vy -= 18 * dt; player.y += player.vy * dt;
    if (player.y <= 0) { player.y = 0; player.vy = 0; }
  }
  const from = { x: player.x, n: player.n }, fromSea = !!zooVisit && depth > 0 && world.isSea(player.x, player.n);
  const step = still ? null : slideStep((x, n) => onFootFree(x, n, 0.35) && !(foot.leading && (world.mallAt(x,n)||world.schoolAt?.(x,n))) && (!zooVisit || zooVisit.allows(from, x, n, S, fromSea)),
    player.x, player.n, Math.sin(player.h) * player.v * dt, -Math.cos(player.h) * player.v * dt);
  if (step) { zooVisit?.moved(from, step, fromSea); player.x = step.x; player.n = step.n; } else player.v *= 0.3;
  const g = foot.figure.group;
  g.position.set(player.x, trackedGroundPose(world, player, 1).y + player.y, -player.n);
  g.rotation.y = player.h;
  foot.figure.animate(player.v, dt, foot.leading, foot.cooking ? 'cook' : foot.seat ? (foot.seat.eat > 0 ? 'eat' : 'sit') : null, foot.seat?.y);
  updateWaitingHorse(dt);
  if (foot.leading) leadRope.update(0, foot.figure.leadHand(ropeHand), horse.leadRing(ropeRing));
  showMountButton();
  wearStats(dt, Math.abs(foot.v));
  const stepped = player.y <= 0 && walkSplash(foot, player.x, player.n, player.h, player.v, dt);
  gameAudio.sample(dt, () => seaDistance(player.x, player.n, world.isSea), Math.abs(player.v) * .5, { count: stepped ? 1 : 0, landing: false }, () => 'water', stepped);
}

function wearStats(dt, sp, swimming=false, airborne=false) {
  const s = S.stats;
  const WEAR = 1 / 3;   // ruoan, veden ja energian kuluminen kolme kertaa hitaammaksi
  s.food = foodAfter(s.food, dt, foot ? 0 : sp * dt, traits(), swimming ? 'trot' : gaitAt(sp, traits())); s.water -= dt * (0.13 + sp * 0.008) * WEAR; s.clean -= dt * (0.04 + sp * 0.004);
  s.energy = energyAfterMovement(s.energy,dt,sp,{racing:!!courses?.racing,swimming,airborne,traits:traits(),thrift:energyThrift(level())});
  s.mood -= dt * (0.04 + (Math.min(s.food, s.water, s.clean) < 20 ? 0.12 : 0)) - (sp > 2 ? dt * 0.03 : 0);
  for (const k in s) s[k] = clamp(s[k], 0, 100);
}

const detectTraffic = createContacts();
let roofRide = null;
function trafficStep(ground,speed,prevX,prevN) {
  if (courses?.racing) { roofRide = null; return false; }   // maastokisan ajan rata on suljettu liikenteeltä: ei sakkoja eikä kolareita
  const h = foot || player;
  const contact = detectTraffic({ x:h.x, n:h.n, h:h.h, scale:horse.group.scale.x,
    ground, speed, prevX, prevN, y:foot ? 0 : player.y, vy:foot ? 0 : player.vy }, saariTraffic, trams, dogWalkers);
  const fine = contact.fines.length ? chargeFine(S,contact.fines.length) : 0;
  if (contact.fines.length) {
    gameAudio.impact('person');
    const who = contact.fines.map(k=>k==='bike'?'Pyöräilijä':'Jalankulkija').join(' + ');
    toast(who+' · −'+fine+' 🪙');
    save(); refreshHud();
  }
  if (contact.impact) {
    gameAudio.impact('vehicle');
    if (courses?.active) courses.cancel();
    // Yksi osuma vähentää vain energiaa; ratsastaja jää satulaan.
    const loss=applyVehicleImpact(S,contact.impact);
    h.v=0;
    if (!foot) Object.assign(player,{y:0,vy:0});
    gallopCharge=liftedHooves=0;
    roofRide=null;
    jumpReq=-1e9;
    $('#courseHud').hidden=true;
    save(); refreshHud();
    toast(contact.impact+'! Energia −'+Math.round(loss)+' prosenttiyksikköä.'+(fine?' −'+fine+' 🪙':''));
    return true;
  }
  if (!foot) {
    const roof=contact.roof;
    roofRide=carLanding(player,roof,ground) ? {roof,x:roof.position.x,z:roof.position.z} : null;
  }
  return false;
}

let gallopCharge = 0;
let liftedHooves = 0;
let wake = null, wasSwimming = false;
const splashes = createSplashes();
scene.add(splashes.group);
// Kahlaaminen: jalankulkijan reitti, lemmikin uintikorkeus sekä roiskeet kavioista ja askelista
const onFootFree = (x, n, r) => world.walkable(x, n, r) || world.wadeable(x, n, r, foot ? stepLimit(player) : undefined);
const petLevel = (p, limit) => { const y = ridingSupport(world, p.x, p.n, limit); return world.inWater(p.x, p.n, limit) ? Math.max(y, WATER_Y - .26) : y; };
const splashNear = (x, n) => Math.hypot(x - player.x, n - player.n) < 90;
function wadeSplash(horseModel, before = 0, mask, at, sink = 0) {
  if (sink < .3 && splashNear(at.x, at.n)) hoofSplashes(splashes, horseModel, before, mask, at, (x, n) => world.wadeDepth(x, n, stepLimit(at)));
  return mask;
}
function walkSplash(state, x, n, h, v, dt) {
  const depth = splashNear(x, n) ? world.wadeDepth(x, n, stepLimit(state.at || player)) : 0, speed = Math.abs(v);
  if (depth < .03 || speed < .3) { state.stride = 0; return false; }
  state.stride = (state.stride || 0) + speed * dt;
  if (state.stride < .35 + speed * .12) return false;
  state.stride = 0; state.left = !state.left;
  const side = state.left ? -.11 : .11;
  splashes.hit(x + Math.cos(h) * side + Math.sin(h) * .15, n + Math.sin(h) * side - Math.cos(h) * .15, h, v, .06 + speed * .045);
  return true;
}
const BODY_R = 0.9;   // hevosen tarvitsema väli seinään (m)
function updatePlayer(dt) {
  const wasAirborne = !roofRide && (player.y > 0 || player.vy > 0);
  const previousX = player.x, previousN = player.n;
  const locked = !!menuBuild || big.open;
  let fwd = locked ? 0 : (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) || (touch.y < -0.2 ? -touch.y : touch.y > 0.2 ? -touch.y * 0.4 : 0);
  let steer = locked ? 0 : (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) || -stickSteer(touch.x, touch.y);
  if (foot) return updateOnFoot(dt, fwd, steer);
  const racing = !!courses?.racing, gait = gaitSel;
  if (racing && !locked) fwd = courses.waiting ? 0 : fwd < 0 ? fwd : fwd > 0 || S.autoGallop ? 1 : 0;   // vinoon työnnetty sauva ei hidasta kisassa; autolaukassa hevonen laukkaa itse, taakse jarruttaa
  if (racing && courses.waiting) { steer = 0; jumpReq = -1e9; }
  const tired = racing ? 1 : 0.55 + 0.45 * (S.stats.energy / 100);          // kisassa vain rotu ratkaisee vauhdin
  // Vauhti valitaan yhdellä napilla (Shift / Vauhti-nappi): kävely, ravi, laukka, kiitolaukka
  player.swim = player.y < 0.3 && world.deepWater(player.x, player.n, stepLimit(player));
  gallopCharge = gait === 3 && fwd > 0 && !player.swim ? Math.min(1, gallopCharge + dt / 2.6) : Math.max(0, gallopCharge - dt * 0.8);
  const [walk, trot, canter, top] = gaitSpeeds(traits());                    // rodun huippunopeus määrää askellajit
  const base = player.swim ? trot : [walk, trot, canter, canter + (top * speedReach(level()) - canter) * gallopCharge][gait];   // uinti = täysi ravi
  const target = fwd > 0 ? fwd * base * tired : fwd * 2.5;
  player.v += (target - player.v) * Math.min(1, dt * (Math.abs(target) > Math.abs(player.v) ? 1.6 : 3));
  if (Math.abs(player.v) < 0.05 && !target) player.v = 0;
  const turnAngle = turning.step(steer * rideTurn(player.v) * turnBoost(level()), dt, DAMPING.ride);
  player.h += turnAngle;

  // Hyppy: Väli / Hyppy-nappi. Korkeus kasvaa vauhdin mukana.
  if (!locked && !player.swim && (player.y <= 0.001 || roofRide) && performance.now() - jumpReq < 220) {
    roofRide = null;
    player.vy = 6.2 + 2.6 * clamp(Math.abs(player.v) / canter, 0, 1); jumpReq = -1e9; if (!racing) addStat('energy', -1.2);
  }
  if (player.y > 0 || player.vy > 0) {
    player.vy -= 22 * dt; player.y += player.vy * dt;
    if (player.y <= 0) { player.y = 0; player.vy = 0; }
  }

  let nx = player.x + Math.sin(player.h) * player.v * dt, nn = player.n - Math.cos(player.h) * player.v * dt;
  if (roofRide?.roof.visible) {
    const {roof,x,z}=roofRide;
    const dx=roof.position.x-x, dn=z-roof.position.z;
    if (Math.hypot(dx,dn)<1) { nx+=dx; nn+=dn; }
  }
  // Esteet: ylitys vaatii riittävän korkeuden, muuten hevonen pysähtyy (ja rima putoaa)
  const cr = courses && Math.abs(player.v) > 0.05 ? courses.collide(player.x, player.n, nx, nn, player.y) : null;
  if (cr && cr.hit) { player.v *= 0.2; nx = player.x; nn = player.n; }
  if (cr?.hop) { player.v *= 0.45; gallopCharge *= 0.3; player.vy = Math.max(player.vy, cr.hop); }   // kolautus hidastaa, mutta hevonen kömpii yli
  // Seinän vieressä hevonen liukuu seinää pitkin eikä jumitu
  const from = { x: player.x, n: player.n };
  const zooSwimming = !!zooVisit && world.inWater(player.x, player.n, stepLimit(player)) && world.isSea(player.x, player.n);
  const free = (x, n) => world.rideable(x, n, BODY_R, { y: player.y, speed: Math.abs(player.v), from: [player.x, player.n] })
    && (!zooVisit || zooVisit.allows(from, x, n, S, zooSwimming));
  if (!world.rideableTerrain(player.x, player.n, BODY_R)) { const f = world.findFree(player.x, player.n, 60, BODY_R + 0.1); if (f) { nx = player.x = f.x; nn = player.n = f.n; } }
  const step = slideStep(free, player.x, player.n, nx - player.x, nn - player.n);
  if (step) {
    zooVisit?.moved(from, step, zooSwimming);
    const metres = Math.hypot(step.x - player.x, step.n - player.n);
    player.dist += metres; showLevelUp(addMetres(S.xp, metres, today()));
    player.x = step.x; player.n = step.n; player.v *= 1 - (1 - step.along) * Math.min(1, dt * 3);
  } else player.v *= 0.3;

  // Kolikot matkasta
  if (player.dist >= 60) { const c = Math.floor(player.dist / 60); S.coins += c; player.dist -= c * 60; }

  // Tilat
  const sp = Math.abs(player.v);
  wearStats(dt,sp,player.swim||player.sink>.3,!roofRide&&(player.y>.001||player.vy>0));

  const groundBefore = player.gy, contactGround = trackedGroundPose(world, player, horse.group.scale.x);
  if (player.y > 0) player.y = heldHeight(player.y, groundBefore, contactGround.y, sp * dt);   // laiturin reuna hypyn alla ei nykäise ratsua
  if ((!locked || roofRide) && trafficStep(contactGround.y,impactSpeed(player,previousX,previousN,dt),previousX,previousN)) return;
  player.sink = sinkStep(player.sink, player.swim, dt);
  horse.group.position.set(player.x, swimY(contactGround.y + player.y, horse.bodyCenter, player.sink), -player.n);
  if (!wake) { wake = makeWake(); scene.add(wake.mesh); }
  wake.update(player.x, player.n, player.h, player.sink, sp, dt);
  horse.group.rotation.y = player.h;
  const plunged = player.swim && !wasSwimming && sp > 3;
  if (plunged) { splashes.hit(player.x + Math.sin(player.h) * .8, player.n - Math.cos(player.h) * .8, player.h, player.v, 1); splashes.hit(player.x, player.n, player.h, player.v, .8); }
  wasSwimming = player.swim;
  const footMask = horse.animate(player.v, dt, !roofRide && player.y > 0.04 ? 1 : 0, player.vy, roofRide || player.sink > 0.3 ? null : contactGround.at);
  const moving = !!fwd && sp > .4 && Math.hypot(player.x - previousX, player.n - previousN) > dt * .20;
  const contact = player.swim ? { count: 0, landing: false } : hoofContacts(liftedHooves, footMask, wasAirborne, !roofRide && (player.y > 0 || player.vy > 0), moving);
  const wading = world.wadeDepth(player.x, player.n, stepLimit(player)) > .03;
  if (contact.landing && wading) for (const i of [0, 1, 2, 3]) { const [side, ahead] = horse.hoofSpot(i); splashes.hit(player.x + Math.cos(player.h) * side + Math.sin(player.h) * ahead, player.n + Math.sin(player.h) * side - Math.cos(player.h) * ahead, player.h, player.v, .9); }
  else if (moving && !wasAirborne && player.y <= 0) wadeSplash(horse, liftedHooves, footMask, player, player.sink);
  liftedHooves = moving ? footMask : 0;
  gameAudio.sample(dt, () => seaDistance(player.x, player.n, world.isSea), sp, contact, () => wading ? 'water' : world.hoofSurface(player.x, player.n), moving && !player.swim);
  if (courses) {
    courses.update(dt, player);
    const hud = courses.hud(player), el = $('#courseHud');
    if (el.textContent !== hud) { el.textContent = hud; el.hidden = !hud; }
  }
}

let camGround = 0, cameraJump = false;                   // cameraJump: kamera siirtyy lähtöön heti, ei lentämällä
const camReach = () => ((world?.mallAt(player.x,player.n)||world?.schoolAt?.(player.x,player.n)) ? Math.min(camDist,7.5) : homeDoor() === 'out' ? Math.min(camDist, foot?.seat || foot?.cooking ? 5 : 7.5) : camDist);      // sisällä kotona kamera on lähempänä
// Kameran normaali paikka maan tasossa hevosen takana
const eyeOnGround = () => { const yaw = player.h + camOffYaw, r = camReach() * Math.cos(camPitch); return { x: player.x - Math.sin(yaw) * r, n: player.n + Math.cos(yaw) * r }; };
function updateCamera(dt) {
  if (!camDrag) camOffYaw *= Math.max(0, 1 - dt * (Math.abs(player.v) > 1 ? 1.5 : 0.3));
  const yaw = player.h + camOffYaw;
  const d = camReach();
  const tx = player.x, tz = -player.n;
  const cx = tx - Math.sin(yaw) * d * Math.cos(camPitch), cz = tz - Math.cos(yaw) * d * Math.cos(camPitch);
  const g0 = swimY(player.gy ?? gh(player.x, player.n), 0, player.sink);
  camGround += (g0 - camGround) * Math.min(1, dt * 5);
  const cy = Math.max(camGround + (foot ? 2.0 : 2.6) + Math.sin(camPitch) * d + player.y * 0.55, gh(cx, -cz) + 1.4);
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), cameraJump ? 1 : Math.min(1, dt * 6)); cameraJump = false;
  camera.lookAt(tx, camGround + (foot ? 1.25 : 2.2) + player.y * 0.5, tz);
  animals?.view(camera,player);
  const fov = 60 + 13 * clamp((Math.abs(player.v) * 3.6 / topKmh(traits()) - 0.4) / 0.6, 0, 1);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
  sky.follow(camera.position, performance.now() / 1000);
  sun.target.position.set(tx, camGround, tz);
  sun.position.set(tx, camGround, tz).addScaledVector(lightDir, 260);
}

const labelForward = new THREE.Vector3(), labelDelta = new THREE.Vector3();
function updatePois(dt) {
  nearest = null;
  let best = 1e9;const due=homeworkDue();
  for (const p of pois) {
    const d = Math.hypot(p.x - player.x, p.n - player.n);
    p.label.visible = (!p.chain || d > 35) && d < (p.chain ? 160 : p.type === 'landmark' ? 420 : 260);
    if (p.front) p.front.visible = d < 500;
    if (p.shop && p.label.visible) {
      const inside = world.mallAt(player.x,player.n);
      const depth = labelDelta.copy(p.label.position).sub(camera.position).dot(camera.getWorldDirection(labelForward));
      const size = saariLabelSize(depth,camera.fov,camera.aspect);
      p.label.visible = !inside && !!size;
      if (size) p.label.scale.set(size.width,size.height,1);
    }
    if (p.group.userData.gem) p.group.userData.gem.rotation.y += 0.02;
    if (!due && (p.type === 'kiosk' || p.type === 'landmark') && d < p.r * 1.3 && !S.found.includes(p.key)) {
      S.found.push(p.key); S.coins += 8; gainXp(XP.place); save();
      toast(`${p.emoji} Löysit paikan: ${p.name} +8 🪙 (${S.found.length}/${discoverTotal()})`);
    }
    if (!due && p.type === 'kiosk') offerNear(p, d);
    if (d < p.r && d < best) { best = d; nearest = p; }
  }
  const el = $('#prompt');
  const school=schoolAction();
  const task = questInteraction(), home = !due&&(zooGateAction() || animals?.action(player) || homeAction()), mall=mallAction();
  if(school&&!menuBuild){el.textContent=(isTouch?'Toimintopainike · ':'E · ')+school.label;el.style.display='block';}
  else if(due&&!menuBuild){const at=homeAction();el.textContent=at?'E · '+at.label:mall&&['tie','untie','guide'].includes(mallContext()?.action?.type)?'E · '+mall.label:'📚 Läksyt tekemättä · avaa Läksyt pelivalikosta';el.style.display='block';}
  else if (home && !menuBuild) {
    el.innerHTML = (home.busy ? '' : '<kbd>E</kbd> ') + home.label;
    el.style.display = 'block';
  } else if (task && !menuBuild) {
    const key = document.createElement('kbd'); key.textContent = 'E';
    el.replaceChildren(key, ' ' + task.label);
    el.style.display = 'block';
  } else if (mall && !menuBuild) {
    el.textContent = (isTouch ? 'Toimintopainike · ' : 'E · ') + mall.label;
    el.style.display = 'block';
  } else if (world.mallAt(player.x,player.n) && !menuBuild) {
    el.textContent = 'Myymälät keskikäytävän varrella';
    el.style.display = 'block';
  } else if (nearest && !menuBuild) {
    const what = nearest.cat === 'dog_park' ? 'juota ja putsaa hevonen' : nearest.shop ? (nearest.mallId ? 'kiinnitä hevonen ja mene sisään jalan' : 'avaa ratsastusliike') : nearest.chain ? 'osta evästä ja tapaa kaverit' : nearest.type === 'kiosk' || nearest.type === 'landmark' ? 'tapaa kaverit' : nearest.type === 'home' ? 'avaa valikko' : nearest.type === 'course' ? 'aloita rata' : nearest.type === 'bmx' ? 'harjoittele BMX-radalla' : 'hoida hevosta';
    el.innerHTML = `<kbd>E</kbd> ${nearest.name} — ${what}`;
    el.style.display = 'block';
  } else el.style.display = 'none';
  if (courses.racing) el.style.display = 'none';      // kisassa vihje ei peitä näkymää

  refreshQuestWorld(dt);
  for (const s of shoes) {
    if (!s.group.visible) continue;
    s.group.rotation.y += 0.03;
    if (!due && Math.hypot(s.x - player.x, s.n - player.n) < 3) {
      s.group.visible = false; S.shoes.push(s.id); S.coins += 5; addStat('mood', 6); gainXp(XP.shoe);
      toast(`Kultainen hevosenkenkä! +5 🪙 (${S.shoes.length}/${shoes.length})`); save();
    }
  }
  // Kioskin lähellä kaverit saapuvat itsestään
  if (!friends.length) {
    for (const p of pois) {
      if (p.type === 'kiosk' && Math.hypot(p.x - player.x, p.n - player.n) < 45 && performance.now() / 1000 - lastFriendSpawn > 30) { spawnFriends(p); break; }
    }
  }
}

// Minikartta
const mctx = $('#miniCanvas').getContext('2d');
function drawMini() {
  const W = 184, c = mctx, { canvas: base, S: ms } = world.mini;
  const px = (player.x - WORLD.minX) / ms, py = (WORLD.maxN - player.n) / ms;
  c.fillStyle = '#3f86b0'; c.fillRect(0, 0, W, W);
  c.save();
  c.translate(W / 2, W / 2); c.scale(miniZoom, miniZoom);
  c.drawImage(base, -px, -py);
  const pt = (x, n) => [(x - WORLD.minX) / ms - px, (WORLD.maxN - n) / ms - py];
  for (const p of pois) {
    const [x, y] = pt(p.x, p.n);
    c.fillStyle = p.color || (p.type === 'kiosk' ? '#f2b84b' : p.type === 'home' ? '#4aa3df' : '#d6453d');
    c.beginPath(); c.arc(x, y, 5 / miniZoom, 0, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5 / miniZoom; c.stroke();
  }
  if (courses?.active) {                                 // käynnissä olevan radan ohjeviiva
    const { route, line } = courses.active;
    if (line.visible) { c.strokeStyle = '#ff3b3b'; c.lineWidth = 3 / miniZoom; c.beginPath(); route.forEach((p, i) => { if (i % 5 && i < route.length - 1) return; const [x, y] = pt(p.x, p.n); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
  }
  c.fillStyle = '#f2c14e';
  for (const s of shoes) if (s.group.visible) { const [x, y] = pt(s.x, s.n); c.fillRect(x - 1.5, y - 1.5, 3 / miniZoom + 1, 3 / miniZoom + 1); }
  c.fillStyle = '#5ad06a';
  for (const f of friends) { const [x, y] = pt(f.x, f.n); c.beginPath(); c.arc(x, y, 3 / miniZoom, 0, 7); c.fill(); }
  const monkeyGoal = !homeworkDue() && animals?.target(player);
  if (monkeyGoal) {
    const goal=monkeyGoal;
    if (goal) {
      const [x,y]=pt(goal.x,goal.n);
      const k=Math.min(1,(W/2-12)/(miniZoom*(Math.hypot(x,y)||1)));
      c.strokeStyle='#ffed60'; c.lineWidth=3/miniZoom;
      c.beginPath(); c.moveTo(0,0); c.lineTo(x*k,y*k); c.stroke();
      c.beginPath(); c.arc(x*k,y*k,7/miniZoom,0,Math.PI*2); c.stroke();
    }
  }
  // Oikeat kaverit ja kutsut
  const pulse = 7 + 3 * Math.sin(performance.now() / 250);
  for (const r of remote.values()) {
    const [x, y] = pt(r.x, r.n);
    c.fillStyle = '#35d0ff'; c.strokeStyle = '#fff'; c.lineWidth = 2 / miniZoom;
    c.beginPath(); c.arc(x, y, 5.5 / miniZoom, 0, 7); c.fill(); c.stroke();
    if (r.inv) {
      const t = r.invPoi;
      if (t) { const [tx, ty] = pt(t.x, t.n); c.strokeStyle = '#ff5ea8'; c.lineWidth = 3 / miniZoom; c.beginPath(); c.arc(tx, ty, pulse / miniZoom, 0, 7); c.stroke(); }
    }
  }
  c.restore();
  // Pelaajan nuoli (pohjoinen ylhäällä)
  if (foot) { const [x, y] = pt(foot.x, foot.n); c.save(); c.translate(W / 2, W / 2); c.scale(miniZoom, miniZoom); c.fillStyle = '#8b5a2b'; c.strokeStyle = '#fff'; c.lineWidth = 2 / miniZoom; c.beginPath(); c.arc(x, y, 6 / miniZoom, 0, 7); c.fill(); c.stroke(); c.restore(); }
  drawHeadingArrow(c, W / 2, W / 2, player.h, 9, 6.5, 7, 3, 2);
}

// ---------- Iso kartta ----------
const big = { open: false, s: 0.2, vx: 0, vn: 0 };
const bigEl = $('#bigmap'), bigCv = $('#bigCanvas'), bctx = bigCv.getContext('2d');
let bigFitS = 0.2;
function bigResize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  bigCv.width = Math.round(innerWidth * dpr); bigCv.height = Math.round(innerHeight * dpr);
}
function bigFit() {
  const ww = WORLD.maxX - WORLD.minX, wh = WORLD.maxN - WORLD.minN;
  bigFitS = Math.min(innerWidth / ww, innerHeight / wh) * 0.95;
  big.s = localScale(innerWidth,innerHeight); big.vx = player.x; big.vn = player.n;
}
function openBigMap(homeMode = false) {
  if (!started || !world || menuBuild) return;
  big.homeMode = homeMode === true;
  $('#bmLegend').hidden = big.homeMode;
  $('#bmHomeLegend').hidden = !big.homeMode;
  $('#bmHomeStatus').textContent = '';
  big.open = true; bigEl.hidden = false; bigResize(); bigFit(); drawBig();
}
function closeBigMap() { big.open = false; big.homeMode = false; bigEl.hidden = true; }

function confirmMapHome(x, n) {
  const status = $('#bmHomeStatus');
  if (x < WORLD.minX+6 || x > WORLD.maxX-6 || n < WORLD.minN+6 || n > WORLD.maxN-6 || !world.onLand(x,n)) {
    status.textContent = 'Valitse paikka kuivalta maalta kartan sisältä.'; return;
  }
  status.textContent = '';
  const pick = () => {
    closeMenu();
    if (!big.open || !big.homeMode || loadingArea) return;
    const finish = () => {
      if (!big.open || !big.homeMode) return;
      if (setHomeAt(x,n)) { closeBigMap(); void netTick(); }
      else status.textContent = 'Kotia ja tallia ei mahdu tähän. Valitse toinen paikka.';
    };
    const area = missing(x,n);
    if (area) {
      status.textContent = 'Ladataan valittua aluetta…';
      void loadArea(area, finish).then(() => {
        if (big.open && big.homeMode && missing(x,n)) status.textContent = 'Aluetta ei saatu ladattua. Yritä uudelleen.';
      });
    }
    else finish();
  };
  openMenu(() => ({
    title: S.home ? 'Siirretäänkö pelikoti?' : 'Rakennetaanko pelikoti?',
    sub: 'Valitse vain kuvitteellinen paikka, ei oikeaa kotiasi. Koti ja kotitalli rakennetaan valitsemasi paikan lähelle ja pysyvät yksityisinä.',
    items: [{ label: '🏠 Valitse tämä paikka', run: pick }, { label: '← Valitse toinen paikka', run: closeMenu }]
  }));
}
const toScr = (x, n) => [(x - big.vx) * big.s + innerWidth / 2, (big.vn - n) * big.s + innerHeight / 2];
const POI_COLOR = { course: '#e8504a', stable: '#d6453d', homestable: '#3d6f8f', kiosk: '#f2b84b', home: '#4aa3df', landmark: '#9bd17a' };

function drawBig() {
  const c = bctx, W = innerWidth, H = innerHeight, dpr = bigCv.width / W;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#3f86b0'; c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, H / 2); c.scale(big.s, big.s); c.translate(-big.vx, big.vn);
  c.imageSmoothingEnabled = true;
  if(!mapBase)mapBase=data.regional&&activeAreas.size<regions.length?shadeMap(world.mini,WORLD,activeAreas):world.mini.canvas;
  c.drawImage(mapBase, WORLD.minX, -WORLD.maxN, WORLD.maxX - WORLD.minX, WORLD.maxN - WORLD.minN);
  for (const park of bmxParks) {
    if (missing(park.x,park.n)) continue;
    c.beginPath(); park.rows.forEach((p,i)=>i?c.lineTo(p.x,-p.n):c.moveTo(p.x,-p.n));c.closePath();
    c.strokeStyle=park.color;c.lineWidth=park.width*2;c.stroke();
  }
  c.restore();

  const showAll = big.s > bigFitS * 1.8;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  // Nimet: jokainen yritetään sijoittaa markkerin alle, päälle tai sivulle; jos tilaa ei ole, nimi jätetään pois (zoomaa lähemmäs niin se ilmestyy)
  const labels = [], markRects = [];
  const wantLabel = (text, sx, sy, prio, dy = 0) => { if (sx > -40 && sy > -40 && sx < W + 40 && sy < H + 40) labels.push({ text, sx, sy, prio, dy }); };
  const drawMarker = (p, sx, sy, forceLabel) => {
    if (sx < -40 || sy < -40 || sx > W + 40 || sy > H + 40) return;
    const gray=missing(p.x,p.n);
    const color = gray?'#d4d7da':p.color || POI_COLOR[p.type] || '#fff';
    c.beginPath(); c.arc(sx, sy, 13, 0, 7); c.fillStyle = color; c.fill();
    c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
    c.font = '14px system-ui, sans-serif'; c.fillStyle = '#000'; c.fillText(gray?'↓':p.emoji || '•', sx, sy + 1);
    markRects.push([sx - 14, sy - 14, sx + 14, sy + 14]);
    if (forceLabel || showAll) wantLabel(p.name, sx, sy, p.type === 'kiosk' ? 4 : p.type === 'landmark' ? 3 : 2, 13);
  };
  // Kioskit ensin (alle), sitten tallit ja maamerkit päälle
  for (const p of pois) if (p.type === 'kiosk' && !p.chain) { const [x, y] = toScr(p.x, p.n); drawMarker(p, x, y); }
  for (const p of pois) if (p.type !== 'kiosk') { const [x, y] = toScr(p.x, p.n); drawMarker(p, x, y, true); }
  for (const g of groceries) {
    const [x, y] = toScr(g.x, g.n), h = showAll ? 20 : 12, w = markerWidth(g.chain, h);
    if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
    drawPlaque(c, g.chain, x, y, w, h, g.chain.short);
    if (showAll) { markRects.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); wantLabel(g.name, x, y, 4, h / 2); }
  }
  // Rakennus- ja eläintarhanimet ovat karttatekstejä, eivät pikamatkakohteita.
  for (const item of westLandmarkLabels(data)) {
    if(pois.some(p=>p.mallId&&p.name===item.name))continue;
    if (item.overview === showAll) continue;
    const [x,y] = toScr(item.x,item.n);
    wantLabel(item.name,x,y,item.overview ? 1 : 3, 5);
  }
  // Real harbor labels share the map layout, without changing discovery or quest keys.
  if (showAll) for (const m of world.marine?.labels || []) {
    if (pois.some(p=>p.cat==='marina'&&p.name.toLocaleLowerCase('fi')===m.name.toLocaleLowerCase('fi')&&Math.hypot(p.x-m.x,p.n-m.n)<400)) continue;
    const [x,y]=toScr(m.x,m.n);wantLabel('⚓ '+m.name,x,y,3,5);
  }
  if (showAll) for (const b of world.namedBridges?.bridges || []) {
    const p=b.sections[Math.floor(b.sections.length/2)];
    const [x,y]=toScr(p.center[0],p.center[1]);wantLabel(b.name,x,y,3,7);
  }
  // Kaverit ja heidän kotinsa
  for (const h of friendHomes.values()) if (h.home) {
    const [x, y] = toScr(h.home.x, h.home.n);
    c.font = '18px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🏠', x, y);
    markRects.push([x - 10, y - 10, x + 10, y + 10]); wantLabel(h.name + ' · koti', x, y, 2, 11);
  }
  for (const r of remote.values()) {
    const [x, y] = toScr(r.x, r.n);
    c.beginPath(); c.arc(x, y, 9, 0, 7); c.fillStyle = '#35d0ff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
    markRects.push([x - 10, y - 10, x + 10, y + 10]);
    wantLabel(r.name, x, y, 1, 9);
    if (r.invPoi) { const [tx, ty] = toScr(r.invPoi.x, r.invPoi.n); c.strokeStyle = '#ff5ea8'; c.lineWidth = 3; c.beginPath(); c.arc(tx, ty, 20 + 3 * Math.sin(performance.now() / 250), 0, 7); c.stroke(); }
  }
  // Pelaaja
  const [px, py] = toScr(player.x, player.n);
  drawHeadingArrow(c, px, py, player.h, 14, 10, 11, 5, 2.5);
  markRects.push([px - 12, py - 14, px + 12, py + 14]);
  wantLabel('Sinä', px, py, 0, 14);

  c.font = '600 12px system-ui, sans-serif';
  const placed = [];
  const hit = (r, list) => list.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
  labels.sort((a, b) => a.prio - b.prio);
  for (const L of labels) {
    const w = c.measureText(L.text).width + 10, h = 18, g = L.dy + 3;
    const cands = [[L.sx, L.sy + g + h / 2], [L.sx, L.sy - g - h / 2], [L.sx + L.dy + w / 2 + 3, L.sy], [L.sx - L.dy - w / 2 - 3, L.sy]];
    for (const [cx0, cy] of cands) {
      const cx = clamp(cx0, w / 2 + 4, W - w / 2 - 4);
      const r = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
      // oma markkeri ei estä (se on aina vieressä), muut estävät
      if (hit(r, placed) || markRects.some((m) => !(Math.abs((m[0] + m[2]) / 2 - L.sx) < 1 && Math.abs((m[1] + m[3]) / 2 - L.sy) < 1) && r[0] < m[2] && r[2] > m[0] && r[1] < m[3] && r[3] > m[1])) continue;
      placed.push(r);
      c.fillStyle = L.prio === 0 ? 'rgba(255,255,255,0.92)' : L.prio === 1 ? 'rgba(20,110,150,0.92)' : 'rgba(14,24,34,0.82)';
      c.beginPath(); c.roundRect(r[0], r[1], w, h, 6); c.fill();
      c.fillStyle = L.prio === 0 ? '#12202c' : '#fff'; c.fillText(L.text, cx, cy + 1);
      break;
    }
  }
}

function bigZoom(f, cx = innerWidth / 2, cy = innerHeight / 2) {
  const ns = clamp(big.s * f, bigFitS * 0.7, Math.max(bigFitS*12,localScale(innerWidth,innerHeight)*4));
  // Pidä kohdistuskohta paikallaan
  const wx = (cx - innerWidth / 2) / big.s + big.vx, wn = big.vn - (cy - innerHeight / 2) / big.s;
  big.s = ns;
  big.vx = wx - (cx - innerWidth / 2) / ns; big.vn = wn + (cy - innerHeight / 2) / ns;
  drawBig();
}
{
  const ptrs = new Map();
  let startT = 0, moved = 0, pinch = 0;
  bigCv.addEventListener('pointerdown', (e) => {
    bigCv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { startT = performance.now(); moved = 0; }
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  bigCv.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) { big.vx -= dx / big.s; big.vn += dy / big.s; moved += Math.abs(dx) + Math.abs(dy); drawBig(); }
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) bigZoom(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch = d; moved += 99;
    }
  });
  const up = (e) => {
    const wasSingle = ptrs.size === 1;
    ptrs.delete(e.pointerId); pinch = 0;
    if (wasSingle && moved < 16 && performance.now() - startT < 800) bigTap(e.clientX, e.clientY);
  };
  bigCv.addEventListener('pointerup', up);
  bigCv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); pinch = 0; });
  bigCv.addEventListener('wheel', (e) => { e.preventDefault(); bigZoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
}
function bigTap(sx, sy) {
  if (big.homeMode) {
    if (!menuBuild && !loadingArea) confirmMapHome((sx-innerWidth/2)/big.s+big.vx, big.vn-(sy-innerHeight/2)/big.s);
    return;
  }
  // Kaikki napautuskohdan lähellä olevat kohteet (sormi on isompi kuin merkki); useampi → valintalista
  const hits = [];
  for (const p of pois) { const [x, y] = toScr(p.x, p.n); const d = Math.hypot(x - sx, y - sy); if (d < 34) hits.push({ p, d }); }
  for (const p of groceries) if (p.mall) { const [x, y] = toScr(p.x, p.n), d = Math.hypot(x - sx, y - sy); if (d < 34) hits.push({ p, d }); }
  if (!hits.length) return;
  hits.sort((u, v) => u.d - v.d);
  const subOf = (q) => q.chain ? (q.mall ? 'Ruokakauppa · ' + q.mall.name : 'Ruokakauppa') : q.schoolId ? 'Koulu · läksyt' : q.type === 'zoo-gate' ? 'Pelin lipunmyynti' : q.shop ? 'Ratsastusvaatteet ja varusteet' : q.type === 'landmark' ? 'Maamerkki' : q.type === 'kiosk' ? 'Pysähdyspaikka' : q.type === 'stable' || q.type === 'homestable' ? 'Talli' : q.type === 'course' ? 'Rata' : q.type === 'bmx' ? 'BMX · vapaa harjoittelu' : 'Koti';
  const open = (best) => openMenu(() => ({
    title: `${best.emoji || (best.chain ? '🛒' : '')} ${best.name}`,
    sub: subOf(best)+(missing(best.x,best.n)?' · Alue ladataan ennen matkaa':''),
    items: [
      { label: '🧭 Pikamatka tänne', cost: best.schoolId&&homeworkDue()?0:TRAVEL_COST, run: () => { const to = best.goto || best; if (teleport(to.x, to.n, best.name, best.shop || !!best.chain || !!best.schoolId || best.type === 'zoo-gate' || best.type === 'bmx')) closeBigMap(); } },
      { label: 'Sulje', run: () => closeMenu() },
    ],
  }));
  if (hits.length === 1) { open(hits[0].p); return; }
  const list = hits.slice(0, 8);
  openMenu(() => ({
    title: 'Mikä kohde?',
    sub: 'Napautuskohdan lähellä on useita kohteita',
    items: [
      ...list.map(({ p }) => ({ label: `${p.emoji || (p.chain ? '🛒' : '📍')} ${p.name}`, run: () => open(p) })),
      { label: '🔍 Lähennä tähän', run: () => { closeMenu(); const [px, py] = [sx, sy]; const wx = (px - innerWidth / 2) / big.s + big.vx, wn = big.vn - (py - innerHeight / 2) / big.s; big.vx = wx; big.vn = wn; bigZoom(3); } },
      { label: 'Sulje', run: () => closeMenu() },
    ],
  }));
}
$('#bmPlus').addEventListener('click', () => bigZoom(1.5));
$('#bmMinus').addEventListener('click', () => bigZoom(1 / 1.5));
$('#bmMe').addEventListener('click', () => { big.vx = player.x; big.vn = player.n; big.s=Math.max(big.s,localScale(innerWidth,innerHeight)); drawBig(); });
$('#bmClose').addEventListener('click', closeBigMap);
$('#bmSources').addEventListener('click',()=>{
  const view={s:big.s,vx:big.vx,vn:big.vn,homeMode:big.homeMode};
  closeBigMap();
  openSources(()=>{closeMenu();openBigMap(view.homeMode);Object.assign(big,view);drawBig();},'← Palaa kartalle');
});
$('#mini').addEventListener('click', openBigMap);
addEventListener('resize', () => { if (big.open) { bigResize(); drawBig(); } });

// ---------- Käynnistys ----------
function beginGame() {
  started = true;
  rebuildHorse();
  let sx, sn;
  if (S.home) { sx = S.home.sx; sn = S.home.sn; }
  else { const st = pois.find((p) => p.type === 'stable'); sx = st ? st.x : 0; sn = st ? st.n : 0; }
  const at = homestead?.barnFront || { x: sx + 8, n: sn };
  const f = world.findFree(at.x, at.n, 80, 2) || { x: sx, n: sn };
  const spawn = zooVisit?.travelDestination(f, S) || f;
  player.x = spawn.x; player.n = spawn.n; player.h = Math.PI;
  camera.position.set(player.x, 6, -player.n + 10);
  ['#hud', '#mini', '#clock', '#help', '#gameSettings'].forEach((s) => { $(s).hidden = false; });
  refreshHud();
  if (!S.home) setTimeout(() => toast('Vinkki: paina H, niin saat oman kodin ja kotitallin'), 3000);
}

let last = performance.now(), saveT = 0, hudT = 0, netT = 5;
function loop(now) {
  requestAnimationFrame(loop);
  const frame = (now - last) / 1000, dt = Math.min(0.05, frame); last = now;
  if(loadingArea)return;
  const viewer = started ? player : {x: camera.position.x, n: -camera.position.z};
  const trafficDt = menuBuild || big.open ? 0 : dt;
  trams?.update(trafficDt,viewer);
  saariTraffic?.update(trafficDt,viewer);
  world?.marine?.update?.(trafficDt,viewer,detail().fog[1]);
  dogWalkers?.update(trafficDt,viewer);
  if (started) {
    tickHomework();
    updatePlayer(dt);
    updateCompanion(dt);
    if(data.regional && activeAreas.size<regions.length)prefetchNearby(player.x,player.n,now);
    animals?.update(trafficDt,player,(foot?.figure || horse).group);
    if (!zooIntro && !menuBuild && !homeworkDue() && animals?.target(player)) {
      zooIntro = true;
      toast(animals.quest.carrying ? 'Vie apina tarhalle · seuraa keltaista viivaa' :
        'Apinatarhan ovi jäi auki! Seuraa keltaista viivaa ja ota apina selkään (E). Palautus +100 €');
    }
    updateCamera(dt); updatePois(dt); posters?.update(dt, camera.position.x, camera.position.z); updateFriends(dt); updateRemote(dt); if (lc) lc.update(dt, player, eyeOnGround()); updateHome(dt); updateFriendHomes(dt); homestead?.update(dt, player, eyeOnGround(), S.name);
    for(const mall of world.malls){
      const available=!data.regional||!missing(mall.entry.x,mall.entry.n);
      const near=mall.contains(player.x,player.n)||Math.hypot(player.x-mall.entry.x,player.n-mall.entry.n)<detail().fog[1]+250;
      mall.root.visible=available&&near;
      if(mall.root.visible)mall.update(dt,player,eyeOnGround(),foot?.tiedMall===mall.id?horse.leadRing(ropeRing):null);
    }
    for(const school of world.schools||[]){
      school.root.visible=(!data.regional||!missing(school.entry.x,school.entry.n))&&(school.contains(player.x,player.n)||Math.hypot(player.x-school.entry.x,player.n-school.entry.n)<detail().fog[1]+250);
      if(school.root.visible)school.update(dt,player,eyeOnGround(),foot?.tiedSchool===school.id?horse.leadRing(ropeRing):null);
    }
    hudT += dt; saveT += dt;
    if (hudT > 0.25) { hudT = 0; refreshHud(); drawMini(); drawFriendsHud(); if (big.open) drawBig(); if (menuLive && menuBuild) renderMenu(); }
    netT += dt; if (netT > syncInterval(liveServer && net.ok, net.friends)) { netT = 0; netTick(); }
    if (saveT > 8) { saveT = 0; save(); }
    if (!updatePois.warned && Math.min(S.stats.food,S.stats.water,S.stats.clean,S.stats.mood) < 15) { updatePois.warned = true; toast(`${S.name} tarvitsee hoitoa — käy tallilla`); setTimeout(() => { updatePois.warned = false; }, 60000); }
  }
  world?.updateWater(now / 1000, lightDir, waterDaylight);
  splashes.update(dt, waterDaylight);
  world?.namedBridges?.setDaylight(waterDaylight); trams?.setDaylight(waterDaylight);

  if (flora) {
    const at = started ? player : { x: camera.position.x, n: -camera.position.z };
    flora.update(at, { x: camera.position.x, n: -camera.position.z }); grass.update(at, now / 1000);
    tiles.update(at.x, at.n, detail().fog[1]);
    for(const layer of layers)layer.chunks.update(at.x,at.n,detail().fog[1]);
    if (started) watchSpeed(frame);
  }
  renderer.render(scene, camera);
}

document.querySelectorAll('.ver').forEach((e) => { e.textContent = VERSION; });
(async function init() {
  const status = (t) => { $('#status').textContent = t; };
  try {
    const demo=params.has('demo');
    const start=S.home?{x:S.home.sx,n:S.home.sn}:{x:-1226,n:-732};
    const selected=demo?null:await chooseRegions(district(start.x,start.n));
    const creditStart=performance.now();
    await loadingStage(demo?'Ladataan harjoituskarttaa…':'Ladataan katu- ja tieverkostoa sekä rakennuksia ja siltoja · OpenStreetMap ja Helsingin kaupunki');
    const [cityFences, marineData, parkingData]=demo?[]:['fences','marinas','parking'].map(loadCity);
    let parts=null;
    if(!demo){
      const [base,chosen]=await Promise.all([readBase(),Promise.all([...selected].map(readPack))]);
      parts=chosen;
      data=base.map;
      data.trees=parts.flatMap(p=>p.trees);
      await loadingStage('Ladataan maaston korkeusmallia · Helsingin kaupunki');
      data.elev=await loadElevation(base.west);
      if(!data.elev)throw Error('Korkeusmallia ei saatu ladattua');
    }else{
      data=await loadData(status,{forceDemo:demo});
      if (!data.demo || params.has('elev')) { status('Ladataan korkeusmallia…'); data.elev = await loadElevation(); }
    }
    await loadingStage(demo?'Rakennetaan harjoitusmaailmaa…':`Rakennetaan tiet, sillat ja talot (${parts?parts.reduce((sum,p)=>sum+p.buildings.length,0):data.buildings.length} rakennusosaa) · OpenStreetMap ja Helsingin kaupunki`);
    data.reserve = [planLcTalli(data)];            // LC - Talli Stansvikin puistossa
    data.marine = data.demo ? null : await marineData;
    const mappedFences = await cityFences;
    data.fences = !data.demo && mappedFences?.v === 1 ? mappedFences.fences : [];
    world = buildWorld(scene, data, { lite: isTouch });
    for(const school of world.schools||[])school.root.visible=false;
    await loadingStage(demo?'Luodaan harjoitusliikennettä…':'Luodaan liikenne ja raitioreitit · HSL 24.12.2026, OpenStreetMap ja Helsingin kaupunki');
    trams = createTrams(scene, world, !data.demo, 680);
    saariTraffic = createSaariTraffic(scene, world, data, {lite: isTouch, districts:true});
    dogWalkers = createDogWalkers(scene, world, data, {lite: isTouch});
    placePois(); placeShoes(); placeHome();
    if (!data.demo) {
      buildPosters(); void refreshCampaigns();
      const fresh = noticePlaces(S.townNews, [...pois, ...groceries.filter((g) => g.mall)], !!S.started); save();
      if (fresh.length) setTimeout(() => { if (!menuBuild) toast('🆕 Uutta Laajasalossa: ' + fresh.map((p) => p.name).join(', ')); }, 15000);
    }
    zooVisit = data.demo ? null : makeZooVisit(world);
    if (zooVisit) animals = createZoo(scene,world,zooVisit,S,makeLabel);
    if (zooVisit) addPoi('zoo-gate', 'Korkeasaaren portti', zooVisit.gate.x, zooVisit.gate.n,
      makeBeacon('#d6a049'), { emoji: '🎟️', color: '#d6a049', key: 'zoo-gate', r: 16 });
    questSpots = placeQuestItems(pois, world);
    questPickup = makeQuestPickup(scene, makeLabel);
    await loadingStage(demo?'Luodaan harjoitusmaailman pysäköintiä…':'Sijoitetaan pysäköidyt autot · OpenStreetMap ja Helsingin kaupunki');
    const vegetation = parts ? {trees:parts.flatMap(p=>p.city.trees),beds:parts.flatMap(p=>p.city.beds)} : null;
    const parkingAvoid = [...pois, ...shoes, ...questSpots.values(), ...bmxParks.flatMap(p=>p.rows.filter((_,i)=>i%6===0))];
    for(const mall of [...world.malls,...(world.schools||[])])parkingAvoid.push(mall.entry,mall.hitch,mall.bar);
    for (const c of courses.list) {
      const path = coursePath(c);
      for (let i=1;i<path.length;i++) {
        const a=path[i-1], b=path[i], steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.n-a.n)/4));
        for (let j=0;j<=steps;j++) parkingAvoid.push({x:a.x+(b.x-a.x)*j/steps,n:a.n+(b.n-a.n)*j/steps});
      }
    }
    parkedCars = createParkedCars(scene, world, data, await parkingData, {lite:isTouch,city:vegetation,avoid:parkingAvoid});
    await loadingStage(demo?'Istutetaan harjoitusmaailman kasvit…':'Istutetaan puut, pensaat ja ruoho · Helsingin kaupunki ja OpenStreetMap');
    plantWorld(vegetation,parts);
    updateLighting(); applyShadows(); setInterval(updateLighting, 60000);
    // Lähteet näkyvät luettavasti myös nopealla latauksella. Ei viivettä myöhemmin ladattaville alueille.
    const remaining=5000-(performance.now()-creditStart);
    if(remaining>0){status('Peli on valmis · viimeistellään aloitus');await new Promise(r=>setTimeout(r,remaining));}
    $('#loading').style.display = 'none';
    requestAnimationFrame(loop);
    if (S.started) beginGame(); else startMenu();
    const accountTicketOpened=accounts.initial();
    if(accountTicketOpened || firstInvite || (S.pendingJoin&&!S.pendingJoin.approved)) consumeAccountEntry();
    else if(S.started&&parentAccountEntry){consumeAccountEntry();if(liveServer)accounts.open();}
    if(!accountTicketOpened&&S.started&&S.pendingJoin&&!S.pendingJoin.approved)inviteJoinMenu();
    addEventListener('hashchange',()=>{const code=readInvite(location.hash);if(!code)return;consumeAccountEntry();receiveInvite(S,code);history.replaceState(history.state,'',location.pathname+location.search);save();if(S.started)inviteJoinMenu();else startMenu();});
    window.__game = { activeAreas, teleport, animals, get zooVisit() { return zooVisit; }, get saariTraffic() { return saariTraffic; }, get dogWalkers() { return dogWalkers; }, get parkedCars() { return parkedCars; }, get trams() { return trams; }, get flora() { return flora; }, get homestead() { return homestead; }, get kitchen() { return kitchen; }, setHomeAt, interact, toOwnStall, startRace, get grass() { return grass; }, get foot() { return foot; }, get horse() { return horse; }, toggleMount, get leadRope() { return leadRope; }, get courses() { return courses; }, get lc() { return lc; }, player, S, world, pois, shoes, questSpots, remote, net, netTick, get friends() { return friends; }, scene, camera, renderer, keys };
  } catch (e) {
    console.error(e);
    status('Virhe: ' + e.message);
    const retry=document.createElement('button');
    retry.className='retry';retry.textContent='Valitse alueet uudelleen';
    retry.onclick=()=>location.reload();$('#loading').append(retry);
  }
})();

// Android/selaimen Takaisin-nappi ei saa sulkea peliä: se sulkee ensin kartan tai valikon, muuten vain muistuttaa.
(() => {
  history.pushState({ game: 1 }, '');
  let lastBack = 0;
  addEventListener('popstate', () => {
    history.pushState({ game: 1 }, '');
    const guide = document.getElementById('videoGuide');
    if (guide?.open) { guide.close(); return; }
    if (big.open) { closeBigMap(); return; }
    if (modal.classList.contains('open') && S.started) { closeMenu(); return; }
    const now = Date.now();
    if (now - lastBack > 2500) { toast('Takaisin ei sulje peliä – sulje välilehti jos haluat poistua'); lastBack = now; }
  });
})();
