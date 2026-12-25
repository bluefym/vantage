// Derives the card state from the API response. "loading" keeps the previous text visible.
export function lyraStateOf(query) {
  const card = query.data?.suggestion;
  if (!card) return 'loading';
  if (card.status === 'regenerating' || (query.isFetching && !query.isPending)) return 'loading';
  if (card.data_missing) return 'missing-data';
  if (card.generated_offline) return 'offline';
  return 'ready';
}
