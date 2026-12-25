import { useCallback, useRef, useState } from 'react';

// Tracks one section's save: idle -> saving -> saved | error. "Saved" fades back to idle.
export function useSaveState() {
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);
  const timer = useRef(null);
  const run = useCallback(async (fn) => {
    clearTimeout(timer.current);
    setState('saving');
    setError(null);
    try {
      const r = await fn();
      setState('saved');
      timer.current = setTimeout(() => setState('idle'), 4000);
      return r;
    } catch (err) {
      setError(err);
      setState('error');
      throw err;
    }
  }, []);
  return { state, error, saving: state === 'saving', run };
}
