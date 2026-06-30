import { api } from '@/modules/admin/api/api';
import { getConfigFromLocalStorage } from '@/modules/config/utils/configUtils';
import { DEFAULT_CONFIG } from '@/modules/config/types/config.types';

/**
 * Gets the HIS endpoint from system configuration
 * @returns The HIS endpoint URL from config or default value
 */
export const getHisEndpoint = (): string => {
    // Get config from localStorage
    const config = getConfigFromLocalStorage();

    // Return the HIS endpoint from config or default value
    return config?.hisEndpoint || DEFAULT_CONFIG.hisEndpoint || '';
};

/**
 * Checks if the HIS endpoint is properly configured
 * @returns True if the HIS endpoint is configured, false otherwise
 */
export const isHisEndpointConfigured = (): boolean => {
    const hisEndpoint = getHisEndpoint();
    return hisEndpoint !== '' && hisEndpoint !== '#';
};

/**
 * Gets the configuration error message for HIS endpoint
 * @returns The error message for unconfigured HIS endpoint
 */
export const getHisConfigErrorMessage = (): string => {
    return 'Chưa cấu hình đường dẫn kết nối HIS. Vui lòng cấu hình trong phần Cài đặt hệ thống.';
};

/**
 * Fetches test request data from an external HIS system by code
 * @param externalCode The external system code to query
 * @returns The test request data from the external system
 */
export const fetchExternalTestRequest = async (externalCode: string) => {
    try {
        // Check if HIS endpoint is properly configured
        if (!isHisEndpointConfigured()) {
            // Throw a specific error for unconfigured HIS endpoint
            throw new Error(getHisConfigErrorMessage());
        }

        // Get the HIS endpoint from configuration and validate it is a
        // well-formed http(s) URL (block javascript:/data:/malformed values).
        // TODO(follow-up): constrain to a configurable host allowlist.
        const hisEndpoint = getHisEndpoint();
        let baseUrl: URL;
        try {
            baseUrl = new URL(hisEndpoint);
        } catch {
            throw new Error(getHisConfigErrorMessage());
        }
        if (baseUrl.protocol !== 'http:' && baseUrl.protocol !== 'https:') {
            throw new Error(getHisConfigErrorMessage());
        }

        // Request the external HIS system. The shared `api` interceptor will NOT
        // attach the LIS access token to this off-origin URL (see targetsLisBackend),
        // so our token is never leaked to the third-party HIS. The external code is
        // URL-encoded so it cannot inject extra path/query segments.
        const response = await api.get(
            `${hisEndpoint.replace(/\/+$/, '')}/${encodeURIComponent(externalCode)}`
        );
        return response.data;
    } catch (error) {
        console.error('Error fetching data from external system:', error);
        throw error;
    }
};