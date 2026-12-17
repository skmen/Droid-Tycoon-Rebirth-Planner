import test from 'node:test';
import assert from 'node:assert/strict';
import { CYCLES, FUSION_RECIPES, KYBER_COLORS, tierCovers } from '../src/data.js';
import { BUDGETS, cyclePlan, fusionScenario, phaseOutline, PHASES } from '../src/plannerLogic.js';

test('a fusion can cover a lower requirement outside its named cycle without covering higher ones', () => {
  const partial = fusionScenario(1, { 'LOW-MO': 'DIAMOND' });
  const plan = cyclePlan(1, 25, null, partial);
  assert.equal(plan.targets.find(d => d.name === 'LOADLIFTER').via, 'LOW-MO');
  assert.deepEqual(plan.droids.find(d => d.name === 'LOADLIFTER').direct.map(d => d.step), [30]);
  assert.ok(!partial.outline[25].sell.includes('LOW-MO'));
  assert.equal(partial.outline[29].targets.find(d => d.name === 'LOADLIFTER').via, undefined);
  const full = fusionScenario(1, { 'LOW-MO': 'GALACTIC' });
  assert.ok(!cyclePlan(1, 25, null, full).droids.some(d => d.name === 'LOADLIFTER'));
  assert.ok(full.outline[29].keep.some(d => d.name === 'LOW-MO' && d.step === 36));
  assert.equal(BUDGETS[0].steps[25] - full.budget.steps[25], 12000);
});

test('a fusion only substitutes for direct uses, not another physical recipe', () => {
  const scenario = fusionScenario(5, { 'LOW-MO': 'KYBER YELLOW' });
  const plan = cyclePlan(5, 0, null, scenario);
  const lifter = plan.droids.find(d => d.name === 'LOADLIFTER');
  assert.equal(lifter.copies, 1);
  assert.deepEqual(lifter.parts.map(p => p.fusion), ['LUG-G']);
  assert.equal(scenario.outline[42].due.length, 0);
  assert.equal(scenario.outline[43].due[0].name, 'LUG-G');
});

test('Kyber colors cover lower colors but plain Kyber does not cover colored targets', () => {
  KYBER_COLORS.forEach((tier, i) => {
    assert.ok(tierCovers(tier, 'KYBER'));
    assert.ok(!tierCovers('KYBER', tier));
    KYBER_COLORS.forEach((required, j) => assert.equal(tierCovers(tier, required), i >= j));
  });
  const blue = fusionScenario(4, { 'BI-BIT': 'KYBER BLUE' });
  assert.equal(blue.outline[46].targets.find(d => d.name === 'EGL').via, undefined);
  const yellow = fusionScenario(4, { 'BI-BIT': 'KYBER YELLOW' });
  assert.equal(yellow.outline[46].targets.find(d => d.name === 'EGL').via, 'BI-BIT');
  assert.ok(yellow.outline[46].keep.some(d => d.name === 'BI-BIT'));
});

test('a lower owned fusion needs only its remaining upgrades, not a second recipe', () => {
  const scenario = fusionScenario(3, { 'LOW-MO': 'STELLAR' });
  assert.equal(scenario.budget.steps[48], BUDGETS[2].steps[48] - 206000);
  assert.ok(!scenario.uses.some(use => use.fusion === 'LOW-MO'));
});

test('every phase honors owned fusions without changing the three original targets', () => {
  const owned = Object.fromEntries(Object.keys(FUSION_RECIPES).map(name => [name, 'KYBER YELLOW']));
  const parts = new Set(Object.values(FUSION_RECIPES).flat());
  for (const i of CYCLES.keys()) {
    const scenario = fusionScenario(i + 1, owned);
    for (const [phase, [start]] of PHASES.entries()) {
      const { upcoming } = phaseOutline(i + 1, start, phase, true, scenario.outline);
      for (const row of upcoming) {
        assert.equal(row.targets.length, 3);
        assert.equal(row.ahead.length + row.due.length, 0);
        for (const d of row.targets) {
          if (parts.has(d.name)) assert.ok(FUSION_RECIPES[d.via].includes(d.name));
        }
      }
    }
    assert.ok(scenario.budget.total < BUDGETS[i].total);
  }
});
