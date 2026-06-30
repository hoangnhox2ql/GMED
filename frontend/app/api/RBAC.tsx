import { Permissions } from '@/enums/permissions.enums';
import { getUserData } from '@/modules/config/utils/configUtils';

/**
 * Permission codes for the current user — for **UX gating only** (showing or
 * hiding controls/menu items).
 *
 * Reads the SINGLE canonical client source: the cached `user` object that the
 * UserContext + `withPermissions` HOC also read (set at login via `setUser`).
 * Previously this read separate, user-mutable cookies (`grant_all` /
 * `permissions`), which could diverge from the context and let screens disagree
 * about a user's permissions. Routing every client check through one source
 * removes that divergence.
 *
 * This is NOT a security boundary: a user who edits client state can change what
 * the UI shows, but not what the API allows — the backend authorizes every
 * sensitive request server-side (verified access-token JWT + fresh DB/role
 * check). Never gate anything security-critical on this value alone.
 */
const RBAC = (): string[] => {
    const user = getUserData();
    if (!user) return [];
    if (user.grant_all === true) {
        return Object.values(Permissions);
    }
    return Array.isArray(user.permissions) ? (user.permissions as string[]) : [];
};

export default RBAC;
