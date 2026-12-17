import { CYCLES, FUSION_RECIPES, RARITY_BY_NAME, TIER_ORDER, buildCycleRoadmap, highestRequiredTier, remainingRequirements, tierCovers } from './data.js';

export const PHASES = [[1, 9], [10, 23], [24, 40], [41, 50]];
export const phaseOf = step => PHASES.findIndex(([start, end]) => step >= start && step <= end);

// Incremental costs from https://droidindex.com/guides/upgrade-chips.
// Fusion outputs use the same rates as ordinary droids of their rarity.
const COSTS = {
  COMMON: [10, 25, 40, 80, 120, 180, 240],
  RARE: [30, 60, 100, 250, 400, 750, 1000],
  EPIC: [120, 180, 240, 2000, 5000, 8000, 12000],
  LEGENDARY: [400, 1200, 2500, 6000, 16000, 24000, 30000],
  MYTHIC: [4000, 8000, 14000, 30000, 60000, 90000, 110000],
};
export const LEVELS = ['Default', 'Gold', 'Diamond', 'Rainbow', 'Beskar', 'Galactic', 'Stellar', 'Kyber'];
const sum = values => values.reduce((total, value) => total + value, 0);
const rates = name => COSTS[RARITY_BY_NAME[name]];

export function fusionPlan(name, tier) {
  const recipe = FUSION_RECIPES[name];
  const output = rates(name).slice(0, TIER_ORDER[tier]);
  const inputs = output.map((_, i) => sum(recipe.map(part => rates(part)[i])));
  // Compare every possible point to stop upgrading the three inputs and fuse.
  const routes = LEVELS.slice(0, output.length + 1).map((level, i) => ({
    level, cost: sum(inputs.slice(0, i)) + sum(output.slice(i)),
  }));
  const best = routes.reduce((a, b) => a.cost <= b.cost ? a : b);
  return { ...best, inputs, output, saved: sum(inputs) - best.cost };
}

function budgetFor(uses, owned = {}) {
  const reached = new Map(Object.entries(owned).map(([name, tier]) => [name, TIER_ORDER[tier]]));
  const steps = Array(50).fill(0);
  const phases = PHASES.map(() => 0);
  let fusion = 0;
  for (const { name, tier, step, fusion: ingredient, via } of uses) {
    if (ingredient || via) continue;
    const from = reached.get(name) ?? 0;
    const to = TIER_ORDER[tier];
    if (from >= to) continue;
    const cost = FUSION_RECIPES[name] && !from && !owned[name]
      ? fusionPlan(name, tier).cost
      : sum(rates(name).slice(from, to));
    reached.set(name, to);
    steps[step - 1] += cost;
    phases[phaseOf(step)] += cost;
    if (FUSION_RECIPES[name]) fusion += cost;
  }
  return { steps, phases, fusion, total: sum(steps) };
}

const requirements = CYCLES.map(rows => remainingRequirements(rows, 0));
export const BUDGETS = requirements.map(uses => budgetFor(uses));

// A trait stays on the keeper. Its full-cycle value doesn't shrink when the
// player advances or previews a different phase. Fusion inputs are consumed.
const traitPicks = CYCLES.map(rows => buildCycleRoadmap(rows)
  .filter(d => d.occurrences.length > 1 && !FUSION_RECIPES[d.name])
  .map(({ name, firstStep, occurrences }) => ({
    name, first: firstStep, last: occurrences.at(-1).step, direct: occurrences,
    span: occurrences.at(-1).step - firstStep,
  }))
  .sort((a, b) => b.span - a.span || b.direct.length - a.direct.length ||
    a.first - b.first || a.name.localeCompare(b.name))
  .slice(0, 2));

// Only direct requirements can use a substitute. A recipe still needs physical
// copies, even if another fusion contains the same ingredient.
export function fusionScenario(cycle, collection = {}) {
  const base = requirements[cycle - 1];
  const highest = Object.fromEntries(Object.entries(collection).filter(([name, tier]) =>
    Object.hasOwn(RARITY_BY_NAME, name) && Object.hasOwn(TIER_ORDER, tier)));
  const owned = Object.fromEntries(Object.entries(highest).filter(([name]) => FUSION_RECIPES[name]));
  const names = Object.keys(owned);
  if (!Object.keys(highest).length) return { uses: base, budget: BUDGETS[cycle - 1], outline: OUTLINES[cycle - 1], owned };

  const uses = base.filter(use => !owned[use.fusion]).map(use => {
    if (use.fusion) return use;
    if (owned[use.name]) return { ...use, ownedTier: owned[use.name] };
    const candidates = names.filter(name => FUSION_RECIPES[name].includes(use.name));
    const via = candidates.find(name => tierCovers(owned[name], use.tier));
    if (via) return { ...use, via };
    if (highest[use.name]) use = { ...use, ownedTier: highest[use.name] };
    if (use.ownedTier && tierCovers(use.ownedTier, use.tier)) return use;
    // An under-tier fusion is an upgrade option, never confirmed coverage.
    return candidates.length ? { ...use, candidates } : use;
  });
  return { uses, budget: budgetFor(uses, highest), outline: buildOutline(CYCLES[cycle - 1], uses), owned };
}

export function cyclePlan(cycle, rebirth, preview = null, scenario = fusionScenario(cycle)) {
  const { uses } = scenario;
  // Keep the next RB independent of phase previews. Recipe inputs have no tier.
  const direct = uses.filter(use => !use.fusion && use.step > rebirth);
  const targets = direct.filter(use => use.step === rebirth + 1).map(use => {
    const future = direct.filter(d => d.name === use.name);
    const maxTier = highestRequiredTier(future);
    return { ...use, maxTier, maxStep: future.find(d => d.tier === maxTier).step };
  });
  const phase = preview ?? phaseOf(rebirth + 1);
  const start = preview === null ? rebirth + 1 : PHASES[preview][0];
  const groups = new Map();
  const lastUse = new Map();
  const fusions = [];
  for (const use of uses) {
    const { name, step, fusion, count } = use;
    lastUse.set(use.via ?? name, step);
    for (const candidate of use.candidates ?? []) lastUse.set(candidate, step);
    if (use.via || (use.ownedTier && FUSION_RECIPES[name])) continue;
    if (step < start) continue;
    if (!fusion && FUSION_RECIPES[name]) {
      fusions.push({ ...use, plan: fusionPlan(name, use.tier) });
      continue;
    }
    if (!groups.has(name)) groups.set(name, { name, direct: [], parts: [], extra: 0 });
    const group = groups.get(name);
    if (fusion) {
      group.parts.push(use);
      group.extra += count;
    } else group.direct.push(use);
  }

  const droids = [...groups.values()].map(group => {
    const { direct, extra } = group;
    const stage = direct.length ? phaseOf(direct[0].step) : PHASES.length;
    const window = direct.filter(use => phaseOf(use.step) === stage);
    return {
      ...group, stage, window,
      goal: window.length ? highestRequiredTier(window) : null,
      copies: Number(!!direct.length) + extra,
    };
  }).sort((a, b) => b.window.length - a.window.length || b.extra - a.extra ||
    (a.direct[0]?.step ?? 99) - (b.direct[0]?.step ?? 99) || a.name.localeCompare(b.name));

  const picks = traitPicks[cycle - 1];
  // Never suggest selling based on a preview of a later phase.
  const sales = preview === null ? [...lastUse].filter(([, step]) => step <= rebirth)
    .sort((a, b) => b[1] - a[1]) : [];
  return { droids, fusions, picks, sales, start, phase, targets };
}

// An ingredient can be reused for a recipe after its final direct RB.
// This is a planning opportunity, not proof the player owns the other parts.
function buildOutline(rows, uses) {
  const direct = uses.filter(use => !use.fusion);
  const ingredients = uses.filter(use => use.fusion);
  const cycleFusions = direct.filter(d => FUSION_RECIPES[d.name]);
  const recipes = cycleFusions.filter(d => !d.ownedTier).map(d => ({
    ...d, plan: fusionPlan(d.name, d.tier),
    parts: ingredients.filter(part => part.fusion === d.name && part.step === d.step),
  }));

  return rows.map(row => {
    const { step } = row;
    const targets = direct.filter(d => d.step === step).map(d => {
      if (d.via || FUSION_RECIPES[d.name]) return d;
      const alternatives = cycleFusions.filter(f => FUSION_RECIPES[f.name].includes(d.name)).map(f => f.name);
      return { ...d, alternatives: [...new Set([...(d.candidates ?? []), ...alternatives])] };
    });
    const keep = [];
    const sell = [];
    const released = new Set();
    const providers = new Set(targets.map(d => d.via ?? d.name));
    for (const name of providers) {
      const later = direct.find(d => (d.via ?? d.name) === name && d.step > step);
      const next = later?.via ? { ...later, name: later.via } : later;
      const upgrade = direct.find(d => d.step > step && d.candidates?.includes(name));
      if (next) keep.push(next);
      else if (upgrade) keep.push({ name, tier: upgrade.tier, step: upgrade.step, optional: true });
      else if (ingredients.some(d => d.name === name && d.step > step)) released.add(name);
      else sell.push(name);
    }

    const ahead = recipes.filter(f => f.step > step && f.parts.some(part => released.has(part.name)))
      .map(f => {
        const freed = f.parts.filter(part => released.has(part.name)).map(part => part.name);
        const reserve = [];
        for (const part of f.parts) {
          const last = direct.findLast(d => !d.via && d.name === part.name);
          if (last && last.step > step) reserve.push(last);
          // If a duplicate ingredient feeds another recipe, don't spend its copies twice.
          reserve.push(...ingredients.filter(d => d.name === part.name && d.step > step && d.step !== f.step));
        }
        return { ...f, freed, reserve };
      });
    return { step, credits: row.credits, targets, keep, sell, ahead, due: recipes.filter(f => f.step === step) };
  });
}

export const OUTLINES = CYCLES.map((rows, i) => buildOutline(rows, requirements[i]));

export function phaseOutline(cycle, start, phase, preview, steps = OUTLINES[cycle - 1]) {
  const upcoming = steps.slice(start - 1, PHASES[phase][1]);
  // A preview has no completed step and must never infer player history.
  if (preview || start === 1) return { upcoming, previous: null, earlier: [] };

  const previous = steps[start - 2];
  const earlier = new Map();
  for (const row of steps.slice(0, start - 2)) {
    for (const f of row.ahead) {
      if (f.step <= start || previous.ahead.some(item => item.name === f.name)) continue;
      earlier.set(f.name, { ...f, reserve: f.reserve.filter(part => part.step >= start) });
    }
  }
  return { upcoming, previous, earlier: [...earlier.values()] };
}
