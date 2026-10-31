import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function Modal({ title, description, onClose, children, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  // Portal to <body>: the page-enter animation makes its container the containing
  // block for fixed elements, which would trap the overlay under the header.
  return createPortal(
    <div className="animate-fade fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-enter flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-xl border border-line-strong bg-surface shadow-2xl shadow-black/70 sm:rounded-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-4">
          <div>
            <h2 className="text-[16px] font-semibold text-fg">{title}</h2>
            {description && <p className="mt-1 text-[14px] text-fg-3">{description}</p>}
          </div>
          <button onClick={onClose} className="-mr-1 rounded-md p-1 text-fg-3 transition-colors hover:bg-raised hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
