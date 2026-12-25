import { createQueries } from '@shared/api/queries';
import { api } from './client';

export { ACADEMIC_SECTIONS, CAREER_SECTIONS, RECORD_SECTIONS, keyOf, lyraKey } from '@shared/api/queries';
export const { queryClient, useApiQuery, useLyraSuggestion, scheduleLyraRefresh, useApiMutation, useApi, useDataChanged } = createQueries(api);
