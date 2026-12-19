// Light mode for older devices: the "lite" class swaps frosted blur for its solid fallback, the ribbon
// stays still, and the custom cursor and background page loading are off. Nothing is stored.
export function isLite(nav = {}) {
  const { deviceMemory, hardwareConcurrency, connection } = nav;
  return Boolean(connection?.saveData) || (deviceMemory > 0 && deviceMemory <= 4) || (hardwareConcurrency > 0 && hardwareConcurrency <= 4);
}

export const LITE = typeof navigator !== 'undefined' && isLite(navigator);

if (LITE && typeof document !== 'undefined') document.documentElement.classList.add('lite');
