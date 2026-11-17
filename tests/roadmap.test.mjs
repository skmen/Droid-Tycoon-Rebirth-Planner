import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });

try {
  const { CYCLES, buildCycleRoadmap, parseRaw } = await vite.ssrLoadModule('/src/data.js');

  test('roadmap includes the selected rebirth and excludes completed requirements', () => {
    const rows = [
      { step: 1, raw: 'BASE Old BASE Repeat' },
      { step: 2, raw: 'GOLD Repeat BASE Current' },
      { step: 3, raw: 'DIAMOND Repeat BASE Future' },
    ];

    const roadmap = buildCycleRoadmap(rows, 2);
    assert.deepEqual(roadmap.map((d) => d.name).sort(), ['Current', 'Future', 'Repeat']);
    assert.deepEqual(roadmap.find((d) => d.name === 'Repeat').occurrences, [
      { step: 2, tier: 'GOLD' },
      { step: 3, tier: 'DIAMOND' },
    ]);
    assert.equal(roadmap.find((d) => d.name === 'Current').firstStep, 2);
  });

  test('remaining tier advice uses only remaining occurrences', () => {
    const rows = [
      { step: 1, raw: 'DIAMOND Returning' },
      { step: 2, raw: 'GOLD Returning' },
      { step: 3, raw: 'BASE Returning' },
    ];

    const droid = buildCycleRoadmap(rows, 2)[0];
    assert.equal(droid.maxTier, 'GOLD');
    assert.equal(droid.maxTierStep, 2);
    assert.equal(droid.firstStep, 2);
    assert.equal(buildCycleRoadmap(rows, 3)[0].maxTier, 'DEFAULT');
    assert.equal(buildCycleRoadmap(rows, 4).length, 0);
  });

  test('the last rebirth of each cycle shows exactly its required droids', () => {
    for (const rows of CYCLES) {
      const last = rows.at(-1);
      const actual = buildCycleRoadmap(rows, last.step);
      assert.deepEqual(
        actual.map((d) => d.name).sort(),
        [...new Set(parseRaw(last.raw).map((d) => d.name))].sort(),
      );
      assert.ok(actual.every((d) => d.occurrences.every((o) => o.step === last.step)));
    }
  });
} finally {
  await vite.close();
}
