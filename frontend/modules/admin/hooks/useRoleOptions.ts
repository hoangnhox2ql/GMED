import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { REFERENCE_STALE_TIME } from '@/config/query';
import RoleService from '@/modules/admin/service/RoleService';

const roleService = new RoleService();

/**
 * Shared reference-options hook for roles (e.g. the users-page role filter).
 *
 * Returns the RAW list response (`{ data: Role[], ... }`); callers map/filter it
 * themselves (the users page keeps only active roles and maps to its own
 * `{ label, value }` shape), so every consumer's contract is preserved.
 *
 * Fetches with NO pagination args → the full role set, the same call the page
 * makes today. Cached for REFERENCE_STALE_TIME so the dropdown isn't re-fetched
 * on every list pagination/search. Invalidated transitively by
 * `queryKeys.roles.all` (prefix of `.options`) whenever a role changes.
 */
export const useRoleOptions = () =>
    useQuery({
        queryKey: queryKeys.roles.options,
        queryFn: () => roleService.getRoles(),
        staleTime: REFERENCE_STALE_TIME,
    });
