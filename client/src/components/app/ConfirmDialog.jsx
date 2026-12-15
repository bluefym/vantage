import { Loader2 } from 'lucide-react';
import { GlassBackdrop } from './GlassBackdrop';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

// Destructive confirmations. The confirm button stays disabled until `canConfirm` is true,
// which is how typed confirmations (delete account) gate the action.
export function ConfirmDialog({ open, onOpenChange, onClose, title, description, children, confirmLabel = 'Confirm', onConfirm, busy, destructive = true, canConfirm = true }) {
  const setOpen = (o) => {
    onOpenChange?.(o);
    if (!o) onClose?.();
  };
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent className="glass-host">
        <GlassBackdrop borderRadius={8} frost={0.82} refraction={false} />
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {children && <div className="text-sm text-muted-foreground">{children}</div>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            className={destructive ? 'text-white dark:bg-destructive dark:text-[#0a0a0a] dark:hover:bg-destructive/90' : undefined}
            disabled={busy || !canConfirm}
            aria-busy={busy || undefined}
            onClick={onConfirm}
          >
            {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
