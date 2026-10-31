import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { cx } from './ui.jsx';

// Accessible dropdown: click or Enter to open, arrow keys to move, Esc / outside click to close.
export default function Menu({ trigger, items, align = 'start', width = 'w-52', label }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !root.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) setActive(Math.max(0, items.findIndex((i) => i.selected)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only reset when the menu opens
  }, [open]);

  function onKeyDown(e) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      select(items[active]);
    }
  }

  function select(item) {
    if (!item) return;
    setOpen(false);
    item.onSelect?.();
  }

  return (
    <div ref={root} className="relative inline-flex" onKeyDown={onKeyDown} onClick={(e) => e.stopPropagation()}>
      {trigger({ open, toggle: () => setOpen((o) => !o), 'aria-haspopup': 'listbox', 'aria-expanded': open })}
      {open && (
        <div
          role="listbox"
          aria-label={label}
          className={cx(
            'animate-fade absolute top-full z-40 mt-1 rounded-lg border border-line-strong bg-[#141417] p-1 shadow-xl shadow-black/50',
            align === 'end' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
            width,
          )}
        >
          {items.map((item, i) => (
            <button
              key={item.key ?? item.label}
              role="option"
              aria-selected={!!item.selected}
              onMouseEnter={() => setActive(i)}
              onClick={() => select(item)}
              className={cx(
                'flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[14px] transition-colors',
                i === active ? 'bg-raised text-fg' : 'text-fg-2',
              )}
            >
              {item.icon}
              <span className="flex-1 truncate">{item.label}</span>
              {item.hint && <span className="text-xs text-fg-4">{item.hint}</span>}
              {item.selected && <Check className="size-3.5 text-fg-2" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
