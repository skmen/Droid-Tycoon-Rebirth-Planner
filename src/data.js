import droidData from './droid-data.json' with { type: 'json' };

export const KYBER_COLORS = ['KYBER GREEN', 'KYBER BLUE', 'KYBER PURPLE', 'KYBER YELLOW'];

export const TIER_ORDER = {
  DEFAULT: 0, GOLD: 1, DIAMOND: 2, RAINBOW: 3, BESKAR: 4, GALACTIC: 5, STELLAR: 6, KYBER: 7,
  ...Object.fromEntries(KYBER_COLORS.map((tier) => [tier, 7])),
};

export const TIER_STYLE = {
  DEFAULT: { bg: '#eef0f4', fg: '#4b5563' },
  GOLD: { bg: '#fef3c7', fg: '#92620a' },
  DIAMOND: { bg: '#bfe3fb', fg: '#0c3f66' },
  RAINBOW: { bg: 'linear-gradient(90deg,#ff5757,#ffb347,#ffe066,#5ce65c,#5cb8ff,#a76cf7)', fg: '#ffffff' },
  BESKAR: { bg: 'linear-gradient(135deg,#e8e9eb,#9aa0a6 45%,#c9ccd1)', fg: '#000000' },
  GALACTIC: { bg: 'linear-gradient(135deg,#1b1035,#4c1d95 40%,#7c3aed 70%,#c4b5fd)', fg: '#ffffff' },
  STELLAR: { bg: 'linear-gradient(125deg,#fff5ca 0%,#c58d28 28%,#fff0a6 52%,#a46e1d 76%,#f7d978 100%)', fg: '#402600' },
  'KYBER GREEN': { bg: '#a6edac', fg: '#103d23' },
  'KYBER BLUE': { bg: '#96dafa', fg: '#073556' },
  'KYBER PURPLE': { bg: '#d6b3f5', fg: '#411966' },
  'KYBER YELLOW': { bg: '#ffe57b', fg: '#4a3500' },
  KYBER: { bg: 'linear-gradient(125deg,#eceff0 0%,#a7c9b2 34%,#8eafc7 67%,#aa98bd 100%)', fg: '#19283a' },
};

// Flat, saturated colors for small chart marks (dots/lines) where the full
// gradient badges above would be muddy at a few pixels across. RAINBOW has
// no single representative color, so it's special-cased by chart code.
export const TIER_DOT_COLOR = {
  DEFAULT: '#9aa0a6',
  GOLD: '#eab308',
  DIAMOND: '#38bdf8',
  RAINBOW: '#a76cf7',
  BESKAR: '#64748b',
  GALACTIC: '#8b5cf6',
  STELLAR: '#d4a13d',
  KYBER: '#849cb1',
  'KYBER GREEN': '#39b965',
  'KYBER BLUE': '#249ee5',
  'KYBER PURPLE': '#a458db',
  'KYBER YELLOW': '#efc523',
};

export const LIGHT = {
  pageBg: '#f4f5f9', cardBg: '#fff', text: '#1c1f2b', textSecondary: '#6b7280', textMuted: '#475f71',
  border: '#dfe1ec', inputBg: '#f9fafc', adBg: '#eceefa', adBorder: '#c7cbe0', adText: '#8b8fa8',
  tableHeaderBg: '#f9fafc', rowBorder: '#f1f2f7', accent: '#00627f', accentSoftBg: '#e0f4fa',
  unlockBg: '#ecfdf5', unlockFg: '#0d9488', pillBg: '#f9fafc', pillBorder: '#dfe1ec',
  keepBg: '#ecfdf5', keepFg: '#047857', sellBg: '#fef2f2', sellFg: '#b91c1c',
};

export const DARK = {
  pageBg: '#060c12', cardBg: '#0d1822', text: '#e6f2f7', textSecondary: '#a1b7c5', textMuted: '#95adbd',
  border: '#263c49', inputBg: '#132634', adBg: '#1f2233', adBorder: '#33364d', adText: '#95adbd',
  tableHeaderBg: '#132634', rowBorder: '#263c49', accent: '#87e6fa', accentSoftBg: '#112e3c',
  unlockBg: '#0f2f2b', unlockFg: '#34d399', pillBg: '#132634', pillBorder: '#263c49',
  keepBg: '#132a20', keepFg: '#34d399', sellBg: '#301619', sellFg: '#f87171',
};

// Game data (rebirth cycles, droid rarity/type) lives in ./droid-data.json —
// edit that file to update requirements, no other code changes needed.
export const CYCLES = droidData.cycles;
export const RARITY_BY_NAME = droidData.rarityByName;
export const TYPE_BY_NAME = droidData.typeByName;

export function clampRebirth(value, cycle) {
  const lastStep = CYCLES[cycle - 1].at(-1).step;
  return Math.max(0, Math.min(lastStep, Number.parseInt(value, 10) || 0));
}

export const FUSION_RECIPES = droidData.fusionRecipes;

export const RARITY_COLOR = {
  COMMON: '#000000', RARE: '#00b8d9', EPIC: '#6b21a8', LEGENDARY: '#f97316', MYTHIC: '#e0338e',
};

const DARK_RARITY_COLOR = {
  COMMON: '#dbe7f2', RARE: '#56c8f9', EPIC: '#be96ff', LEGENDARY: '#ffaf60', MYTHIC: '#ff7bba',
};

export function rarityText(rarity, dark) {
  return (dark ? DARK_RARITY_COLOR : RARITY_COLOR)[rarity];
}

export function tierCovers(owned, required) {
  // Kyber colors share one chip tier but have their own coverage order.
  if (KYBER_COLORS.includes(required)) return KYBER_COLORS.indexOf(owned) >= KYBER_COLORS.indexOf(required);
  return TIER_ORDER[owned] >= TIER_ORDER[required];
}

export function highestRequiredTier(occurrences) {
  return occurrences.reduce((best, { tier }) => tierCovers(best, tier) ? best : tier, occurrences[0].tier);
}

export function parseRaw(raw) {
  const parts = raw.split(/\b(BASE|GOLD|DIAMOND|RAINBOW|BESKAR|GALACTIC|STELLAR|KYBER(?: GREEN| BLUE| PURPLE| YELLOW)?)\b/).filter((s) => s.trim().length);
  const out = [];
  for (let i = 0; i < parts.length; i += 2) {
    if (parts[i + 1] !== undefined) {
      const t = parts[i].trim();
      out.push({ tier: t === 'BASE' ? 'DEFAULT' : t, name: parts[i + 1].trim() });
    }
  }
  return out;
}

// Recipe inputs have quantities, but the charts do not specify input tiers.
export function remainingRequirements(rows, rebirth, inventory = []) {
  const uses = [];
  for (const row of rows) {
    if (row.step <= rebirth) continue;
    for (const { name, tier } of parseRaw(row.raw)) {
      uses.push({ name, tier, step: row.step });
      const recipe = FUSION_RECIPES[name];
      if (!recipe || inventory.some((d) => d.name === name && tierCovers(d.tier, tier))) continue;
      const counts = new Map();
      for (const ingredient of recipe) counts.set(ingredient, (counts.get(ingredient) || 0) + 1);
      for (const [ingredient, count] of counts) {
        uses.push({ name: ingredient, step: row.step, fusion: name, count });
      }
    }
  }
  return uses;
}

export function describeRequirement(use) {
  if (use.covers) return `RB ${use.step} (${use.tier} for ${use.covers})`;
  if (!use.fusion) return `RB ${use.step} (${use.tier})`;
  const quantity = use.count > 1 ? ` ×${use.count}` : '';
  return `Required for FUSION (RB ${use.step}, ${use.fusion})${quantity}`;
}

// For one cycle's rows, groups every droid requirement by droid name and
// finds the highest tier that name is ever required at — the tier worth
// evolving toward early, since the same droid slot gets reused at
// progressively higher tiers across later rebirth steps.
export function buildCycleRoadmap(rows, startStep = 1) {
  const byName = new Map();
  rows.forEach((row) => {
    if (row.step < startStep) return;
    parseRaw(row.raw).forEach(({ name, tier }) => {
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push({ step: row.step, tier });
    });
  });

  return Array.from(byName.entries())
    .map(([name, occurrences]) => {
      const sorted = [...occurrences].sort((a, b) => a.step - b.step);
      const maxTier = highestRequiredTier(sorted);
      const maxTierStep = sorted.find((o) => o.tier === maxTier).step;
      return { name, occurrences: sorted, firstStep: sorted[0].step, maxTier, maxTierStep };
    })
    .sort((a, b) => TIER_ORDER[b.maxTier] - TIER_ORDER[a.maxTier] || a.maxTierStep - b.maxTierStep || a.name.localeCompare(b.name));
}

// Dev-only safety net: a hand-edit to droid-data.json that adds a droid name
// without a matching rarity/type entry fails silently in the UI (renders "—")
// rather than erroring, so surface it loudly here instead.
if (import.meta.env?.DEV) {
  const missingRarity = new Set();
  const missingType = new Set();
  CYCLES.forEach((cycle) => {
    cycle.forEach((row) => {
      parseRaw(row.raw).forEach(({ name }) => {
        if (!RARITY_BY_NAME[name]) missingRarity.add(name);
        if (!TYPE_BY_NAME[name]) missingType.add(name);
      });
    });
  });
  if (missingRarity.size || missingType.size) {
    console.warn(
      '[droid-data.json] Some droid names are missing from rarityByName/typeByName and will show "—" in the app:',
      { missingRarity: [...missingRarity], missingType: [...missingType] }
    );
  }
}
