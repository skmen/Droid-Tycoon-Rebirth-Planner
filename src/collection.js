import { FUSION_RECIPES, RARITY_BY_NAME, TIER_ORDER, TYPE_BY_NAME, tierCovers } from './data.js';

export const TIERS = Object.keys(TIER_ORDER);
export const NAMES = Object.keys(RARITY_BY_NAME).sort((a,b) => a.localeCompare(b, 'en', { numeric: true }));
export const emptyFilters = { type: '', rarity: '', variant: '' };

export function importCollection(marks, fusions) {
  const items = Object.entries(fusions ?? {}).filter(([name, tier]) =>
    Object.hasOwn(FUSION_RECIPES, name) && TIERS.includes(tier)).map(([name, tier]) => ({ name, tier }));
  for (const mark of new Set(Array.isArray(marks) ? marks : [])) {
    if (typeof mark !== 'string') continue;
    const [name] = mark.split(':');
    if (NAMES.includes(name) && !FUSION_RECIPES[name]) items.push({ name, tier: 'DEFAULT' });
  }
  return items;
}

export function highestCopies(items) {
  const best = {};
  for (const { name, tier } of items) {
    if (!best[name] || tierCovers(tier, best[name])) best[name] = tier;
  }
  return best;
}

export function changeCopy(items, name, tier, next) {
  if (!tier) return [...items, { name, tier: next }];
  const index = items.findIndex(d => d.name === name && d.tier === tier);
  if (index < 0) return items;
  if (!next) return items.filter((_, i) => i !== index);
  return items.map((d, i) => i === index ? { name, tier: next } : d);
}

// Uses already account for owned fusion outputs and ingredient coverage.
export function collectionRows(items, uses, scope, query, filters, drafts) {
  const owned = scope === 'Owned';
  const q = query.trim().toUpperCase();
  const copies = new Map();
  for (const { name, tier } of items) {
    if (!copies.has(name)) copies.set(name, []);
    copies.get(name).push(tier);
  }
  const plans = new Map(NAMES.map(name => {
    const direct = uses.filter(d => !d.fusion && (d.via ?? d.name) === name);
    const parts = uses.filter(d => d.fusion && d.name === name);
    const optional = uses.find(d => d.candidates?.includes(name));
    const keeper = Number(!!(direct.length || optional));
    const tiers = (copies.get(name) ?? []).sort((a,b) => TIERS.indexOf(b) - TIERS.indexOf(a));
    return [name, { direct, parts, keeper, optional, tiers }];
  }));

  // Each earlier recipe gets first claim on its physical copies. Don't spend
  // the keeper while a direct rebirth still needs it.
  function missingFor(part) {
    return [...new Set(FUSION_RECIPES[part.fusion])].flatMap(name => {
      const { parts, keeper, tiers } = plans.get(name);
      const needed = parts.filter(d => d.step <= part.step).reduce((n,d) => n + d.count, keeper);
      const gap = needed - tiers.length;
      return gap > 0 ? [name + (gap > 1 ? ' ×' + gap : '')] : [];
    });
  }

  const rows = [];
  for (const [name, plan] of plans) {
    const { tiers, keeper, direct, parts, optional } = plan;
    const recipe = FUSION_RECIPES[name];
    if (scope === 'Fusions' && !recipe) continue;
    if (!name.includes(q) && !recipe?.some(part => part.includes(q))) continue;
    if (filters.type && TYPE_BY_NAME[name] !== filters.type) continue;
    if (filters.rarity && RARITY_BY_NAME[name] !== filters.rarity) continue;
    // Catalog selectors prepare a purchase. Only Owned edits a particular copy.
    const counts = new Map();
    for (const tier of tiers) counts.set(tier, (counts.get(tier) ?? 0) + 1);
    const variants = owned ? [...counts.keys()] : [drafts[name] ?? (filters.variant || tiers[0] || 'DEFAULT')];
    const breakdown = [...counts].map(([variant, qty]) => variant + ' ×' + qty).join(' · ');
    const slots = parts.flatMap(d => Array(d.count).fill(d));
    for (const tier of variants) {
      if (owned && filters.variant && tier.split(' ')[0] !== filters.variant) continue;
      const count = counts.get(tier) ?? 0;
      const higher = tiers.indexOf(tier);
      const spare = Math.min(count, Math.max(0, higher + count - keeper - slots.length));
      const part = slots[Math.max(0, higher - keeper)];
      const covered = uses.find(d => d.name === name && d.via);
      const needs = direct.map(d => (d.via ? 'Covers ' + d.name + ' · ' : '') + 'RB ' + d.step + ' ' + d.tier);
      if (covered) needs.push('Covered by ' + covered.via + ' · RB ' + covered.step);
      if (optional) needs.push('Upgrade option for ' + optional.name + ' · RB ' + optional.step);
      for (const d of parts) needs.push('For ' + d.fusion + ' · RB ' + d.step);
      let action = '';
      let detail = (q ? needs.join(' · ') : needs[0]) || 'No remaining requirement';
      if (spare) {
        action = 'Sell' + (count > 1 ? ' ×' + spare : '');
        detail = keeper || slots.length ? 'Extra copies beyond remaining needs' : 'No remaining RB or recipe';
      } else if (count && higher >= keeper && part) {
        const missing = missingFor(part);
        action = missing.length ? 'Save for fusion' : 'Fuse now';
        detail = part.fusion + ' · RB ' + part.step + (missing.length ? ' · To fuse now, add ' + missing.join(' + ') : '');
      } else if (q && direct.length && !direct[0].via) {
        action = count ? 'Keep' : 'Needed';
      }
      const priority = action.startsWith('Sell') ? 0 : action === 'Fuse now' ? 1 : action === 'Save for fusion' ? 2 : 3;
      rows.push({ name, tier, count, action, detail, priority, breakdown, total: tiers.length });
    }
  }
  if (q) {
    const rank = ({ name }) => {
      if (name === q) return 0;
      if (FUSION_RECIPES[name]?.includes(q)) return 1;
      if (name.startsWith(q)) return 2;
      return name.includes(q) ? 3 : 4;
    };
    rows.sort((a, b) => rank(a) - rank(b));
  }
  else if (owned) rows.sort((a,b) => a.priority - b.priority);
  return rows;
}
