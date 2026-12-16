import HoldButton from './HoldButton';
import { toast } from './kit';
import { cn } from '@/lib/utils';

// Press-and-hold in place of a confirmation pop-up. A quick tap explains what to do instead of acting.
// tone "danger" keeps destructive actions solid risk red; "neutral" is for actions that lose nothing.
export function HoldConfirm({ children, doneLabel = 'Done', onHold, tone = 'danger', size = 'sm', icon = false, disabled, busy, holdTime = 1500, hint, className }) {
  return (
    <span className={cn('hold-confirm inline-flex', `hold-confirm--${tone}`, icon && 'hold-confirm--icon', className)}>
      <HoldButton
        size={size}
        radius={6}
        holdTime={holdTime}
        glow={false}
        wave
        waveAmplitude={4}
        backgroundColor="var(--hold-bg)"
        fillColor="var(--hold-fill)"
        textColor="var(--hold-text)"
        fillTextColor="var(--hold-fill-text)"
        doneLabel={doneLabel}
        resetAfter={1500}
        disabled={disabled || busy}
        onHold={onHold}
        onTap={() => toast(hint || 'Press and hold to confirm.', { tone: 'neutral' })}
      >
        {children}
      </HoldButton>
    </span>
  );
}
