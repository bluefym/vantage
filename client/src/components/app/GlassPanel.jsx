import { cn } from '@/lib/utils';

// Applies the glass recipe (see index.css). For the header and modal content only; never data cards.
export function GlassPanel({ as: Tag = 'div', className, flat = false, ...props }) {
  return <Tag className={cn('glass', flat && 'glass-flat', className)} {...props} />;
}
