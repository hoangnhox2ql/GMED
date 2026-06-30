/**
 * Cache window for rarely-changing reference data (test indices, sample types,
 * test catalogues, ...) loaded via TanStack Query. Re-mounts within this window
 * reuse the cache instead of re-hitting the backend. Overrides the QueryClient's
 * shorter global default for these specific reference-list queries.
 */
export const REFERENCE_STALE_TIME = 5 * 60 * 1000; // 5 minutes
