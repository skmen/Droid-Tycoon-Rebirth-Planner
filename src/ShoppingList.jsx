import { useEffect, useRef, useState } from 'react';
import { FUSION_RECIPES } from './data.js';
import { RARITIES, shoppingRows } from './shoppingLogic.js';
import './shoppingList.css';

export default function ShoppingList({ cycle, collection, droids, active, related, pinned, onClear }) {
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
    if (top < 120 || bottom > window.innerHeight - 10) {
      row.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }, [pinned]);

  const rows = shoppingRows(droids, collection.items);
  const acquired = rows.reduce((n, r) => n + r.count, 0);
  const total = rows.reduce((n, r) => n + r.total, 0);

  function change(name, add) {
    const last = collection.items.findLast(d => d.name === name);
    if (add) collection.change(name, null, 'DEFAULT');
    else if (last) collection.change(name, last.tier, null);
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
      {expanded && collection.notice && <button onClick={collection.undo}>{collection.notice.text} · Undo</button>}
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
                <button className="belt-add" onClick={() => change(r.name, r.add)}
                  aria-label={(r.add ? 'Acquire ' : 'Undo one ') + r.name + ', ' + r.count + ' of ' + r.total}>
                  <span className="belt-check" data-partial={r.count > 0 && !!r.add}>{!r.add && '✓'}</span>
                  {dense ? <><b>{r.name}</b><small>{r.total > 1 ? r.count + '/' + r.total : r.add ? 'RB ' + r.step : ''}</small></> :
                  <span><b>{r.name}</b><small>{r.add ? 'RB ' + r.step : 'Acquired'}{r.total > 1 && ' · ' + r.count + '/' + r.total}</small></span>}
                </button>
                {r.count > 0 && <button className="belt-minus" aria-label={'Remove one ' + r.name} onClick={() => change(r.name, false)}>−</button>}
              </div>)}
            </div>
            </section>;
        })}
      </div>
      <p className="belt-note">RB shows the next use. Fractions show copies acquired. Hover for all uses. Purchases add Default copies to Droid Inventory for this cycle.</p>
    </section>;
  }

  return <>
    {board(false)}
    <dialog className="belt-focus" aria-label="Shopping list focus view" ref={focus} onClose={() => setFocused(false)}>
      {focused && board(true)}
    </dialog>
  </>;
}
