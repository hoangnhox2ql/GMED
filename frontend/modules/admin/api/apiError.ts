/**
 * Extract a human-readable message from an API / network error.
 *
 * The LIS backend's error handler ALWAYS responds with
 * `{ message: string, success: false }` (see backend
 * `error-handler.middleware.ts`), so `error.response.data.message` is the
 * authoritative, already-localized message for every business error — RBAC
 * blocks ("không thể khoá super-admin cuối cùng"), duplicate-key
 * ("... đã tồn tại"), validation, device-busy/CHECKING conflicts, etc.
 *
 * This centralises that extraction (one place to change if the envelope ever
 * does) and degrades gracefully for thrown `Error`s and network failures.
 * It only READS the error; it does NOT display anything — each call site keeps
 * control over whether/how to surface the error (toast vs inline vs silent),
 * which is why this is a helper and not a global auto-toast interceptor.
 */
export const getApiErrorMessage = (
    error: unknown,
    fallback = 'Đã xảy ra lỗi, vui lòng thử lại'
): string => {
    const e = error as any;

    // Backend error envelope: { message, success: false }
    const backendMessage = e?.response?.data?.message;
    if (typeof backendMessage === 'string' && backendMessage.trim()) {
        return backendMessage;
    }

    // Network / no-response (server unreachable, CORS, timeout, aborted)
    if (
        e?.code === 'ERR_NETWORK' ||
        e?.code === 'ECONNABORTED' ||
        e?.message === 'Network Error' ||
        (e?.request && !e?.response)
    ) {
        return 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối và thử lại.';
    }

    // A plain thrown Error (e.g. our own `new Error('...')`)
    if (typeof e?.message === 'string' && e.message.trim()) {
        return e.message;
    }

    return fallback;
};
