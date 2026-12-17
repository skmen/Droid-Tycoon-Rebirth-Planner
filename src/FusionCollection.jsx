import { FUSION_RECIPES, TIER_ORDER } from './data.js';

const names = Object.keys(FUSION_RECIPES).sort();

export default function FusionCollection({ cycle, owned, onChange }) {
  const count = names.filter(name => owned[name]).length;
  return <details className="cp-collection">
    <summary>My fusions · {count} owned</summary>
    <p>Set each fusion’s variant for Cycle {cycle}. It covers its ingredients at that variant or lower. Choose Not owned to remove it.</p>
    <div>
      {names.map(name => <label key={name}>
        <b>{name}</b>
        <select aria-label={name + ' owned variant'} value={owned[name] || ''} onChange={e => onChange(name, e.target.value)}>
          <option value="">Not owned</option>
          {Object.keys(TIER_ORDER).map(tier => <option key={tier} value={tier}>{tier}</option>)}
        </select>
        <small>{[...new Set(FUSION_RECIPES[name])].join(' · ')}</small>
      </label>)}
    </div>
  </details>;
}
