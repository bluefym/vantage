import { cn } from '@/lib/utils';

// A strip drawn in another theme: its canvas, heading font, a card with two lines, and a primary
// button. data-theme switches the variables for this element only.
export function ThemePreview({ designTheme, dark }) {
  return (
    <span data-theme={designTheme} className={cn('flex h-16 items-center gap-2 overflow-hidden rounded-md border bg-background px-2 text-foreground', dark && 'dark')}>
      <span className="font-heading text-[1.375rem]">Aa</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl border bg-card p-2 shadow-sm">
        <span className="h-1 w-full rounded-full bg-muted-foreground" />
        <span className="h-3 w-2/3 rounded-md border border-[var(--primary-border)] bg-primary" />
      </span>
    </span>
  );
}
