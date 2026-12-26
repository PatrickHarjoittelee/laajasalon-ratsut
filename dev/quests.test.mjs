import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, followQuest, normalizeQuests, pickUpQuestItem, deliverQuestItem, questStage, recordQuestRace } from '../js/quests.mjs';

test('20 distinct quests: 8 keepsakes, 8 deliveries and 4 timed races', () => {
  assert.equal(QUESTS.length, 20);
  assert.equal(new Set(QUESTS.map(q => q.id)).size, 20);
  for (const [kind, count] of [['find', 8], ['deliver', 8], ['race', 4]]) {
    assert.equal(QUESTS.filter(q => q.kind === kind).length, count);
  }
  assert.ok(QUESTS.every(q => q.reward > 0));
  assert.equal(new Set(QUESTS.filter(q => q.kind === 'race').map(q => q.course)).size, 4);
});

test('one-time item reward and an equippable keepsake survive reload', () => {
  const state = normalizeQuests();
  assert.ok(followQuest(state, 'red-rosette'));
  assert.equal(pickUpQuestItem(state, 'blue-ribbon'), null);
  assert.deepEqual(pickUpQuestItem(state, 'red-rosette'), { reward: 12 });
  assert.equal(pickUpQuestItem(state, 'red-rosette'), null);
  assert.equal(followQuest(state, 'red-rosette'), false);
  state.equipped = 'red-rosette';
  assert.equal(normalizeQuests(JSON.parse(JSON.stringify(state))).equipped, 'red-rosette');
});

test('delivery waits for the correct recipient across save and quest changes', () => {
  let state = normalizeQuests();
  assert.ok(followQuest(state, 'kiosk-key'));
  assert.equal(deliverQuestItem(state, 'kiosk-key', true), null);
  assert.deepEqual(pickUpQuestItem(state, 'kiosk-key'), { reward: 0 });
  assert.equal(deliverQuestItem(state, 'kiosk-key', false), null);
  followQuest(state, 'silver-bell');
  state = normalizeQuests(JSON.parse(JSON.stringify(state)));
  assert.equal(questStage(state, 'kiosk-key'), 'carrying');
  assert.equal(deliverQuestItem(state, 'kiosk-key', true), null);
  assert.ok(followQuest(state, 'kiosk-key'));
  assert.deepEqual(deliverQuestItem(state, 'kiosk-key', true), { reward: 19 });
  assert.equal(deliverQuestItem(state, 'kiosk-key', true), null);
});

test('show jumping pays once, cross-country pays every ride within the target time', () => {
  const state = normalizeQuests();
  assert.equal(recordQuestRace(state, 'poikkilaakso', 90).reward, 30);
  assert.equal(recordQuestRace(state, 'poikkilaakso', 80).reward, 0);
  for (const time of [149, 150, 140]) assert.equal(recordQuestRace(state, 'jollas', time).reward, 30);
  assert.equal(recordQuestRace(state, 'jollas', 151).reward, 0);
  assert.equal(recordQuestRace(state, 'jollas', 119), null);
  assert.equal(recordQuestRace(state, 'jollas', 240, 280).reward, 30);
  assert.deepEqual(normalizeQuests({ best: { tullisaari: 48, jollas: 141, poikkilaakso: 48 } }).best, { jollas: 141, poikkilaakso: 48 });
});

test('timed payout checks corrected time', () => {
  const state = normalizeQuests();
  assert.deepEqual(recordQuestRace(state, 'tullisaari', 150.01), { record: true, passed: false, best: 150.01, reward: 0 });
  assert.equal(questStage(state, 'race-tullisaari'), 'new');
  assert.deepEqual(recordQuestRace(state, 'tullisaari', 150), { record: true, passed: true, best: 150, reward: 30 });
  assert.deepEqual(recordQuestRace(state, 'tullisaari', 149.99), { record: true, passed: true, best: 149.99, reward: 30 });
  assert.equal(recordQuestRace(state, 'tullisaari', -1000), null);
});
