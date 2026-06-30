import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { REFERENCE_STALE_TIME } from '@/config/query';
import { GetTestIndexList } from '@/app/api/TestIndexApi';

/**
 * Shared reference-options hook for the test-index dropdown (device
 * index-config "add test index" selector).
 *
 * Returns the RAW list response (`{ data: TestIndex[], ... }`); callers map it
 * to `{ label, value }` themselves.
 *
 * Requests limit = 100 (the backend MAX_PAGE_LIMIT). This replaces the old
 * `GetTestIndexList(1, 1000)`, which the backend rejected (limit > 100 → 400;
 * GetTestIndexList swallowed it and returned null), leaving the dropdown empty.
 * With 100 the dropdown populates again.
 *
 * LIMITATION: only the first 100 test indices are returned. If a deployment has
 * more than 100 indices, this dropdown should become a searchable server-side
 * picker (see TestIndexDatatable) — tracked as a follow-up enhancement.
 *
 * Cached for REFERENCE_STALE_TIME; invalidated transitively by
 * `queryKeys.testIndices.all` (prefix of `.options`) on any test-index change.
 */
export const useTestIndexOptions = () =>
    useQuery({
        queryKey: queryKeys.testIndices.options,
        queryFn: () => GetTestIndexList(1, 100),
        staleTime: REFERENCE_STALE_TIME,
    });
