# Per-server deployment template (workflow-spark)

Use this document for **each** production or staging host. Copy the **Server profile** section into a private run (ticket, password manager note, or team wiki) and fill every placeholder before you deploy. Full policy and smoke details stay in [PRODUCTION_READY_RUNBOOK.md](./PRODUCTION_READY_RUNBOOK.md).

---

## How to use (quick path)

1. Duplicate the **Server profile** table for the new machine and complete it.
2. Complete **Pre-deploy** on your laptop or CI (same commit for all servers).
3. On the server, follow **Deploy on server** in order; check every box.
4. Run **Post-deploy verification** before marking done.

Skipping steps or reusing another server’s `JWT_SECRET`, `MACHINE_SECRET_KEY`, or PM2 name without thinking causes the most failures—treat those as server-specific unless you intentionally share policy.

---

## Server profile (copy per host)

| Field | Example | Your value |
|------|---------|------------|
| **Server name / role** | `prod-primary`, `prod-dr`, `client-acme` | |
| **OS** | Ubuntu 22.04 / Windows Server | |
| **SSH or RDP** | `deploy@203.0.113.10` | |
| **App deploy path** | `/var/www/workflow-spark` | |
| **Public site URL (HTTPS)** | `https://hr.example.com` | |
| **Public API origin** | Often same as site; API path `/api` | |
| **Backend listen** | `127.0.0.1:3001` (recommended behind reverse proxy) | |
| **PM2 process name** | `workforce-api-prod-1` (unique per host) | |
| **Node version** | Same as dev (see repo `engines` if present) | |
| **PostgreSQL** | Host, port, DB name, app user (not superuser if possible) | |
| **Env file path** | e.g. `/var/www/workflow-spark/server/.env` | |
| **Frontend static root** | e.g. `/var/www/workflow-spark/dist` (Nginx `root`) | |
| **On-call for go-live** | Name / channel | |

**Secrets (never commit; store in vault):**

| Secret | Notes |
|--------|--------|
| `JWT_SECRET` | Unique strong value per environment; min 32 chars |
| `MACHINE_SECRET_KEY` | Stable per deployment; used for machine credential encryption |
| `DB_PASSWORD` | DB user password |
| SMTP / email | If email is used in production |

---

## Pre-deploy (local or CI — same commit everywhere)

Complete [PRODUCTION_READY_RUNBOOK.md §1](./PRODUCTION_READY_RUNBOOK.md) (pre-deployment gate).

From repository root:

- [ ] `npm ci`
- [ ] `cd server && npm ci && cd ..`
- [ ] `npm run build` (frontend → `dist/`)
- [ ] `cd server && npm run build` (backend → `server/dist/`)
- [ ] Record **git commit SHA** you are deploying: `________________`

Optional automated smoke against a staging URL (after deploy there):

- [ ] `SMOKE_API_URL=https://staging.example.com/api SMOKE_EMAIL=... SMOKE_PASSWORD=... npm run smoke:prod`

---

## First-time server setup (once per host)

- [ ] OS packages: Node.js LTS, `pm2` (if used), PostgreSQL client tools if helpful
- [ ] Firewall: allow **443** (and **80** for redirect); **do not** expose PostgreSQL to the public internet unless required
- [ ] Create app Linux user and deploy directory; fix ownership
- [ ] PostgreSQL: database and user created; network from app host allowed
- [ ] Reverse proxy (Nginx/Apache): TLS certificate; proxy `/api` to backend; serve SPA `dist/` for `/` (and SPA fallback to `index.html` for client routes). See runbook §6
- [ ] Copy [server/env.production.template](./server/env.production.template) to `server/.env` on the server and fill all values (see runbook §2)

---

## Deploy on server (every release)

Work from the **app deploy path** you wrote in the profile.

1. **Backup** — DB backup per runbook §3 and §8.
2. **Maintenance / traffic** — If you use a load balancer or maintenance page, enable as per your ops practice.
3. **Get code** — `git fetch` and `git checkout <commit-SHA>` (or unpack the same artifact CI built).
4. **Dependencies & build** (same commands as pre-deploy):
   - `npm ci`
   - `cd server && npm ci && cd ..`
   - `npm run build`
   - `cd server && npm run build`
5. **Environment** — Confirm `server/.env` exists and matches **this** server’s URLs, DB, and secrets (not another server’s file).
6. **Restart backend** — Example with PM2 (adjust name to your profile):

   ```bash
   pm2 restart workforce-api-prod-1 --update-env
   # First time on this host instead:
   # cd /path/to/repo/server && pm2 start dist/index.js --name workforce-api-prod-1
   # pm2 save && pm2 startup
   ```

7. **Reload reverse proxy** — e.g. `sudo nginx -t && sudo systemctl reload nginx`
8. **Smoke** — Follow [PRODUCTION_READY_RUNBOOK.md §10](./PRODUCTION_READY_RUNBOOK.md). At minimum:
   - [ ] `GET https://<your-host>/health` returns JSON with database connected
   - [ ] Login and one critical path in the UI
   - [ ] Optional: `SMOKE_API_URL=https://<your-host>/api ... npm run smoke:prod` from a trusted machine

---

## Rollback

Follow [PRODUCTION_READY_RUNBOOK.md §9](./PRODUCTION_READY_RUNBOOK.md). Typical order: restore previous `dist/` + `server/dist/` (or previous commit), restart PM2 with previous env if needed, reload proxy, verify `/health`.

---

## Common mistakes (checklist)

- [ ] Deployed build from a **different commit** than intended
- [ ] **CORS / `ALLOWED_ORIGINS`** missing the real browser origin (scheme + host + port)
- [ ] **`FRONTEND_URL`** wrong for password links / cookies
- [ ] **`JWT_SECRET` or `MACHINE_SECRET_KEY` changed** without re-encrypting or re-logging users (understand impact before rotating)
- [ ] **PM2** started from wrong working directory so `.env` or `uploads` path is wrong
- [ ] **Two servers** share one DB but use different `MACHINE_SECRET_KEY` values (biometric secret handling—keep keys consistent if sharing encrypted data expectations)

---

## Related files

| Doc / file | Purpose |
|------------|---------|
| [PRODUCTION_READY_RUNBOOK.md](./PRODUCTION_READY_RUNBOOK.md) | Full production policy, monitoring, security |
| [server/env.production.template](./server/env.production.template) | Env var placeholders for `server/.env` |

When you add a **second server**, add a new row to your internal inventory (or duplicate the Server profile section) so URLs, PM2 names, and secrets stay traceable.
