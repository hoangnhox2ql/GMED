import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { REFERENCE_STALE_TIME } from '@/config/query';
import { ListWorkstations } from '@/modules/device-management/api/WorkstationApi';

/**
 * Shared reference-options hook for workstations (form dropdowns).
 *
 * Returns the RAW list response (`{ data: WorkstationData[], ... }`); callers
 * map it to `{ label, value }` themselves, preserving each consumer's contract.
 *
 * Fetches with NO pagination args → the full set, the same call the device
 * forms already make today. Cached for REFERENCE_STALE_TIME so device forms /
 * pipeline / test-device form share a single fetch.
 *
 * NOTE: this is the OPTIONS query (`queryKeys.workstations.options`). The
 * workstation management page keeps its own paginated LIST query
 * (`queryKeys.workstations.list`). Both are invalidated together by the entity
 * head `queryKeys.workstations.all` after any workstation mutation.
 */
export const useWorkstationOptions = () =>
    useQuery({
        queryKey: queryKeys.workstations.options,
        queryFn: () => ListWorkstations(),
        staleTime: REFERENCE_STALE_TIME,
    });
