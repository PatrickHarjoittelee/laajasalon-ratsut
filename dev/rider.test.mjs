import test from 'node:test';
import assert from 'node:assert/strict';
import { RIDER_CATALOG, normalizeWardrobe, buyRiderOption, ownsRiderOption, riderOption } from '../js/rider.mjs';

test('legacy saves get a free starter outfit', () => {
  const { look, owned } = normalizeWardrobe(undefined, undefined);
  assert.deepEqual(owned, []);
  assert.equal(look.body, 'girl');
  assert.equal(look.glasses, 'none');
  for (const { key } of RIDER_CATALOG) assert.equal(riderOption(key, look[key]).price, 0);
});

test('purchases debit only once and survive a save round-trip', () => {
  const first = buyRiderOption([], 32.5, 'shirt', 'red');
  assert.equal(first.coins, 7.5);
  assert.equal(buyRiderOption(first.owned, 100, 'shirt', 'red'), null);
  const loaded = normalizeWardrobe({ body: 'boy', shirt: 'red' }, JSON.parse(JSON.stringify(first.owned)));
  assert.equal(loaded.look.body, 'boy');
  assert.equal(loaded.look.shirt, 'red');
  assert.equal(ownsRiderOption(loaded.owned, 'shirt', riderOption('shirt', 'red')), true);
  assert.equal(ownsRiderOption(loaded.owned, 'shirt', riderOption('shirt', 'blue')), true);
});

test('buying rejects insufficient balances and bad product IDs', () => {
  assert.equal(buyRiderOption([], 79, 'glasses', 'clear'), null);
  assert.equal(buyRiderOption([], NaN, 'shirt', 'red'), null);
  assert.equal(buyRiderOption([], 100, 'shirt', 'unlisted'), null);
  assert.equal(buyRiderOption([], 100, 'shirt', 'blue'), null);
  assert.equal(buyRiderOption([], 80, 'glasses', 'clear').coins, 0);
});

test('invalid saved options and unowned gear fall back safely', () => {
  const state = normalizeWardrobe({ skin: 'not-a-color', saddle: 'black', glasses: 'sun' },
    ['shirt:red', 'shirt:red', 'unlisted', null]);
  assert.deepEqual(state.owned, ['shirt:red']);
  assert.equal(state.look.skin, 'light');
  assert.equal(state.look.saddle, 'brown');
  assert.equal(state.look.glasses, 'none');
});

test('all paid wardrobe prices are honored exactly and purchases remain owned after repricing', () => {
  for (const {key,options} of RIDER_CATALOG) for (const item of options) {
    if (!item.price) { assert.ok(ownsRiderOption([],key,item)); continue; }
    assert.ok(Number.isInteger(item.price) && item.price>0);
    assert.equal(buyRiderOption([],item.price-1,key,item.id),null);
    const bought=buyRiderOption([],item.price,key,item.id);
    assert.equal(bought.coins,0);
    assert.ok(ownsRiderOption(bought.owned,key,item));
    assert.equal(buyRiderOption(bought.owned,item.price,key,item.id),null);
    assert.equal(normalizeWardrobe({[key]:item.id},bought.owned).look[key],item.id);
  }
  assert.ok(riderOption('saddle','black').price>riderOption('helmet','sport').price);
  assert.ok(riderOption('helmet','sport').price>riderOption('shirtStyle','polo').price);
});
