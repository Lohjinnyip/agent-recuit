import { useState } from 'react';
import { useElementWidth } from '../hooks/useElementWidth.js';
import { pct } from '../lib/format.js';

const SERIES = [
  { key: 'added', label: 'Jobs added', color: 'var(--color-series-1)' },
  { key: 'applied', label: 'Applications', color: 'var(--color-series-2)' },
];

function niceMax(value) {
  if (value <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(value)));
  return Math.ceil(value / step) * step;
}

const dayLabel = (iso, opts) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-MY', opts);

/* Stacked daily bars for the last 30 days, with a per-day hover tooltip. */
export function ActivityChart({ days, height = 188 }) {
  const [ref, width] = useElementWidth();
  const [hover, setHover] = useState(null);

  const pad = { top: 8, right: 0, bottom: 22, left: 22 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...days.map((d) => d.added + d.applied)));
  const slot = innerW / days.length;
  const barW = Math.max(2, Math.min(14, slot - 4));
  const y = (v) => pad.top + innerH - (v / max) * innerH;
  const totals = Object.fromEntries(SERIES.map((s) => [s.key, days.reduce((a, d) => a + d[s.key], 0)]));
  const empty = totals.added + totals.applied === 0;
  const hovered = hover != null ? days[hover] : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1">
        {SERIES.map((s) => (
          <div key={s.key} className="flex items-center gap-2 text-xs text-fg-2">
            <span className="size-2 rounded-[2px]" style={{ background: s.color }} />
            {s.label}
            <span className="tabular font-mono text-fg">{totals[s.key]}</span>
          </div>
        ))}
      </div>

      <div ref={ref} className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label="Daily jobs added and applications over the last 30 days">
            {[0, max / 2, max].map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={width} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : '2 4'} />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-fg-4 font-mono text-[11px]">
                  {t}
                </text>
              </g>
            ))}

            {days.map((d, i) => {
              const cx = pad.left + slot * i + slot / 2;
              let base = d.added + d.applied;
              const segments = SERIES.map((s) => d[s.key]);
              return (
                <g key={d.date} opacity={hover == null || hover === i ? 1 : 0.35} className="transition-opacity duration-150">
                  {hover === i && <rect x={cx - slot / 2} y={pad.top} width={slot} height={innerH} fill="var(--color-raised)" />}
                  {SERIES.map((s, si) => {
                    const v = segments[si];
                    if (!v) return null;
                    const top = base;
                    base -= v;
                    const isTop = top === d.added + d.applied;
                    const gap = isTop ? 0 : 2; // 2px surface gap between stacked segments
                    const h = (v / max) * innerH - gap;
                    return <rect key={s.key} x={cx - barW / 2} y={y(top) + gap} width={barW} height={Math.max(1, h)} rx={isTop ? 2 : 0} fill={s.color} />;
                  })}
                  {(days.length - 1 - i) % 7 === 0 && (
                    <text x={cx} y={height - 6} textAnchor={i === days.length - 1 ? "end" : "middle"} className="fill-fg-4 font-mono text-[11px]">
                      {dayLabel(d.date, { day: 'numeric', month: 'short' })}
                    </text>
                  )}
                  <rect x={cx - slot / 2} y={0} width={slot} height={height} fill="transparent" onMouseEnter={() => setHover(i)} />
                </g>
              );
            })}
          </svg>
        )}

        {empty && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-xs text-fg-3">
            No activity in the last 30 days
          </div>
        )}

        {hovered && (
          <div
            className="pointer-events-none absolute top-0 z-10 w-40 rounded-md border border-line-strong bg-[#1c1c20] px-3 py-2 text-xs shadow-lg shadow-black/40"
            style={{ left: Math.min(Math.max(0, pad.left + slot * hover + slot / 2 - 80), Math.max(0, width - 160)) }}
          >
            <div className="mb-1.5 text-fg-2">{dayLabel(hovered.date, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
            {SERIES.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-fg-3">
                  <span className="size-1.5 rounded-[2px]" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="tabular font-mono text-fg">{hovered[s.key]}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <table className="sr-only">
        <caption>Daily activity</caption>
        <thead>
          <tr><th>Date</th><th>Jobs added</th><th>Applications</th></tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}><td>{d.date}</td><td>{d.added}</td><td>{d.applied}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Tracked -> Applied -> Interview, with step conversion between stages. */
export function Funnel({ funnel }) {
  const stages = [
    { label: 'Tracked', value: funnel.tracked },
    { label: 'Applied', value: funnel.applied },
    { label: 'Interview', value: funnel.interviews },
  ];
  const top = Math.max(1, funnel.tracked);

  return (
    <ol className="space-y-1">
      {stages.map((s, i) => (
        <li key={s.label}>
          {i > 0 && (
            <div className="flex items-center gap-2 py-1.5 pl-px text-[12px] text-fg-4">
              <span className="h-3 w-px bg-line-strong" />
              <span className="tabular font-mono">{stages[i - 1].value ? `${pct(s.value, stages[i - 1].value)}%` : '—'}</span>
              <span>converted</span>
            </div>
          )}
          <div className="flex items-baseline justify-between text-[14px]">
            <span className="text-fg-2">{s.label}</span>
            <span className="tabular font-mono text-fg">{s.value}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full rounded-full bg-fg-2 transition-[width] duration-700 ease-out"
              style={{ width: `${(s.value / top) * 100}%`, opacity: 1 - i * 0.2 }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
