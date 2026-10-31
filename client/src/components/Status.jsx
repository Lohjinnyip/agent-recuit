import { ChevronDown } from 'lucide-react';
import Menu from './Menu.jsx';
import { STATUSES, STATUS_COLORS } from '../lib/constants.js';
import { cx } from './ui.jsx';

export function StatusDot({ status, className }) {
  return (
    <span
      aria-hidden
      className={cx('inline-block size-2 shrink-0 rounded-full', className)}
      style={{ background: STATUS_COLORS[status] ?? STATUS_COLORS.Discovered }}
    />
  );
}

export function StatusLabel({ status, className }) {
  return (
    <span className={cx('inline-flex items-center gap-2 whitespace-nowrap text-[13px] text-fg-2', className)}>
      <StatusDot status={status} />
      {status}
    </span>
  );
}

// Inline status picker used in tables, board cards and the job header.
export function StatusMenu({ value, onChange, align = 'start' }) {
  return (
    <Menu
      label="Change status"
      align={align}
      items={STATUSES.map((s) => ({
        label: s,
        icon: <StatusDot status={s} />,
        selected: s === value,
        onSelect: () => s !== value && onChange(s),
      }))}
      trigger={({ toggle, open, ...aria }) => (
        <button
          {...aria}
          onClick={toggle}
          className={cx(
            '-mx-1.5 inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 transition-colors hover:bg-raised',
            open && 'bg-raised',
          )}
        >
          <StatusLabel status={value} />
          <ChevronDown className="size-3 text-fg-4" />
        </button>
      )}
    />
  );
}
