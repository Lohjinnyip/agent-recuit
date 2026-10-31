import { useState } from 'react';
import { cx } from './ui.jsx';

// Company logo when available, otherwise a neutral monogram tile.
export default function CompanyMark({ name = '', logo, size = 'md', className }) {
  const [failed, setFailed] = useState(false);
  const dims = { sm: 'size-6 text-[11px] rounded', md: 'size-8 text-xs rounded-md', lg: 'size-10 text-sm rounded-md' }[size];

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt=""
        onError={() => setFailed(true)}
        className={cx('shrink-0 border border-line bg-white object-contain p-0.5', dims, className)}
      />
    );
  }
  return (
    <span aria-hidden className={cx('grid shrink-0 place-items-center border border-line-strong bg-raised font-medium text-fg-2', dims, className)}>
      {name.trim()[0]?.toUpperCase() || '?'}
    </span>
  );
}
