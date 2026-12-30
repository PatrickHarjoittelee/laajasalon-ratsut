// Maastokisojen yhteinen tulostaulu. Palvelin (apps-script/Code.gs) pitää kirjaa: yksi paras aika pelaajaa ja rataa kohti.
export const RECORD_PRIZE = 200;                         // kolikkoa, kun listan ykkösaika rikotaan
export const BOARD_COURSES = Object.freeze(['tullisaari', 'jollas', 'rantaralli']);

// Lähettämättömät tulokset säilyvät tallennuksessa, kunnes palvelin on ottanut ne vastaan.
export function normalizeQueue(raw) {
  return Object.fromEntries(BOARD_COURSES.flatMap((id) => (Number.isInteger(raw?.[id]) && raw[id] > 0 ? [[id, raw[id]]] : [])));
}
export function queueResult(queue, course, seconds) {
  if (!BOARD_COURSES.includes(course) || !Number.isFinite(seconds) || seconds <= 0) return false;
  const ms = Math.floor(seconds * 1000 + 1e-6);          // sama katkaisu kuin tuloskortissa
  if (!(queue[course] <= ms)) queue[course] = ms;
  return true;
}

export function createBoard({ api, identity, queue, onRecord, now = () => Date.now() }) {
  const boards = {}, closed = {}, retry = {}, sending = new Map();
  let outdated = false;                                  // palvelimella on vielä vanha versio
  // Palvelin voi tuntea vanhat radat mutta ei vielä uutta: tulos odottaa jonossa, kunnes rata avautuu.
  const call = async (action, body) => {
    try {
      const res = await api(action, { ...identity(), ...body });
      delete closed[body.course]; return res;
    } catch (e) {
      if (e.message === 'unknown action') outdated = true;
      if (e.message === 'bad course') closed[body.course] = true;
      throw e;
    }
  };
  const send = (course) => {
    const ms = queue[course];
    if (!ms || outdated || now() < (retry[course] || 0)) return Promise.resolve(null);
    if (sending.has(course)) return sending.get(course);
    const job = call('race', { course, ms }).then((res) => {
      if (queue[course] === ms) delete queue[course];
      boards[course] = res.board || [];
      if (res.record) onRecord(course, RECORD_PRIZE);
      return res;
    }, (e) => {
      if (e.message === 'bad time') delete queue[course];   // ei kelpaa koskaan
      retry[course] = now() + (closed[course] ? 600000 : 20000); return null;
    }).finally(() => sending.delete(course));
    sending.set(course, job);
    return job;
  };
  return {
    boards, closed, send,
    get outdated() { return outdated; },
    flush: () => Promise.all(BOARD_COURSES.map(send)),
    async load(course) {
      if (outdated || !BOARD_COURSES.includes(course)) return null;
      try { return (boards[course] = (await call('board', { course })).board || []); } catch { return null; }
    },
  };
}
