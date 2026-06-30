/**
 * Lightweight HTTP abstraction for backend outbound calls.
 *
 * Why:
 * - Decouples domain/services from a specific HTTP library (axios), following DIP.
 * - Simplifies testing by allowing easy mocking/stubbing of HTTP behavior.
 * - Centralizes defaults (e.g., timeout) and future cross-cutting concerns.
 *
 * Notes:
 * - This is server-side only and distinct from the frontend axios instance with interceptors.
 * - Extend the HttpClient interface (post/put/delete) when needed.
 */
import axios, { AxiosInstance, AxiosRequestConfig } from "axios";
import { validateOutboundUrl } from "../../utils/outbound-http-policy";

/**
 * Minimal HTTP client contract used by services.
 *
 * Use cases:
 * - Inject into services that need to call external HTTP endpoints (e.g., workstation probe).
 * - Replace with a mock in unit tests: `{ get: async () => ({ status: 200, data: {} }) }`.
 */
export interface HttpClient {
    get<T = any>(
        url: string,
        config?: AxiosRequestConfig
    ): Promise<{ status: number; data: T }>;
}

/**
 * Default HttpClient implementation backed by axios.
 *
 * Params:
 * - instance: optional custom AxiosInstance (e.g., with proxy/agent/interceptors for backend needs)
 * - defaultTimeout: default request timeout in ms (overridable per-call via config)
 */
export class AxiosHttpClient implements HttpClient {
    private readonly instance: AxiosInstance;
    private readonly defaultTimeout: number;

    constructor(instance?: AxiosInstance, defaultTimeout = 5000) {
        this.instance = instance ?? axios.create();
        this.defaultTimeout = defaultTimeout;
    }

    /**
     * Executes a GET request and returns a normalized shape with `status` and `data`.
     * The `timeout` defaults to the class-level defaultTimeout unless provided in `config`.
     */
    async get<T = any>(
        url: string,
        config: AxiosRequestConfig = {}
    ): Promise<{ status: number; data: T }> {
        validateOutboundUrl(url);
        const res = await this.instance.get<T>(url, {
            timeout: this.defaultTimeout,
            ...config,
        });
        return { status: res.status, data: res.data };
    }
}
