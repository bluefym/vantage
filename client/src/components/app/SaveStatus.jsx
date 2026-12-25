import { Check } from 'lucide-react';
import { useSaveState } from '@shared/useSaveState';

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

export { useSaveState };
