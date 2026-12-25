// Plain numbers for the charts, kept apart from drawing so they can be tested.

export const isNumber = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

// Round axis steps (1, 2, 2.5 or 5 times a power of ten) covering lo to hi.
export function ticks(lo, hi, count = 4) {
  if (lo === hi) return [lo];
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * mag >= raw * (1 - 1e-9)) * mag;
  const out = [];
  for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + step * 1e-9; i += 1) out.push(Number((i * step).toFixed(10)));
  return out;
}

// The given domain, or one that fits the values with round ends.
export function domainOf(data, keys, domain, reference) {
  if (domain) return domain;
  const values = data.flatMap((d) => keys.map((k) => d[k])).filter(isNumber).map(Number);
  if (isNumber(reference)) values.push(Number(reference));
  if (!values.length) return [0, 1];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  if (lo === hi) return [lo - 1, hi + 1];
  const t = ticks(lo, hi);
  const step = t.length > 1 ? t[1] - t[0] : hi - lo;
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}

// A smooth line that never overshoots its points (Fritsch-Carlson), like the web chart's "monotone".
export function linePath(points) {
  if (!points.length) return '';
  const f = (n) => Number(n.toFixed(2));
  let d = `M${f(points[0].x)},${f(points[0].y)}`;
  if (points.length === 1) return d;
  const n = points.length;
  const h = [];
  const s = [];
  for (let i = 0; i < n - 1; i += 1) {
    h.push(points[i + 1].x - points[i].x);
    s.push((points[i + 1].y - points[i].y) / (h[i] || 1));
  }
  const m = points.map((_, i) => {
    if (i === 0) return s[0];
    if (i === n - 1) return s[n - 2];
    if (s[i - 1] * s[i] <= 0) return 0;
    const w1 = 2 * h[i] + h[i - 1];
    const w2 = h[i] + 2 * h[i - 1];
    return (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]);
  });
  for (let i = 0; i < n - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const t = h[i] / 3;
    d += `C${f(a.x + t)},${f(a.y + m[i] * t)} ${f(b.x - t)},${f(b.y - m[i + 1] * t)} ${f(b.x)},${f(b.y)}`;
  }
  return d;
}

// Which x labels fit, always counting back from the latest.
export function visibleLabels(count, width, labelWidth) {
  const every = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(width / labelWidth))));
  return Array.from({ length: count }, (_, i) => i).filter((i) => (count - 1 - i) % every === 0);
}
