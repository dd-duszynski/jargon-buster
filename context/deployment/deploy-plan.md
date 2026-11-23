---
project: jargon-buster
created_at: 2026-11-23
platform: Cloudflare Workers (with Static Assets)
worker_name: jargon-buster
status: deployed
source_contracts:
  - context/foundation/infrastructure.md
  - context/foundation/tech-stack.md
---

# Deploy Plan: `jargon-buster` → Cloudflare Workers

## 1. Deployment Target & Runtime

- **Platform:** Cloudflare Workers with Static Assets (`@astrojs/cloudflare` `^14.4.3`, `wrangler` `^4.156.0`)
- **Config:** `wrangler.jsonc` (`"name": "jargon-buster"`, `"main": "@astrojs/cloudflare/entrypoints/server"`, `"placement": { "mode": "smart" }`, `"assets": { "binding": "ASSETS", "directory": "./dist" }`, `"observability": { "enabled": true }`)
- **Deploy command (Workers, NOT Pages):** `npx wrangler deploy`
- **Forbidden command:** `npx wrangler pages deploy` (Pages and Workers commands are NOT interchangeable on Cloudflare; despite the legacy `cloudflare-pages` hint in `context/foundation/tech-stack.md`, this repo builds a Workers Static Assets bundle).

## 2. Human Setup Gates

1. **Cloudflare account & auth:** Active `*.workers.dev` subdomain + authenticated Wrangler (`npx wrangler login` or scoped `CLOUDFLARE_API_TOKEN` with `Account -> Workers Scripts -> Edit` and `Account -> Workers KV Storage -> Edit`).
2. **Production secrets (`SUPABASE_URL`, `SUPABASE_KEY`):** Configured via human-gated `npx wrangler secret put SUPABASE_URL` and `npx wrangler secret put SUPABASE_KEY` (read at runtime via `astro:env/server`; both are `optional: true` in `astro.config.mjs` so initial Worker deploy can succeed before Supabase Cloud is wired).

## 3. Automated Execution Steps

1. **Pre-flight & Build (CI Gate):**
   ```bash
   npx astro sync && npx astro check
   npm run lint
   npm run build
   ```
2. **Verify Wrangler identity:**
   ```bash
   npx wrangler whoami
   ```
3. **Deploy to Cloudflare Workers:**
   ```bash
   npx wrangler deploy
   ```
4. **Verify secrets & deployments:**
   ```bash
   npx wrangler secret list
   npx wrangler deployments list
   ```

## 4. Verification & Rollback

- **HTTP checks:**
  - `GET /` → `200 OK`
  - `GET /dashboard` (unauthenticated) → `302 Found` with `Location: /auth/signin`
- **Full auth smoke test (once Supabase Cloud secrets are configured):**
  ```bash
  BASE_URL=https://jargon-buster.<subdomain>.workers.dev npm run smoke
  ```
- **Live logs:**
  ```bash
  npx wrangler tail jargon-buster --format json
  ```
- **Rollback:**
  ```bash
  npx wrangler deployments list
  npx wrangler rollback <version-id> --message "Rollback initial deploy"
  ```

## 5. Deployed State (Audit Log)

- **Deployed at:** `2026-11-23T20:43:22.729Z`
- **Worker URL:** `https://jargon-buster.dd-duszynski.workers.dev`
- **Version ID:** `06ce7667-69d2-4dd7-9cf6-68197b00592a` (100% traffic)
- **Worker Startup Time:** `43 ms`
- **Provisioned Bindings:**
  - `ASSETS` (Static Assets, 8 files uploaded from `dist/client`)
  - `IMAGES` (Cloudflare Images)
  - `SESSION` (KV Namespace `jargon-buster-session`, ID `0c684fb21cf5472eb8677d07a55fbd31`)
- **Wired Secrets (`npx wrangler secret list`):** `[]` — `SUPABASE_URL` and `SUPABASE_KEY` not yet set (human gate pending; app currently runs in safe fallback mode with `optional: true` in `astro.config.mjs`).
- **Verification Result:**
  - `npx astro sync && npx astro check` → 0 errors, 0 warnings, 0 hints
  - `npm run lint` → passed
  - `npm run build` → passed
  - `GET https://jargon-buster.dd-duszynski.workers.dev/` → `200 OK`
  - `GET https://jargon-buster.dd-duszynski.workers.dev/dashboard` → `302 Found` (`Location: https://jargon-buster.dd-duszynski.workers.dev/auth/signin`)
  - `npm run smoke` → pending until `SUPABASE_URL` and `SUPABASE_KEY` secrets are wired to a Supabase Cloud project.
