import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { REFERENCE_STALE_TIME } from '@/config/query';
import { GetTestLists } from '@/app/api/TestListApi';

/**
 * Shared reference-options hook for test lists (e.g. the test-service form's
 * "loại xét nghiệm" dropdown).
 *
 * Returns the RAW list response (`{ data: TestList[], ... }`); callers map it to
 * their own `{ label, value }` shape, so each consumer's contract is preserved.
 *
 * Requests `(1, 100)` — the same call the form makes today (100 is the backend
 * MAX_PAGE_LIMIT). Cached for REFERENCE_STALE_TIME so the dropdown isn't
 * re-fetched on every form mount. Invalidated transitively by
 * `queryKeys.testLists.all` (prefix of `.options`) whenever a test list changes.
 */
export const useTestListsOptions = () =>
    useQuery({
        queryKey: queryKeys.testLists.options,
        queryFn: () => GetTestLists(1, 100),
        staleTime: REFERENCE_STALE_TIME,
    });
