// Charts load when they come near the screen, so a page shows its numbers first and the chart library
// is only fetched when needed. The space is reserved, so nothing jumps.
// Every chart has an accessible name and a summary sentence in text for screen readers.
import { Suspense, lazy, useEffect, useRef, useState } from 'react';

const load = (name) => lazy(() => import('./charts-impl').then((m) => ({ default: m[name] })));
const Trend = load('TrendChart');
const HBar = load('HBarChart');
const Gap = load('GapChart');

function useNearScreen() {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return undefined;
    }
    const show = () => setNear(true);
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && show(), { rootMargin: '300px' });
    observer.observe(ref.current);
    window.addEventListener('beforeprint', show);
    return () => {
      observer.disconnect();
      window.removeEventListener('beforeprint', show);
    };
  }, [near]);
  return [ref, near];
}

function Frame({ height, summary, children }) {
  const [ref, near] = useNearScreen();
  return (
    <figure ref={ref} className="m-0">
      <div style={{ height }}>{near && <Suspense fallback={null}>{children}</Suspense>}</div>
      {summary && <figcaption className="sr-only">{summary}</figcaption>}
    </figure>
  );
}

export function TrendChart({ summary, height = 240, ...props }) {
  return (
    <Frame height={height} summary={summary}>
      <Trend height={height} {...props} />
    </Frame>
  );
}

export function HBarChart({ summary, height, ...props }) {
  const h = height || Math.max(120, props.data.length * 36 + 24);
  return (
    <Frame height={h} summary={summary}>
      <HBar height={h} {...props} />
    </Frame>
  );
}

// Target vs current proficiency per skill.
export function GapChart({ summary, ...props }) {
  const h = Math.max(140, props.data.length * 40 + 40);
  return (
    <Frame height={h} summary={summary}>
      <Gap height={h} {...props} />
    </Frame>
  );
}
