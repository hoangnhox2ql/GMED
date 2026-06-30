/**
 * In-memory access-token store.
 *
 * The access token is held in a module-level variable instead of localStorage,
 * so it is never persisted to disk and cannot be read out of storage by an XSS
 * payload after the tab is closed (and is gone on a hard reload — see the
 * AuthRehydrateGate, which silently re-obtains it from the httpOnly refresh
 * cookie). The long-lived refresh token already lives only in an httpOnly,
 * SameSite=Strict cookie.
 *
 * This is the single source of truth for the access token: the axios
 * interceptor, login, logout, the rehydrate gate, and configUtils.getAccessToken
 * all read/write it through here.
 */
let accessToken: string | null = null;

export const getAccessToken = (): string | null => accessToken;

export const setAccessToken = (token: string | null): void => {
    accessToken = token;
};

export const clearAccessToken = (): void => {
    accessToken = null;
};

/**
 * Single-flight access-token refresh.
 *
 * Both the AuthRehydrateGate (on a hard reload, when memory has no token) and
 * the axios 401 interceptor need to re-obtain the access token from the httpOnly
 * refresh cookie via `POST /api/auth/refresh`. The backend rotates the refresh
 * token on every use (one-time-use), so two refreshes racing on the SAME cookie
 * make the second fail: the first rotates+revokes it, the second sends the now-
 * revoked token and gets 403 "Refresh token has been revoked". This really
 * happens — React StrictMode (dev) double-invokes the gate's effect, and the
 * gate + interceptor can fire together.
 *
 * This dedupes them: while a refresh is in flight, every caller awaits the SAME
 * promise, so the backend performs exactly ONE rotation. Resolves to the new
 * access token (already written to the in-memory store), or null if the session
 * could not be refreshed.
 */
let inflightRefresh: Promise<string | null> | null = null;

export const refreshAccessToken = (): Promise<string | null> => {
    if (inflightRefresh) return inflightRefresh;

    inflightRefresh = (async () => {
        // Bound the request so a hung network call cannot wedge the single-flight.
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
            const res = await fetch('/api/auth/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal
            });
            if (!res.ok) return null;
            const { accessToken: token } = await res.json();
            if (!token) return null;
            setAccessToken(token);
            return token as string;
        } catch {
            return null;
        } finally {
            clearTimeout(timeout);
            inflightRefresh = null;
        }
    })();

    return inflightRefresh;
};
