# Production Ready Runbook

For **each server** (additional prod hosts, DR, or a new client), use [DEPLOYMENT_SERVER_TEMPLATE.md](./DEPLOYMENT_SERVER_TEMPLATE.md) so host-specific values (URL, PM2 name, secrets) stay consistent and traceable.

## 1) Pre-Deployment Gate

- Frontend build must pass: `npm run build`
- Backend build must pass: `cd server && npm run build`
- DB connectivity check must pass: `GET /health`
- Required owners sign-off: Engineering, QA, DevOps

## 2) Required Environment Variables

Set these in production (never commit real values):

- `NODE_ENV=production`
- `PORT=3001`
- `DB_HOST`
- `DB_PORT`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `JWT_SECRET` (strong random, minimum 32 chars)
- `MACHINE_SECRET_KEY` (strong random, stable across restarts)
- `ALLOWED_ORIGINS` (strict allowlist, comma-separated)
- `FRONTEND_URL`
- `SEED_DB=false`
- `WAIT_FOR_DB=true`
- `DISABLE_CRON=false` (or `true` if managed externally)

Recommended one-time secret generation:

- Node: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- PowerShell: `[guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")`

## 3) Database Readiness

- Ensure PostgreSQL is reachable from app host
- Take a pre-deploy backup
- Run migrations from backend startup (already configured)
- Confirm migration table and latest migration entry exist

Quick checks:

- Health: `GET /health`
- Verify critical tables exist:
  - `users`
  - `employees`
  - `attendance`
  - `leave_requests`
  - `biometric_machines`
  - `biometric_raw_logs`
  - `biometric_sync_runs`

## 4) Build and Release Steps

From repo root:

1. Install dependencies:
   - `npm ci`
   - `cd server && npm ci`
2. Build frontend:
   - `cd .. && npm run build`
3. Build backend:
   - `cd server && npm run build`
4. Deploy artifacts:
   - Frontend: `dist/`
   - Backend: `server/dist/` (+ runtime env)

## 5) Runtime Process Setup

Use one process manager (`pm2` suggested):

- Start backend:
  - `pm2 start server/dist/index.js --name workforce-api`
- Persist:
  - `pm2 save`
  - `pm2 startup`

Minimum runtime policy:

- Auto-restart on crash
- Log rotation enabled
- Memory limit restart (example `--max-memory-restart 512M`)

## 6) Reverse Proxy and TLS

Put API behind Nginx/Apache with HTTPS:

- Enforce TLS 1.2+
- Redirect HTTP -> HTTPS
- Proxy `/api` to backend `localhost:3001`
- Set sane limits/timeouts for uploads and API payloads

Security headers to keep:

- `X-Frame-Options`
- `X-Content-Type-Options`
- `Referrer-Policy`
- CSP (already set in app middleware)

## 7) Monitoring and Alerts

Minimum monitoring:

- Uptime probe on `/health` (1 min interval)
- Error rate alert (>2% over 5 min)
- p95 latency alert (>1s sustained)
- Host CPU/memory/disk alerts
- DB connection saturation alert

Log requirements:

- Centralized logs (ELK/Loki/Cloud logs)
- Retention policy (at least 30 days)
- PII-safe logging only

## 8) Backup and Recovery

Database:

- Daily full backup
- 15-60 min incremental/WAL archival (if available)
- Keep at least 7-30 restore points

Recovery drills:

- Monthly restore test to staging
- Validate app boots and key data integrity post-restore

## 9) Rollback Plan

Rollback trigger examples:

- 5xx spike after deploy
- Auth failures across users
- Migration side-effects on core flows

Rollback steps:

1. Route traffic to previous stable app version
2. Restart previous backend process
3. If DB migration is backward-incompatible, run approved rollback SQL
4. Validate smoke suite

## 10) Smoke Test (Go-Live Checklist)

Run after deployment:

1. Login (admin, manager, employee)
2. Attendance clock-in/clock-out
3. Leave request + approval
4. Employee CRUD basic path
5. Machine integration:
   - create machine
   - test connection
   - run sync
   - verify sync history entry
6. Reports load and export (CSV/PDF)
7. Verify no critical frontend console errors
8. Verify backend `/health` and logs are clean

## 11) Security Checklist

- Default secrets replaced (`JWT_SECRET`, `MACHINE_SECRET_KEY`)
- CORS restricted in production (`ALLOWED_ORIGINS`)
- No debug logging of sensitive payloads in production
- Machine credentials are encrypted at rest
- Rate limits enabled for auth/API routes
- Admin-only routes tested for access denial as non-admin

## 12) Final GO / NO-GO Criteria

GO only if all are true:

- Frontend/backend builds pass
- Smoke suite passes
- Monitoring and backup enabled
- TLS enabled and verified
- Secrets configured correctly
- On-call owner assigned for first 24h after release

Otherwise: NO-GO and fix blockers before release.

