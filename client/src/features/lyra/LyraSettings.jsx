import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api/client';
import { useApiMutation } from '@/lib/api/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { SaveStatus, useSaveState } from '@/components/app/SaveStatus';
import { ACADEMIC_SECTIONS, CAREER_SECTIONS } from '@/lib/api/queries';

// Lyra display settings, saved through the API. Shown in Settings and on the Lyra tab.
export function LyraSettings({ settings }) {
  const { reloadMe } = useAuth();
  const id = useId();
  const save = useSaveState();
  const mutation = useApiMutation((body) => api.patch('/settings/preferences', body), {
    invalidate: ['/settings'],
    // A new response length rewrites every card.
    lyra: (body) => (body.lyra_response_length ? [...ACADEMIC_SECTIONS, ...CAREER_SECTIONS] : []),
  });
  const patch = (body) =>
    save
      .run(async () => {
        await mutation.mutateAsync(body);
        await reloadMe();
      })
      .catch(() => {});

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3" disabled={save.saving}>
        <legend className="mb-2 text-sm font-medium">Response length</legend>
        <RadioGroup value={settings.lyra.response_length} onValueChange={(v) => patch({ lyra_response_length: v })} className="flex flex-wrap gap-6">
          {[
            ['short', 'Short'],
            ['detailed', 'Detailed'],
          ].map(([v, label]) => (
            <div key={v} className="flex items-center gap-2">
              <RadioGroupItem value={v} id={`${id}-${v}`} />
              <Label htmlFor={`${id}-${v}`} className="font-normal">
                {label}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <p className="text-xs text-muted-foreground">Applies to suggestion cards, chat and weekly summaries.</p>
      </fieldset>
      <div className="flex items-center justify-between gap-4">
        <div>
          <Label htmlFor={`${id}-expanded`}>Show suggestion cards expanded</Label>
          <p className="mt-1 text-xs text-muted-foreground">Cards can still be collapsed one at a time.</p>
        </div>
        <Switch id={`${id}-expanded`} checked={settings.lyra.cards_expanded} disabled={save.saving} onCheckedChange={(v) => patch({ lyra_cards_expanded: v })} />
      </div>
      <SaveStatus state={save.state} error={save.error} />
    </div>
  );
}
