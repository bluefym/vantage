import { cn } from '@/lib/utils';

// Title, body and at most one action. Used for "Choose a career to begin", "No changes", "Data missing".
export function EmptyState({ title, children, body, action, className }) {
  const text = body ?? children;
  return (
    <div className={cn('rounded-md border border-dashed px-5 py-8 text-center', className)}>
      <p className="font-medium">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
