import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { REFERENCE_STALE_TIME } from '@/config/query';
import { api } from '@/modules/admin/api/api';

/**
 * Shared reference-options hook for active test catalogues (filter / form
 * dropdowns, e.g. the test-service-management list filter).
 *
 * Returns the RAW list response (`{ data: TestCatalogue[], ... }`); callers map
 * it to their own `{ label, value }` shape (and filter to active themselves if
 * they need to), so each consumer's contract is preserved.
 *
 * Fetches the full catalogue set with NO params — the same call the
 * test-service-management filter makes today (so the filter still lists every
 * catalogue, active or not). Cached for REFERENCE_STALE_TIME so the dropdown
 * isn't re-fetched on every list mount. Invalidated transitively by
 * `queryKeys.testCatalogues.all` (prefix of `.options`) whenever a catalogue
 * changes.
 */
export const useTestCatalogueOptions = () =>
    useQuery({
        queryKey: queryKeys.testCatalogues.options,
        queryFn: async () => {
            const response = await api.get('/test-catalogues');
            return response.data;
        },
        staleTime: REFERENCE_STALE_TIME,
    });
