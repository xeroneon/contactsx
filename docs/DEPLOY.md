# Deploying ContactsX

## Live facts (verify before changing)

- **Host:** Egghead `192.168.1.108`, Docker container `contactsx`
  (`--restart unless-stopped --user 1000:1000`), image `contactsx:egghead<stamp>`.
  One container runs three processes via `docker/entrypoint.sh`:
  - API `node apps/api/dist/index.js` on `:3311`
  - web SSR `srvx --prod` on `127.0.0.1:3317`
  - same-origin splitter `node docker/proxy.mjs` on `:3310` (`/api/*` → API,
    everything else → web). The tunnel ingress only reaches `:3310`.
- **Data:** `/mnt/user/appdata/contactsx/data` → `/data` (SQLite
  `contactsx.db`; photos are stored as BLOBs in `contact_photos`).
- **Env:** `/mnt/user/appdata/contactsx/contactsx.env` (0600) —
  `CONTACTSX_DATA_DIR=/data`, `CONTACTSX_HOST=0.0.0.0`, `CONTACTSX_PORT=3311`,
  `CONTACTSX_PUBLIC_URL=https://contacts.xeroneon.dev`,
  `CONTACTSX_ALLOW_SIGNUP=false`, `CONTACTSX_SESSION_TTL_DAYS=30`,
  `CONTACTSX_LOG_LEVEL=info`.
- **Tunnel:** consolidated `xeroneon-apps` ingress
  `contacts.xeroneon.dev → http://192.168.1.108:3310` + proxied CNAME
  `contacts → 52b80214-ce5d-498e-b877-f74cd46c2f3d.cfargotunnel.com`; restart
  `cloudflared-xeroneon-apps` on Egghead after ingress edits.
- **Public check:** `curl -s https://contacts.xeroneon.dev/api/v1/health` →
  `{"ok":true,"data":{"name":"contactsx","version":"0.1.0","status":"ok",...}}`.
  Cloudflare blocks Python-urllib's default UA with 403 code 1010 — use curl or a
  `curl/8` User-Agent.
- **Account bootstrap (done 2026-12-28):** user `xeroneon@xeroneon.dev` (admin).
  Password is in Vaultwarden `ContactsX (contacts.xeroneon.dev)` (Agent-Shared)
  and locally in `~/.hermes/secrets/contactsx-account.json` (0600).
  `CONTACTSX_ALLOW_SIGNUP=false` is set; the first-user bootstrap still works on
  an empty database if you ever start over.
- **Google migration (done 2026-12-28):** all 192 contacts imported from the
  Google account via People API → Google CSV, including 7 starred, 48 photos and
  the two labels that exist in Google (`ICE`, `Restored from Google - Pixel 2 XL`).

## Deploy / upgrade

```bash
~/homelab/deploys/egghead/contactsx/deploy.sh [tag]
```

Builds the image from `~/.t3/projects/contactsx` with the repo `Dockerfile`
(multi-stage node:24-bookworm, compiles better-sqlite3 inside), ships it via
`docker save | gzip | ssh … docker load`, and recreates `contactsx` with the env
file and `/data` bind. After a deploy: `docker logs --tail 30 contactsx`, verify
the public health endpoint and the served hashed JS asset.

**Env edits require recreating the container** (`docker restart` keeps the
original `--env-file` values). Re-run the deploy script after editing
`contactsx.env`, or `docker rm -f contactsx` + `docker run` with the same args.

## Self-host quick start

```bash
docker compose up -d --build
# open http://localhost:3310, create the first admin account, then set
# CONTACTSX_ALLOW_SIGNUP=false in .env and recreate.
```
