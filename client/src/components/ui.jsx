import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { statusOf } from '../lib/format';
import { Link } from '../lib/router';

const cx = (...c) => c.filter(Boolean).join(' ');

// ---- Buttons ------------------------------------------------------------------------------

const BTN_BASE = 'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';
const BTN_SIZES = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm' };
const BTN_VARIANTS = {
  primary: 'bg-[var(--primary-bg)] text-[var(--primary-fg)] hover:opacity-90',
  secondary: 'glass text-fg hover:bg-surface-2',
  ghost: 'text-fg hover:bg-surface-2',
  quiet: 'text-muted hover:text-fg underline-offset-4 hover:underline px-0 h-auto',
};
const btnCls = (variant, size, className) => cx(BTN_BASE, BTN_SIZES[size], BTN_VARIANTS[variant], className);

export function LinkButton({ to, variant = 'primary', size = 'md', className, children }) {
  return (
    <Link to={to} className={btnCls(variant, size, className)}>
      {children}
    </Link>
  );
}

export function Button({ variant = 'primary', size = 'md', className, loading, disabled, children, ...rest }) {
  return (
    <button className={btnCls(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <Spinner small />}
      {children}
    </button>
  );
}

export function Spinner({ small }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cx('inline-block animate-spin rounded-full border-2 border-current border-t-transparent opacity-70', small ? 'h-3.5 w-3.5' : 'h-5 w-5')}
    />
  );
}

// ---- Layout -------------------------------------------------------------------------------

export function Card({ title, action, children, className, id, subtitle }) {
  return (
    <section id={id} className={cx('rounded-lg border border-line bg-surface p-5 scroll-mt-20', className)}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="text-base">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, children }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted">{label}</p>
      <p className="num mt-1 text-2xl font-medium">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="rounded-md border border-dashed border-line px-5 py-8 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Loading({ label = 'Loading' }) {
  return (
    <div className="flex items-center gap-3 py-10 text-sm text-muted">
      <Spinner /> {label}
    </div>
  );
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line border-l-4 border-l-risk bg-surface px-4 py-3 text-sm">
      <span>{error.message || String(error)}</span>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

// ---- Status -------------------------------------------------------------------------------

const TONE_TEXT = { risk: 'text-risk', watch: 'text-watch', ok: 'text-ok', divergence: 'text-divergence', neutral: 'text-muted' };
const TONE_BORDER = { risk: 'border-l-risk', watch: 'border-l-watch', ok: 'border-l-ok', divergence: 'border-l-divergence', neutral: 'border-l-line' };
const TONE_ICON = { risk: '!', watch: '◐', ok: '✓', divergence: '⇄', neutral: '–' };

export function Badge({ status, tone, label }) {
  const s = status ? statusOf(status) : { label, tone: tone || 'neutral' };
  const t = tone || s.tone;
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium', TONE_TEXT[t])}>
      <span aria-hidden="true">{TONE_ICON[t]}</span>
      {label || s.label}
    </span>
  );
}

export function AlertBox({ tone = 'neutral', title, children, action }) {
  return (
    <div className={cx('rounded-md border border-line border-l-4 bg-surface px-4 py-3', TONE_BORDER[tone])}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {title && (
            <p className="flex items-center gap-2 text-sm font-medium">
              <span aria-hidden="true" className={TONE_TEXT[tone]}>
                {TONE_ICON[tone]}
              </span>
              {title}
            </p>
          )}
          {children && <div className="mt-1 text-sm text-muted">{children}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}

export function Meter({ value, max = 100, tone = 'neutral', label }) {
  const w = Math.max(0, Math.min(100, ((Number(value) || 0) / max) * 100));
  const bg = { risk: 'bg-risk', watch: 'bg-watch', ok: 'bg-ok', divergence: 'bg-divergence', neutral: 'bg-[var(--chart-1)]' }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Number(value) || 0} aria-label={label}>
      <div className={cx('h-full rounded-full', bg)} style={{ width: `${w}%` }} />
    </div>
  );
}

// ---- Forms --------------------------------------------------------------------------------

export function Field({ label, error, hint, children, className }) {
  const id = useId();
  const child = typeof children === 'function' ? children({ id, invalid: Boolean(error), describedBy: error ? `${id}-err` : hint ? `${id}-hint` : undefined }) : children;
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
      )}
      {child}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="text-xs text-risk">
          {error}
        </p>
      )}
    </div>
  );
}

const inputCls = 'h-10 w-full rounded-md border border-line bg-surface px-3 text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[var(--focus)] aria-[invalid=true]:border-risk';

export function Input({ label, error, hint, className, ...rest }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {({ id, invalid, describedBy }) => <input id={id} aria-invalid={invalid} aria-describedby={describedBy} className={inputCls} {...rest} />}
    </Field>
  );
}

export function Select({ label, error, hint, className, children, ...rest }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {({ id, invalid, describedBy }) => (
        <select id={id} aria-invalid={invalid} aria-describedby={describedBy} className={inputCls} {...rest}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function Textarea({ label, error, hint, className, ...rest }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {({ id, invalid, describedBy }) => (
        <textarea id={id} aria-invalid={invalid} aria-describedby={describedBy} className={cx(inputCls, 'h-auto min-h-24 py-2')} {...rest} />
      )}
    </Field>
  );
}

export function Checkbox({ label, ...rest }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-[var(--fg)]" {...rest} />
      {label}
    </label>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="mb-5 flex flex-wrap gap-1 border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx('-mb-px border-b-2 px-3 py-2 text-sm', value === t.value ? 'border-fg font-medium' : 'border-transparent text-muted hover:text-fg')}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ---- Modal --------------------------------------------------------------------------------

export function Modal({ open, title, onClose, children, footer, size = 'md' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    const el = ref.current;
    el?.querySelector('input,select,textarea,button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cx('glass glass-shadow max-h-[90vh] w-full overflow-y-auto rounded-lg p-6', size === 'lg' ? 'max-w-2xl' : 'max-w-md')}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg">{title}</h2>
          <button onClick={onClose} className="rounded p-1 text-muted hover:text-fg" aria-label="Close">
            ✕
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, children, confirmLabel = 'Confirm', onConfirm, onClose, busy }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-muted">{children}</div>
    </Modal>
  );
}

// ---- Toasts -------------------------------------------------------------------------------

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, { tone = 'neutral', action } = {}) => {
    const id = Math.random().toString(36).slice(2);
    setItems((xs) => [...xs, { id, message, tone, action }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), action ? 8000 : 4000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('glass glass-shadow pointer-events-auto flex items-center justify-between gap-3 rounded-md border-l-4 px-4 py-3 text-sm', TONE_BORDER[t.tone])}>
            <span>{t.message}</span>
            {t.action && (
              <button
                className="font-medium underline-offset-4 hover:underline"
                onClick={() => {
                  t.action.onClick();
                  setItems((xs) => xs.filter((x) => x.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

// ---- Menu (popover) -----------------------------------------------------------------------

export function Menu({ label, children, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="glass flex h-9 items-center gap-2 rounded-md px-3 text-sm">
        {label}
      </button>
      {open && (
        <div role="menu" onClick={() => setOpen(false)} className={cx('glass glass-shadow absolute z-40 mt-2 min-w-48 rounded-md p-1', align === 'right' ? 'right-0' : 'left-0')}>
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ children, onClick }) {
  return (
    <button role="menuitem" onClick={onClick} className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-surface-2">
      {children}
    </button>
  );
}

export { cx };
