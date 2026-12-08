import assert from 'node:assert/strict';
import test from 'node:test';
import { CYCLES, describeRequirement, remainingRequirements } from '../src/data.js';
import { recommendInventory } from '../src/inventoryLogic.js';

const fus3 = [{ step: 44, raw: 'KYBER GREEN FUS-3' }];
const copy = (name, id, tier = 'DEFAULT') => ({ name, id, tier });

test('fusion uses follow the selected cycle and expire with the target rebirth', () => {
  const uses = (cycle, rebirth, name) => remainingRequirements(CYCLES[cycle - 1], rebirth)
    .filter((use) => use.name === name && use.fusion === 'FUS-3').map(describeRequirement);
  assert.deepEqual(uses(1, 43, 'R7'), ['Required for FUSION (RB 44, FUS-3)']);
  assert.deepEqual(uses(1, 43, 'B-U4D'), ['Required for FUSION (RB 44, FUS-3) ×2']);
  assert.deepEqual(uses(1, 44, 'R7'), []);
  assert.deepEqual(uses(2, 43, 'R7'), []);
  assert.deepEqual(uses(3, 43, 'R7'), ['Required for FUSION (RB 45, FUS-3)']);
  assert.deepEqual(uses(6, 49, 'R7'), ['Required for FUSION (RB 50, FUS-3)']);
});

test('inventory reserves recipe quantities before suggesting duplicate sales or three-copy fusions', () => {
  const copies = [1, 2, 3].map((id) => copy('B-U4D', id));
  const advice = recommendInventory(copies, fus3, 43);
  assert.deepEqual(advice.map((d) => d.action), ['KEEP', 'KEEP', 'SELL']);
  assert.match(advice[0].reason, /RB 44, FUS-3/);
  const finished = copy('FUS-3', 4, 'KYBER GREEN');
  assert.equal(recommendInventory([copies[0], finished], fus3, 43)[0].action, 'SELL');
  assert.equal(recommendInventory([copies[0], { ...finished, tier: 'KYBER BLUE' }], fus3, 43)[0].action, 'KEEP');
});

test('direct requirements keep their copy when another copy is needed for a recipe', () => {
  const rows = [...fus3, { step: 46, raw: 'GOLD R7' }];
  const primary = copy('R7', 'primary', 'GOLD');
  const spare = copy('R7', 'spare');
  const [direct, ingredient] = recommendInventory([primary, spare], rows, 43);
  assert.equal(direct.next.step, 46);
  assert.equal(ingredient.action, 'KEEP');
  assert.match(ingredient.reason, /FUSION \(RB 44, FUS-3\)/);
  assert.match(recommendInventory([primary], rows, 43)[0].reason, /Gather 1 more for FUSION/);
});

test('shared ingredients are counted separately for each future recipe', () => {
  const rows = [...fus3, { step: 45, raw: 'STELLAR AXI-POD' }];
  const [r7] = recommendInventory([copy('R7', 'only')], rows, 43);
  assert.match(r7.reason, /Required for FUSION \(RB 44, FUS-3\)/);
  assert.match(r7.reason, /Gather 1 more for FUSION \(RB 45, AXI-POD\)/);
});
