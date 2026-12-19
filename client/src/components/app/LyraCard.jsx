import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowRight, ChevronDown, ChevronUp, CircleDashed, CloudOff, Loader2, Lock, Sparkles } from 'lucide-react';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useLyraSuggestion } from '@/lib/api/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';

export const LYRA_STATES = ['loading', 'ready', 'offline', 'missing-data', 'locked'];

// Derives the card state from the API response. "loading" keeps the previous text visible.
export function lyraStateOf(query) {
  const card = query.data?.suggestion;
  if (!card) return 'loading';
  if (card.status === 'regenerating' || (query.isFetching && !query.isPending)) return 'loading';
  if (card.data_missing) return 'missing-data';
  if (card.generated_offline) return 'offline';
  return 'ready';
}

/**
 * "Lyra's suggestion". Presentational: pass `state` and `card` directly.
 * States: loading (previous text stays, spinner and "Updating"), ready ("Updated at"),
 * offline ("Generated offline"), missing-data (what is missing and a link to the form),
 * locked (chat surfaces only; suggestion cards keep working during a chat lock).
 */
export function LyraCardView({ state, card, error, restoreLabel, defaultExpanded = true, className, title = "Lyra's suggestion" }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const text = card?.text;
  const at = card?.generated_at ? new Date(card.generated_at) : null;

  return (
    <Card className={cn('w-full gap-3 self-start py-4', className)} aria-label={title} data-lyra-state={state}>
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {title}
        </CardTitle>
        {state !== 'locked' && (
          <CardDescription className="min-h-4 text-xs">
            {state === 'loading' && text && (
              <span className="flex items-center gap-1.5" role="status">
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Updating
              </span>
            )}
            {state === 'offline' && (
              <span className="flex items-center gap-1.5" title="Written from your numbers with built-in guidance while the language model was unavailable.">
                <CloudOff className="size-3.5" aria-hidden="true" /> Generated offline
              </span>
            )}
            {state === 'missing-data' && (
              <span className="flex items-center gap-1.5">
                <CircleDashed className="size-3.5" aria-hidden="true" /> Data missing
              </span>
            )}
            {state === 'ready' && at && <span className="tabular-nums">Updated at {format(at, 'HH:mm')}</span>}
          </CardDescription>
        )}
        <CardAction>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
            aria-label={expanded ? `Collapse ${title}` : `Expand ${title}`}
          >
            {expanded ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </Button>
        </CardAction>
      </CardHeader>
      {expanded && (
        <CardContent className="px-4 text-sm">
          {state === 'locked' ? (
            <p className="flex items-start gap-2 text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Chat is paused{restoreLabel ? ` until ${restoreLabel}` : ''}. Suggestions and weekly summaries keep working.</span>
            </p>
          ) : error && !text ? (
            <p className="text-muted-foreground">Suggestions are unavailable right now. Your data is safe; try again shortly.</p>
          ) : !text ? (
            <div className="flex flex-col gap-2" role="status" aria-label="Reading your latest numbers">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-11/12" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          ) : (
            <>
              <p className={cn('leading-relaxed whitespace-pre-line', state === 'loading' && 'text-muted-foreground')}>{text}</p>
              {card?.next_step?.path && (
                <Link
                  to={card.next_step.path}
                  className="mt-3 inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline focus-visible:underline"
                >
                  {card.next_step.label} <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              )}
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
}

// Connected card: subscribes to the section's suggestion query.
export function LyraCard({ section, className, title }) {
  const { me } = useAuth();
  const q = useLyraSuggestion(section);
  return (
    <LyraCardView
      state={lyraStateOf(q)}
      card={q.data?.suggestion}
      error={q.error}
      className={className}
      title={title}
      defaultExpanded={me?.student?.lyra_cards_expanded ?? true}
    />
  );
}

export default LyraCard;
