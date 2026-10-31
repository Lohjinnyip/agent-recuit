import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const cx = (...c) => c.filter(Boolean).join(' ');
export { cx };

/* ---------- Buttons ---------- */

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-[#9a8cf8] active:bg-[#7d6ef0] shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]',
  secondary: 'bg-raised text-fg border border-line-strong hover:bg-[#1e1e22] hover:border-[#36363d]',
  ghost: 'text-fg-2 hover:text-fg hover:bg-raised',
  danger: 'text-danger hover:bg-danger/10',
};
const SIZES = {
  sm: 'h-7 px-2.5 text-xs gap-1.5',
  md: 'h-8 px-3 text-[13px] gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
};

export const Button = forwardRef(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, loading, className, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cx(
        'inline-flex shrink-0 select-none items-center justify-center rounded-md font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : Icon && <Icon className="size-3.5 shrink-0" strokeWidth={2} />}
      {children}
    </button>
  );
});

export function IconButton({ icon: Icon, label, className, ...props }) {
  return (
    <Tooltip label={label}>
      <button
        aria-label={label}
        className={cx('grid size-8 place-items-center rounded-md text-fg-3 transition-colors hover:bg-raised hover:text-fg', className)}
        {...props}
      >
        <Icon className="size-4" strokeWidth={1.75} />
      </button>
    </Tooltip>
  );
}

/* ---------- Surfaces ---------- */

export function Panel({ className, children, ...props }) {
  return (
    <section className={cx('rounded-lg border border-line bg-surface', className)} {...props}>
      {children}
    </section>
  );
}

export function PanelHeader({ title, description, action, className }) {
  return (
    <header className={cx('flex min-h-11 items-center justify-between gap-3 border-b border-line px-4 py-2.5', className)}>
      <div className="min-w-0">
        <h2 className="text-[13px] font-medium text-fg">{title}</h2>
        {description && <p className="truncate text-xs text-fg-3">{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function Eyebrow({ children, className }) {
  return <div className={cx('font-mono text-[11px] uppercase tracking-[0.08em] text-fg-3', className)}>{children}</div>;
}

/* ---------- Forms ---------- */

export const inputClass =
  'h-8 rounded-md border border-line-strong bg-canvas px-2.5 text-[13px] text-fg placeholder:text-fg-4 outline-none transition-[border-color,box-shadow] duration-150 hover:border-[#36363d] focus:border-accent/60 focus:ring-3 focus:ring-accent/15';

// Full width unless the caller sets its own width.
const widthOf = (className = '') => (/(^|\s)([a-z]+:)?w-/.test(className) ? '' : 'w-full');

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cx(inputClass, widthOf(className), className)} {...props} />;
});

export function Textarea({ className, ...props }) {
  return <textarea className={cx(inputClass, 'h-auto w-full py-2 leading-relaxed', className)} {...props} />;
}

export function Select({ className, children, ...props }) {
  return (
    <select className={cx(inputClass, widthOf(className), 'cursor-pointer pr-7', className)} {...props}>
      {children}
    </select>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-fg-2">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-fg-3">{hint}</span>}
    </label>
  );
}

/* Segmented control - for small, mutually exclusive sets */
export function Segmented({ value, onChange, options, size = 'md', className }) {
  return (
    <div role="radiogroup" className={cx('inline-flex rounded-md border border-line-strong bg-canvas p-0.5', className)}>
      {options.map((opt) => {
        const o = typeof opt === 'string' ? { value: opt, label: opt } : opt;
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-[5px] font-medium transition-colors duration-150',
              size === 'sm' ? 'h-6 px-2 text-xs' : 'h-7 px-2.5 text-[13px]',
              active ? 'bg-raised text-fg shadow-[0_0_0_1px_var(--color-line-strong)]' : 'text-fg-3 hover:text-fg-2',
            )}
          >
            {o.icon && <o.icon className="size-3.5" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Feedback ---------- */

export function Skeleton({ className }) {
  return <div className={cx('animate-shimmer rounded bg-raised', className)} />;
}

export function Tooltip({ label, side = 'top', children, className }) {
  if (!label) return children;
  return (
    <span className={cx('group/tip relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cx(
          'pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md border border-line-strong bg-[#1c1c20] px-2 py-1 text-[11px] font-medium text-fg opacity-0 shadow-lg shadow-black/40 transition-opacity delay-0 duration-150 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-focus-within/tip:opacity-100',
          side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
        )}
      >
        {label}
      </span>
    </span>
  );
}

export function Kbd({ children }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded border border-line-strong bg-raised px-1 font-mono text-[10px] text-fg-3">
      {children}
    </kbd>
  );
}

export function ErrorNote({ message, className }) {
  if (!message) return null;
  return (
    <div className={cx('flex items-start gap-2 rounded-md border border-danger/25 bg-danger/[0.06] px-3 py-2 text-[13px] text-[#e48b85]', className)}>
      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-danger" />
      {message}
    </div>
  );
}

/* Compact, text-led empty state. No illustrations. */
export function Empty({ title, description, action, className }) {
  return (
    <div className={cx('flex flex-col items-start gap-1 px-4 py-8', className)}>
      <p className="text-[13px] font-medium text-fg-2">{title}</p>
      {description && <p className="max-w-md text-[13px] leading-relaxed text-fg-3">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
