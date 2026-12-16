// Page building blocks on top of shadcn/ui. Pages import from here, not from components/ui
// directly, so the Vantage conventions (glass secondary buttons, status borders, labelled
// fields) live in one place and components/ui stays exactly as the CLI generated it.
import { GlassBackdrop } from './GlassBackdrop';
import { Children, isValidElement, useId } from 'react';
import { Link } from 'react-router-dom';
import { toast as sonner } from 'sonner';
import { AlertTriangle, CheckCircle2, Eye, GitCompareArrows, Info, Loader2 } from 'lucide-react';
import { Button as UIButton } from '@/components/ui/button';
import { Card as UICard, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Input as UIInput } from '@/components/ui/input';
import { Textarea as UITextarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox as UICheckbox } from '@/components/ui/checkbox';
import { Select as UISelect, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs as UITabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { statusOf } from '@/lib/format';
import { EmptyState } from './EmptyState';
import { ConfirmDialog } from './ConfirmDialog';
import { StatusBadge, toStatus } from './StatusBadge';

export const cx = cn;

// ---- Buttons --------------------------------------------------------------------------------
// primary: solid black (light) / white (dark). secondary: glass. ghost and quiet: plain.
// destructive: delete actions only.
const VARIANT = { primary: 'default', secondary: 'glass', ghost: 'ghost', quiet: 'link', destructive: 'destructive' };
const SIZE = { sm: 'sm', md: 'default', lg: 'lg', icon: 'icon' };

export function buttonClass(variant) {
  if (variant === 'secondary') return '';
  if (variant === 'destructive') return 'text-white dark:bg-destructive dark:text-[#0a0a0a] dark:hover:bg-destructive/90';
  if (variant === 'quiet') return 'h-auto px-0 text-muted-foreground hover:text-foreground';
  return undefined;
}

export function Button({ variant = 'primary', size = 'md', className, loading, disabled, children, ...rest }) {
  return (
    <UIButton variant={VARIANT[variant] || variant} size={SIZE[size] || size} className={cn(buttonClass(variant), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </UIButton>
  );
}

export function LinkButton({ to, variant = 'primary', size = 'md', className, children, ...rest }) {
  return (
    <UIButton asChild variant={VARIANT[variant] || variant} size={SIZE[size] || size} className={cn(buttonClass(variant), className)}>
      <Link to={to} {...rest}>
        {children}
      </Link>
    </UIButton>
  );
}

export function Spinner({ small, className }) {
  return <Loader2 role="status" aria-label="Loading" className={cn('animate-spin text-muted-foreground', small ? 'size-3.5' : 'size-5', className)} />;
}

// ---- Layout ---------------------------------------------------------------------------------

// Below the sm breakpoint a card's header action moves under the title instead of squeezing it.
export const STACK_HEADER = 'max-sm:has-data-[slot=card-action]:grid-cols-1';
export const STACK_ACTION = 'max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-auto max-sm:mt-2 max-sm:justify-self-start flex flex-wrap items-center gap-2';

export function Card({ title, subtitle, action, children, className, id, contentClassName }) {
  return (
    <UICard id={id} className={cn('min-w-0 scroll-mt-20 gap-4', className)} aria-labelledby={id && title ? `${id}-title` : undefined}>
      {(title || action || subtitle) && (
        <CardHeader className={STACK_HEADER}>
          {title && (
            <CardTitle id={id ? `${id}-title` : undefined} className="text-base font-medium">
              {title}
            </CardTitle>
          )}
          {subtitle && <CardDescription>{subtitle}</CardDescription>}
          {action && <CardAction className={STACK_ACTION}>{action}</CardAction>}
        </CardHeader>
      )}
      <CardContent className={contentClassName}>{children}</CardContent>
    </UICard>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-medium">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, children }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-medium tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}

export const Empty = EmptyState;

export function Loading({ label = 'Loading' }) {
  return (
    <div className="flex items-center gap-3 py-10 text-sm text-muted-foreground" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden="true" /> {label}
    </div>
  );
}

// ---- Status ---------------------------------------------------------------------------------

// Old tone names (ok, risk, watch, divergence, neutral) map onto StatusBadge statuses.
const TONE_TO_STATUS = { ok: 'on-track', risk: 'risk', watch: 'watch', divergence: 'divergence', neutral: 'neutral' };

export function Badge({ status, tone, label }) {
  if (status) {
    const s = statusOf(status);
    return <StatusBadge status={toStatus(status)} label={label || s.label} />;
  }
  return <StatusBadge status={TONE_TO_STATUS[tone] || 'neutral'} label={label} />;
}

const ALERT = {
  risk: { icon: AlertTriangle, cls: 'border-l-status-risk [&>svg]:text-status-risk' },
  watch: { icon: Eye, cls: 'border-l-status-watch [&>svg]:text-status-watch' },
  ok: { icon: CheckCircle2, cls: 'border-l-status-on-track [&>svg]:text-status-on-track' },
  divergence: { icon: GitCompareArrows, cls: 'border-l-status-divergence [&>svg]:text-status-divergence' },
  neutral: { icon: Info, cls: 'border-l-border [&>svg]:text-muted-foreground' },
};

// Alerts are solid; status colour appears only on the left border and the icon.
export function AlertBox({ tone = 'neutral', title, children, action, className }) {
  const a = ALERT[tone] || ALERT.neutral;
  const Icon = a.icon;
  return (
    <Alert className={cn('border-l-4 bg-card', a.cls, className)}>
      <Icon aria-hidden="true" />
      {title && <AlertTitle className="line-clamp-none">{title}</AlertTitle>}
      {(children || action) && (
        <AlertDescription className="flex flex-wrap items-start justify-between gap-3">
          {children && <div className="min-w-0 flex-1">{children}</div>}
          {action}
        </AlertDescription>
      )}
    </Alert>
  );
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <AlertBox
      tone="risk"
      title={error.message || String(error)}
      action={
        onRetry && (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}

// A thin bar for a value out of max. Neutral by default; tone only where the value carries status.
const METER_TONE = {
  risk: '[&>[data-slot=progress-indicator]]:bg-status-risk',
  watch: '[&>[data-slot=progress-indicator]]:bg-status-watch',
  ok: '[&>[data-slot=progress-indicator]]:bg-status-on-track',
  divergence: '[&>[data-slot=progress-indicator]]:bg-status-divergence',
};
export function Meter({ value, max = 100, tone = 'neutral', label, className }) {
  const pct = Math.max(0, Math.min(100, ((Number(value) || 0) / max) * 100));
  return <Progress value={pct} aria-label={label} className={cn('h-1.5 bg-secondary', METER_TONE[tone], className)} />;
}

// ---- Forms ----------------------------------------------------------------------------------

export function Field({ label, error, hint, children, className, id: givenId }) {
  const auto = useId();
  const id = givenId || auto;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  const child = typeof children === 'function' ? children({ id, invalid: Boolean(error), describedBy }) : children;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {label && <Label htmlFor={id}>{label}</Label>}
      {child}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function Input({ label, error, hint, className, id, ...rest }) {
  return (
    <Field label={label} error={error} hint={hint} className={className} id={id}>
      {({ id: fid, invalid, describedBy }) => <UIInput id={fid} aria-invalid={invalid || undefined} aria-describedby={describedBy} {...rest} />}
    </Field>
  );
}

export function Textarea({ label, error, hint, className, id, ...rest }) {
  return (
    <Field label={label} error={error} hint={hint} className={className} id={id}>
      {({ id: fid, invalid, describedBy }) => <UITextarea id={fid} aria-invalid={invalid || undefined} aria-describedby={describedBy} className="min-h-24" {...rest} />}
    </Field>
  );
}

export function Checkbox({ label, checked, onChange, disabled, id }) {
  const auto = useId();
  const fid = id || auto;
  return (
    <div className="flex items-center gap-2">
      <UICheckbox id={fid} checked={checked} disabled={disabled} onCheckedChange={(v) => onChange?.({ target: { type: 'checkbox', checked: v === true } })} />
      <Label htmlFor={fid} className="font-normal">
        {label}
      </Label>
    </div>
  );
}

// Radix Select cannot hold an empty value, so "" is carried as a sentinel.
const NONE = '__none__';
function optionsFrom(children) {
  const out = [];
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    if (c.type === 'optgroup') out.push({ group: c.props.label, items: optionsFrom(c.props.children) });
    else if (c.type === 'option') out.push({ value: String(c.props.value ?? ''), label: c.props.children });
  });
  return out;
}

/**
 * Select with the familiar <option> children API, rendered with shadcn Select.
 * onChange receives { target: { value } } so callers can treat it like a native select.
 */
export function Select({ label, error, hint, className, children, value, onChange, disabled, placeholder, id, 'aria-label': ariaLabel, triggerClassName }) {
  const opts = optionsFrom(children);
  const toRadix = (v) => (v === '' || v == null ? NONE : String(v));
  const fromRadix = (v) => (v === NONE ? '' : v);
  const renderItem = (o) => (
    <SelectItem key={o.value || NONE} value={toRadix(o.value)}>
      {o.label}
    </SelectItem>
  );
  return (
    <Field label={label} error={error} hint={hint} className={className} id={id}>
      {({ id: fid, invalid, describedBy }) => (
        <UISelect value={toRadix(value)} onValueChange={(v) => onChange?.({ target: { value: fromRadix(v) } })} disabled={disabled}>
          <SelectTrigger id={fid} aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-label={label ? undefined : ariaLabel} className={cn('w-full', triggerClassName)}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent className="glass-host">
            <GlassBackdrop borderRadius={6} frost={0.82} refraction={false} />
            {opts.map((o) =>
              o.group ? (
                <SelectGroup key={o.group}>
                  <SelectLabel>{o.group}</SelectLabel>
                  {o.items.map(renderItem)}
                </SelectGroup>
              ) : (
                renderItem(o)
              ),
            )}
          </SelectContent>
        </UISelect>
      )}
    </Field>
  );
}

// Tab bar only: the caller renders the panel for `value`.
export function Tabs({ tabs, value, onChange, className, label }) {
  return (
    <UITabs value={value} onValueChange={onChange} className={cn('mb-5', className)}>
      <TabsList aria-label={label} className="h-auto max-w-full flex-wrap justify-start">
        {tabs.map((t) => (
          <TabsTrigger key={t.value} value={t.value}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </UITabs>
  );
}

// ---- Overlays -------------------------------------------------------------------------------

export function Modal({ open, title, description, onClose, children, footer, size = 'md' }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent className={cn('glass-host max-h-[90vh] overflow-y-auto', size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <GlassBackdrop borderRadius={8} frost={0.82} refraction={false} />
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={description ? undefined : 'sr-only'}>{description || title}</DialogDescription>
        </DialogHeader>
        {children}
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmModal({ open, title, children, confirmLabel = 'Confirm', onConfirm, onClose, busy, destructive = true, canConfirm }) {
  return <ConfirmDialog open={open} onClose={onClose} title={title} description={children} confirmLabel={confirmLabel} onConfirm={onConfirm} busy={busy} destructive={destructive} canConfirm={canConfirm} />;
}

// ---- Toasts (sonner) ------------------------------------------------------------------------

// Each toast is drawn on the react-bits GlassSurface. Tone shows as an icon, never colour alone.
const TOAST_ICON = { risk: AlertTriangle, ok: CheckCircle2, neutral: Info };

function GlassToast({ id, message, tone, action }) {
  const Icon = TOAST_ICON[tone] || Info;
  return (
    <div className="glass-host glass-toast relative flex w-[356px] max-w-[calc(100vw-2rem)] items-center gap-3 rounded-md border border-[var(--glass-border)] p-4 text-sm text-popover-foreground">
      <GlassBackdrop borderRadius={8} frost={0.82} refraction={false} />
      <Icon className={cn('size-4 shrink-0', tone === 'risk' && 'text-status-risk', tone === 'ok' && 'text-status-on-track')} aria-hidden="true" />
      <p className="min-w-0 flex-1">{message}</p>
      {action && (
        <UIButton
          size="sm"
          onClick={() => {
            action.onClick?.();
            sonner.dismiss(id);
          }}
        >
          {action.label}
        </UIButton>
      )}
    </div>
  );
}

export function toast(message, { tone = 'neutral', action } = {}) {
  return sonner.custom((id) => <GlassToast id={id} message={message} tone={tone} action={action} />, {
    duration: action ? 8000 : 4000,
  });
}
export const useToast = () => toast;
