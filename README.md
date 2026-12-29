<img src="assets/icon.svg" width="64" height="64" alt="">

# ContactsX

A self-hosted, Google Contacts alternative: contacts, labels, favorites, photos,
birthdays and multi-value fields stored on your own server, with a web app and a
native Android client.

## What it does

- **Design:** the entire app — web, native Android and icon — uses MailX's **Paper Signal** language: warm paper, carbon ink, acid lime, cut corners, Anton/Archivo/Plex Mono, frosted paper modals and the shared Paper Signal Contact Card icon (see [docs/DESIGN.md](docs/DESIGN.md) and [docs/LOGO.md](docs/LOGO.md))
- Contact list grouped A–Z, squared initials avatars and uploaded photos
- Full-text search across names, emails, phones, company and notes (SQLite FTS5)
- Multiple emails, phones, addresses, websites and relations with labels and a primary flag
- Labels / groups with colors and per-label counts, favorites (starred)
- Birthdays, anniversaries, arbitrary extra dates, gender, phonetic names,
  nicknames, company / job title / department, notes
- Shared family address book (labels `private`/`shared`; shared contacts read-only),
  admin user management, per-contact audit trail (activity), usage counts
- Merge duplicates (email, phone or name matches)
- Trash with 30-day retention: delete → Undo, restore, delete forever, empty trash
- Import and export Google Contacts CSV and vCard (.vcf); `scripts/google-people-export.py`
  migrates a Google account (People API → CSV + photos)
- **CardDAV server** at `/carddav` (DAVx⁵ / any CardDAV client; account email + password
  or device token as Basic auth; discovery, PROPFIND, REPORT, vCard PUT/GET/DELETE)
- **Calendar feed** of birthdays and anniversaries (private per-user ICS URL, rotate in Settings)
- Sort options (display / first / last name / company), bulk actions (add/remove label, move to trash),
  label color editing, PWA offline shell, and instant contact open from a
  full-record cache (list response seeds details; see [docs/CACHE.md](docs/CACHE.md))
- Scoped API tokens (read / read+write) for integrations such as MailX, and an idempotent
  `POST /api/v1/contacts/quick` endpoint for "Add to ContactsX" flows
- Custom CSV import with auto-detected column mapping and a dry-run preview before importing
- Multi-user accounts with first-user admin bootstrap and per-user contact isolation
- Security: scrypt passwords, login/signup/password rate limiting, device/session list +
  revoke, password change (revokes other sessions), CSRF origin check
- One origin; web uses an HttpOnly session cookie, Android uses a revocable bearer token

## Architecture

pnpm + Turborepo monorepo:

- `apps/api` — Fastify 5 + better-sqlite3 (`/api/v1/*`, auth, contacts, labels, photos, import/export)
- `apps/web` — TanStack Start SSR web app (React 19, `--ct-*` design tokens)
- `apps/android` — Kotlin/Compose native Android client (`dev.xeroneon.contactsx`)
- `packages/contract` — zod API schemas + JSON fixtures shared with the Android tests
- `packages/core` — pure helpers: crypto, Google CSV + vCard parse/serialize, contact merge
- `packages/db` — SQLite schema and repos
- `packages/ui` — design tokens

See [docs/PLAN.md](docs/PLAN.md) for the M0–M2 build and parity table,
[docs/ROADMAP.md](docs/ROADMAP.md) for M3+ (safety, CardDAV, ecosystem, sharing),
[docs/DESIGN.md](docs/DESIGN.md) + [docs/LOGO.md](docs/LOGO.md) for the
Paper Signal design system and mark, [docs/CACHE.md](docs/CACHE.md) for the
client cache/performance design, [docs/DEPLOY.md](docs/DEPLOY.md) for the
live deployment and [docs/build-apk.md](docs/build-apk.md) for Android releases.

## Android

Native Kotlin/Compose app in `apps/android`. Signed releases are published to
Forgejo `xeroneon/contactsx-releases` (Obtainium: source Forgejo,
`https://git.xeroneon.dev/xeroneon/contactsx-releases`, regex `[.]apk`, version
by tag name). The whole app (web, Android, icon) now uses MailX's Paper Signal
language — the earlier dark Switchboard look is retired (v1.5.0 was that
initial design). v1.8.0 makes contact opening instant on Android and web —
the list response carries full records and seeds local caches (see
[docs/CACHE.md](docs/CACHE.md)); v1.7.0 brought Paper Signal to Android (auth, list, contact
view, editor, Paper Signal icon) and the web CSS; v1.6.0 redesigned the Android
contact view (single index card, quick actions, flat sections, activity
timeline). Earlier:
new launcher icon, cream record cards, Archivo/Plex Mono); v1.4.1 added gender/
phonetic/extra-date fields, shared read-only contacts, list Select bulk actions,
cached offline contact open/edit with an offline edit queue, and emulator-smoke-tested
refresh fixes; v1.3 added vCard/Google CSV import and export; v1.2 added Settings
devices/sessions + revoke, change
password, primary selection, merge duplicates, Android share-sheet capture,
label rename/color, Trash, photos, full field editing and calendar feed URL.
See [docs/build-apk.md](docs/build-apk.md) and the
[remaining plan](docs/PLAN-REMAINING.md).

## Development

```bash
pnpm install
pnpm check          # lint + typecheck + tests + build
pnpm dev            # API :3311 + web :3316 (proxies /api)
```

Data lives in `CONTACTSX_DATA_DIR` (default `.data`): `contactsx.db`.

## Connecting clients

- **CardDAV** (DAVx⁵, Apple Contacts, Thunderbird): account URL
  `https://contacts.xeroneon.dev/carddav/`, username = ContactsX email,
  password = account password (or a device token).
- **Birthday calendar feed:** Settings → Calendar feed → Copy URL, then add it as
  a subscribed calendar in CalendarX / any ICS client.
- **Integrations (MailX):** create a read/write API token in Settings → API tokens,
  then set `MAILX_CONTACTSX_URL=https://contacts.xeroneon.dev` and
  `MAILX_CONTACTSX_TOKEN=<token>` on MailX (compose autocomplete + Add to ContactsX).
- **Google migration:** export from Google People API and import:
  ```bash
  python3 scripts/google-people-export.py --out contacts-google.csv
  python3 scripts/google-people-export.py --import --server https://contacts.xeroneon.dev --token-file ~/.contactsx-token
  ```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `CONTACTSX_PORT` | `3311` | API listen port |
| `CONTACTSX_HOST` | `127.0.0.1` | API bind address |
| `CONTACTSX_DATA_DIR` | `.data` | SQLite database directory |
| `CONTACTSX_PUBLIC_URL` | `http://localhost:3310` | Public origin (cookie `Secure` + CSRF origin list) |
| `CONTACTSX_ALLOW_SIGNUP` | `true` | Set `false` after creating your account |
| `CONTACTSX_SESSION_TTL_DAYS` | `30` | Session lifetime |
| `CONTACTSX_RATELIMIT_LOGIN_MAX` | `10` | Login attempts per account per 15 min |
| `CONTACTSX_RATELIMIT_SIGNUP_MAX` | `10` | Signups per IP per hour |
| `CONTACTSX_RATELIMIT_PASSWORD_MAX` | `5` | Password-change attempts per 15 min |

## License

AGPL-3.0. See [LICENSE](LICENSE).
