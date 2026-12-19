import { describe, expect, it } from 'vitest';
import { isLite } from './device';

describe('light mode', () => {
  it('is on for little memory, few cores or a data saver', () => {
    for (const nav of [{ deviceMemory: 4, hardwareConcurrency: 8 }, { hardwareConcurrency: 4 }, { deviceMemory: 8, hardwareConcurrency: 8, connection: { saveData: true } }]) expect(isLite(nav)).toBe(true);
  });
  it('is off for a capable device, or when the browser does not say', () => {
    for (const nav of [{ deviceMemory: 8, hardwareConcurrency: 8 }, { hardwareConcurrency: 8 }, {}]) expect(isLite(nav)).toBe(false);
  });
});
