import { useRef, useState } from 'react';
import { FUSION_RECIPES, RARITY_BY_NAME, TIER_STYLE } from './data.js';
import { collectionRows, emptyFilters, NAMES, TIERS } from './collection.js';
import { RARITIES } from './shoppingLogic.js';
import './plannerViews.css';

const inventory = 'Droid Inventory';
const scopes = ['Owned', 'All droids', 'Fusions'];
const types = ['Worker', 'Astromech', 'Battle', 'Protocol', 'Fusion'];
const variants = TIERS.slice(0, TIERS.indexOf('KYBER') + 1);

function Filter({ label, value, options, onChange, disabled }) {
  return <select aria-label={label} value={value} disabled={disabled} data-active={!!value}
    onChange={e => onChange(e.target.value)}>
    <option value="">All {label}</option>
    {options.map(x => <option value={x} key={x}>
      {x === 'Astromech' ? 'Astro' : x[0] + x.slice(1).toLowerCase()}
    </option>)}
  </select>;
}

function DroidCard({ row, change, draft, followHighest, showRecipe, searchTerm, addVariant }) {
  const { name, tier, count, action, detail, priority } = row;
  const next = TIERS[TIERS.indexOf(tier) + 1];
  const recipe = FUSION_RECIPES[name];
  const { bg, fg } = TIER_STYLE[tier];
  const setTier = value => draft ? draft(value) : change(name, tier, value);
  function upgrade() {
    if (count) change(name, tier, next);
    if (draft) draft(followHighest ? undefined : next);
  }
  const add = () => change(name, null, tier);
  const label = name + ' ' + tier;
  return <article className="dc-row" data-rarity={RARITY_BY_NAME[name]} data-priority={priority} data-multiple={row.total > 1}>
    <div className="dc-info">
      <strong>{name} {recipe && <span>Fusion</span>}</strong>
      {draft && row.total > 0 && <small className="dc-held">Owned {row.total} · {row.breakdown}</small>}
      {!draft && <button className="dc-new-tier" onClick={() => addVariant(name)}
        aria-label={'Add another variant of ' + name + ' from ' + tier}>+ Add variant</button>}
      <div>{action && <b>{action}</b>} <small>{detail}</small></div>
      {recipe && showRecipe && <small>Parts · {recipe.map((part, i) =>
        <span key={i}>{i > 0 && ' + '}{searchTerm && part.includes(searchTerm)
          ? <mark>{part}</mark> : part}</span>
      )}</small>}
    </div>
    <div className="dc-variant">
      <label style={{ background: bg, color: fg }}>
        {tier} <span>▾</span>
        <select aria-label={name + ' variant'} value={tier} onChange={e => setTier(e.target.value)}>
          {TIERS.map(t => <option key={t}>{t}</option>)}
        </select>
      </label>
      <button disabled={!next} aria-label={(count ? 'Upgrade ' : 'Select next variant for ') + label} title={next || 'Highest variant'}
        onClick={upgrade}>{next ? '↑' : '✓'}</button>
    </div>
    {count ? <div className="dc-quantity">
      <button aria-label={'Remove one ' + label} onClick={() => change(name, tier, null)}>−</button>
      <b>{count}</b>
      <button aria-label={'Add one ' + label} onClick={add}>+</button>
    </div> : <button className="dc-add" aria-label={'Add ' + label} onClick={add}>+ Add</button>}
  </article>;
}

export default function PlannerViews({ view, onView, collection, scenario, rebirth }) {
  const search = useRef(null);
  const [query, setQuery] = useState('');
  const searchTerm = query.trim().toUpperCase();
  const [scope, setScope] = useState('Owned');
  const [filters, setFilters] = useState(emptyFilters);
  const [drafts, setDrafts] = useState({});
  const active = view === inventory;
  const catalog = scope !== 'Owned';
  const { items, change } = collection;
  const counts = [items.length, NAMES.length, Object.keys(FUSION_RECIPES).length];
  const rows = active ? collectionRows(items, scenario.uses.filter(d => d.step > rebirth),
    scope, query, filters, drafts) : [];
  const filtered = Object.values(filters).some(Boolean);

  function reset() {
    setFilters(emptyFilters);
    setDrafts({});
  }
  function openCatalog() {
    reset();
    setScope('All droids');
    onView(inventory);
  }
  function filter(key, value) {
    setFilters({ ...filters, [key]: value });
    if (key === 'variant') setDrafts({});
  }
  function chooseScope(value) {
    if (value === scope) return;
    setScope(value);
    setFilters({ ...filters, type: value === 'Fusions' ? '' : filters.type, variant: '' });
    setDrafts({});
  }
  function onKey(e) {
    if (e.key === 'Escape') {
      setQuery('');
      e.currentTarget.blur();
    } else if (e.key === 'Enter' && searchTerm && !e.nativeEvent.isComposing) {
      // A recipe matching only by ingredient isn't a request to add the output.
      const matches = rows.filter(row => row.name.includes(searchTerm));
      if (matches.length !== 1) return;
      change(matches[0].name, null, matches[0].tier);
      e.currentTarget.select();
    }
  }
  return <>
    <div className="cp-views" role="group" aria-label="Planner view">
      {['Shopping List', 'Rebirth Planner', inventory].map(label =>
        <button key={label} aria-pressed={view === label} onClick={() => {
          setQuery('');
          onView(label);
        }}>{label}</button>)}
      <label>Search: <input ref={search} type="search" autoComplete="off" value={query}
        placeholder={!active || catalog ? (active && scope === 'Fusions' ? 'Fusion or part' : 'Droid or part') : 'Owned droids'}
        onFocus={e => { if (!active) openCatalog(); e.target.select(); }}
        onChange={e => setQuery(e.target.value)} onKeyDown={onKey} /></label>
    </div>
    {active && <section className="dc" aria-label={inventory}>
      <div className="dc-heading">
        <div><h2>Droid inventory <small>{items.length} {items.length === 1 ? 'copy' : 'copies'}</small></h2>
          <small>{catalog ? 'Choose a variant, then tap + to add a copy. Changing the selection keeps your existing copies.' :
            'Tap a variant to change it. ↑ upgrades one copy.'}</small>
        </div>
        <div className="dc-scopes">{scopes.map((s,i) =>
          <button key={s} aria-pressed={scope === s} onClick={() => chooseScope(s)}>{s} {counts[i]}</button>)}</div>
      </div>
      <div className="dc-filters">
        <Filter label="types" value={scope === 'Fusions' ? 'Fusion' : filters.type}
          options={types} disabled={scope === 'Fusions'} onChange={v => filter('type', v)} />
        <Filter label="rarities" value={filters.rarity} options={RARITIES.map(r => r.toUpperCase())}
          onChange={v => filter('rarity', v)} />
        <Filter label="variants" value={filters.variant} options={variants} onChange={v => filter('variant', v)} />
      </div>
      {(filtered || query) && <div className="dc-status">
        <small role="status">{rows.length} matching {rows.length === 1 ? 'entry' : 'entries'}</small>
        <button onClick={() => { reset(); setQuery(''); }}>Clear filters ×</button>
      </div>}
      {!rows.length && <div className="dc-empty">
        {!items.length && !catalog && !query ? 'No droids recorded yet.' : 'No matches.'}
        {(scope !== 'All droids' || filtered) && <button onClick={openCatalog}>Search all droids</button>}
      </div>}
      <div className="dc-grid">
        {rows.map(row => <DroidCard key={row.name + ':' + row.tier} row={row} change={change}
          showRecipe={searchTerm || scope === 'Fusions'} searchTerm={searchTerm}
          addVariant={name => {
            openCatalog();
            setQuery(name);
            search.current.closest('.cp-views').scrollIntoView({ block: 'start' });
          }}
          followHighest={!filters.variant && collection.highest[row.name] === row.tier}
          draft={catalog
            ? tier => setDrafts({ ...drafts, [row.name]: tier }) : null} />)}
      </div>
      <p>Only active droids count. The rest area counts toward rebirths. The Droidex doesn’t.</p>
    </section>}
  </>;
}
