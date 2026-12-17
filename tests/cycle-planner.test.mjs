import test from 'node:test';
import assert from 'node:assert/strict';
import { CYCLES, FUSION_RECIPES, parseRaw } from '../src/data.js';
import { BUDGETS, OUTLINES, cyclePlan, fusionPlan, phaseOf, phaseOutline, PHASES } from '../src/plannerLogic.js';

test('phase goals count one keeper plus every spare copy', () => {
  const early = cyclePlan(1, 6);
  const part = early.droids.find(d => d.name === 'B-U4D');
  assert.equal(part.copies, 3);
  assert.equal(part.goal, 'DIAMOND');
  assert.deepEqual(early.picks.map(d => d.name), ['UTIL-TEC', 'TRAK-R']);
  assert.equal(early.droids.find(d => d.name === 'GROUNDMECH').goal, 'RAINBOW');
  const preview = cyclePlan(1, 6, 1);
  assert.equal(preview.droids.find(d => d.name === 'GROUNDMECH').goal, 'BESKAR');
  assert.equal(preview.sales.length, 0);
});

test('advance phases after the final RB in each range', () => {
  assert.deepEqual([1, 9, 10, 23, 24, 40, 41, 50, 51].map(phaseOf), [0, 0, 1, 1, 2, 2, 3, 3, -1]);
});

test('cycle budgets retain prior upgrades and charge fusion outputs once', () => {
  assert.deepEqual(BUDGETS.map(b => b.total), [4908120, 5339850, 6141850, 5966750, 5350375, 5342665]);
  assert.deepEqual(BUDGETS[0].phases, [1680, 67420, 2036220, 2802800]);
  assert.equal(BUDGETS[0].steps[6], 240);
  const epic = fusionPlan('OPT-AR', 'KYBER PURPLE');
  assert.equal(epic.level, 'Default');
  assert.equal(epic.inputs.at(-1), 36000);
  assert.equal(epic.output.at(-1), 12000);
  assert.equal(epic.saved, 55080);
  assert.equal(fusionPlan('SKM-MR', 'KYBER').output.at(-1), 110000);
});

test('all cycles keep direct and fusion requirements until their last use', () => {
  CYCLES.forEach((rows, i) => {
    const last = new Map();
    for (const { raw, step } of rows) {
      for (const { name } of parseRaw(raw)) {
        last.set(name, step);
        for (const part of FUSION_RECIPES[name] ?? []) last.set(part, step);
      }
    }
    for (let rb = 0; rb <= rows.length; rb++) {
      const plan = cyclePlan(i + 1, rb);
      assert.ok(plan.picks.length <= 2);
      assert.ok(plan.picks.every(d => d.span >= 10 && d.direct.length));
      assert.deepEqual(new Map(plan.sales), new Map([...last].filter(([, step]) => step <= rb)));
      const active = [...plan.droids, ...plan.fusions].map(d => d.name);
      assert.equal(active.length + plan.sales.length, last.size);
      assert.ok(active.every(name => last.get(name) > rb));
    }
  });
});

test('next RB shows direct cycle targets regardless of preview and later ingredient use', () => {
  const { targets } = cyclePlan(1, 6);
  assert.deepEqual(targets.map(d => [d.name, d.tier, d.maxTier, d.maxStep]), [
    ['B-U4D', 'DIAMOND', 'DIAMOND', 7],
    ['B1 SECURITY', 'DIAMOND', 'DIAMOND', 7],
    ['BB', 'GOLD', 'KYBER', 37],
  ]);
  assert.deepEqual(cyclePlan(1, 6, 3).targets, targets);
  assert.equal(cyclePlan(1, 40).targets.find(d => d.name === 'SEN-TRI').maxTier, 'KYBER YELLOW');
  assert.deepEqual(cyclePlan(1, 50).targets, []);
});

test('R9 can go toward BI-BIT only after its final direct requirement', () => {
  const steps = OUTLINES[3];
  assert.ok(steps[3].keep.some(d => d.name === 'R9' && d.step === 7));
  const fusion = steps[6].ahead.find(f => f.name === 'BI-BIT');
  assert.deepEqual(fusion.freed, ['R9']);
  assert.equal(fusion.step, 48);
  assert.equal(fusion.tier, 'KYBER BLUE');
  assert.equal(fusion.parts.find(d => d.name === 'R9').count, 2);
  assert.ok(fusion.reserve.some(d => d.name === 'EGL' && d.step === 47));
  assert.equal(OUTLINES[0][4].ahead.find(f => f.name === 'BI-BIT').step, 47);
  assert.ok(OUTLINES[2].every(row => row.ahead.every(f => f.name !== 'BI-BIT')));
});

test('every outline accounts for every target and avoids spending future keepers', () => {
  for (const steps of OUTLINES) {
    assert.equal(steps.length, 50);
    assert.equal(steps.flatMap(row => row.due).length, 10);
    for (const row of steps) {
      const later = steps.slice(row.step);
      const future = later.flatMap(r => r.targets.map(t => t.name));
      const parts = later.flatMap(r => r.due.flatMap(f => f.parts.map(p => p.name)));
      const freed = row.ahead.flatMap(f => f.freed);
      assert.deepEqual(new Set([...row.keep.map(d => d.name), ...row.sell, ...freed]),
        new Set(row.targets.map(d => d.name)));
      assert.ok(row.sell.every(n => !future.includes(n) && !parts.includes(n)));
      assert.ok(freed.every(n => !future.includes(n) && parts.includes(n)));
      for (const f of row.ahead) {
        assert.ok(f.step > row.step);
        for (const part of f.parts) {
          if (future.includes(part.name)) assert.ok(f.reserve.some(d => d.name === part.name && !d.fusion));
        }
      }
    }
  }
});

test('each cycle keeps its two longest-lived trait picks across RBs and previews', () => {
  CYCLES.forEach((rows, index) => {
    const cycle = index + 1;
    const uses = new Map();
    for (const { step, raw } of rows) {
      for (const { name } of parseRaw(raw)) {
        if (!uses.has(name)) uses.set(name, []);
        uses.get(name).push(step);
      }
    }
    const longest = [...uses.values()].map(steps => steps.at(-1) - steps[0]).sort((a, b) => b - a).slice(0, 2);
    const picks = cyclePlan(cycle, 0).picks;
    assert.deepEqual(picks.map(p => p.last - p.first), longest);
    for (let rb = 0; rb <= rows.length; rb++) {
      assert.deepEqual(cyclePlan(cycle, rb).picks, picks);
    }
    for (const phase of PHASES.keys()) {
      assert.deepEqual(cyclePlan(cycle, 25, phase).picks, picks);
    }
  });
});

test('all phase previews render the full range without a recap or earlier opportunities', () => {
  for (const index of CYCLES.keys()) {
    PHASES.forEach(([from, to], phase) => {
      const cycle = index + 1;
      const plan = cyclePlan(cycle, 25, phase);
      const outline = phaseOutline(cycle, plan.start, phase, true);
      assert.equal(outline.upcoming[0].step, from);
      assert.equal(outline.upcoming.at(-1).step, to);
      assert.equal(outline.previous, null);
      assert.deepEqual(outline.earlier, []);
    });
  }
});

test('earlier fusions exclude the most recent recap and expire when due', () => {
  const hasBiBit = start => phaseOutline(1, start, phaseOf(start), false).earlier.some(f => f.name === 'BI-BIT');
  assert.equal(hasBiBit(6), false);
  assert.equal(hasBiBit(7), true);
  assert.equal(hasBiBit(47), false);
});
