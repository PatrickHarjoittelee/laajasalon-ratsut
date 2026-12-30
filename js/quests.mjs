// Stable quest IDs are part of the local save format.
const find = (id, title, item, icon, color, anchor, offset, clue, reward, deliver) =>
  Object.freeze({ id, title, item, icon, color, anchor, offset, clue, reward, deliver, kind: deliver ? 'deliver' : 'find' });
const race = (id, course, title, target, reward, extra = {}) =>
  Object.freeze({ id, course, title, target, reward, kind: 'race', ...extra });
// Pitkät maastoradat: palkinto joka kerta tavoiteajassa. Alle min sekunnin ajat ovat vanhoilta lyhyiltä radoilta.
const LONG = Object.freeze({ repeat: true, min: 120 });

export const QUESTS = Object.freeze([
  find('red-rosette', 'Rannan punainen ruusuke', 'Punainen ruusuke', '🏵️', '#e34b59', 'beach', [26, 19], 'Pyyhe jäi rannalle, mutta tuuli vei ruusukkeen vähän kauemmas rantakyltistä.', 12),
  find('silver-horseshoe', 'Hopeakengän jäljillä', 'Hopeinen hevosenkenkä', '🧲', '#c2daee', 'stable', [-32, 18], 'Tallilla kuultiin kilahdus. Hopeakenkä on pudonnut tallin lähistölle, ei karsinaan.', 16),
  find('blue-ribbon', 'Kellonsoittajan nauha', 'Sininen harjanauha', '🎀', '#4b9cf0', 'church', [24, -23], 'Kellot soivat juuri kun harjanauha irtosi. Etsi kirkon lähistöltä.', 15),
  find('riding-glove', 'Hansikas koulumatkalla', 'Ratsastushansikas', '🧤', '#9d78ed', 'school', [-28, -10], 'Ratsastushansikas tipahti koulun ohi kulkeneelta ratsastajalta.', 14),
  find('brass-charm', 'Sataman messinkikoriste', 'Messinkinen satulakoru', '⚓', '#e8a849', 'marina', [32, -19], 'Veneilijä näki auringon välähtävän pienestä messinkikorusta. Etsi satamakyltin kuivalta puolelta.', 18),
  find('green-bow', 'Vihreä rusetti', 'Vihreä rusetti', '🎀', '#41bf79', 'show', [-25, 30], 'Kisojen palkintorusetti karkasi, kun esteitä kannettiin radan reunaan.', 17),
  find('pine-medal', 'Metsäratsastajan mitali', 'Metsäratsastajan mitali', '🏅', '#bb823d', 'woods', [43, 26], 'Vanha mitali löytyi kerran maastoradalta. Tällä kertaa sitä kannattaa etsiä lähtöportin ulkopuolelta.', 20),
  find('silver-bell', 'Saaren pieni kello', 'Hopeinen satulakello', '🔔', '#a8d7e8', 'mall', [-24, 27], 'Pieni kello putosi ostoskassista. Etsi kauppakeskuksen ympäriltä, älä sisätiloista.', 18),
  find('kiosk-key', 'Kiskan vara-avain', 'Kioskin vara-avain', '🔑', '#f4c25c', 'beach', [-29, -23], 'Kiskanpitäjä kävi rannalla ennen työvuoroa. Vara-avain putosi rantakyltin lähelle.', 19, 'kiosk'),
  find('lost-receipts', 'Tuulen viemät kuitit', 'Kuittivihko', '📒', '#ec9c57', 'church', [-23, 27], 'Kauppiaan kuittivihko lensi ostoskassista kirkon kohdalla. Nouda se ennen seuraavaa sadetta!', 19, 'mall'),
  find('brush-return', 'Harja takaisin tallille', 'Tallin juuriharja', '🪮', '#db8e50', 'show', [27, -31], 'Hevonen harjattiin ennen estekisoja. Harja jäi lähtöportin lähettyville.', 16, 'stable'),
  find('parcel', 'Kiskan postipaketti', 'Ruskea postipaketti', '📦', '#bb805e', 'school', [29, 22], 'Lähetti pysähtyi koulun kohdalla sitomaan kengännauhansa. Paketti jäi siihen matkan varrelle.', 20, 'kiosk'),
  find('dock-map', 'Satamakartta hukassa', 'Rullattu satamakartta', '🗺️', '#74d5cf', 'mall', [28, 22], 'Sataman pitäjä kävi kaupoilla. Satamakartta unohtui kauppakeskuksen ulkopuolelle.', 21, 'marina'),
  find('lunch-basket', 'Retkieväät takaisin', 'Eväskori', '🧺', '#d2a460', 'woods', [-42, -24], 'Maastoretken eväskori jäi metsäradan lähtöportin tuntumaan. Se ei ole itse radalla.', 22, 'kiosk'),
  find('spare-rein', 'Unohtuneet ohjat', 'Varaohjat', '🐴', '#d08054', 'marina', [-33, 22], 'Tallin retkiryhmä pysähtyi katsomaan veneitä. Sen jälkeen varaohjia ei enää näkynyt.', 23, 'stable'),
  find('shop-sign', 'Kauppiaan kyltti', 'Pieni aukiolokyltti', '🪧', '#b48dec', 'stable', [31, -23], 'Kauppias lainasi kylttiä tallin avoimiin oviin. Etsi tallin lähistöltä ja palauta se kauppaan.', 24, 'mall'),
  race('race-poikkilaakso', 'poikkilaakso', 'Poikkilaakson estekisa', 100, 30),
  race('race-urheilupuisto', 'urheilupuisto', 'Urheilupuiston estekisa', 110, 34),
  race('race-tullisaari', 'tullisaari', 'Tullisaaren maastokisa', 150, 30, LONG),
  race('race-jollas', 'jollas', 'Jollaksen maastokisa', 150, 30, LONG),
  race('race-rantaralli', 'rantaralli', 'Stansvikin rantaralli', 120, 30, { repeat: true, min: 75 }),
  race('race-laajasalo-pururata', 'laajasalo-pururata', 'Laajasalon pururatakisa', 180, 30, {repeat:true,min:40}),
  race('race-aittasaari', 'aittasaari', 'Aittasaaren pururatakisa', 240, 40, {repeat:true,min:80}),
]);

const QUEST_BY_ID = new Map(QUESTS.map((q) => [q.id, q]));
const RACES_BY_COURSE = new Map(QUESTS.filter((q) => q.kind === 'race').map((q) => [q.course, q]));
export const findQuest = (id) => QUEST_BY_ID.get(id);
export const raceQuest = (course) => RACES_BY_COURSE.get(course);
export const questStage = (state, id) => state.progress[id] || 'new';

export function normalizeQuests(raw) {
  const valid = new Set(['hunting', 'carrying', 'done']);
  const progress = Object.fromEntries(QUESTS.flatMap((q) => {
    const stage = raw?.progress?.[q.id];
    return valid.has(stage) && (stage !== 'carrying' || q.kind === 'deliver') && (stage !== 'hunting' || q.kind !== 'race') ? [[q.id, stage]] : [];
  }));
  const active = ['hunting', 'carrying'].includes(progress[raw?.active]) ? raw.active : null;
  const equipped = QUEST_BY_ID.get(raw?.equipped)?.kind === 'find' && progress[raw.equipped] === 'done' ? raw.equipped : null;
  const best = Object.fromEntries([...RACES_BY_COURSE].flatMap(([key, q]) => {
    const time = raw?.best?.[key];
    return Number.isFinite(time) && time >= (q.min || 0) ? [[key, time]] : [];
  }));
  return { active, equipped, progress, best };
}

export function followQuest(state, id) {
  const q = findQuest(id);
  if (!q || q.kind === 'race' || questStage(state, id) === 'done') return false;
  state.active = id;
  state.progress[id] ||= 'hunting';
  return true;
}

function complete(state, q) {
  state.progress[q.id] = 'done';
  if (state.active === q.id) state.active = null;
  return q.reward;
}

export function pickUpQuestItem(state, id) {
  const q = findQuest(id);
  if (state.active !== id || !q || questStage(state, id) !== 'hunting') return null;
  if (q.kind === 'deliver') {
    state.progress[id] = 'carrying';
    return { reward: 0 };
  }
  return { reward: complete(state, q) };
}

export function deliverQuestItem(state, id, validRecipient) {
  const q = findQuest(id);
  if (state.active !== id || q?.kind !== 'deliver' || questStage(state, id) !== 'carrying' || !validRecipient) return null;
  return { reward: complete(state, q) };
}

// target = rodun mukainen tavoiteaika (breed-traits.mjs)
export function recordQuestRace(state, course, total, target = raceQuest(course)?.target) {
  const q = raceQuest(course);
  if (!q || !Number.isFinite(total) || total < (q.min || 0)) return null;
  const best = state.best[course] ?? Infinity;
  const record = total < best;
  if (record) state.best[course] = total;
  const passed = total <= target + 1e-9;
  const first = questStage(state, q.id) !== 'done';
  if (passed && first) complete(state, q);
  return { record, passed, best: state.best[course], reward: passed && (first || q.repeat) ? q.reward : 0 };
}
