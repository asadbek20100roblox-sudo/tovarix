import assert from 'node:assert/strict';
import test from 'node:test';
import { holdCart, readHeldCart, takeHeldCart } from '../src/pos-draft.ts';

test('held carts stay tenant scoped, survive restart and are consumed only when restorable', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
  const id = '278a42dc-de5a-446f-88ee-d4a89307a826';
  const scope = 'tovarix.cache.owner.shop.branch.held-cart';
  const cart = { [id]: 2.125 };
  assert.deepEqual(holdCart(storage, scope, cart), cart);
  assert.deepEqual(readHeldCart(storage, scope), cart);
  assert.deepEqual(readHeldCart(storage, 'another owner'), {});
  assert.throws(() => holdCart(storage, scope, { [id]: 1 }));
  assert.equal(takeHeldCart(storage, scope, () => false), null);
  assert.deepEqual(readHeldCart(storage, scope), cart);
  assert.deepEqual(takeHeldCart(storage, scope, (product, quantity) => product === id && quantity === 2.125), cart);
  assert.equal(takeHeldCart(storage, scope, () => true), null);
});
