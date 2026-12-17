import { useEffect, useMemo, useState } from 'react';
import { CYCLES, FUSION_RECIPES, KYBER_COLORS, TIER_STYLE, tierCovers } from './data.js';
import PlannerViews from './PlannerViews.jsx';
import { LEVELS, PHASES, cyclePlan, phaseOf, phaseOutline } from './plannerLogic.js';
import './cyclePlanner.css';
import ShoppingList from './ShoppingList.jsx';

const fmt = n => n.toLocaleString('en-US');

function minimumVariant(tier) {
  return tier === KYBER_COLORS.at(-1) ? tier : tier + ' or higher';
}

function Tier({ tier }) {
  const { bg, fg } = TIER_STYLE[tier];
  return <span className="cp-tier" data-tier={tier} style={{ '--tier-bg': bg, '--tier-fg': fg }}>{tier === 'DEFAULT' ? 'BASE' : tier}</span>;
}

function Budget({ cycle, rebirth, budget }) {
  const currentPhase = phaseOf(rebirth + 1);
  const needed = budget.steps.slice(rebirth).reduce((a, b) => a + b, 0);
  return <details className="cp-budget">
    <summary>Chip budget · {fmt(needed)} needed</summary>
    <div className="cp-totals">
      {budget.phases.map((n, i) => (
        <span key={i} aria-current={i === currentPhase ? 'step' : undefined}>
          Phase {i + 1}<b>{fmt(n)}</b>
        </span>
      ))}
    </div>
    <p>Cycle {cycle} includes {fmt(budget.fusion)} chips for fusion droids. Counts use saved variants and assume unrecorded copies start at Default and retain upgrades. Kyber crystals are separate.</p>
  </details>;
}

function FusionCost({ fusion: { name, tier, plan } }) {
  return <details className="cp-cost">
    <summary>From Default to {tier} · {fmt(plan.cost)} chips</summary>
    <p>Fuse at {plan.level} and save {fmt(plan.saved)} chips compared with upgrading all three parts first.</p>
    <table>
      <thead><tr><th>Upgrade</th><th>All parts</th><th>{name}</th></tr></thead>
      <tbody>{plan.output.map((cost, i) => <tr key={i}>
        <td>{LEVELS[i]} → {LEVELS[i + 1]}</td><td>{fmt(plan.inputs[i])}</td><td>{fmt(cost)}</td>
      </tr>)}</tbody>
    </table>
  </details>;
}

function Sales({ sales, rebirth }) {
  const recent = sales.filter(([, step]) => step === rebirth);
  const past = sales.slice(recent.length);
  const tag = ([name, step]) => <span className="cp-sale" key={name}>{name} <b>SELL</b> · RB {step}</span>;
  return sales.length > 0 && <div className="cp-sales">
    {recent.map(tag)}
    {past.length > 0 && <details><summary>Safe to sell · {past.length} earlier</summary>{past.map(tag)}</details>}
  </div>;
}

function Coverage({ target }) {
  const { via, ownedTier, tier } = target;
  if (via) return <small className="cp-covered">✓ Covered by {via}</small>;
  if (target.candidates) return <small>Or upgrade {target.candidates.join(' / ')}</small>;
  if (!ownedTier) return null;
  return tierCovers(ownedTier, tier)
    ? <small className="cp-covered">✓ Owned</small>
    : <small>Upgrade from {ownedTier}</small>;
}

function RecipeAction({ fusion, highlight, due = false }) {
  const { name, tier, parts, step, reserve, freed } = fusion;
  return <div className="route-recipe">
    <div className="route-line"><strong>{due ? 'Prepare' : 'Fuse ahead'}</strong>
      <button {...highlight(name)}>{name}</button><Tier tier={tier} /> for RB {step}
    </div>
    {!due && <p>Reuse your {freed.join(' and ')}. Fuse {name} once you have {parts.map(part => {
      const count = part.count - Number(freed.includes(part.name));
      if (!count) return null;
      return (freed.includes(part.name) ? 'another ' : count + ' ') + part.name;
    }).filter(Boolean).join(' and ')}.</p>}
    <div className="route-line"><small>Recipe</small>{parts.map((part, i) =>
      <span key={part.name}>{i > 0 && '+ '}<button {...highlight(part.name)}>{part.name} ×{part.count}</button></span>
    )}</div>
    {reserve?.map(part => <p key={part.name + part.step} className="route-reserve">
      {part.fusion
        ? <>Reserve {part.count} other {part.name} for {part.fusion} at RB {part.step}.</>
        : <>{name} at {minimumVariant(part.tier)} covers {part.name} at RB {part.step}. Otherwise keep a separate copy.</>}
    </p>)}
    <FusionCost fusion={fusion} />
  </div>;
}

function AfterStep({ row, highlight }) {
  return <>
    {row.ahead.map(f => <RecipeAction key={f.name} fusion={f} highlight={highlight} />)}
    {row.keep.length > 0 && <div className="route-line"><strong>Keep</strong>
      {row.keep.map(d => <button key={d.name} {...highlight(d.name)}>
        {d.name} <small>{d.optional && 'optional upgrade '}→ {d.tier} · RB {d.step}</small>
      </button>)}
    </div>}
    {row.sell.length > 0 && <div className="route-line route-sell"><strong>Sell</strong>{row.sell.join(' · ')}</div>}
  </>;
}

function Outline({ collection, cycle, start, phase, highlight, preview, scenario }) {
  const { previous, upcoming, earlier } = phaseOutline(cycle, start, phase, preview, scenario.outline);
  return <section className="route" aria-label="Rebirth outline">
    {previous && <div className="route-recap">
      <h2>After RB {previous.step}</h2>
      <AfterStep row={previous} highlight={highlight} />
    </div>}
    {earlier.length > 0 && <details className="route-earlier">
      <summary>Earlier fusion opportunities <b>{earlier.length}</b></summary>
      {earlier.map(f => <RecipeAction key={f.name} fusion={f} highlight={highlight} />)}
    </details>}
    <ol>
      {upcoming.map((row, i) => <li key={row.step}>
        <div className="route-heading">
          <h2>RB {row.step}</h2>
          {!i && !preview && <strong>Next</strong>}
          <small>{row.credits} credits · {fmt(scenario.budget.steps[row.step - 1])} chips</small>
        </div>
        <div className="route-line route-needs">
          {row.targets.map(d => <span key={d.name} className="dc-target">
            <button {...highlight(d.via ?? d.name)}>
              {d.name} <Tier tier={d.tier} /> <Coverage target={d} />
            </button>
            {!preview && !d.via && (!d.ownedTier || !tierCovers(d.ownedTier, d.tier)) &&
              <button className="dc-record" aria-label={'Record ' + d.name + ' at ' + d.tier}
                onClick={() => collection.change(d.name, d.ownedTier, d.tier)}>
                {d.ownedTier ? '↑ Upgrade' : '+ Add'}
              </button>}
          </span>)}
        </div>
        {row.targets.filter(d => d.alternatives?.length).map(d =>
          <p className="route-sub" key={d.name}>
            <strong>{d.alternatives.join(' or ')}</strong> at {minimumVariant(d.tier)} can cover {d.name}.
          </p>)}
        {row.due.map(f => <RecipeAction key={f.name} fusion={f} highlight={highlight} due />)}
        <details open={i === 0 || row.ahead.length > 0}>
          <summary>After RB {row.step}</summary>
          <AfterStep row={row} highlight={highlight} />
        </details>
      </li>)}
    </ol>
  </section>;
}

export default function CyclePlanner({ cycle, rebirth, controls, scenario, collection }) {
  const [view, setView] = useState('Shopping List');
  const [preview, setPreview] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [hover, setHover] = useState(null);
  useEffect(() => { setPreview(null); setPinned(null); setHover(null); }, [cycle, rebirth]);
  const plan = useMemo(() => cyclePlan(cycle, rebirth, preview, scenario), [cycle, rebirth, preview, scenario]);
  const { droids, picks, fusions, phase, start, sales } = plan;
  const next = CYCLES[cycle - 1][rebirth];
  const active = pinned || hover;
  const related = new Set();
  for (const { name } of fusions) {
    const parts = FUSION_RECIPES[name];
    if (active === name || parts.includes(active)) {
      related.add(name);
      parts.forEach(part => related.add(part));
    }
  }

  function highlight(name) {
    return {
      'aria-pressed': pinned === name,
      'data-match': active === name ? 'selected' : related.has(name) ? 'related' : undefined,
      onPointerEnter: e => { if (e.pointerType === 'mouse') setHover(name); },
      onPointerLeave: () => setHover(null),
      onFocus: () => setHover(name),
      onBlur: () => setHover(null),
      onClick: () => { setHover(null); setPinned(pinned === name ? null : name); },
    };
  }

  return <section className="cp" aria-label="Cycle planner" onKeyDown={e => {
    if (e.key === 'Escape') { setPinned(null); setHover(null); }
  }}>
    <div className="cp-card">
      <div className="cp-top">
        {controls}
        {next ? <div>
          <h2>RB {next.step} requirements</h2>
          <div className="cp-targets">{plan.targets.map(d =>
            <button key={d.name} disabled={preview !== null} {...highlight(d.via ?? d.name)}>
              <b>{d.name}</b>
              <Tier tier={d.tier} />
              <Coverage target={d} />
              {d.tier !== d.maxTier && <small>Max <strong>{d.maxTier}</strong> · RB {d.maxStep}</small>}
            </button>)}</div>
        </div> : <b>Cycle complete. Use SRB to start the next cycle.</b>}
      </div>
      <div className="cp-tools">
        {picks.length > 0 && <div className="cp-picks">
          <b>Upgrade chip trait</b>
          {picks.map(d => <button key={d.name} {...highlight(d.name)} title={`RB ${d.first}–${d.last}`}>
            {d.name} <small>RB {d.first}–{d.last}</small>
          </button>)}
        </div>}
        <Budget cycle={cycle} rebirth={rebirth} budget={scenario.budget} />
      </div>
    </div>
    <PlannerViews key={cycle} view={view} collection={collection} scenario={scenario} rebirth={rebirth}
      onView={label => {
        setView(label);
        setPreview(null);
        setPinned(null);
        setHover(null);
      }} />
    {collection.unsaved && <p role="alert">Browser storage unavailable. Changes will be lost on reload.</p>}
    {collection.notice && <div className="dc-toast" role="status">{collection.notice.text}
      <button onClick={collection.undo}>Undo</button>
    </div>}
    {view === 'Droid Inventory' ? null : view === 'Shopping List' ? <>
      <Sales sales={sales} rebirth={rebirth} />
      <ShoppingList collection={collection} key={cycle} cycle={cycle} droids={droids} active={active} related={related}
        pinned={pinned} onClear={() => { setPinned(null); setHover(null); }} />
    </> : <>
    <nav aria-label="Phase preview">
      {PHASES.map(([from, to], i) => <button key={i} aria-pressed={phase === i} onClick={() => {
        setPreview(i === phaseOf(rebirth + 1) || i === preview ? null : i);
        setPinned(null);
        setHover(null);
      }}>Phase {i + 1} <small>RB {from}–{to}</small></button>)}
    </nav>
    {preview !== null && <button className="cp-back" onClick={() => { setPreview(null); setPinned(null); }}>
      Previewing Phase {preview + 1} · Return to RB {rebirth}
    </button>}
    {phase >= 0 && <Outline collection={collection} scenario={scenario} key={cycle + '-' + start} cycle={cycle} start={start} phase={phase}
      highlight={highlight} preview={preview !== null} />}
    {phase < 0 && <Sales sales={sales} rebirth={rebirth} />}
    </>}
  </section>;
}
