<img src="assets/icon.svg" width="64" height="64" alt="">

# ContactsX

A self-hosted, Google Contacts alternative: contacts, labels, favorites, photos,
birthdays and multi-value fields stored on your own server, with a web app and a
native Android client.

## What it does

- Contact list grouped A–Z, deterministic avatar colors and uploaded photos
- Full-text search across names, emails, phones, company and notes (SQLite FTS5)
- Multiple emails, phones, addresses, websites and relations with labels and a primary flag
- Labels / groups with colors and per-label counts, favorites (starred)
- Birthdays, anniversaries, nicknames, company / job title / department, notes
- Merge duplicates (email, phone or name matches)
- Import and export Google Contacts CSV and vCard (.vcf)
- Multi-user accounts with first-user admin bootstrap and per-user contact isolation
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

See [docs/PLAN.md](docs/PLAN.md) for the parity table, data model and milestones,
[docs/DEPLOY.md](docs/DEPLOY.md) for the live deployment and
[docs/build-apk.md](docs/build-apk.md) for Android releases.

## Android

Native Kotlin/Compose app in `apps/android`. Signed releases are published to
Forgejo `xeroneon/contactsx-releases` (Obtainium: source Forgejo,
`https://git.xeroneon.dev/xeroneon/contactsx-releases`, regex `[.]apk`, version
by tag name). The latest APK is `contactsx-native-v1.0.0.apk` on release
`android-v1.0.0`; see [docs/build-apk.md](docs/build-apk.md) for build details.

## Development

```bash
pnpm install
pnpm check          # lint + typecheck + tests + build
pnpm dev            # API :3311 + web :3316 (proxies /api)
```

Data lives in `CONTACTSX_DATA_DIR` (default `.data`): `contactsx.db`.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `CONTACTSX_PORT` | `3311` | API listen port |
| `CONTACTSX_HOST` | `127.0.0.1` | API bind address |
| `CONTACTSX_DATA_DIR` | `.data` | SQLite database directory |
| `CONTACTSX_PUBLIC_URL` | `http://localhost:3310` | Public origin (cookie `Secure` + CSRF origin list) |
| `CONTACTSX_ALLOW_SIGNUP` | `true` | Set `false` after creating your account |
| `CONTACTSX_SESSION_TTL_DAYS` | `30` | Session lifetime |

## License

AGPL-3.0. See [LICENSE](LICENSE).
