import { KYBER_COLORS, RARITY_BY_NAME, TIER_ORDER, TYPE_BY_NAME, highestRequiredTier, parseRaw, tierCovers } from './data.js';

export const TIERS = Object.keys(TIER_ORDER).sort((a, b) => TIER_ORDER[a] - TIER_ORDER[b]);

export function allDroidNames(cycles) {
  return [...new Set([...Object.keys(TYPE_BY_NAME), ...cycles.flatMap((rows) => rows.flatMap((row) => parseRaw(row.raw).map((d) => d.name)))])].sort();
}

export function normalizeInventory(value, names) {
  const valid = new Set(names);
  const ids = new Set();
  return (Array.isArray(value) ? value : []).flatMap((d, index) => {
    const name = d?.name === 'BU-4D' ? 'B-U4D' : d?.name;
    if (!d || !valid.has(name) || !Object.hasOwn(TIER_ORDER, d.tier)) return [];
    let id = typeof d.id === 'string' && d.id ? d.id : `saved-${index}`;
    while (ids.has(id)) id += `-${index}`;
    ids.add(id);
    return [{ id, name, tier: d.tier }];
  });
}

// Prefer a copy that already meets the target. An unrecorded Kyber color
// needs checking before recommending that the player sell or upgrade it.
function copyPriority(tier, target) {
  if (!KYBER_COLORS.includes(target)) return TIER_ORDER[tier];
  if (tier === target) return TIER_ORDER.KYBER + 1;
  if (KYBER_COLORS.includes(tier)) return -1;
  return TIER_ORDER[tier];
}

export function recommendInventory(inventory, rows, rebirth) {
  const requirements = new Map();
  const fusionGroups = new Map();
  for (const d of inventory) {
    const key = `${d.name}\u0000${RARITY_BY_NAME[d.name]}\u0000${d.tier}`;
    fusionGroups.set(key, (fusionGroups.get(key) || 0) + 1);
  }
  for (const row of rows) {
    if (row.step <= rebirth) continue;
    for (const d of parseRaw(row.raw)) {
      if (!requirements.has(d.name)) requirements.set(d.name, []);
      requirements.get(d.name).push({ step: row.step, tier: d.tier });
    }
  }
  const targets = new Map();
  for (const [name, needed] of requirements) targets.set(name, highestRequiredTier(needed));
  const best = new Map();
  for (const d of inventory) {
    const target = targets.get(d.name);
    const previous = best.get(d.name);
    if (!previous || copyPriority(d.tier, target) > copyPriority(previous.tier, target)) best.set(d.name, d);
  }
  return inventory.map((d) => {
    const fusionCount = fusionGroups.get(`${d.name}\u0000${RARITY_BY_NAME[d.name]}\u0000${d.tier}`);
    if (fusionCount >= 3 && d.tier !== 'KYBER') return {
      ...d,
      action: 'FUSE',
      reason: `${fusionCount} matching ${d.tier} copies — fuse ${Math.floor(fusionCount / 3) === 1 ? 'a set of 3' : `${Math.floor(fusionCount / 3)} sets of 3`} before selling extras.`,
    };
    const needed = requirements.get(d.name) || [];
    if (!needed.length) return { ...d, action: 'SELL', reason: 'No remaining rebirth needs this droid.' };
    const target = targets.get(d.name);
    const targetStep = needed.find((entry) => entry.tier === target).step;
    const bestCopy = best.get(d.name);
    if (d.tier === 'KYBER' && KYBER_COLORS.includes(target) && bestCopy.tier !== target) {
      return { ...d, action: 'KEEP', reason: `Set this copy's Kyber color to check it against ${target} at RB ${targetStep}.` };
    }
    if (bestCopy.id !== d.id) {
      const covered = needed.filter((entry) => tierCovers(d.tier, entry.tier) && !tierCovers(bestCopy.tier, entry.tier));
      if (covered.length) return { ...d, action: 'KEEP', reason: `This copy covers ${covered[0].tier} at RB ${covered[0].step}.` };
      return { ...d, action: 'SELL', reason: `Duplicate — keep your ${bestCopy.tier} copy for rebirths.` };
    }
    if (KYBER_COLORS.includes(d.tier) && !tierCovers(d.tier, target)) {
      return { ...d, action: 'KEEP', reason: `This copy is ${d.tier}. You need ${target} by RB ${targetStep}.` };
    }
    const upgrade = !tierCovers(d.tier, target);
    return {
      ...d, action: upgrade ? 'UPGRADE' : 'KEEP', target, targetStep, next: needed[0],
      reason: upgrade ? `Keep and upgrade to ${target} by RB ${targetStep}.` : `Keep through RB ${needed.at(-1).step}; ${target} covers every remaining requirement.`,
    };
  });
}
