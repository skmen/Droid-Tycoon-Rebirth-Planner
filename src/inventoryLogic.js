import { KYBER_COLORS, TIER_ORDER, TYPE_BY_NAME, describeRequirement, highestRequiredTier, parseRaw, remainingRequirements, tierCovers } from './data.js';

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
  const remaining = remainingRequirements(rows, rebirth, inventory);
  for (const use of remaining) {
    if (use.fusion) continue;
    if (!requirements.has(use.name)) requirements.set(use.name, []);
    requirements.get(use.name).push(use);
  }
  const targets = new Map();
  for (const [name, needed] of requirements) targets.set(name, highestRequiredTier(needed));
  const best = new Map();
  for (const d of inventory) {
    const target = targets.get(d.name);
    const previous = best.get(d.name);
    if (!previous || copyPriority(d.tier, target) > copyPriority(previous.tier, target)) best.set(d.name, d);
  }
  const recommendations = inventory.map((d) => {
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
      reason: upgrade ? `Keep and upgrade to ${target} by RB ${targetStep}.` : `Keep through RB ${needed.at(-1).step}; ${target} covers every remaining tier requirement.`,
    };
  });

  // Set aside recipe copies before offering duplicate sales or three-copy fusions.
  // Spend spare, lower-tier copies first, keeping direct rebirth targets available.
  const reserved = new Set();
  const recipeUses = remaining.filter((use) => use.fusion);
  const ingredients = new Set(recipeUses.map((use) => use.name));
  for (const use of recipeUses) {
    const copies = recommendations.filter((d) => d.name === use.name);
    if (!copies.length) continue;
    const lastDirect = requirements.get(use.name)?.at(-1).step ?? 0;
    const available = copies.filter((d) => !reserved.has(d.id) && (d.action === 'SELL' || lastDirect < use.step));
    available.sort((a, b) => Number(b.action === 'SELL') - Number(a.action === 'SELL') || TIER_ORDER[a.tier] - TIER_ORDER[b.tier]);
    const selected = available.slice(0, use.count);
    const reason = describeRequirement(use);
    for (const d of selected) {
      reserved.add(d.id);
      if (d.action === 'SELL') {
        d.action = 'KEEP';
        d.reason = reason;
      } else {
        d.reason += ` ${reason}`;
      }
    }
    const missing = use.count - selected.length;
    if (missing) {
      const copy = selected[0] ?? copies.find((d) => d.id === best.get(use.name).id);
      copy.reason += ` Gather ${missing} more for FUSION (RB ${use.step}, ${use.fusion}).`;
    }
  }

  const groups = new Map();
  for (const d of recommendations) {
    if (reserved.has(d.id) || d.tier === 'KYBER') continue;
    // A direct keeper also needs protection when spares are being reserved for recipes.
    if (d.action !== 'SELL' && ingredients.has(d.name)) continue;
    const key = `${d.name}\u0000${d.tier}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }
  for (const group of groups.values()) {
    if (group.length < 3) continue;
    for (const d of group) {
      d.action = 'FUSE';
      d.reason = `${group.length} matching ${d.tier} copies available to fuse in sets of 3.`;
      delete d.next;
    }
  }
  return recommendations;
}
