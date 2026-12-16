import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { STACK_ACTION, STACK_HEADER } from './kit';

// A section: header, primary metric first, then the body (chart or table), then its Lyra card.
export function SectionCard({ id, title, description, action, metric, children, lyra, className }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={cn('flex min-w-0 scroll-mt-20 flex-col gap-3', className)}>
      <Card className="gap-4">
        <CardHeader className={STACK_HEADER}>
          <CardTitle id={id ? `${id}-title` : undefined} className="text-base">
            {title}
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
          {action && <CardAction className={STACK_ACTION}>{action}</CardAction>}
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {metric && <div>{metric}</div>}
          {children}
        </CardContent>
      </Card>
      {lyra}
    </section>
  );
}
