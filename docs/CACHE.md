# ContactsX caching & contact-open performance

SQLite on Egghead remains the single source of truth. Clients keep warm
snapshots so opening a contact never waits on a round-trip.

## What existed before (2026-12-29)

- **Web:** TanStack Query in-memory cache only (default `staleTime` 15s,
  `gcTime` 5 min). `DetailPanel` fetched `GET /api/v1/contacts/:id` on first
  open, showing a blank `Loading contact…` panel until the response arrived;
  `GET /contacts/:id/events` was enabled only after that response, so the
  activity timeline was a second sequential round-trip. Row hover/focus
  prefetch was absent. A page reload emptied all of it.
- **Service worker:** `apps/web/public/sw.js` network-first runtime cache for
  authenticated `GET /api/v1/*` plus an offline fallback. Useful offline, but
  network-first means it does not skip the network online.
- **Android:** `contactsx-cache.json` kept the last list summaries, and
  `contactsx-details.json` kept full details **only for contacts that had
  already been opened** (or edited/starred). `openContact()` always set
  `detailLoading = true` and fetched `/contacts/:id` even when a cached detail
  existed, so repeated online opens still flashed a full-screen spinner. The
  photo LRU held 80 avatars in memory; activity events were not cached.

## Current design

### API: full records in the list response

`GET /api/v1/contacts?details=1` returns the usual `contacts` summaries plus
`details: Contact[]` (full records, including emails/phones/addresses/urls/
relations/dates/labels and `sharedBy` for shared contacts). The list repo
already hydrates every contact to build summaries, so this adds JSON
serialization, not database work. Summaries remain in the response so old
clients are unaffected; omitting `details=1` keeps the old payload.

Measured on live (192 contacts, via Cloudflare):

| Response | Decoded bytes | Gzip bytes | Wall time |
|---|---:|---:|---:|
| `GET /contacts` | 56,903 | 8,634 | ~158–235 ms |
| `GET /contacts?details=1` | 185,292 | 22,585 | ~105–181 ms |
| `GET /contacts/:id` | 699 | — | ~102–143 ms |

### Web

- The main list query asks for `details=1`. When it resolves, `AppShell` seeds
  every `['contact', id]` React Query cache entry (skipping entries whose
  `updatedAt` is newer) and then renders normally.
- Opening a contact therefore paints from memory; `DetailPanel` uses
  `staleTime: 60_000` for details and 30s for events. The events request starts
  immediately because the detail query already has data — no more
  detail-then-events waterfall.
- Rows prefetch detail **and** events on `pointerenter`, `touchstart` and
  `focus` (`apiContact` + `apiContactEvents`, skipped for shared contacts), so
  even entries evicted from cache are warm before the click/tap lands.
- Edits still update the cache (`setQueryData`) and invalidate contacts,
  duplicates and `contact-events`. The service worker keeps working as the
  offline fallback; its network-first policy is unchanged.
- Measured after this change in a live browser: DOM commit on row click is
  **11–16 ms** (MutationObserver) with **zero** `/contacts/:id` network calls;
  first load asks `/api/v1/contacts?details=1` once (plus the existing
  `/contacts` counts query). Offline reload still has full details because the
  list response is cached by the service worker.

### Android

- `ContactsListData` now carries `details: List<ContactDto> = emptyList()` and
  `ApiClient.listContacts()` always requests `details=1`.
- Every successful list load seeds `cachedDetails` (up to 500 full contacts)
  and persists `contactsx-details.json` once for the batch. The list snapshot
  in `contactsx-cache.json` strips `details` so data is not stored twice.
- `openContact(id)` paints `cachedDetails[id]` immediately, then refreshes
  `/contacts/:id` silently in the background. A request-id guard prevents a
  stale response from replacing a newer selection; offline taps open any
  cached contact (not just previously opened ones) and errors keep the cached
  view.
- Activity events are cached in memory (`cachedEvents`, up to 100 contacts) so
  reopening a contact shows its timeline while the fresh events load.
- `PhotoCache` still holds an 80-entry avatar LRU.

## Result

- Web: tap/click paints detail in ~11–16 ms; only events/photo stream in after.
- Android: opening a contact after any list refresh uses local JSON instantly
  and refreshes in the background; offline access now covers every contact in
  the last list response.
- Cost: one list response is ~22.6 KB gzipped instead of ~8.6 KB (compression
  is done upstream of the app). The detail endpoint stays for direct calls,
  background refresh and older clients.
