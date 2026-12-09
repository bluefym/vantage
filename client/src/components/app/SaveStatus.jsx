import { useCallback, useRef, useState } from 'react';
import { Check } from 'lucide-react';

// Inline result next to a section's save button: "Saved" or the error. Announced politely.
export function SaveStatus({ state, error }) {
  return (
    <span aria-live="polite" className="text-sm">
      {state === 'saved' && (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Check className="size-4" aria-hidden="true" /> Saved
        </span>
      )}
      {state === 'error' && <span className="text-destructive">{error?.message || 'Could not save. Try again.'}</span>}
    </span>
  );
}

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
