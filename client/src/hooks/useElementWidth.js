import { useEffect, useRef, useState } from 'react';

// Tracks an element's rendered width so SVG charts can draw at real pixel size
// (keeps text and stroke widths crisp instead of stretching a viewBox).
export function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
