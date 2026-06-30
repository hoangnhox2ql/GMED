# Design — Cache the test-index picker via TanStack Query

Date: 2026-06-17
Status: Approved (brainstorm); pending implementation plan.

## Problem

The test-index picker (`frontend/layout/components/TestListComponents/TestIndexDatatable.tsx`)
fetches its options with raw axios (`GetTestIndexList`). It refetches page 1 on
every component mount — i.e. every time the add/edit test-service form opens —
and never caches across mounts. In dev, React StrictMode mounts twice, so it
fires the request twice (prod fires once per mount; the double is dev-only, not
a bug).

The codebase already runs TanStack Query (`frontend/app/providers.tsx`) and has
cached hooks for reference lists (`useTestIndices`, `useSampleTypes`,
`useTestCatalogue`) — but the picker bypasses them, so it gets neither caching
nor request de-duplication.

## Goals

1. **Fewer server requests** — reference data (test indices) changes rarely;
   don't re-hit the backend on every form open.
2. **Architectural consistency** — route the picker through TanStack like the
   rest of the codebase, instead of raw axios.
3. **Open-form UX** — serve cached data instantly on re-open.
4. **Establish a reusable pattern** for the same problem elsewhere (systemic).

Non-goal this round: migrating the two device-management spots
(`useDeviceIndexConfig.ts:163`, `useDeviceManagement.ts:92`) or extracting a
shared hook — that is the follow-up (Approach B below).

## Approach (chosen: A — wrap fetches in TanStack, in place)

Keep the picker's lazy virtual scroll + pre-sized array + debounced server
search exactly as they are (already browser-verified). Change only the **data
source**: the page fetches go through the TanStack cache instead of raw axios.

### Data source

- Obtain the client via `useQueryClient()`.
- In `initIndexOptions(search)` and `loadIndexPage(page)`, replace the direct
  `GetTestIndexList(page, 100, search)` call with:

  ```ts
  queryClient.fetchQuery({
    queryKey: ['testIndices', 'picker', { search, page }],
    queryFn: () => GetTestIndexList(page, 100, search),
    staleTime: REFERENCE_STALE_TIME,
  })
  ```

- `REFERENCE_STALE_TIME` — a shared constant, **5 minutes** (`5 * 60 * 1000`).
  Reference lists change rarely; this is the window within which a re-mount
  reuses the cache with no network call. Define it in a shared constants module
  so future reference-data caching reuses the same value.

Effects:
- **De-dup:** concurrent fetches with the same key (StrictMode double-mount, or
  two cells opening at once) collapse into one in-flight request.
- **Cross-mount cache:** re-opening the form within `staleTime` serves page 1
  (and any visited page) from cache — no network.
- `total` is read from the cached page-1 response (unchanged logic).

### Cache invalidation (correctness)

When a test index is created / updated / deleted in the index-management screen,
invalidate the prefix so both the management table and the picker refetch on
next use:

```ts
queryClient.invalidateQueries({ queryKey: ['testIndices'] })
```

Use the shared `['testIndices', ...]` prefix for both the existing management
hook key and the new picker key so a single invalidation covers both. The
implementation plan must locate the index create/update/delete mutation sites
and add this call (or confirm an existing refetch already covers the table and
add the picker coverage).

### Error handling

Unchanged. `fetchQuery` throws on error; the existing `try/catch` in
`loadIndexPage` / `initIndexOptions` still shows the error toast and (for
`loadIndexPage`) removes the page from `loadedPagesRef` so it can be retried.

## Verification (browser + network, as used previously)

1. Open the add-service form, open the picker, close the form, re-open within
   5 minutes → **no** new `page=1` request the second time (cache hit).
2. In dev, opening the picker fires **one** `page=1` request, not two (de-dup).
3. Scroll past 100 → `page=2` still fetched once and cached.
4. Create a test index in the management screen, then open the picker → the new
   index appears (invalidation works).
5. Search still issues `search=<q>` and renders results (unchanged).

## Follow-up (Approach B — later, not this round)

Once the two device-management spots are migrated, extract a reusable
`useLazyReferenceOptions` hook encapsulating {pre-sized array + TanStack-cached
paging + debounced search} and have all three consumers use it. Abstract only
when there are 2–3 real consumers, to avoid a premature abstraction.

## Rejected alternative

Setting a global default `staleTime` on the QueryClient was rejected: too blunt
for a clinical app — it would also cache data that must stay fresh (test
requests, results), risking stale-data bugs.
