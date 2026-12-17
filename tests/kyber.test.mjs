import assert from 'node:assert/strict';
import test from 'node:test';
import { CYCLES, RARITY_BY_NAME, buildCycleRoadmap, FUSION_RECIPES, parseRaw } from '../src/data.js';
import { normalizeInventory, recommendInventory } from '../src/inventoryLogic.js';

test('Kyber colors match the three chart slots in every cycle from RB 41', () => {
  const expected = [
    [null, null, 'GREEN'], [null, 'GREEN', 'GREEN'], [null, 'GREEN', 'BLUE'],
    ['GREEN', 'BLUE', 'BLUE'], [null, 'BLUE', 'PURPLE'], ['GREEN', 'BLUE', 'PURPLE'],
    ['BLUE', 'PURPLE', 'PURPLE'], ['BLUE', 'PURPLE', 'YELLOW'],
    ['PURPLE', 'PURPLE', 'YELLOW'], ['PURPLE', 'YELLOW', 'YELLOW'],
  ];
  for (const cycle of CYCLES) {
    const colors = cycle.filter((row) => row.step >= 41).map((row) =>
      parseRaw(row.raw).map(({ tier }) => tier.startsWith('KYBER') ? tier.slice(6) : null)
    );
    assert.deepEqual(colors, expected);
  }
});

test('inventory migration preserves a B-U4D copy with an unspecified Kyber color', () => {
  const saved = [{ id: 'owned', name: 'BU-4D', tier: 'KYBER' }];
  const current = [{ ...saved[0], name: 'B-U4D' }];
  assert.deepEqual(normalizeInventory(saved, ['B-U4D']), current);
  assert.deepEqual(normalizeInventory(current, ['B-U4D']), current);
  assert.deepEqual(FUSION_RECIPES['FUS-3'], ['R7', 'B-U4D', 'B-U4D']);
  assert.equal(RARITY_BY_NAME['PROTO-ROLLER'], 'LEGENDARY');
  assert.equal(RARITY_BY_NAME['STRIKE-ORB'], 'EPIC');
});

test('inventory and roadmap use the specific color after a generic Kyber requirement', () => {
  const rows = [{ step: 40, raw: 'KYBER TDA' }, { step: 41, raw: 'KYBER GREEN TDA' }];
  const copies = ['KYBER BLUE', 'KYBER', 'KYBER GREEN'].map((tier) => ({ id: tier, tier, name: 'TDA' }));
  assert.equal(buildCycleRoadmap(rows)[0].maxTier, 'KYBER GREEN');
  const checked = recommendInventory(copies, rows, 39);
  assert.deepEqual(checked.map((d) => d.action), ['SELL', 'SELL', 'KEEP']);
  assert.equal(checked[2].targetStep, 41);
  const blue = recommendInventory(copies.slice(0, 1), rows, 40)[0];
  assert.equal(blue.action, 'KEEP');
  assert.equal(blue.target, 'KYBER GREEN');
  assert.match(recommendInventory(copies.slice(1, 2), rows, 40)[0].reason, /Set this copy's Kyber color/);
});
