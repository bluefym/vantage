import { PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { GlassBackdrop } from './GlassBackdrop';

// PopoverContent drawn on the react-bits GlassSurface. Use this instead of PopoverContent in app code.
export function GlassPopoverContent({ className, children, ...props }) {
  return (
    <PopoverContent className={cn('glass-host', className)} {...props}>
      <GlassBackdrop borderRadius={6} frost={0.82} refraction={false} />
      {children}
    </PopoverContent>
  );
}
