import { cx } from './ui.jsx';

// Shows how much of each limited free quota is left, so you know before pressing Hunt.
export default function UsageLimits({ usage, engine }) {
  if (!usage) return null;
  const { jsearch, jobspy, ai } = usage;

  const items = [];

  if (jobspy?.available) {
    items.push({
      key: 'jobspy',
      label: 'LinkedIn + Indeed (jobspy)',
      active: engine === 'jobspy',
      value: 'No monthly limit',
      detail: 'Free. Keep to a few hunts a day so LinkedIn does not block searches.',
      tone: 'ok',
    });
  }

  if (jsearch?.configured) {
    const known = jsearch.remaining != null;
    const pct = known && jsearch.limit ? jsearch.remaining / jsearch.limit : null;
    items.push({
      key: 'jsearch',
      label: 'JSearch (Google for Jobs)',
      active: engine === 'jsearch',
      value: known ? `${jsearch.remaining} / ${jsearch.limit} searches left` : 'Not checked yet',
      detail: known
        ? `≈ ${jsearch.huntsLeft} hunt${jsearch.huntsLeft === 1 ? '' : 's'} (${jsearch.perHunt} searches each) · manual searches use 1 each · resets ${resetIn(jsearch.resetAt)}`
        : 'The count appears after the first JSearch search.',
      tone: pct == null ? 'muted' : pct < 0.1 ? 'danger' : pct < 0.25 ? 'warning' : 'ok',
      meter: pct,
    });
  }

  if (ai?.configured) {
    items.push({
      key: 'ai',
      label: `AI scoring (${ai.provider})`,
      active: true,
      value: `${ai.usedToday} request${ai.usedToday === 1 ? '' : 's'} used today`,
      detail: `Free tier, shared across several models · each hunt scores up to ${ai.perHunt} roles · daily limits reset at ${
        ai.resetAt ? new Date(ai.resetAt).toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' }) : 'midnight US Pacific'
      } your time`,
      tone: 'muted',
    });
  }

  return (
    <div className="grid gap-px border-t border-line bg-line sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.key} className="bg-surface px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs text-fg-3">
            {item.label}
            {item.active && item.key !== 'ai' && <span className="rounded bg-accent/15 px-1.5 py-px text-[11px] font-medium text-accent-fg">in use</span>}
          </div>
          <div
            className={cx(
              'mt-1 text-[15px] font-medium',
              { ok: 'text-fg', warning: 'text-warning', danger: 'text-danger', muted: 'text-fg-2' }[item.tone],
            )}
          >
            {item.value}
          </div>
          {item.meter != null && (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised">
              <div
                className={cx('h-full rounded-full', item.tone === 'danger' ? 'bg-danger' : item.tone === 'warning' ? 'bg-warning' : 'bg-success')}
                style={{ width: `${Math.max(2, item.meter * 100)}%` }}
              />
            </div>
          )}
          <p className="mt-1.5 text-xs leading-relaxed text-fg-4">{item.detail}</p>
        </div>
      ))}
    </div>
  );
}

function resetIn(resetAt) {
  if (!resetAt) return 'monthly';
  const days = Math.ceil((new Date(resetAt) - Date.now()) / 86_400_000);
  if (days <= 0) return 'soon';
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}
