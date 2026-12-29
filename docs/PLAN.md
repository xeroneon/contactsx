# ContactsX — self-hosted Google Contacts alternative (web + native Android)

ContactsX is the user's own contacts app: a self-hosted web app and a first-class
native Android client backed by a ContactsX server that owns the contact store
(SQLite + photo blobs). The goal is **Google Contacts parity** so the user can
switch off Google Contacts entirely: the live instance starts by importing the
real Google account (People API export, 192 contacts, labels, stars) and then
becomes the source of truth.

Status: **M0–M2 complete, M3 complete, M4.1 CardDAV + M4.2 Android v1.1 + M5.1
calendar feed complete (2026-12-28/29)** — see `docs/ROADMAP.md` for the full
roadmap and remaining milestones. Live at
`https://contacts.xeroneon.dev` on Egghead (`192.168.1.108`), Android v1.0.0 on
Forgejo `xeroneon/contactsx-releases`. Live data: 192 Google contacts imported
with 7 starred, 48 photos and 2 labels; web app verified in a real browser
(list, search, filters, detail, create/edit/delete, labels, import and
duplicates dialogs); Android v1.0.0 signed release verified anonymously.

Repo: Forgejo `xeroneon/contactsx` (+ public GitHub mirror, AGPL-3.0).

## 1. Locked decisions

| # | Decision |
|---|---|
| D1 | **ContactsX owns the store.** Own SQLite database + photo blobs on the server; not a CardDAV client. Import/export keeps the door open. |
| D2 | **One origin, two transports.** Caddy/splitter `/api/*` → API, everything else → web (TanStack Start). Web = HttpOnly `cn_session` cookie (+ Origin CSRF check on mutations). Android = `Authorization: Bearer cn_…` device token stored in Android Keystore (`EncryptedSharedPreferences`). |
| D3 | **Native Android is first-class** (Kotlin/Compose, no Capacitor wrapper). Every milestone ships web AND Android. |
| D4 | **Google parity surface:** multiple emails/phones/addresses/websites, labels (groups), favorites/star, photos, birthdays/anniversaries, notes, company/title, relations, merge duplicates, Google CSV + vCard import/export. |
| D5 | **Open source from day 1**, AGPL-3.0, Forgejo + public GitHub mirror. Same pnpm/Turborepo/TanStack/Fastify conventions as DriveX/MailX. |
| D6 | **Google one-way migration, not live sync.** The Android app is the phone-side replacement; Google People API seeds the server. CardDAV server for other clients is a later milestone. |

## 2. Parity table

| Google Contacts capability | M1 (web/API) | M2 (Android v1) | Later |
|---|---|---|---|
| Contact list, A–Z groups, avatars | yes | yes | |
| Search (name, email, phone, company, notes) FTS5 | yes | yes | |
| Create / edit / delete | yes | yes | |
| Multiple emails/phones with labels + primary | yes | yes | |
| Addresses, websites, notes, company/title, department | yes | core fields | full address UI |
| Labels / groups with colors + counts | yes | yes filter | rename via UI |
| Starred / favorites | yes | yes | |
| Photos (upload/remove) | yes | view | upload on Android |
| Birthdays / anniversaries / events | yes | view/edit | |
| Relations | yes | view | |
| Merge duplicates | API + web | — | Android |
| Google CSV import/export | yes | — | |
| vCard 3.0/4.0 import/export | yes | — | |
| Google People API live import | yes (seed tool) | — | |
| CardDAV server for other clients | — | — | M3 |
| Share with other users / labels sharing | — | — | M4 |

## 3. Architecture

```
┌──────────────────── ContactsX API (Fastify 5, :3311) ────────────────────┐
│ auth (cookie cn_session + bearer cn_)   contacts CRUD/search (FTS5)     │
│ labels   photos (BLOB)   import/export (Google CSV, vCard)   merge      │
│ SQLite contactsx.db — users, sessions, contacts, emails, phones,        │
│        addresses, urls, relations, events, labels, contact_labels,      │
│        contact_photos, contacts_fts                                     │
└──────────────────────────────────────────────────────────────────────────┘
        ▲ /api/v1 (JSON)                      ▲ /api/v1 (JSON, bearer)
┌──────────────────────────────┐   ┌──────────────────────────────────────┐
│ apps/web — TanStack Start    │   │ apps/android — Kotlin + Compose      │
│ React 19, --ct-* tokens      │   │ OkHttp + kotlinx.serialization       │
└──────────────────────────────┘   │ signed APK → xeroneon/contactsx-releases│
   docker/proxy.mjs :3310          └──────────────────────────────────────┘
```

- `apps/api` — Fastify 5 + better-sqlite3. Data dir `CONTACTSX_DATA_DIR`:
  `contactsx.db` (+ `photos/`).
- `apps/web` — TanStack Start SSR, dev :3316, prod behind same-origin splitter.
- `apps/android` — `dev.xeroneon.contactsx`, minSdk 26, compile/target 36,
  Orb/DriveX-pinned toolchain.
- `packages/contract` — zod schemas + JSON fixtures shared TS/Kotlin.
- `packages/core` — pure helpers: crypto, Google CSV + vCard parse/serialize,
  display name/sort/initials, merge, phone normalization.
- `packages/db` — additive/idempotent DDL + repos.
- `packages/ui` — `tokens.css` (`--ct-*`, teal accent ramp).

### Data model (SQLite, additive DDL)

- `users` (id, email unique, display_name, password_hash, role, status, created_at)
- `sessions` (id, token_hash, user_id, kind, device_name, created_at, last_used_at, expires_at, revoked_at)
- `contacts` (id, user_id, given_name, middle_name, family_name, prefix, suffix,
  display_name, nickname, company, job_title, department, notes, birthday,
  anniversary, starred, created_at, updated_at, deleted_at)
- `contact_emails` (id, contact_id, label, value, is_primary, sort)
- `contact_phones` (id, contact_id, label, value, is_primary, sort)
- `contact_addresses` (id, contact_id, label, street, city, region, postal_code, country, is_primary, sort)
- `contact_urls` (id, contact_id, label, value, sort)
- `contact_relations` (id, contact_id, label, name, sort)
- `labels` (id, user_id, name, color, sort)
- `contact_labels` (contact_id, label_id) PK pair
- `contact_photos` (contact_id PK, mime, bytes, updated_at)
- `contacts_fts` (FTS5: display_name, company, notes, emails, phones, labels) — maintained in repos

## 4. Milestones

- **M0 foundations — DONE** logo + design tokens + monorepo + auth + health.
- **M1 contacts core (API + web)** — CRUD, multi-value fields, labels, favorites,
  photo, FTS search, list + detail UI, merge duplicates, Google CSV/vCard
  import/export. Acceptance: `pnpm check` green; live deploy; import 192 real
  Google contacts; list/search/detail verified in a real browser.
- **M2 native Android v1** — login (server URL + email/password, encrypted token),
  grouped list with avatars, search, label/star filters, detail, create/edit/delete,
  star toggle, call/email intents, offline last-contacts cache, light/dark/system
  theme. Acceptance: JVM tests, signed release APK on `xeroneon/contactsx-releases`,
  anonymous download + signer verified, Obtainium-ready.
- **M3 parity+** — CardDAV server (address book for other clients), Android photo
  upload, merge UI on Android, frequent contacts, contacts share across users.
- **M4 polish** — PWA offline, import quirks, backup/restore.

## 5. Release shape

- Live: Egghead container `contactsx` (API :3311 + web :3317 + splitter :3310),
  data `/mnt/user/appdata/contactsx/data`, env `/mnt/user/appdata/contactsx/contactsx.env`,
  tunnel `contacts.xeroneon.dev → http://192.168.1.108:3310`.
- Android: channel `xeroneon/contactsx-releases`, tag `android-v<semver>`,
  asset `contactsx-native-v<semver>.apk`, versionCode `major*10000+minor*100+patch`,
  Obtainium source `https://git.xeroneon.dev/xeroneon/contactsx-releases`.
