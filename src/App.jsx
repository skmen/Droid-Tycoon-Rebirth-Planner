import CyclePlanner from './CyclePlanner.jsx';
import { fusionScenario } from './plannerLogic.js';
import { useEffect, useMemo, useState } from 'react';
import { CYCLES, DARK, LIGHT, clampRebirth } from './data.js';
import useCollection from './useCollection.js';
import AdUnit from './AdUnit.jsx';
import { SiteHeader, SiteFooter } from './SiteNavigation.jsx';
import { loadPersistedState, savePersistedState } from './storage.js';

// Ads paused site-wide while switching monetization approach — flip this back
// to re-enable (and restore the "Show ads" row in SettingsMenu and the
// sidebar layout/AD_SLOT_SIDEBAR unit, both removed from git history).
const ADS_ENABLED = false;
const AD_SLOT_TOP = '2218723355';

export default function App() {
  const [persisted] = useState(() => loadPersistedState() || {});
  const [rebirth, setRebirth] = useState(() => persisted.rebirth ?? 0);
  const [rebirthInput, setRebirthInput] = useState(() => String(persisted.rebirth ?? 0));
  const [cycle, setCycle] = useState(() => persisted.cycle ?? 1);
  const [dark, setDark] = useState(() => persisted.dark ?? true);
  const [showAds, setShowAds] = useState(() => persisted.showAds ?? true);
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

  const theme = dark ? DARK : LIGHT;
  const rows = CYCLES[cycle - 1];
  const collection = useCollection(cycle);
  const scenario = useMemo(() => fusionScenario(cycle, collection.highest), [cycle, collection.highest]);
  const nextRow = rows.find((r) => r.step === rebirth + 1);
  const isMaxed = rebirth >= rows.length;
  const hasNext = !isMaxed && !!nextRow;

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

        <CyclePlanner cycle={cycle} rebirth={rebirth} scenario={scenario} collection={collection} controls={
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

        <p style={{ margin: '4px 0 0', fontSize: 11, color: theme.textMuted, textAlign: 'center' }}>
          Requirements are community-sourced and may shift with updates — verify at the Rebirth Station before selling.
        </p>

        <SiteFooter />
      </div>
    </div>
  );
}
