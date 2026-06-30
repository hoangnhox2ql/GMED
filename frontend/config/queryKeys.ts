/**
 * Centralised TanStack Query keys.
 *
 * Use the entity head (`.all`) for invalidation so every variant of that entity
 * (list pages, picker, detail) is cleared in a single call, and the factory
 * helpers (`.list(params)`, `.detail(id)`, ...) for the actual queries. This
 * keeps queries and mutation-invalidation in sync — no more matching scattered
 * string literals across hooks.
 *
 * Convention: `invalidateQueries({ queryKey: queryKeys.<entity>.all })` after a
 * create/update/delete; reference-dropdown queries use REFERENCE_STALE_TIME.
 */
export const queryKeys = {
    testIndices: {
        all: ['testIndices'] as const,
        list: (params?: unknown) => ['testIndices', params] as const,
        picker: (params: unknown) => ['testIndices', 'picker', params] as const,
        options: ['testIndices', 'options'] as const,
    },
    testCatalogues: {
        all: ['testCatalogues'] as const,
        list: (params?: unknown) => ['testCatalogues', params] as const,
        options: ['testCatalogues', 'options'] as const,
    },
    sampleTypes: {
        all: ['sampleTypes'] as const,
        list: (params?: unknown) => ['sampleTypes', params] as const,
        options: ['sampleTypes', 'options'] as const,
    },
    devices: {
        all: ['devices'] as const,
        list: (params?: unknown) => ['devices', params] as const,
        detail: (id: string) => ['devices', 'detail', id] as const,
        testIndices: (deviceId: string, params?: unknown) =>
            ['devices', deviceId, 'testIndices', params] as const,
        // Invalidation head for a device's test-index queries. ['devices', id,
        // 'testIndices'] is a true PREFIX of testIndices(id, params) (length 3 vs
        // 4), so invalidating it matches the paginated list query. Using
        // testIndices(id) instead would append `undefined` (length 4) and fail to
        // match the params'd list key.
        testIndicesAll: (deviceId: string) =>
            ['devices', deviceId, 'testIndices'] as const,
    },
    workstations: {
        all: ['workstations'] as const,
        list: (params?: unknown) => ['workstations', params] as const,
        options: ['workstations', 'options'] as const,
    },
    keys: {
        all: ['keys'] as const,
        list: (params?: unknown) => ['keys', params] as const,
    },
    users: {
        all: ['users'] as const,
        list: (params?: unknown) => ['users', params] as const,
        me: ['users', 'me'] as const,
    },
    roles: {
        all: ['roles'] as const,
        list: (params?: unknown) => ['roles', params] as const,
        options: ['roles', 'options'] as const,
    },
    permissions: {
        all: ['permissions'] as const,
        list: (params?: unknown) => ['permissions', params] as const,
    },
    samples: {
        all: ['samples'] as const,
        list: (params?: unknown) => ['samples', params] as const,
        detail: (sampleCode: string) => ['samples', 'detail', sampleCode] as const,
    },
    testRequests: {
        all: ['testRequests'] as const,
        list: (params?: unknown) => ['testRequests', params] as const,
    },
    testLists: {
        all: ['testLists'] as const,
        list: (params?: unknown) => ['testLists', params] as const,
        detail: (id: string) => ['testLists', 'detail', id] as const,
        options: ['testLists', 'options'] as const,
    },
    systemConfig: {
        all: ['systemConfig'] as const,
        list: (params?: unknown) => ['systemConfig', params] as const,
    },
    reportTemplates: {
        all: ['reportTemplates'] as const,
    },
    logs: {
        all: ['logs'] as const,
        list: (params?: unknown) => ['logs', params] as const,
    },
    reports: {
        all: ['reports'] as const,
        stats: (kind: string, params?: unknown) => ['reports', kind, params] as const,
    },
    dashboard: {
        all: ['dashboard'] as const,
        overview: ['dashboard', 'overview'] as const,
    },
} as const;
