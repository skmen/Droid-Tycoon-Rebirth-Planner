import { RARITY_BY_NAME } from './data.js';

export const RARITIES = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];

// Keep the same key across direct upgrades. Each recipe consumes separate copies.
export function shoppingRows(droids, acquired) {
  return droids.map(({ name, direct, parts }) => {
    const slots = parts.flatMap(({ step, fusion, count }) =>
      Array.from({ length: count }, (_, i) => ({ step, key: [name, fusion, step, i].join(':') })));
    if (direct.length) slots.push({ step: direct[0].step, key: name });
    slots.sort((a, b) => a.step - b.step);
    const missing = slots.filter(slot => !acquired.has(slot.key));
    const held = slots.filter(slot => acquired.has(slot.key));
    return {
      name, rarity: RARITY_BY_NAME[name], total: slots.length, count: held.length,
      add: missing[0]?.key, remove: held.at(-1)?.key,
      step: (missing[0] ?? slots[0]).step,
      uses: [
        ...direct.map(d => 'RB ' + d.step + ' · ' + d.tier),
        ...parts.map(d => 'RB ' + d.step + ' · ' + d.fusion + ' ×' + d.count),
      ].join('\n'),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}
