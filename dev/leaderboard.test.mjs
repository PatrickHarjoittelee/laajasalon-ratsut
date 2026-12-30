import assert from 'node:assert/strict';
import test from 'node:test';
import { createBoard, normalizeQueue, queueResult, RECORD_PRIZE } from '../js/leaderboard.mjs';
const make = (api) => { const queue = {}, prizes = []; let time = 0; const board = createBoard({ api, queue, identity: () => ({ id: 'x', secret: 'y' }), onRecord: (c, p) => prizes.push([c, p]), now: () => time }); return { queue, prizes, board, later: (ms) => { time += ms; } }; };

test('jonossa säilyy paras lähettämätön aika', () => {
  const q = normalizeQueue({ jollas: 140000, muu: 5, tullisaari: 'x' });
  assert.deepEqual(q, { jollas: 140000 });
  queueResult(q, 'jollas', 150); assert.equal(q.jollas, 140000);
  queueResult(q, 'jollas', 131.2345); assert.equal(q.jollas, 131234);
  assert.equal(queueResult(q, 'poikkilaakso', 50), false);
});
test('ykkösajasta maksetaan kerran, vaikka lähetyksiä olisi päällekkäin', async () => {
  let calls = 0;
  const t = make(async (action, body) => { calls++; assert.equal(action, 'race'); assert.equal(body.ms, 130000); return { ok: true, record: true, board: [{ name: 'A', ms: 130000, me: true }] }; });
  queueResult(t.queue, 'jollas', 130);
  await Promise.all([t.board.send('jollas'), t.board.flush()]);
  await t.board.send('jollas');
  assert.equal(calls, 1); assert.deepEqual(t.prizes, [['jollas', RECORD_PRIZE]]); assert.deepEqual(t.queue, {});
});
test('katkennut yhteys säilyttää tuloksen ja yrittää myöhemmin uudelleen', async () => {
  let ok = false, calls = 0;
  const t = make(async () => { calls++; if (!ok) throw Error('offline'); return { ok: true, record: false, board: [] }; });
  queueResult(t.queue, 'tullisaari', 140);
  await t.board.send('tullisaari'); ok = true;
  await t.board.send('tullisaari'); assert.equal(calls, 1);
  t.later(21000); await t.board.send('tullisaari');
  assert.equal(calls, 2); assert.deepEqual(t.queue, {}); assert.deepEqual(t.prizes, []);
});
test('vanha palvelin tunnistetaan eikä sitä kuormiteta', async () => {
  let calls = 0;
  const t = make(async () => { calls++; throw Error('unknown action'); });
  queueResult(t.queue, 'jollas', 140);
  await t.board.send('jollas'); t.later(1e6); await t.board.send('jollas'); assert.equal(await t.board.load('jollas'), null);
  assert.equal(calls, 1); assert.ok(t.board.outdated); assert.equal(t.queue.jollas, 140000);
});
test('rantaralli: tulos odottaa, kunnes palvelin tuntee radan, eikä muiden ratojen lista kärsi', async () => {
  let open = false;
  const t = make(async (action, body) => {
    if (body.course === 'rantaralli' && !open) throw new Error('bad course');
    return { ok: true, record: action === 'race', board: [{ name: 'A', ms: 95934, me: true }] };
  });
  assert.equal(queueResult(t.queue, 'rantaralli', 95.934), true);
  await t.board.send('rantaralli');
  assert.equal(await t.board.load('rantaralli'), null);
  assert.ok(t.board.closed.rantaralli); assert.equal(t.board.outdated, false); assert.equal(t.queue.rantaralli, 95934);
  assert.equal((await t.board.load('jollas')).length, 1);
  assert.deepEqual(normalizeQueue(t.queue), { rantaralli: 95934 });   // säilyy pelin sulkemisen yli
  open = true; t.later(601000); await t.board.send('rantaralli');
  assert.ok(!t.board.closed.rantaralli); assert.deepEqual(t.queue, {}); assert.deepEqual(t.prizes, [['rantaralli', RECORD_PRIZE]]);
});
