import CyclePlanner from './CyclePlanner.jsx';
import { fusionScenario } from './plannerLogic.js';
import { useEffect, useMemo, useState } from 'react';
import { CYCLES, DARK, KYBER_COLORS, LIGHT, RARITY_BY_NAME, rarityText, TIER_ORDER, TIER_STYLE, TYPE_BY_NAME, clampRebirth, describeRequirement, parseRaw } from './data.js';
import TableRow from './TableRow.jsx';
import AdUnit from './AdUnit.jsx';
import { SiteHeader, SiteFooter } from './SiteNavigation.jsx';
import { loadPersistedState, savePersistedState, loadFusions, saveFusions } from './storage.js';

// Ads paused site-wide while switching monetization approach — flip this back
// to re-enable (and restore the "Show ads" row in SettingsMenu and the
// sidebar layout/AD_SLOT_SIDEBAR unit, both removed from git history).
const ADS_ENABLED = false;
const AD_SLOT_TOP = '2218723355';

const RARITY_ORDER = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3, MYTHIC: 4, '—': -1 };
const OUTLINE = '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000';

export default function App() {
  const [persisted] = useState(() => loadPersistedState() || {});
  const [rebirth, setRebirth] = useState(() => persisted.rebirth ?? 0);
  const [rebirthInput, setRebirthInput] = useState(() => String(persisted.rebirth ?? 0));
  const [cycle, setCycle] = useState(() => persisted.cycle ?? 1);
  const [query, setQuery] = useState('');
  const [dark, setDark] = useState(() => persisted.dark ?? true);
  const [showAds, setShowAds] = useState(() => persisted.showAds ?? true);
  const [filterType, setFilterType] = useState('ALL');
  const [filterRarity, setFilterRarity] = useState('ALL');
  const [filterTier, setFilterTier] = useState('ALL');
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState(1);
  const [expandedName, setExpandedName] = useState(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const updateMobile = () => setIsMobile(window.innerWidth < 640);
    updateMobile();
    window.addEventListener('resize', updateMobile);
    return () => window.removeEventListener('resize', updateMobile);
  }, []);

  useEffect(() => {
    savePersistedState({ rebirth, cycle, dark, showAds });
  }, [rebirth, cycle, dark, showAds]);

  const cycleSort = (key) => {
    if (sortKey === key) setSortDir((d) => -d);
    else {
      setSortKey(key);
      setSortDir(1);
    }
  };

  const theme = dark ? DARK : LIGHT;
  const rows = CYCLES[cycle - 1];
  const [collections, setCollections] = useState(loadFusions);
  const scenario = useMemo(() => fusionScenario(cycle, collections[cycle]), [cycle, collections]);
  const remaining = useMemo(() => scenario.uses.filter(d => d.step > rebirth).map(d =>
    d.via ? { ...d, name: d.via, covers: d.name } : d), [scenario, rebirth]);

  function setFusion(name, tier) {
    const owned = { ...scenario.owned };
    if (tier) owned[name] = tier;
    else delete owned[name];
    const updated = { ...collections, [cycle]: owned };
    setCollections(updated);
    saveFusions(updated);
  }
  const showRarityCol = !isMobile;
  const gridCols = isMobile ? '1fr 56px 76px 92px' : '1fr 60px 85px 90px 100px';

  const nextRow = rows.find((r) => r.step === rebirth + 1);
  const isMaxed = rebirth >= rows.length;
  const hasNext = !isMaxed && !!nextRow;

  const decorate = (it) => {
    const rarity = RARITY_BY_NAME[it.name] || '';
    const rarityColor = rarityText(rarity, dark) || theme.textSecondary;
    const nameColor = isMobile || rarity === 'COMMON' ? rarityColor : theme.text;
    return {
      ...it,
      rarity: rarity || '—',
      rarityColor,
      nameColor,
      type: TYPE_BY_NAME[it.name] || '—',
      tierBg: (TIER_STYLE[it.tier] || TIER_STYLE.DEFAULT).bg,
      tierFg: (TIER_STYLE[it.tier] || TIER_STYLE.DEFAULT).fg,
      textOutline: it.tier === 'RAINBOW' ? OUTLINE : 'none',
    };
  };

  let upcomingTable = remaining.map(decorate).sort((a, b) => a.step - b.step || a.name.localeCompare(b.name));

  const q = query.trim().toLowerCase();
  if (q) upcomingTable = upcomingTable.filter((r) => r.name.toLowerCase().includes(q));
  if (filterType !== 'ALL') upcomingTable = upcomingTable.filter((r) => r.type === filterType);
  if (filterRarity !== 'ALL') upcomingTable = upcomingTable.filter((r) => r.rarity === filterRarity);
  if (filterTier !== 'ALL') upcomingTable = upcomingTable.filter((r) => r.tier === filterTier || (filterTier === 'KYBER' && KYBER_COLORS.includes(r.tier)));

  if (sortKey) {
    upcomingTable = [...upcomingTable].sort((a, b) => {
      let av, bv;
      if (sortKey === 'name') {
        av = a.name;
        bv = b.name;
      } else if (sortKey === 'type') {
        av = a.type;
        bv = b.type;
      } else if (sortKey === 'rarity') {
        av = RARITY_ORDER[a.rarity] ?? -1;
        bv = RARITY_ORDER[b.rarity] ?? -1;
      } else if (sortKey === 'tier') {
        av = TIER_ORDER[a.tier] ?? 0;
        bv = TIER_ORDER[b.tier] ?? 0;
      }
      if (av < bv) return -1 * sortDir;
      if (av > bv) return 1 * sortDir;
      return a.name.localeCompare(b.name);
    });
  }

  upcomingTable = upcomingTable.map((r) => {
    const expanded = expandedName === r.name;
    let occurrencesText = '';
    if (expanded) {
      occurrencesText = remaining.filter((use) => use.name === r.name).map(describeRequirement).join(' · ');
    }
    return { ...r, expanded, occurrencesText };
  });

  const droidNamesDatalist = useMemo(() => {
    const allNames = new Set(Object.keys(TYPE_BY_NAME));
    CYCLES.forEach((c) => c.forEach((r) => parseRaw(r.raw).forEach((it) => allNames.add(it.name))));
    return Array.from(allNames).sort();
  }, []);

  let verdict = null;
  if (q) {
    // Substring matches can span multiple distinct droids (e.g. "LO" also matches
    // "CYCLO-GRAV" and "LOADLIFTER") — blending their occurrences into one verdict
    // would misattribute another droid's requirements. Only proceed once the query
    // resolves to exactly one droid, either by exact name or by being an
    // unambiguous substring; otherwise ask the user to be more specific.
    const matchingNames = droidNamesDatalist.filter((name) => name.toLowerCase().includes(q));
    const exactName = droidNamesDatalist.find((name) => name.toLowerCase() === q);
    const targetName = exactName || (matchingNames.length === 1 ? matchingNames[0] : null);

    if (matchingNames.length === 0) {
      verdict = { badge: '? UNKNOWN', bg: theme.tableHeaderBg, fg: theme.textMuted, detail: `"${query.trim()}" does not exist.` };
    } else if (!targetName) {
      const shown = matchingNames.slice(0, 6).join(', ') + (matchingNames.length > 6 ? ', …' : '');
      verdict = {
        badge: '? MULTIPLE MATCHES',
        bg: theme.tableHeaderBg,
        fg: theme.textMuted,
        detail: `"${query.trim()}" matches several droids: ${shown}. Type the full name or pick one from the suggestions.`,
      };
    } else {
      const upcomingMatches = remaining.filter((use) => use.name === targetName);
      const substitutes = remaining.filter(d => d.covers === targetName);
      const option = remaining.find(d => d.candidates?.includes(targetName));
      if (!upcomingMatches.length && option) {
        verdict = { badge: 'UPGRADE OPTION', bg: theme.unlockBg, fg: theme.unlockFg,
          detail: `Upgrade ${targetName} to ${option.tier} to cover ${option.name} at RB ${option.step}.` };
      } else if (!upcomingMatches.length && substitutes.length) {
        verdict = { badge: 'COVERED', bg: theme.keepBg, fg: theme.keepFg,
          detail: substitutes.map(d => d.name + ' covers RB ' + d.step).join(' · ') };
      } else if (upcomingMatches.length) {
        const fusion = upcomingMatches.some((use) => use.fusion);
        verdict = { badge: fusion ? 'KEEP FOR FUSION' : '⚠ KEEP', bg: theme.sellBg, fg: theme.sellFg,
          detail: upcomingMatches.map(describeRequirement).join(' · ') };
      } else if (rows.some((r) => r.step <= rebirth && parseRaw(r.raw).some((d) => d.name === targetName))) {
        verdict = { badge: '✓ SAFE TO SELL', bg: theme.keepBg, fg: theme.keepFg, detail: 'Only needed earlier this cycle — not required again.' };
      } else {
        verdict = { badge: '✓ SAFE TO SELL', bg: theme.keepBg, fg: theme.keepFg, detail: `"${query.trim()}" isn't required anywhere in Cycle ${cycle}.` };
      }
    }
  }

  const sortArrow = (key) => (sortKey === key ? (sortDir === 1 ? ' ▲' : ' ▼') : '');

  return (
    <div
      className="flight-deck"
      data-theme={dark ? 'dark' : 'light'}
      style={{
        minHeight: '100vh',
        padding: '28px 20px 50px',

        color: theme.text,
        transition: 'background 0.15s',
      }}
    >
      <div className="cp-shell">
        <SiteHeader cycle={cycle} onCycle={setCycle} theme={theme} dark={dark}
          onToggleTheme={() => setDark(d => !d)} showAds={showAds}
          onToggleAds={() => setShowAds(s => !s)} adsEnabled={ADS_ENABLED} />

        {ADS_ENABLED && showAds && !isMobile && (
          <div
            style={{
              border: `1px solid ${theme.adBorder}`,
              borderRadius: 12,
              background: theme.adBg,
              padding: 8,
              boxSizing: 'border-box',
              minHeight: 90,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <AdUnit slot={AD_SLOT_TOP} width={728} height={90} />
          </div>
        )}

        <CyclePlanner cycle={cycle} rebirth={rebirth} scenario={scenario} setFusion={setFusion} controls={
          <div className="cp-controls">
            <div>
              <label htmlFor="rebirth">Current rebirth</label>
              <button title="Super Rebirth" onClick={() => {
                setCycle(cycle % CYCLES.length + 1);
                setRebirth(0);
                setRebirthInput('0');
              }}>SRB</button>
            </div>
            <div className="cp-level">
              RB <input id="rebirth" type="number" min="0" max={rows.length} value={rebirthInput}
                onChange={e => {
                  setRebirthInput(e.target.value);
                  setRebirth(clampRebirth(e.target.value, cycle));
                }}
                onBlur={() => setRebirthInput(String(rebirth))}
              />
              {hasNext && <button title={`Mark rebirth ${nextRow.step} complete`} onClick={() => {
                setRebirth(nextRow.step);
                setRebirthInput(String(nextRow.step));
              }}>→ {nextRow.step}</button>}
            </div>
            {hasNext && <small title={nextRow.unlocks ? 'Unlocks ' + nextRow.unlocks : undefined}>
              {nextRow.credits} credits · {scenario.budget.steps[rebirth].toLocaleString('en-US')} chips
            </small>}
          </div>
        } />

        <details className="cp-lookup">
          <summary>Search droids and filter requirements</summary>
          <div style={{ background: theme.cardBg, borderRadius: 16, padding: '18px 20px' }}>
              <h2 style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700 }}>Keep or sell?</h2>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: theme.textMuted }}>Type a droid's name to check Cycle {cycle}.</p>

              <input
                list="droid-names"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Mono-WLKR, R7, BB9…"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '11px 14px',
                  borderRadius: 9,
                  border: `1px solid ${theme.border}`,
                  fontSize: 14,
                  marginBottom: 12,
                  background: theme.inputBg,
                  color: theme.text,
                }}
              />
              <datalist id="droid-names">
                {droidNamesDatalist.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>

              {verdict && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 15px', borderRadius: 10, background: verdict.bg, marginBottom: 14 }}>
                  <div style={{ fontSize: 17, fontWeight: 800, color: verdict.fg }}>{verdict.badge}</div>
                  <div style={{ fontSize: 12, color: verdict.fg, fontWeight: 600 }}>{verdict.detail}</div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                <select value={filterType} onChange={(e) => setFilterType(e.target.value)} style={selectStyle(theme)}>
                  <option value="ALL">All Types</option>
                  <option value="Worker">Worker</option>
                  <option value="Astromech">Astromech</option>
                  <option value="Battle">Battle</option>
                  <option value="Protocol">Protocol</option>
                  <option value="Fusion">Fusion</option>
                </select>
                {showRarityCol && (
                  <select value={filterRarity} onChange={(e) => setFilterRarity(e.target.value)} style={selectStyle(theme)}>
                    <option value="ALL">All Rarities</option>
                    <option value="COMMON">Common</option>
                    <option value="RARE">Rare</option>
                    <option value="EPIC">Epic</option>
                    <option value="LEGENDARY">Legendary</option>
                    <option value="MYTHIC">Mythic</option>
                  </select>
                )}
                <select value={filterTier} onChange={(e) => setFilterTier(e.target.value)} style={selectStyle(theme)}>
                  <option value="ALL">All Tiers</option>
                  <option value="DEFAULT">Default</option>
                  <option value="GOLD">Gold</option>
                  <option value="DIAMOND">Diamond</option>
                  <option value="RAINBOW">Rainbow</option>
                  <option value="BESKAR">Beskar</option>
                  <option value="GALACTIC">Galactic</option>
                  <option value="STELLAR">Stellar</option>
                  <option value="KYBER">Kyber (all colors)</option>
                  {KYBER_COLORS.map((tier) => <option key={tier}>{tier}</option>)}
                </select>
              </div>

              <div style={{ maxHeight: 320, overflowY: 'auto', border: `1px solid ${theme.rowBorder}`, borderRadius: 10 }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: gridCols,
                    fontSize: 10,
                    fontWeight: 700,
                    color: theme.textMuted,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    padding: '9px 13px',
                    background: theme.tableHeaderBg,
                    position: 'sticky',
                    top: 0,
                  }}
                >
                  <div onClick={() => cycleSort('name')} style={{ cursor: 'pointer', userSelect: 'none', textAlign: 'left' }}>
                    Droid{sortArrow('name')}
                  </div>
                  <div style={{ textAlign: 'center' }}>RB</div>
                  <div onClick={() => cycleSort('type')} style={{ cursor: 'pointer', userSelect: 'none', textAlign: 'center' }}>
                    Type{sortArrow('type')}
                  </div>
                  {showRarityCol && (
                    <div onClick={() => cycleSort('rarity')} style={{ cursor: 'pointer', userSelect: 'none', textAlign: 'center' }}>
                      Rarity{sortArrow('rarity')}
                    </div>
                  )}
                  <div onClick={() => cycleSort('tier')} style={{ cursor: 'pointer', userSelect: 'none', textAlign: 'center' }}>
                    Tier{sortArrow('tier')}
                  </div>
                </div>
                {upcomingTable.map((row) => (
                  <TableRow
                    key={`${row.step}-${row.fusion ?? row.tier}-${row.name}`}
                    theme={theme}
                    row={row}
                    gridCols={gridCols}
                    showRarityCol={showRarityCol}
                    expanded={row.expanded}
                    onToggle={() => setExpandedName((cur) => (cur === row.name ? null : row.name))}
                  />
                ))}
                {upcomingTable.length === 0 && (
                  <div style={{ padding: '18px 13px', fontSize: 12, color: theme.textMuted, textAlign: 'center' }}>
                    Nothing left to gather this cycle.
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                background: theme.cardBg,
                borderRadius: 16,
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: 12,
                color: theme.textSecondary,
                lineHeight: 1.5,
              }}
            >
              <div>
                Required droids must be <strong style={{ color: theme.text }}>active</strong> in your base — the rest area counts, the Droidex doesn't.
              </div>
              <div>Higher variants cover lower ones. Kyber colors increase from Green to Blue to Purple to Yellow.</div>
            </div>
        </details>

        <p style={{ margin: '4px 0 0', fontSize: 11, color: theme.textMuted, textAlign: 'center' }}>
          Requirements are community-sourced and may shift with updates — verify at the Rebirth Station before selling.
        </p>

        <SiteFooter />
      </div>
    </div>
  );
}

function selectStyle(theme) {
  return {
    padding: '7px 10px',
    borderRadius: 8,
    border: `1px solid ${theme.border}`,
    background: theme.inputBg,
    color: theme.text,
    fontSize: 12,
  };
}
