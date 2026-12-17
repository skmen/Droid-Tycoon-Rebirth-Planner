import { CYCLES, clampRebirth } from './data.js';

const STORAGE_KEY = 'droid-tycoon-planner';
const CALCULATOR_STORAGE_KEY = 'droid-tycoon-calculator';
const INVENTORY_STORAGE_KEY = 'droid-tycoon-inventory';

export function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const cycle = Number.isInteger(parsed.cycle) && parsed.cycle >= 1 && parsed.cycle <= CYCLES.length ? parsed.cycle : undefined;
    return {
      rebirth: Number.isInteger(parsed.rebirth) ? clampRebirth(parsed.rebirth, cycle ?? 1) : undefined,
      cycle,
      dark: typeof parsed.dark === 'boolean' ? parsed.dark : undefined,
      showAds: typeof parsed.showAds === 'boolean' ? parsed.showAds : undefined,
    };
  } catch {
    return null;
  }
}

export function savePersistedState(state) {
  try {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...state }));
  } catch {
    // localStorage unavailable (e.g. private browsing quota) — persistence is best-effort
  }
}

export function loadInventoryState() {
  try {
    const value = JSON.parse(localStorage.getItem(INVENTORY_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function saveInventoryState(value) {
  try {
    localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Persistence is best-effort when localStorage is unavailable.
  }
}

// Kept under its own key so calculator inputs never overwrite (or get
// overwritten by) the main planner's rebirth/cycle state.
export function loadCalculatorState() {
  try {
    const raw = localStorage.getItem(CALCULATOR_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveCalculatorState(state) {
  try {
    localStorage.setItem(CALCULATOR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable (e.g. private browsing quota) — persistence is best-effort
  }
}

const FUSION_KEY = 'nextrebirth-fusions';

export function loadFusions() {
  try {
    const saved = JSON.parse(localStorage.getItem(FUSION_KEY));
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

export function saveFusions(fusions) {
  try {
    localStorage.setItem(FUSION_KEY, JSON.stringify(fusions));
  } catch {
    // The planner still works in memory when browser storage is blocked.
  }
}
