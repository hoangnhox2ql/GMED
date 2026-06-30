import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { REFERENCE_STALE_TIME } from '@/config/query';
import { ListSampleTypes } from '@/app/api/sample_type/SampleTypeApi';

/**
 * Shared reference-options hook for sample types (dropdowns).
 *
 * Returns the RAW list response (`{ data: SampleType[], ... }`); each caller
 * keeps its own `.map(...)` into whatever `{ label, value }` shape it needs, so
 * every existing consumer's contract is preserved.
 *
 * Fetches with NO pagination args → the backend returns the full set (the same
 * call the working device/test-service form dropdowns already make). This
 * intentionally replaces the old `ListSampleTypes(1, 1000)` in
 * useDeviceManagement, which the backend rejected (MAX_PAGE_LIMIT = 100 → 400)
 * and left that filter dropdown empty.
 *
 * Cached for REFERENCE_STALE_TIME so the many dropdowns that need sample types
 * share one fetch instead of each re-hitting the backend on mount. Invalidated
 * transitively by `queryKeys.sampleTypes.all` (prefix of `.options`) whenever a
 * sample type is created/updated/deleted.
 */
export const useSampleTypeOptions = () =>
    useQuery({
        queryKey: queryKeys.sampleTypes.options,
        queryFn: () => ListSampleTypes(),
        staleTime: REFERENCE_STALE_TIME,
    });
