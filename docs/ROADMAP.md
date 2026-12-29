# ContactsX roadmap — after M2 (native v1.0.0)

This is the plan for the audit follow-ups: making ContactsX safe to live on,
making it the phone's real address book, wiring it into the rest of the
homelab, and closing the remaining Google Contacts parity gaps.

Status legend: **done** · **in progress** · planned.
Execution plan for everything still open: [`docs/PLAN-REMAINING.md`](PLAN-REMAINING.md).
Live: `https://contacts.xeroneon.dev` · Android: `xeroneon/contactsx-releases`.

**Progress (2026-12-28/29):** M3 all done (backup online snapshot + restore
drill verified; rate limiting, password change, sessions API + web Settings;
trash/restore/undo; Google export/import script committed). M4.1 CardDAV done
and verified through Cloudflare (OPTIONS, discovery, PROPFIND depth 1 = 192
vCards, REPORT, PUT/GET/DELETE). M4.2 Android **v1.2.0** published
(`android-v1.2.0`, release id 225, 8,013,646 B, SHA-256
`f757fd4e…4b72f3`, verified anonymously): v1.1 features plus sessions/devices
+ revoke, change password, primary selection, merge duplicates, share-sheet
capture (`ACTION_SEND` text/vCard + `ACTION_PROCESS_TEXT`), label rename/color.
M4.3 decision: DAVx⁵ + CardDAV covers system contacts
([`M4.3-decision.md`](M4.3-decision.md)). M5.1 birthday/anniversary ICS feed
done. M5.3 share-sheet capture done. Web Phase 1: sort options, bulk actions
(add/remove label, move to trash), label color editing, PWA offline shell +
cached list (verified offline reload = 192 contacts). Remaining (Phase 2+ in
[`PLAN-REMAINING.md`](PLAN-REMAINING.md)): MailX integration (M5.2),
service tokens, Android import/export, CSV column mapping, sharing/multi-user,
custom contact fields, admin UI, audit log.

**Phase 2 progress (2026-12-29, commit `c9142fd`):** scoped API tokens
(`cxs_` read/write bearer tokens, `/api/v1/tokens`, web Settings UI),
`POST /api/v1/contacts/quick` (idempotent by email/phone, used by MailX),
mapped CSV import (`format: csv_mapped`, `mapping`) with
`POST /api/v1/import/preview` and web column-mapping/preview dialog; Android
**v1.3.0** (`android-v1.3.0`, release id 227, 8,030,030 B, SHA-256
`6dabdebe…c5b8a9`) adds SAF vCard/Google CSV import and vCard/CSV export.
MailX `f1c8952` (server 2.4.1) now merges ContactsX contacts into compose
autocomplete and has "Add to ContactsX" in the reader, configured via
`MAILX_CONTACTSX_URL`/`MAILX_CONTACTSX_TOKEN` (write token). Verified live
end-to-end. Phase 3 is also complete (fields, audit trail, shared labels, admin
user management, usage counts; Android v1.4.0 bulk/offline queue; MailX usage
ranking). Remaining is Phase 4 polish & hardening (`PLAN-REMAINING.md`).

## Milestone overview

| Milestone | Theme | Outcome |
|---|---|---|
| **M3** | Safe to switch — **done** | Consistent off-site backups + restore drill, login rate limiting, password change, device/session management, trash with restore/undo, committed Google import tool |
| **M4** | Phone address book — **CardDAV done, Android v1.1 done** | CardDAV server (DAVx⁵ / any CardDAV client), Android v1.1 parity (photo upload, full field editing, label management, share vCard, trash; sessions/password UI still planned) |
| **M5** | Homelab ecosystem — **ICS feed done** | Birthday/anniversary ICS feed, MailX compose autocomplete + "Add to ContactsX", Android share-sheet capture |
| **M6** | Sharing & multi-user | Shared family address book / shared labels, multi-user admin, audit log |
| **M7** | Polish | PWA offline, gender & custom dates, sort options, label colors, bulk actions, duplicate merge on Android, import column mapping |

---

## M3 — Safe to switch (current)

The goal: if Google Contacts disappeared tomorrow and the box died tonight,
nothing is lost and the public login is not a soft target.

### M3.1 Backups + restore drill
- Nightly off-site backup gets a `contactsx-data` restic snapshot: a **consistent
  online SQLite backup** made inside the `contactsx` container with
  better-sqlite3 `.backup()` (never the live WAL files), streamed through
  `offsite_backup.sh` like `mailx-data` (photos are BLOBs in the same DB file).
- Freshness watchdog (`check_backup_freshness.sh`) alerts if no
  `contactsx-data` snapshot in 48h.
- Restore drill: dump the latest `contactsx-data` snapshot from the restic repo
  into a scratch dir, run `PRAGMA integrity_check`, and compare contact/photo
  counts with live. Document the exact commands in the backup README.
- Acceptance: snapshot visible in `restic snapshots --tag contactsx-data`;
  restored DB opens and has 192 contacts / 48 photos; watchdog passes.

### M3.2 Auth hardening
- **Rate limiting** (in-memory, per-IP + per-email): login 10 / 15 min,
  signup 10 / hour, password change 5 / 15 min. `429 rate_limited` with
  `Retry-After`; env-tunable for tests.
- **Change password** `POST /api/v1/auth/password` (current + new password,
  min 8 chars, revokes every other session).
- **Sessions / devices** `GET /api/v1/auth/sessions`,
  `DELETE /api/v1/auth/sessions/:id`,
  `POST /api/v1/auth/sessions/revoke-others`; web Settings dialog lists
  sessions (kind, device, last used, current badge) with revoke buttons and the
  password form.
- Acceptance: API tests for 429, password change revoking other sessions,
  session revoke; live browser check of the Settings dialog; Android device
  login still works after upgrade.

### M3.3 Trash / restore
- Soft delete: `contacts.deleted_at` (additive `ensureColumn` migration).
- `DELETE /contacts/:id` moves to trash (removes from FTS, hides from list,
  search, duplicates, import matching); `GET /contacts/trash`,
  `POST /contacts/:id/restore`, `DELETE /contacts/:id/purge`,
  `DELETE /contacts/trash` (empty). Trash auto-purges after 30 days at boot.
- Web: sidebar **Trash** with count, trash list with Restore / Delete forever,
  Empty trash, and an Undo banner after deleting a contact.
- Acceptance: API tests (hide/restore/purge/photo survives/merge targets go to
  trash); live browser test of delete → trash → restore and delete forever.

### M3.4 Google migration tool committed
- `scripts/google-people-export.py`: People API → Google CSV (`--out`),
  optional `--import --server --token` (CSV import + photo upload), `--dry-run`.
  Docs in README/DEPLOY; run once in export mode against the live Google
  account and compare 192 rows.

---

## M4 — Phone address book

### M4.1 CardDAV server
- Mounted at `/carddav` on the same origin; HTTP Basic auth with the account
  email + password (or a device token as the password).
- Discovery: `/.well-known/carddav` redirect, `current-user-principal`,
  `addressbook-home-set`, default addressbook
  `/carddav/addressbooks/<userId>/default/` with `displayname` ContactsX,
  `getctag`, `supported-report-set`.
- Methods: `OPTIONS`, `PROPFIND` (depth 0/1), `REPORT`
  `addressbook-query` + `addressbook-multiget`, `GET` / `PUT` / `DELETE`
  `<id>.vcf` with ETags/If-Match and `201/204/412` semantics.
- vCard mapping: UID = contact id, `FN`, `N`, `EMAIL`, `TEL`, `ADR`, `URL`,
  `NOTE`, `BDAY`, `CATEGORIES` (labels), `REV`; parse client vCards with the
  existing core parser (Apple X-ABLabel groups included).
- Acceptance: API tests for discovery, PROPFIND, REPORT, PUT create/update,
  GET, DELETE, 401 on bad auth; live curl through Cloudflare (verify PROPFIND
  and REPORT pass the tunnel; if Cloudflare blocks a method, document a
  DNS-only fallback hostname); DAVx⁵ setup instructions in docs.

### M4.2 Android v1.1
- Photo upload (camera/gallery) and remove via the existing `/photo` API.
- Full editor: addresses, websites, relations, primary email/phone selection,
  label management (create/rename/delete labels).
- Share contact as vCard (`Intent.ACTION_SEND`), trash screen with restore /
  delete forever, Settings shows sessions + revoke others + change password.
- Copy birthday/anniversary feed URL (see M5.1) in Settings.
- Release `android-v1.1.0` to `xeroneon/contactsx-releases`, verify
  anonymously, bump module tests.

### M4.3 Native Android system contacts (optional, evaluate after CardDAV)
- If DAVx⁵ + CardDAV covers dialer/caller ID/SMS, prefer that.
- If not, add a `SyncAdapter` that mirrors ContactsX into `ContactsContract`
  (account "ContactsX", one-way + local edits back). Larger; only if needed.

---

## M5 — Homelab ecosystem

### M5.1 Calendar feed (birthdays & anniversaries)
- Per-user feed token (`users.feed_token`); `GET /api/v1/feed/calendar.ics?token=…`
  returns a VCALENDAR with all-day yearly recurring events for birthdays and
  anniversaries (VALARM on the day), `Content-Type: text/calendar`.
- `GET /api/v1/calendar-feed` (auth) returns the URL; `POST …/rotate` rotates
  it; web Settings + Android v1.1 show/copy it. Subscribe from CalendarX /
  Radicale / phone calendar. Acceptance: curl returns valid ICS with 192-event
  count on a fixture, feed token rotation invalidates the old URL.

### M5.2 MailX integration
- ContactsX: service-token endpoint (`POST /api/v1/tokens` scoped `read` or
  reuse a device token) and email autocomplete search already exists
  (`GET /api/v1/contacts?q=`).
- MailX: when `MAILX_CONTACTSX_URL` + token are set, compose autocomplete
  merges ContactsX results with history contacts; unknown sender card gets
  **Add to ContactsX** (server-side POST). Coordinate in the mailx repo/skill;
  no changes to MailX public API shape. Acceptance: MailX tests with mocked
  ContactsX server; live compose autocomplete shows ContactsX-only contacts.

### M5.3 Android share-sheet capture
- Intent filters for `ACTION_SEND` text + `ACTION_SEND` `text/x-vcard` and
  `ACTION_PROCESS_TEXT` phone/email: "Save to ContactsX" prefills the editor.
- Acceptance: unit tests for the parser; manual share from another app opens
  the prefilled editor.

---

## M6 — Sharing & multi-user

- ContactsX accounts: admin user management (create/invite/disable/reset),
  roles; `users.feed_token` per user; sessions admin.
- **Shared labels / family address book**: `labels.visibility` =
  `private | shared`; shared label members can read contacts with that label,
  owners can edit; audit trail of who changed what (`contact_events` table).
- Acceptance: two-user API tests proving isolation and shared-label read;
  web UI shows shared labels with badge; deploy + docs.

## M7 — Polish / remaining parity

- PWA offline (service worker + cached contacts), web install prompt.
- Contact fields: gender, custom events ("other dates"), phonetic names,
  multiple anniversaries; Google CSV/vCard mappings for each.
- Sort options (first/last name, company), label color picker and bulk
  assign/remove labels, bulk delete/restore.
- Duplicate merge on Android; import column-mapping UI; CSV diff preview.
- Contact autocomplete in MailX with "frequently contacted" ranking.

## Acceptance gate for every milestone

`pnpm check` green (lint, typecheck, tests, build) · live deploy verified ·
real-browser smoke of changed UI · Android unit tests + signed release when the
Android app changes · docs updated (`PLAN.md`, this roadmap, `DEPLOY.md`,
`build-apk.md`) · skill `contactsx-app` updated with facts/pitfalls.
