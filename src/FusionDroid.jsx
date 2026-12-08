import { FUSION_RECIPES } from './data.js';

export default function FusionDroid({ name, children, style }) {
  const ingredients = FUSION_RECIPES[name];
  if (!ingredients) return <span style={style}>{children ?? name}</span>;
  return (
    <button type="button" style={style} data-fusion-droid={name} data-ingredients={JSON.stringify(ingredients)}
      aria-haspopup="dialog" aria-label={`View fusion recipe for ${name}`}>
      {children ?? name}
    </button>
  );
}
