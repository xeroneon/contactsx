# ContactsX — remaining suggestions execution plan

Everything still open from `docs/ROADMAP.md` after M0–M2 + M3 + M4.1 + M4.2
v1.1.0 + M5.1, grouped into phases. Each phase ships end-to-end with API tests,
web tests, `pnpm check`, deploy, real-browser smoke, and a signed Android
release when the app changes.

Status: **planned** · **in progress** · **done**.

**Entire design = MailX Paper Signal (web + Android + icon, 2026-12-29).**
Web switched from dark Switchboard to Paper Signal: new
`apps/web/src/styles/paper-signal.css` (ink directory slab on paper+lime wedge,
ink chamfered sidebar pill, paper reader detail sheet, frosted glass modals and
auth, Anton/Archivo/Plex Mono, ink/lime buttons) with `theme-color`/manifest
`#f0efe8`, SW v3; live image `contactsx:egghead20261229-0722`. Android was
already Paper Signal in v1.7.0 (`9fdf456`); icon generator/LogoMark/web PWA
icons all Paper Signal Contact Card. Docs `DESIGN.md`/`LOGO.md` rewritten;
screenshots `docs/screenshots/paper-signal/web-*.png` + Android set.

**Android Paper Signal theme — same as MailX (2026-12-29).** Android
**v1.7.0** (`android-v1.7.0`, release id 237, `contactsx-native-v1.7.0.apk`
8,585,578 B, SHA-256
`a40ff184357ffbef410474cbded3694e0fa09d87baa3799cc2a8475b403e7d14`,
versionCode 10700, commit `9fdf456`): ContactsX Android now matches MailX
Paper Signal (paper `#F2F0E8`, sheet `#FBFAF4`, ink `#0A0B09`, lime `#C8FF14`,
chamfered cut corners, Anton/Archivo/Plex Mono, light system bars): paper auth
screen, ink/lime headers on list/detail/editor, paper record sheet with lime
shadow, ink primary quick actions with drawn glyphs, lime chips, and Paper
Signal Contact Card icon shared with MailX (`generate.py`, LogoMark, web
favicons/PWA). Web keeps the dark Switchboard UI but uses the new Paper Signal
icon. Screenshots `docs/screenshots/paper-signal/`.

**Contact view redesign (2026-12-29).** Android **v1.6.0** (`android-v1.6.0`,
release id 235, `contactsx-native-v1.6.0.apk` 8,586,254 B, SHA-256
`32493ef84e08d837d77d35362b19dc732e0740150731697296a74acfe457912f`, versionCode
10600, commit `6a0e58e`): detail screen rebuilt as one index card with punched
holes + mint hard shadow, card-header actions, left hero, mint Email/Call/Share
quick actions, flat ruled sections, two-column Work/Details grids, Notes block,
Activity timeline (`GET /contacts/:id/events` added to Android API client).
Screenshots `docs/screenshots/switchboard/contact-detail-{mid,bottom}.png`.

**Switchboard design redesign (2026-12-29).** Charted in `docs/DESIGN.md` +
`docs/LOGO.md`: Graphic Realism concept rounds (Switchboard chosen 9.3/9.2 vs
Index Card 7.2 and Blueprint Grid 7.2), then shipped across web (`switchboard.css`,
Archivo/Anton/Plex Mono, cream record cards, mint/amber, new favicon/PWA icons)
and Android (**v1.5.0**, release id 234, `contactsx-native-v1.5.0.apk`
8,569,870 B, SHA-256
`296956d87fc89e0c1928b96a2b83c783232459be3627e53380dab86f0424c62d`, versionCode
10500, commit `87e8e95`; Switchboard icon/mark, fixed theme, cream record cards).
Web live image `contactsx:egghead20261228-2131`. Mockups in
`~/.t3/scratch/contactsx-graphic-realism/`; web screenshots in
`~/.hermes/cache/scratch/contactsx-switchboard-web/`.

**Phase 3 complete (2026-12-29).** ContactsX image `contactsx:egghead20261228-1924`
(commit `c8e154c`) adds:
- Contact fields: `gender`, `phonetic_given_name/middle/family_name`, `dates`
  table (label + value, arbitrary extra dates) with vCard (`X-PHONETIC-*`,
  `GENDER`, `X-DATE`), Google CSV (`Gender`, `Phonetic * Name`, custom dates),
  CardDAV and web/Android editors/detail display.
- Audit trail `contact_events` written on create/update/delete/merge/purge with
  field-level summaries; `GET /api/v1/contacts/:id/events`; web detail Activity
  section (owner only).
- Shared family address book: `labels.visible` (`private|shared`); contacts
  labelled with a shared label are readable by other users (`shared: true` in
  labels list, `sharedBy` on contact/list, read-only, no edit/delete/events;
  share all contacts via label `shared: true` PATCH/POST); isolation tests.
- Admin user management: `GET/POST /api/v1/admin/users`,
  `PATCH /api/v1/admin/users/:id` (role, reset password), revoke sessions;
  web Settings ADMIN — USERS section; non-admin 403.
- Usage counter `contacts.use_count` + `POST /api/v1/contacts/touch` (by email),
  `useCount` in list/detail.
- Android **v1.4.1** (`android-v1.4.1`, release id 231,
  `contactsx-native-v1.4.1.apk` 8,062,834 B, SHA-256
  `1b18187bfeeea27e905b9bc94e1937c45c157dca43ee1a7bcfb9f8e53829e7ec`,
  versionCode 10401, 13 JVM tests, cert `66948af3…cf3ddf`, verified anonymously;
  commit `c79ac55`) adds fields/dates editing, shared read-only contacts, list
  Select bulk actions (label/unlabel/delete) and persistent offline edit queue
  replaying create/update/delete/star edits in order. **Emulator smoke tested**
  on the Mac via Hermes Mac (`hermes peer run mac`) on AVD `Medium_Phone_API_35`:
  all flows passed, plus fixes for the v1.4.0 findings (immediate list refresh
  after create/delete, cached-detail offline open/edit, instant offline queueing
  without timeout wait, clear uncached-offline message). Screenshots retained in
  `~/.hermes/cache/scratch/contactsx-emulator-v141/`.
- MailX commit `efb6327` (image `mailx:egghead20261228-1926`) ranks ContactsX
  autocomplete by `useCount`, merges usage counts, and records picked
  recipients through `POST /api/v1/contacts/used`.
Live verified: QA second user saw shared contact with `sharedBy` but not
private; PUT/events on shared 404; non-admin admin 403; fields + dates
round-trip; events `created` + `updated`; `/contacts/touch` updated 1 then
MailX used incremented useCount 2 and `/contacts` count 2; browser Settings
showed ADMIN — USERS, label edit Shared checkbox, detail ACTIVITY, editor
gender/phonetic/OTHER DATES fields. QA data cleaned (contacts 192, trash 0,
labels 2, users 1, tokens 1, events 0, sessions browser + Pixel).

**Phase 2 complete (2026-12-29).** ContactsX image `contactsx:egghead20261228-1824`
(commit `c9142fd`) adds scoped API tokens (`cxs_`, read/write, `/api/v1/tokens`),
idempotent `POST /api/v1/contacts/quick`, mapped CSV import (`csv_mapped`)
+ `POST /api/v1/import/preview`, web Custom CSV mapping UI + preview, and
Settings → API tokens UI. MailX server 2.4.1 (commit `f1c8952`, image
`mailx:egghead20261228-1826`) merges ContactsX autocomplete results and adds
`POST /api/v1/contacts/add` with "Add to ContactsX" in the reader; configured
with a ContactsX write token in `MAILX_CONTACTSX_URL`/`TOKEN` (token stored in
`~/.hermes/secrets/mailx-contactsx.json`). Live verified: MailX autocomplete
returned an Ashton Simmons ContactX match (count 0); Add created the QA contact
once and was idempotent on repeat; QA cleaned up. Android **v1.3.0**
(`android-v1.3.0`, release id 227, `contactsx-native-v1.3.0.apk` 8,030,030 B,
SHA-256 `6dabdebe38dbb9dc747b1fd953863e17d0a37f03937eb31f2c4fb6d035c5b8a9`,
versionCode 10300, 12 JVM tests, cert `66948af3…cf3ddf`, verified anonymously)
adds vCard/Google CSV import and vCard/CSV export in Settings.

**Phase 1 complete (2026-12-28/29).** Shipped in commit `4cd48cb` + `7f14fa4`:
web sort/bulk/label color/PWA offline (deployed `contactsx:egghead20261228-1720`),
Android **v1.2.0** (release id 225, `contactsx-native-v1.2.0.apk` 8,013,646 B,
SHA-256 `f757fd4e9480883fb6e775421d3a4069ef7aedab63a61df02f67c20e894b72f3`,
versionCode 10200, 11 JVM tests, cert `66948af3…cf3ddf`, verified anonymously),
M4.3 decision recorded in [`M4.3-decision.md`](M4.3-decision.md). Live checks:
sort + bulk + label PATCH/DELETE through Cloudflare (192 contacts, trash 0, QA
data cleaned), browser smoke for sort/bulk bar/label color form, and offline
reload served 192 contacts from the service-worker cache.

## Phase 1 — Finish the phone address book + daily-driver web (done)

| # | Item | Where | Acceptance |
|---|---|---|---|
| 1.1 | Android v1.2: sessions/devices list, revoke one / revoke others, change password in Settings | `apps/android` | API calls wired; Settings renders sessions and password form; JVM tests + signed `android-v1.2.0` |
| 1.2 | Android v1.2: primary email / phone / address selection in editor | `apps/android` | radio-style primary toggle per row, saved through API, tests |
| 1.3 | Android v1.2: share-sheet capture (`ACTION_SEND` text + `text/x-vcard`, `ACTION_PROCESS_TEXT`) | manifest, `MainActivity`, `ContactRules`, editor | parser unit tests; shared text/vCard opens prefilled new-contact editor |
| 1.4 | Android v1.2: merge duplicates screen (pick primary, merge group) | `apps/android` | groups load from `/duplicates`; merge calls `/contacts/merge`; refresh list; tests |
| 1.5 | Web: sort options (display name / first name / last name / company), persisted | contract/api/web | `GET /contacts?sort=` server-side sort + UI select; persisted in localStorage |
| 1.6 | Web + Android: label color editing (palette / color input) and rename | api (exists), web, android | PATCH `/labels/:id` with color; sidebar + Settings update |
| 1.7 | Web: bulk actions (select rows → add label / remove label / delete to trash) | contract/api/web | `POST /contacts/bulk` with user-scoped actions + tests; toolbar UI |
| 1.8 | Web: PWA offline shell + cached contact list | `apps/web/public/sw.js`, root | service worker registered; cached shell + last `/contacts` response served offline; build includes `/sw.js` |
| 1.9 | Android v1.2.0 release | Forgejo `contactsx-releases` | anonymous download sha256 match, badging, signer cert, docs updated |
| 1.10 | M4.3 decision record: native system contacts vs DAVx⁵ | `docs/` | decision: use DAVx⁵ + CardDAV (covers dialer/caller ID/SMS); no SyncAdapter until a concrete gap is proven |

## Phase 2 — Account & ecosystem integration (done)

| # | Item | Where | Acceptance |
|---|---|---|---|
| 2.1 | MailX: ContactsX autocomplete in compose (merge with history; ContactsX-only contacts appear) | `~/.t3/projects/mailx` server + web | env `MAILX_CONTACTSX_URL` + `MAILX_CONTACTSX_TOKEN`; mocked-server tests; live compose check |
| 2.2 | MailX: unknown sender "Add to ContactsX" (server-side POST, dedupe by email) | mailx | creates contact via `POST /api/v1/contacts`, idempotent by email; tests |
| 2.3 | ContactsX service tokens (optional scoped `read`/`write` tokens for integrations) | api/db/contract | table + create/revoke endpoints + tests; MailX uses one instead of a device session if desired |
| 2.4 | Android: import/export (share out `.vcf` already; import file via SAF) | android | pick `.vcf`/Google CSV → existing `/import` endpoint; errors surfaced; tests |
| 2.5 | Import column-mapping UI + CSV diff preview | web/api | map arbitrary CSV headers to fields; dry-run preview counts before commit |

## Phase 3 — Sharing, multi-user, remaining fields (done)

| # | Item | Where | Acceptance |
|---|---|---|---|
| 3.1 | Contact fields: gender, custom dates ("other dates"), phonetic names; Google CSV/vCard/CardDAV mappings | core/db/contract/api/web/android | additive columns, round-trip tests, editors updated |
| 3.2 | Admin user management (create/invite, disable, reset password, sessions overview) | api/web settings | admin-only endpoints + UI + tests; non-admin 403 |
| 3.3 | Shared family address book: label visibility `private \| shared`, members read contacts with shared label, owner edits | db/api/web | two-user isolation + shared-read tests; shared badge in sidebar |
| 3.4 | Audit trail (`contact_events`: who changed what) + view in contact detail | db/api/web | events written on create/update/delete/merge; shown to owner |
| 3.5 | Android: bulk actions, label color/rename parity, PWA-style offline queue for edits | android | feature parity + tests |
| 3.6 | M7 remainder: frequently-contacted ranking for MailX autocomplete | api/mailx | usage counter (events table) biases search order; test |

## Phase 4 — Polish & hardening (next)

- Multi-device conflict handling (updatedAt / If-Match for API edits), CardDAV + web concurrency check.
- Emergency Kit / recovery doc, key rotation for tokens, dependency audit.
- Accessibility + UX polish pass (WCAG labels on web, TalkBack on Android), empty/error states.
- Automated live smoke script (health, auth, CRUD, CardDAV, feed) run after every deploy.

## Working rules for each phase

1. Additive DB migrations only (`ensureColumn` / `CREATE TABLE IF NOT EXISTS`).
2. Contract schemas first, then repos, API route + tests, web, Android, docs.
3. `pnpm check` green; Android `:app:testDebugUnitTest :app:assembleDebug` green.
4. Deploy to Egghead, run real-browser smoke of changed UI, verify live health.
5. Android change → build signed worktree release, publish to `xeroneon/contactsx-releases`, verify anonymously, record hash/cert in `docs/build-apk.md`.
6. Update `docs/ROADMAP.md`, `docs/DEPLOY.md`, and skill `contactsx-app`.
