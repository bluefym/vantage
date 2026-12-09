import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

// Small helpers over React Router used by the pages.
export function useRouter() {
  const loc = useLocation();
  const nav = useNavigate();
  const navigate = useCallback((to, opts) => nav(to, opts), [nav]);
  return { path: loc.pathname, search: loc.search, hash: loc.hash, navigate };
}

// Query string as a plain object: ?skill=3&history=1 -> { skill: '3', history: '1' }.
export function useSearch() {
  const [params] = useSearchParams();
  return useMemo(() => Object.fromEntries(params), [params]);
}
