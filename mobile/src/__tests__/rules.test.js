import { landing, waitsForCareer } from '@/lib/guards';
import { normaliseServer } from '@/lib/server';

test('server addresses are completed or refused', () => {
  expect(normaliseServer(' 192.168.1.20 ')).toBe('http://192.168.1.20:4000');
  expect(normaliseServer('192.168.1.20:5000/')).toBe('http://192.168.1.20:5000');
  expect(normaliseServer('https://vantage.example')).toBe('https://vantage.example');
  for (const bad of ['', null, 'a b', 'ftp://x', 'host:99999', 'host/path', 'user@host']) expect(normaliseServer(bad)).toBeNull();
});

test('pages open for the right students', () => {
  const fresh = { student: { needs_career: true } };
  const ready = { student: { needs_career: false } };
  expect(landing('signed_out', null)).toBe('/sign-in');
  expect(landing('signed_in', fresh)).toBe('/onboarding/career');
  expect(landing('signed_in', ready)).toBe('/dashboard');
  for (const p of ['/academic', '/academic/import', '/project-recommendations', '/more']) expect(waitsForCareer(fresh, p)).toBe(false);
  for (const p of ['/dashboard', '/career', '/lyra', '/assessments', '/settings']) expect(waitsForCareer(fresh, p)).toBe(true);
  expect(waitsForCareer(ready, '/dashboard')).toBe(false);
});
