import axios from 'axios';
import { env } from '@/config/env.config';
import { getAccessToken, clearAccessToken, refreshAccessToken } from './tokenStore';
import { getApiErrorMessage } from './apiError';
import { showError } from './globalToast';

// Per-request opt-out: pass `{ skipErrorToast: true }` to a call when the site
// surfaces the error its own way (inline <Message>, custom dialog, silent).
declare module 'axios' {
    export interface AxiosRequestConfig {
        skipErrorToast?: boolean;
    }
}

let isRefreshing = false;
let failedQueue: any[] = [];

/**
 * Only requests bound for the LIS backend may carry the LIS access token.
 * Relative URLs resolve against the LIS baseURL; absolute URLs to any other
 * origin (e.g. an external HIS endpoint queried through this same instance)
 * must NEVER receive our token.
 */
const targetsLisBackend = (url?: string): boolean => {
    if (!url) return true; // empty/relative → resolved against baseURL (LIS)
    if (!/^https?:\/\//i.test(url)) return true; // relative → LIS backend
    try {
        const backendOrigin = new URL(env.apiBaseUrl, window.location.origin).origin;
        return new URL(url).origin === backendOrigin;
    } catch {
        return false; // unparseable absolute URL → do not attach (safe default)
    }
};

const processQueue = (error: any, token: string | null = null) => {
    failedQueue.forEach((prom) => {
        if (token) {
            prom.resolve(token);
        } else {
            prom.reject(error);
        }
    });
    failedQueue = [];
};

export const api = axios.create({
    baseURL: env.apiBaseUrl,
    headers: {
        'Content-Type': 'application/json'
    }
});

api.interceptors.request.use(
    (request) => {
        // Kiểm tra nếu là FormData thì không set Content-Type
        if (request.data instanceof FormData) {
            delete request.headers['Content-Type'];
        }
        if (typeof window !== 'undefined') {
            const accessToken = getAccessToken();
            if (accessToken && !request.url?.includes('/auth/login') && targetsLisBackend(request.url)) {
                request.headers['Authorization'] = `Bearer ${accessToken}`;
            }
        }
        return request;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => {
        return response;
    },
    async (error) => {
        const { config, response } = error;

        const status = response?.status;

        if (!config) return Promise.reject(error);

        if (status === 401 && !config._retry && !config.url?.includes('/auth/login')) {
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                })
                    .then((token) => {
                        config.headers['Authorization'] = `Bearer ${token}`;
                        return api(config);
                    })
                    .catch((err) => Promise.reject(err));
            }
            config._retry = true; // Thêm biến _retry vào config để tránh loop
            isRefreshing = true;

            try {
                // Refresh entirely server-side via the shared single-flight helper:
                // the /api/auth/refresh route reads the httpOnly refresh cookie,
                // rotates it, and returns only the access token (never exposed to
                // client JS). Single-flight means concurrent 401s here AND the
                // AuthRehydrateGate share ONE refresh, so the one-time-use refresh
                // token is rotated once — no self-inflicted 403. It also bounds the
                // request internally, so isRefreshing can't wedge true.
                const accessToken = await refreshAccessToken();

                if (!accessToken) {
                    throw new Error('Token refresh failed');
                }

                // Do NOT set api.defaults.headers Authorization — a global default
                // header would attach the token to EVERY request, including
                // external (HIS) calls. The request interceptor attaches it per
                // request, guarded to LIS-backend origins only.
                config.headers['Authorization'] = `Bearer ${accessToken}`;

                processQueue(null, accessToken);

                return api(config); // Thử lại request với accessToken mới
            } catch (refreshError) {
                processQueue(refreshError, null);
                clearAccessToken();
                await fetch('/api/auth', {
                    method: 'DELETE',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    credentials: 'include'
                });
                window.location.href = '/auth/login';
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        // Single source of API-error display: auto-toast the backend message for
        // any FINAL error reaching here (the 401-refresh flow above handles auth).
        // Call sites no longer toast API errors themselves. Skipped for:
        //  - caller opt-out (config.skipErrorToast) — site shows its own error UI,
        //  - auth 401s (driven by the refresh flow / login page's own toast),
        //  - canceled requests (e.g. a TanStack query aborted on unmount).
        const isCanceled = error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError';
        if (!config.skipErrorToast && status !== 401 && !isCanceled) {
            showError(getApiErrorMessage(error));
        }
        return Promise.reject(error);
    }
);
