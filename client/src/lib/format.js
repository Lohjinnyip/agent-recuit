// SQLite stores UTC timestamps without a timezone marker.
const toDate = (value) => new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);

export function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.round((Date.now() - toDate(value)) / 1000);
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, size] of units) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${unit}${n > 1 ? 's' : ''} ago`;
    }
  }
  return 'just now';
}

export function formatDate(value) {
  if (!value) return '';
  return toDate(value).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}
