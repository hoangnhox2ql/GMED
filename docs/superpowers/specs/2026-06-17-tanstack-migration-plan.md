# Plan — Migrate the whole frontend to TanStack Query

Date: 2026-06-17
Goal: replace manual `useEffect + useState + raw axios` data-fetching across the
frontend with TanStack Query v5 (already installed; `QueryClientProvider` in
`app/providers.tsx`, global `staleTime: 30s`). Audit rec #2.

> **Validated against official v5 docs (2026-06-22, context7 `/tanstack/query`).**
> The patterns below are confirmed idiomatic for v5:
> - **Invalidation by prefix** — `invalidateQueries({ queryKey: ['testIndices'] })`
>   matches *every* key starting with that prefix (list **and** picker); pass
>   `exact: true` only to narrow to one key. This is exactly what the `keys.all`
>   head gives us, so one invalidate clears all variants.
> - **Mutation → invalidate** — the documented shape is `useMutation`'s
>   `onSuccess` calling `queryClient.invalidateQueries`. Our handlers do the same
>   (await/return the promise where the caller needs the refresh to settle).
> - **`placeholderData`** — v5 removed `keepPreviousData`; the replacements are
>   `placeholderData: keepPreviousData` (named helper) **or** the functional
>   `placeholderData: (prev) => prev`. The repo uses the functional form — both
>   are doc-valid and equivalent; no change needed.

## Scope (from discovery)

56 units across 5 domains; ~30 are real hook/page migrations (the rest are
service/api files kept as `queryFn`/`mutationFn` bodies, or form-state with no
server data). Already migrated (6 files): `useTestIndices`, `useSampleTypes`
(sample-type), `useTestCatalogue` (query part), `useTestIndexHandlers`, the
`TestIndexDatatable` picker. Zero TanStack in device-management, users/roles,
the test-request workflow, config/reports/logs.

## Canonical pattern (already in repo — the template)

- **List/query hook**: `modules/master-data/hooks/useTestIndices.ts` —
  `useQuery({ queryKey: keys.list(lazyParams), queryFn, placeholderData:(p)=>p })`,
  `loadX()` = `refetch`, toast-on-error via `useEffect` on `error`.
- **Mutation + invalidation**: `modules/test-indicators/hooks/useTestIndexHandlers.ts`
  — `const qc = useQueryClient()`, on success `qc.invalidateQueries({ queryKey: keys.all })`.
- **Reference-data cache**: `config/query.ts` → `REFERENCE_STALE_TIME` (5 min).

## Foundation (Wave 0) — do first, low risk

1. `frontend/config/queryKeys.ts` — central key factories for every entity, so
   list queries and mutation invalidation stay in sync (invalidate the `.all`
   head to clear all variants). Removes the current fragile string-literal
   matching (e.g. `useTestIndexHandlers` invalidates `['testIndices']` only by a
   literal that must match `useTestIndices` + the picker).
2. Refactor the 6 already-migrated files to use `queryKeys`.
3. **`ReactQueryDevtools`** in `app/providers.tsx`, rendered only when
   `process.env.NODE_ENV === 'development'` (Next.js inlines the env, so the prod
   bundle drops the branch). `@tanstack/react-query-devtools@^5.101.0` added to
   deps — the floating cache inspector for observing every wave's queries/cache.
4. (Wave 1) shared reference-option hooks `useSampleTypeOptions` / `useWorkstationOptions`
   built on `useQuery` + `REFERENCE_STALE_TIME` — reused in 4 places each across
   device-management; folds in the two outstanding `limit=1000` fixes.

## Waves (order = ROI/risk)

- **Wave 1 — device-management** (11 units; 2 large): `useDeviceManagement`,
  `useWorkstation`, `useKeyManagement`, `useDeviceForm`, `useDeviceIndexConfig`,
  + inline component fetches. Build + use the shared reference hooks. Fixes the
  two `limit=1000` spots (this also closes the "Approach B" item).
- **Wave 2 — users + roles** (3 pages): `users/page.tsx`, `role-permissions/page.tsx`,
  `user-info/page.tsx` (queries + mutations + role-filter dropdown). Services stay.
- **Wave 3 — test-request workflow** (~8): `test_list`, `approved`, `test_result`,
  `appointment/manual_input`, `test_service_management`. **Skip** the dead
  `modules/TestRequest` module (separate delete/wire decision, audit #8).
- **Wave 4 — config + reports + logs** (~6): `config/ConfigApi` + `SystemConfigPage`
  + `ReportTemplatesSection`, the 3 report stats pages + `useReportData/useChartData`,
  `logs/page`.
- **Wave 5 — master-data leftovers** (~5): dashboard `page.tsx`, `useTestIndexForm`
  (mutation), `useTestCatalogue` (mutation part), `SampleTypeTable`, and route
  the already-migrated files through the new `queryKeys`.

## Per-wave testing

- `tsc --noEmit` (clean for touched files).
- e2e smoke suite `e2e/pages-smoke.spec.ts` (loads Users / Sample types / Test
  catalogue / Test indicators / Test list / Devices / Role-permissions tables and
  asserts data renders) — the safety net for these list migrations.
- Targeted browser/network check for the complex/large units (cache hit, dedup,
  no double-fetch, mutation → invalidation refreshes the list). Requires the dev
  stack up (`./dev-up.sh`).

## Invariants

- **Keep each hook's return shape identical** so consumer components need no
  edits. `loadX()` becomes `refetch`; manual `loading/total/lazyParams` come from
  the query.
- Drop redundant manual `loadX()` calls that fire alongside a `setLazyParams`
  (key change already refetches) — fixes existing double-fetches.
- Mutations invalidate the entity head; reference dropdowns use `REFERENCE_STALE_TIME`.

## Wave 1 — status (done 2026-06-22)

Migrated (TanStack Query): `useDeviceManagement`, `useWorkstation`, `useKeyManagement`,
`useDeviceForm`, `useAddDevicePipeline`, `useDeviceIndexConfig`, and the inline
`TestDeviceForm` fetch. New shared reference-option hooks (cached at
`REFERENCE_STALE_TIME`): `useSampleTypeOptions`, `useWorkstationOptions`,
`useTestIndexOptions`. Added `queryKeys.testIndices.options` and
`queryKeys.devices.testIndicesAll(deviceId)` (a length-3 invalidation head — a true
prefix of the params'd list key, which `testIndices(deviceId)` is NOT).

- **limit=1000 bug fixed (was a real 400, not just a smell):** both
  `sample-type` and `test-index` list endpoints enforce `MAX_PAGE_LIMIT=100`
  (`= FindQuerySchema`) and **reject** (not clamp) `limit>100`. So the old
  `ListSampleTypes(1,1000)` / `GetTestIndexList(1,1000)` were 400ing → empty
  dropdowns. The shared hooks send no `limit` (sample types/workstations → full
  set) or `limit=100` (test indices), so the dropdowns populate again.
- **Adversarial review caught + fixed 3 issues:** (1) `useKeyManagement`
  search/reset didn't refetch on page 1 (structurally-identical `lazyParams` → no
  key change) — added explicit `refetch()` (deferred via `setTimeout` on reset so
  it reads the cleared state); (2) `useDeviceIndexConfig` mutations invalidated
  `testIndices(deviceId)` (= `[...,undefined]`, not a prefix) → stale list — switched
  to `testIndicesAll(deviceId)`; (3) a transient implicit-any in `TestDeviceForm`
  (self-resolved by the final typed `.map`). `TestDeviceForm`'s
  `value: sample_type_code` quirk was deliberately preserved (not "fixed").
- **Verification:** `tsc --noEmit` clean across the whole frontend (0 errors).
  Browser-verified end-to-end (after fixing the auth race below): hard-nav to
  list-device / workstations / key_management renders the datatables with real data
  (4 / 6 / 10 rows), 0 console errors; index-config mounts with its
  `["testIndices","options"]` query live and the device test-index query correctly
  `disabled` (no deviceId). TanStack DevTools confirms the query keys.
- **Pre-existing dev auth-refresh race — fixed as a prerequisite:** a double-invoked
  `/api/auth/refresh` (React StrictMode + gate/interceptor both firing) raced the
  one-time-use refresh token → 403 "Refresh token has been revoked" → global
  UserProvider stuck on "Đang tải…" → no authenticated page rendered (this was what
  blocked the browser/e2e smoke, not the migration). Fixed with a **single-flight
  `refreshAccessToken()`** in `modules/admin/api/tokenStore.ts`, used by both
  `AuthRehydrateGate` and the `api.ts` 401 interceptor.

## Wave 2 — status (done 2026-06-22, commit fa1ffd49)

Migrated the users/roles admin pages (inline useQuery/useMutation in the pages —
these are page.tsx components with inline state, not hooks, so the data layer
swaps in place and the render stays identical):

- **users** `app/(main)/users/page.tsx` — user list → useQuery (applied filters in
  the key, apply-on-demand search); role filter → new shared `useRoleOptions`
  (`modules/admin/hooks/useRoleOptions.ts`, `queryKeys.roles.options`,
  REFERENCE_STALE_TIME); create/update/lock-unlock → invalidate `queryKeys.users.all`.
- **role-permissions** `app/(main)/role-permissions/page.tsx` — the useReducer page:
  roles (`queryKeys.roles.list(lazyParams)`) + permissions (`queryKeys.permissions.all`,
  cached) fetched via useQuery and **synced into the existing reducer** via effects;
  mutations invalidate `queryKeys.roles.all`. Reducer + RoleTable/PermissionManager/
  RoleDialog untouched. localStorage `modifiedPermissions` undo-buffer preserved.
- **user-info** `app/(main)/user-info/page.tsx` — current-user profile →
  useQuery(`queryKeys.users.me`); profile/avatar updates invalidate
  `queryKeys.users.all` (prefix-matches `.me`). Added `queryKeys.users.me`.
- **Verification:** tsc clean; browser-verified all three (4 users + role column;
  roles + permissions queries live in DevTools, RoleTable renders 4 roles;
  profile populated) with 0 console errors. Adversarial review found no logic
  bugs (only cosmetic dead code; removed the unused `globalFilter`).

## Wave 3 — status (done 2026-06-22)

Migrated the test-request clinical workflow (inline useQuery/useMutation; renders
preserved; shared child components kept untouched, their onRefresh callbacks wired
to refetch/invalidate):

- **test_list + approved** — both share `TestListTable`/`TestListDetail`, so done as
  one unit: samples list → useQuery(`samples.list`), detail panel →
  useQuery(`samples.detail`, enabled), cancel/record/appointment mutations →
  invalidate `samples.all`. The shared child components were NOT edited.
- **test_result** (953-line result-entry page) — search → useQuery(`samples.detail`)
  keyed on a submitted-sample state; devices → useQuery(`devices.list`, enabled);
  save/analyze refetch the data query. **The recent `handleSaveResults`
  filled-indicators filter (submit only non-empty `lab_indicator_value`) was
  preserved byte-identical** — verified.
- **appointment/manual_input** — list → useQuery(`testRequests.list`); the form's
  onEditComplete → invalidate `testRequests.all` (1.5s success-toast timing kept).
- **test_service_management** (list page only) — test-lists → useQuery(`testLists.list`,
  client-paginated as before); filter dropdowns → `useSampleTypeOptions` +
  new `useTestCatalogueOptions` (`testCatalogues.options`); delete/toggle →
  invalidate `testLists.all`. **DEFERRED:** `TestServiceForm` + add/edit/detail
  sub-pages (dependent dropdown chains) — a later pass.
- **Verification:** tsc clean; browser-verified all 5 pages render real data
  (test_list/approved 3 samples, appointment 3 requests, test_service 9 test-lists,
  test_result shell) with 0 console errors. Adversarial review found no logic bugs;
  minor drifts fixed (catalogue-options now returns all catalogues to match the
  filter; test-service list re-throws on `success:false` to keep its error toast).

## Wave 4 — status (done 2026-06-22)

Migrated config + reports + logs (inline; renders + all side-effects preserved):

- **system-config** (`modules/config/components/SystemConfigPage.tsx`) — system
  config → useQuery(`systemConfig.all`) synced into the form state via effect;
  report-templates → useQuery(`reportTemplates.all`); save + template CRUD keep
  their imperative side-effects (localStorage, logout-after-set-default, the
  health-check restart timers) and now invalidate the relevant `.all` head.
  **Critical global side-effect preserved + browser-verified: the font-size is
  still applied to `document.documentElement` + LayoutContext.** ConfigApi /
  configUtils / ReportTemplatesSection untouched (prop API kept).
- **reports** (3 stats pages) — apply-on-demand stats fetch → useQuery(
  `reports.stats(kind, params)`); the chart + totals recompute from the query
  data; export stays a stub. (The pages fetch inline, not via the legacy
  useReportData/useChartData hooks.)
- **logs** (`app/(main)/logs/page.tsx`) — paginated list → useQuery(`logs.list`),
  client-side filtering kept.
- **Verification:** tsc clean; browser-verified all 5 pages render (system-config
  font-size applied + templates table, 3 report charts, 10 log rows) with 0
  console errors. Adversarial review found no logic bugs.

## Wave 5 — status (done 2026-06-22)

- **dashboard** (`app/(main)/page.tsx`) — overview stats → useQuery(
  `dashboard.overview`, new key); stats derived from the query data; count
  animation + cards unchanged. Browser-verified (4 stat cards render real
  counts, 0 console errors). Re-mounting the home page now reuses the cache.

### Final sweep — what remains (intentionally NOT migrated)

- ~~`layout/forms/TestService/TestServiceForm.tsx`~~ — **DONE 2026-06-22.** The
  test-service add/edit/detail form: the 3 mount option fetches → `useSampleTypeOptions`
  / `useTestListsOptions` (new, `testLists.options`) / `useTestCatalogueOptions`
  (filtered to active client-side); the edit/detail load → useQuery(`testLists.detail`,
  enabled) with the chained catalogue→test-list filter preserved; the dependent
  catalogue-change filter kept imperative; create/update invalidate `testLists.all`;
  `TestIndexDatatable` (already cached) untouched. Browser-verified all three modes
  (add renders dropdowns + picker; edit fully populates code/name/desc + 3 dropdowns
  + 12 selected indices; detail renders readOnly) with 0 console errors.
- `layout/components/TestServiceTransfer.tsx` — **dead code** (no importers; the form
  uses `TestIndexDatatable`). Candidate for deletion, not migration.
- **`modules/TestRequest/*`** (e.g. `TestResultsTable.tsx`) — the dead legacy
  TestRequest module; skip (separate delete/wire decision, audit #8).
- **`app/(full-page)/auth/login/page.tsx`** — login is a one-shot POST action,
  not a query; out of scope for TanStack.
- **`modules/master-data/hooks/useSampleTypes.ts`** — a dead duplicate (no
  importers; the live one is `modules/sample-type/hooks/useSampleTypes.ts`);
  candidate for deletion, not migration.
- Master-data mutation hooks (`useTestIndexForm`, `useTestCatalogue` create/
  update/delete) already refresh correctly via the Wave 0 query migration
  (`loadX` = refetch); converting their imperative refresh to `invalidate` is
  marginal and left as-is.
