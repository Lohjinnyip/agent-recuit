import { matchTier } from '../lib/constants.js';
import { Tooltip, cx } from './ui.jsx';

const UNSCORED_HINT = 'Not scored yet — AI matching scores it against your profile';

// Ring gauge: the arc length encodes the score, the tier colour is a secondary cue,
// and the number is always printed so colour is never the only signal.
export function MatchRing({ score, size = 40, className }) {
  const tier = matchTier(score);
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const label = tier ? `${score}% · ${tier.label}` : UNSCORED_HINT;

  return (
    <Tooltip label={label} className={className}>
      <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-label={label}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line-strong)" strokeWidth={stroke} strokeDasharray={tier ? undefined : '2 3'} />
          {tier && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={tier.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${(score / 100) * c} ${c}`}
              className="transition-[stroke-dasharray] duration-700 ease-out"
            />
          )}
        </svg>
        <span className={cx('tabular absolute font-mono font-medium', size >= 40 ? 'text-xs' : 'text-[10px]', tier ? 'text-fg' : 'text-fg-4')}>
          {tier ? score : '—'}
        </span>
      </span>
    </Tooltip>
  );
}

// Compact inline meter for dense tables.
export function MatchMeter({ score }) {
  const tier = matchTier(score);
  if (!tier)
    return (
      <Tooltip label={UNSCORED_HINT}>
        <span className="font-mono text-xs text-fg-4">—</span>
      </Tooltip>
    );
  return (
    <Tooltip label={tier.label}>
      <span className="inline-flex items-center gap-2">
        <span className="tabular w-7 text-right font-mono text-xs text-fg">{score}</span>
        <span className="relative h-1 w-12 overflow-hidden rounded-full bg-line-strong">
          <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${score}%`, background: tier.color }} />
        </span>
      </span>
    </Tooltip>
  );
}
