import test from 'node:test';
import assert from 'node:assert/strict';
import { cyclePlan } from '../src/plannerLogic.js';
import { shoppingRows, RARITIES } from '../src/shoppingLogic.js';
import { FUSION_RECIPES } from '../src/data.js';

const list = (rb, marks) => shoppingRows(cyclePlan(1, rb).droids, marks);

test('shopping list includes late purchases across all rarities but excludes fusion outputs', () => {
  const rows = list(2, new Set());
  assert.equal(rows.find(r => r.name === 'SEN-TRI').step, 31);
  assert.equal(rows.filter(r => r.rarity === 'EPIC').length, 20);
  assert.ok(rows.every(r => !FUSION_RECIPES[r.name]));
  assert.deepEqual(new Set(rows.map(r => r.rarity)), new Set(RARITIES.map(r => r.toUpperCase())));
});

test('a keeper and two fusion copies have distinct marks and undo one at a time', () => {
  const marks = new Set();
  const arg = rb => list(rb, marks).find(r => r.name === 'ARG');
  assert.equal(arg(2).total, 3);
  marks.add(arg(2).add);
  assert.equal(arg(4).count, 1);
  assert.equal(arg(4).step, 43);
  marks.add(arg(4).add);
  marks.add(arg(4).add);
  assert.equal(arg(4).add, undefined);
  assert.equal(arg(6).count, 2);
  marks.delete(arg(6).remove);
  assert.equal(arg(6).count, 1);
  assert.equal(arg(43), undefined);
});

test('acquired parts are consumed by their own recipe', () => {
  const marks = new Set();
  const bb9 = rb => list(rb, marks).find(r => r.name === 'BB9');
  assert.equal(bb9(41).total, 3);
  marks.add(bb9(41).add);
  assert.equal(bb9(42).count, 0);
  assert.equal(bb9(42).step, 46);
  assert.deepEqual(list(50, marks), []);
});
