import { domainOf, linePath, ticks, visibleLabels } from '@/lib/chart-math';

test('ticks are round and cover the range', () => {
  expect(ticks(0, 100)).toEqual([0, 25, 50, 75, 100]);
  expect(ticks(0, 10)).toEqual([0, 2.5, 5, 7.5, 10]);
  expect(ticks(0.1, 0.5)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
  expect(ticks(5, 5)).toEqual([5]);
});

test('an automatic domain fits the values and the reference, and skips gaps', () => {
  const data = [{ a: 42 }, { a: null }, { a: 61 }];
  const [lo, hi] = domainOf(data, ['a'], undefined, 70);
  expect(lo).toBeLessThanOrEqual(42);
  expect(lo).toBeGreaterThan(20);
  expect(hi).toBeGreaterThanOrEqual(70);
  expect(domainOf(data, ['a'], [0, 100])).toEqual([0, 100]);
  expect(domainOf([], ['a'])).toEqual([0, 1]);
  expect(domainOf([{ a: 5 }], ['a'])).toEqual([4, 6]);
});

test('the line passes through every point and never overshoots', () => {
  const points = [{ x: 0, y: 10 }, { x: 10, y: 50 }, { x: 20, y: 50 }, { x: 30, y: 20 }];
  const d = linePath(points);
  for (const p of points) expect(d).toContain(`${p.x},${p.y}`);
  const ys = [...d.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
  expect(Math.min(...ys)).toBeGreaterThanOrEqual(10);
  expect(Math.max(...ys)).toBeLessThanOrEqual(50);
  expect(linePath([])).toBe('');
  expect(linePath([{ x: 1, y: 2 }])).toBe('M1,2');
});

test('labels thin out on narrow charts but keep the latest', () => {
  expect(visibleLabels(4, 300, 60)).toEqual([0, 1, 2, 3]);
  const few = visibleLabels(12, 200, 60);
  expect(few.length).toBeLessThanOrEqual(3);
  expect(few).toContain(11);
});
