// TanStack Query hooks. Every piece of server data goes through here: no fetching in effects.
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => count < 1 && !(err?.status >= 400 && err?.status < 500),
    },
  },
});

// Query keys mirror the API path, so invalidating a prefix refreshes everything beneath it.
export const keyOf = (path) => ['api', ...String(path).split('?')[0].split('/').filter(Boolean), String(path).split('?')[1] || ''];

export function useApiQuery(path, options = {}) {
  return useQuery({
    queryKey: keyOf(path || 'none'),
    queryFn: () => api.get(path),
    enabled: Boolean(path) && options.enabled !== false,
    placeholderData: (prev) => prev,
    ...options,
  });
}

// Lyra cards: one query per section. A card that is regenerating is polled until it settles.
export const lyraKey = (section) => ['lyra', 'suggestion', section];

export function useLyraSuggestion(section, { enabled = true } = {}) {
  return useQuery({
    queryKey: lyraKey(section),
    queryFn: () => api.get(`/lyra/suggestion?section=${section}`),
    enabled,
    placeholderData: (prev) => prev,
    refetchInterval: (q) => (q.state.data?.suggestion?.status === 'regenerating' && q.state.dataUpdateCount < 8 ? 3000 : false),
  });
}

// Rapid edits trigger one regeneration: sections queue up and refresh together ~2 s after the last change.
const LYRA_DEBOUNCE_MS = 2000;
const pendingSections = new Set();
let lyraTimer = null;

export function scheduleLyraRefresh(client, sections) {
  sections.forEach((s) => pendingSections.add(s));
  clearTimeout(lyraTimer);
  lyraTimer = setTimeout(() => {
    const list = [...pendingSections];
    pendingSections.clear();
    list.forEach((s) => client.invalidateQueries({ queryKey: lyraKey(s) }));
  }, LYRA_DEBOUNCE_MS);
}

// Which Lyra sections a data change touches.
export const RECORD_SECTIONS = {
  attendance: ['attendance'],
  internal_mark: ['internal_marks'],
  assignment: ['assignments'],
  lab: ['lab_performance'],
  semester_result: ['semester_results'],
  engagement: [],
};
export const ACADEMIC_SECTIONS = ['attendance', 'internal_marks', 'assignments', 'lab_performance', 'semester_results'];
export const CAREER_SECTIONS = ['career_readiness', 'skill_gap', 'assessments'];

/**
 * A mutation that refreshes what it changed.
 * invalidate: API path prefixes to refetch, e.g. ['/academic', '/dashboard'].
 * lyra: Lyra sections to regenerate (debounced), or a function of the mutation variables.
 */
export function useApiMutation(fn, { invalidate = [], lyra = [], onSuccess, ...rest } = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    ...rest,
    onSuccess: async (data, vars, ctx) => {
      await Promise.all(invalidate.map((p) => client.invalidateQueries({ queryKey: keyOf(p).slice(0, -1) })));
      const sections = typeof lyra === 'function' ? lyra(vars, data) : lyra;
      if (sections?.length) scheduleLyraRefresh(client, sections);
      return onSuccess?.(data, vars, ctx);
    },
  });
}

// Page-level convenience over useApiQuery: { data, error, loading, reload, setData }.
export function useApi(path, { skip = false, ...options } = {}) {
  const client = useQueryClient();
  const q = useApiQuery(skip ? null : path, options);
  return {
    data: q.data ?? null,
    error: q.error,
    loading: q.isFetching,
    reload: () => q.refetch(),
    setData: (fn) => client.setQueryData(keyOf(path), (d) => (typeof fn === 'function' ? fn(d) : fn)),
  };
}

// After a direct api call changes data: refetch those paths and queue the Lyra sections.
export function useDataChanged() {
  const client = useQueryClient();
  return (paths = [], sections = []) => {
    paths.forEach((p) => client.invalidateQueries({ queryKey: keyOf(p).slice(0, -1) }));
    if (sections.length) scheduleLyraRefresh(client, sections);
  };
}
