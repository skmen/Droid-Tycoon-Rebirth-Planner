import { useEffect, useRef, useState } from 'react';
import { FUSION_RECIPES } from './data.js';
import { RARITIES, shoppingRows } from './shoppingLogic.js';
import './shoppingList.css';

function readMarks(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return new Set(saved);
  } catch { /* Storage may be unavailable. */ }
  return new Set();
}

export default function ShoppingList({ cycle, droids, active, related, pinned, onClear }) {
  const key = 'nextrebirth-shopping-' + cycle;
  const [marks, setMarks] = useState(() => readMarks(key));
  const [unsaved, setUnsaved] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [compact, setCompact] = useState(true);
  const [focused, setFocused] = useState(false);
  const focus = useRef(null);
  const selectedRow = useRef(null);
  const matches = name => active === name || FUSION_RECIPES[active]?.includes(name);
  useEffect(() => {
    const row = selectedRow.current;
    if (!pinned || !row) return;
    const { top, bottom } = row.getBoundingClientRect();
    if (top < 55 || bottom > window.innerHeight - 10) {
      row.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }, [pinned]);

  const rows = shoppingRows(droids, marks);
  const acquired = rows.reduce((n, r) => n + r.count, 0);
  const total = rows.reduce((n, r) => n + r.total, 0);

  function change(slot) {
    const updated = new Set(marks);
    if (updated.has(slot)) updated.delete(slot);
    else updated.add(slot);
    setMarks(updated);
    try {
      localStorage.setItem(key, JSON.stringify([...updated]));
      setUnsaved(false);
    } catch { setUnsaved(true); }
  }

  function board(expanded) {
    const dense = compact || expanded;
    const firstMatch = rows.find(r => matches(r.name) && r.add) ?? rows.find(r => matches(r.name));
    return <section className="belt" data-compact={dense} aria-label="Shopping list">
      <div className="belt-bar">
        <span aria-live="polite"><b>{acquired} / {total}</b> copies acquired</span>
        {expanded && <b>Cycle {cycle}</b>}
        {pinned ? <button className="belt-lock" onClick={onClear} aria-label={'Clear selection ' + pinned}>
          {pinned}{FUSION_RECIPES[pinned] ? ' · Ingredients' : ''} ×
        </button> : <small>Click to add a copy. Use − to undo.</small>}
        <label><input type="checkbox" checked={hideDone} onChange={e => setHideDone(e.target.checked)} /> Hide acquired</label>
        {!expanded && <label><input type="checkbox" checked={compact} onChange={e => setCompact(e.target.checked)} /> Compact</label>}
        <button className="belt-expand" onClick={() => {
          if (expanded) focus.current.close();
          else {
            setFocused(true);
            focus.current.showModal();
          }
        }}>
          {expanded ? 'Exit focus' : 'Focus view'}
        </button>
      </div>
      {unsaved && <p role="status">Browser storage unavailable. Marks will be lost when you leave this view.</p>}
      <div className="belt-columns">
        {RARITIES.map(rarity => {
          const items = rows.filter(r => r.rarity === rarity.toUpperCase());
          const remaining = items.filter(r => r.add);
          const visible = hideDone ? items.filter(r => r.add || (pinned && matches(r.name))) : items;
          return <section key={rarity} className="belt-column" data-rarity={rarity}>
            <h2>{rarity}<small title="Droid types still needed">{remaining.length} left</small></h2>
            {!visible.length && <p>{items.length ? 'All acquired' : 'None needed'}</p>}
            <div className="belt-items" style={{ '--split': Math.max(1, Math.ceil(visible.length / 2)) }}>
              {visible.map(r => <div className="belt-row" key={r.name} data-done={!r.add}
                ref={!expanded && r === firstMatch ? selectedRow : undefined}
                  data-match={matches(r.name) ? 'selected' : related.has(r.name) ? 'related' : undefined} title={r.uses}>
                <button className="belt-add" onClick={() => change(r.add || r.remove)}
                  aria-label={(r.add ? 'Acquire ' : 'Undo one ') + r.name + ', ' + r.count + ' of ' + r.total}>
                  <span className="belt-check" data-partial={r.count > 0 && !!r.add}>{!r.add && '✓'}</span>
                  {dense ? <><b>{r.name}</b><small>{r.total > 1 ? r.count + '/' + r.total : r.add ? 'RB ' + r.step : ''}</small></> :
                  <span><b>{r.name}</b><small>{r.add ? 'RB ' + r.step : 'Acquired'}{r.total > 1 && ' · ' + r.count + '/' + r.total}</small></span>}
                </button>
                {r.count > 0 && <button className="belt-minus" aria-label={'Remove one ' + r.name} onClick={() => change(r.remove)}>−</button>}
              </div>)}
            </div>
            </section>;
        })}
      </div>
      <p className="belt-note">RB shows the next use. Fractions show copies acquired. Hover for all uses. Marks are saved per cycle on this device.</p>
    </section>;
  }

  return <>
    {board(false)}
    <dialog className="belt-focus" aria-label="Shopping list focus view" ref={focus} onClose={() => setFocused(false)}>
      {focused && board(true)}
    </dialog>
  </>;
}
