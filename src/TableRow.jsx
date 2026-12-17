import FusionDroid from './FusionDroid.jsx';
import { useState } from 'react';

export default function TableRow({ theme, row, showRarityCol, expanded, onToggle }) {
  const [hover, setHover] = useState(false);

  return (
    <div>
      <div
        onClick={(event) => {
          if (!event.target.closest('[data-fusion-droid]')) onToggle();
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className="lookup-row"
        style={{
          fontSize: 13,
          borderTop: `1px solid ${theme.rowBorder}`,
          alignItems: 'center',
          cursor: 'pointer',
          background: hover ? theme.tableHeaderBg : 'transparent',
        }}
      >
        <div
          style={{
            fontWeight: 600,
            color: row.nameColor,
            overflowWrap: 'anywhere',
            paddingRight: 6,
          }}
        >
          <FusionDroid name={row.name} />{row.count > 1 && ` ×${row.count}`}
          {!showRarityCol && <small style={{ display: 'block' }}>{row.type}</small>}
          {row.covers && <div style={{ fontSize: 11, color: theme.keepFg }}>Covers {row.covers}</div>}
          {row.fusion && <div style={{ fontSize: 11, color: theme.textSecondary }}>For <FusionDroid name={row.fusion} /></div>}
        </div>
        <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: theme.textSecondary, textAlign: 'center' }}>
          {row.step}
        </div>
        {showRarityCol && <>
          <div style={{ fontSize: 12, color: theme.textSecondary, textAlign: 'center' }}>{row.type}</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: row.rarityColor, textAlign: 'center' }}>{row.rarity}</div>
        </>}
        <div style={{ textAlign: 'center' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: 10,
              fontWeight: 700,
              background: row.tierBg,
              color: row.tierFg,
              padding: '3px 7px',
              borderRadius: 3,
              textShadow: row.textOutline,
              whiteSpace: 'nowrap',
            }}
          >
            {row.fusion ? 'FUSION' : row.tier}
          </span>
        </div>
      </div>
      {expanded && (
        <div style={{ padding: '8px 13px 12px', fontSize: 11, color: theme.textSecondary, background: theme.tableHeaderBg }}>
          {row.occurrencesText}
        </div>
      )}
    </div>
  );
}
