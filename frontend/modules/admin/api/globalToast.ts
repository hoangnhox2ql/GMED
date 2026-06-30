import type { Toast, ToastMessage } from 'primereact/toast';

/**
 * App-wide toast service. A single <Toast> is mounted once in app/providers.tsx
 * (registered via registerGlobalToast); any code — React or not — can show a
 * toast through here without threading a per-component ref.
 *
 *  - Errors are shown AUTOMATICALLY by the axios interceptor (showError).
 *  - Success / info / warn are shown explicitly at the call site, e.g.
 *      showSuccess('Đã lưu cấu hình');
 *
 * This replaces the old per-component `useRef<Toast>` + `<Toast>` boilerplate so
 * every message uses one consistent toast (same position/styling).
 */
let toastRef: Toast | null = null;

// Messages emitted before the toast is mounted (e.g. an API error during very
// early boot) are buffered and flushed once a toast registers — deferred to a
// macrotask so show()'s setState never runs inside React's ref-attach/commit
// phase (which can trip "Maximum update depth exceeded").
let pending: ToastMessage[] = [];

export const registerGlobalToast = (t: Toast | null): void => {
    toastRef = t;
    if (t && pending.length) {
        const queued = pending;
        pending = [];
        setTimeout(() => queued.forEach((m) => t.show(m)), 0);
    }
};

type Severity = 'success' | 'info' | 'warn' | 'error';

const DEFAULT_SUMMARY: Record<Severity, string> = {
    success: 'Thành công',
    info: 'Thông báo',
    warn: 'Cảnh báo',
    error: 'Lỗi'
};

const emit = (
    severity: Severity,
    detail: string,
    summary?: string,
    options?: Partial<ToastMessage>
): void => {
    const message: ToastMessage = {
        severity,
        summary: summary ?? DEFAULT_SUMMARY[severity],
        detail,
        life: severity === 'error' ? 4000 : 3000,
        ...options
    };
    if (toastRef) {
        toastRef.show(message);
    } else {
        pending.push(message);
    }
};

export const showSuccess = (detail: string, summary?: string, options?: Partial<ToastMessage>) =>
    emit('success', detail, summary, options);
export const showInfo = (detail: string, summary?: string, options?: Partial<ToastMessage>) =>
    emit('info', detail, summary, options);
export const showWarn = (detail: string, summary?: string, options?: Partial<ToastMessage>) =>
    emit('warn', detail, summary, options);
export const showError = (detail: string, summary?: string, options?: Partial<ToastMessage>) =>
    emit('error', detail, summary, options);

/** Raw passthrough for full control (custom sticky, grouped messages, etc.). */
export const showToast = (message: ToastMessage | ToastMessage[]): void => toastRef?.show(message);
