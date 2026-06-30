import { env } from '@/config/env.config';
import { SystemConfigData, DEFAULT_CONFIG } from "../types/config.types";
import { getAccessToken as getStoredAccessToken } from '@/modules/admin/api/tokenStore';

// Constants
const CONFIG_STORAGE_KEY = 'lis_system_config';

/**
 * Check if the backend server is available by making a request to the health endpoint
 * @param timeoutMs Timeout in milliseconds (default: 2000ms)
 * @returns Promise that resolves to true if backend is available, false otherwise
 */
export const checkBackendHealth = async (timeoutMs: number = 2000): Promise<boolean> => {
  try {
    const baseUrl = env.apiBaseUrl || '';
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: { 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(timeoutMs)
    });
    // fetch only rejects on network error; a 4xx/5xx still resolves, so the
    // status must be checked explicitly or an unhealthy backend reads as "ok".
    return res.ok;
  } catch (error) {
    console.warn('Backend health check failed:', error);
    return false;
  }
};

// Global variable to store the setLayoutConfig function
let globalSetLayoutConfig: ((value: any) => void) | null = null;

/**
 * Register the setLayoutConfig function from LayoutContext
 * This should be called when the LayoutProvider is initialized
 * @param setLayoutConfigFn The setLayoutConfig function from LayoutContext
 */
export const registerLayoutConfigSetter = (setLayoutConfigFn: (value: any) => void): void => {
  globalSetLayoutConfig = setLayoutConfigFn;
};

/**
 * Save system configuration to localStorage
 * @param config The system configuration to save
 */
export const saveConfigToLocalStorage = (config: SystemConfigData): void => {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch (error) {
    console.error('Error saving config to localStorage:', error);
  }
};

/**
 * Get system configuration from localStorage
 * @returns The system configuration from localStorage or null if not found
 */
export const getConfigFromLocalStorage = (): SystemConfigData | null => {
  try {
    if (typeof window === 'undefined') return null;
    const configStr = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!configStr) return null;
    return JSON.parse(configStr) as SystemConfigData;
  } catch (error) {
    console.error('Error getting config from localStorage:', error);
    return null;
  }
};

/**
 * Apply font size from configuration
 * This updates both the document's font size and the LayoutContext scale if available
 * @param fontSize The font size to apply
 */
export const applyFontSize = (fontSize?: number): void => {
  if (fontSize && typeof window !== 'undefined') {
    // Apply font size to document
    document.documentElement.style.fontSize = `${fontSize}px`;

    // Update LayoutContext scale if available
    if (globalSetLayoutConfig) {
      globalSetLayoutConfig((prevConfig: any) => ({
        ...prevConfig,
        scale: fontSize
      }));
    }
  }
};

/**
 * Get a specific configuration value with fallback
 * @param key The configuration key
 * @param defaultValue The default value if the configuration is not found
 * @returns The configuration value or the default value
 */
export const getConfigValue = <T>(
  config: SystemConfigData | null,
  key: keyof SystemConfigData,
  defaultValue: T
): T => {
  if (!config || config[key] === undefined) return defaultValue;
  return config[key] as unknown as T;
};

/**
 * Validate and ensure all required fields in config have values
 * @param config The config to validate
 * @returns A validated config with all required fields
 */
export const validateConfig = (config: Partial<SystemConfigData>): SystemConfigData => {
  return {
    fontSize: config.fontSize !== undefined ? config.fontSize : DEFAULT_CONFIG.fontSize,
    categoryPrefix: config.categoryPrefix || DEFAULT_CONFIG.categoryPrefix,
    keyExpiration: config.keyExpiration !== undefined ? config.keyExpiration : DEFAULT_CONFIG.keyExpiration,
    hisEndpoint: config.hisEndpoint || DEFAULT_CONFIG.hisEndpoint,
    reportTemplate: config.reportTemplate || DEFAULT_CONFIG.reportTemplate,
    reportTemplates: config.reportTemplates || []
  };
};

/**
 * Get config with fallback to localStorage or default values
 * @param localConfig The config from localStorage
 * @returns The config from localStorage or default values
 */
export const getConfigWithFallback = (localConfig: SystemConfigData | null): SystemConfigData => {
  if (localConfig) {
    return localConfig;
  }
  return { ...DEFAULT_CONFIG };
};

/**
 * Initialize system configuration
 * This should be called when the application starts
 * @param config The system configuration from the server
 */
export const initializeConfig = (config: SystemConfigData): void => {
  // Save to localStorage
  saveConfigToLocalStorage(config);

  // Apply font size
  applyFontSize(config.fontSize);
};

/**
 * Safely get access token from localStorage with SSR safety check
 * @returns The access token or null if not available or during SSR
 */
export const getAccessToken = (): string | null => {
  // The access token now lives in an in-memory store (not localStorage). This
  // delegates so every existing consumer (ConfigApi, TestConnectApi, …) reads
  // the same in-memory token without further changes.
  return getStoredAccessToken();
};

/**
 * Safely get user permissions from localStorage with SSR safety check
 * @returns The user permissions array or null if not available or during SSR
 */
export const getUserPermissions = (): string[] | null => {
  try {
    if (typeof window === 'undefined') return null;
    // Single canonical source: derive from the cached `user` object (the same
    // one the UserContext / withPermissions / RBAC read), instead of a separate
    // localStorage 'userPermissions' key that could drift out of sync. UX-gating
    // only — the backend authorizes every sensitive request server-side.
    const user = getUserData();
    return Array.isArray(user?.permissions) ? (user.permissions as string[]) : null;
  } catch (error) {
    console.error('Error getting user permissions:', error);
    return null;
  }
};

/**
 * Safely get user data from localStorage with SSR safety check
 * @returns The user data or null if not available or during SSR
 */
export const getUserData = (): any => {
  try {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  } catch (error) {
    console.error('Error getting user data from localStorage:', error);
    return null;
  }
};
