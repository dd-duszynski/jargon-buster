---
project: jargon-buster
researched_at: 2026-11-18
recommended_platform: Cloudflare Workers
runner_up: Netlify
context_type: mvp
tech_stack:
  language: TypeScript (JavaScript)
  framework: Astro 7 + React 19
  runtime: Cloudflare workerd (Node.js v26.13.0 tooling)
---

## Recommendation

**Deploy on Cloudflare Workers (with Static Assets).**

Cloudflare Workers is the native execution target for the repository's pinned `@astrojs/cloudflare` (`^14.4.3`) adapter and `wrangler` (`^4.156.0`) configuration (`wrangler.jsonc`), scoring 5/5 Pass across all agent-friendly criteria and aligning directly with the developer's existing hands-on familiarity with Cloudflare. It satisfies the co-location preference through built-in serverless data primitives (KV, D1, R2, Queues) and Hyperdrive connection pooling for external Supabase PostgreSQL, while keeping MVP baseline cost at $0/month on the Free tier ($5/month Paid plan if higher CPU time or Durable Objects are needed later).

## Platform Comparison

| Platform | CLI-first | Managed/Serverless | Agent-readable docs | Stable deploy API | MCP / Integration | Total |
|---|---|---|---|---|---|---|
| Cloudflare Workers | Pass | Pass | Pass | Pass | Pass | 5 / 5 Pass |
| Netlify | Pass | Pass | Pass | Pass | Pass | 5 / 5 Pass |
| Vercel | Pass | Pass | Pass | Pass | Partial | 4 Pass, 1 Partial |
| Fly.io | Pass | Partial | Pass | Pass | Pass | 4 Pass, 1 Partial |
| Render | Partial | Pass | Pass | Pass | Pass | 4 Pass, 1 Partial |
| Railway | Partial | Pass | Partial | Pass | Partial | 2 Pass, 3 Partial |

**Cloudflare Workers**: Full lifecycle CLI management via `wrangler` (`^4.156.0` already installed in `devDependencies`) covering `npx wrangler deploy`, `npx wrangler rollback`, `npx wrangler tail`, and `npx wrangler secret put` (all GA). Fully serverless V8 isolate execution (`workerd`) with Static Assets binding (`ASSETS` in `wrangler.jsonc`), zero OS maintenance, and native co-located data primitives: KV (GA), D1 SQLite (GA), R2 object storage (GA), Queues (GA), Hyperdrive for PostgreSQL connection pooling (GA), and Durable Objects for stateful WebSockets (GA, requires $5/mo Workers Paid plan). Official documentation is published as Markdown on GitHub and exposes `llms.txt` / `llms-full.txt` at `developers.cloudflare.com/llms.txt`. Cloudflare provides official remote and local MCP servers covering docs, Workers bindings, D1, R2, and observability (`@cloudflare/mcp-server-cloudflare`, active/GA for docs and bindings; observability/log tooling includes preview capabilities checked 2026-11-18).

**Netlify**: First-class Astro 7 SSR support via `@astrojs/netlify` (GA) and complete terminal control via `netlify-cli` (`netlify deploy --prod`, `netlify logs:function`, `netlify env:set`, rollbacks via CLI/API). Serverless Functions and Edge Functions abstract all infrastructure management, and co-located data needs are met by Netlify Blobs (GA) and Netlify DB (serverless PostgreSQL powered by Neon, GA with credit-based usage tiers checked 2026-11-18). Publishes machine-readable docs and an official Netlify MCP Server (`@netlify/mcp` / `https://netlify-mcp.netlify.app/mcp`, GA) for agent-driven deploys, env management, and log inspection. However, standard serverless functions do not support persistent long-lived WebSocket servers, and adopting Netlify would require ripping out the repository's existing `@astrojs/cloudflare` and `wrangler.jsonc` setup.

**Vercel**: First-class Astro 7 SSR support via `@astrojs/vercel` (GA) with deterministic CLI deploys (`vercel deploy --prod`), instant rollbacks (`vercel rollback`), and live log streaming (`vercel logs`). Fully managed serverless/Fluid Compute execution and Markdown/`llms.txt` documentation (`vercel.com/docs/llms.txt`). Co-located storage includes native Vercel Blob (GA), while relational databases (formerly Vercel Postgres) transitioned to third-party Vercel Marketplace integrations such as Neon and Upstash (GA, billed via partner meters). Scored Partial on MCP/Integration because the official Vercel MCP server (`https://mcp.vercel.com`) remains in OAuth-backed beta (`beta`, checked 2026-11-18) with restricted write operations compared to the CLI.

**Fly.io**: Strong CLI-first workflow via `flyctl` (`flyctl deploy`, `flyctl releases`, `flyctl deploy --image` for instant rollback, `flyctl logs`), agent-readable `docs.fly.io/llms.txt`, and built-in MCP server support (`fly mcp server`, GA). Supports stateful persistent connections, WebSockets, single-region pinning (e.g., `fra` or `waw`), Managed Postgres (GA), and Tigris object storage (GA). Scored Partial on Managed/Serverless for this project because migrating `jargon-buster` to Fly.io requires replacing `@astrojs/cloudflare` with `@astrojs/node` in standalone mode and authoring/maintaining a production `Dockerfile` and VM health checks.

**Render**: Managed Node.js Web Services with co-located Render Postgres (GA), Render Key-Value/Redis (GA), native WebSocket support, single-region EU deployment (`frankfurt`), Markdown-accessible docs (`.md` suffixes and `llms.txt`), and an official hosted Render MCP Server (`https://mcp.render.com/mcp`, GA) capable of reading logs, querying databases read-only, and triggering deploys. Scored Partial on CLI-first because routine rollbacks and service creation still lean heavily on the dashboard, `render.yaml` Blueprints, or REST API/MCP calls rather than a self-contained CLI loop, and the $0 Free tier spins down web services after 15 minutes of inactivity (causing 30–50 second cold starts that violate the PRD's `< 500 ms` cached lookup target).

**Railway**: Fast container/Railpack PaaS with one-click co-located PostgreSQL and Redis plugins, native WebSockets, single-region EU placement, and usage-based per-second billing ($5/month Hobby plan includes $5 usage credit). Scored Partial on CLI-first, Agent-readable docs, and MCP/Integration because while `railway up` and `railway logs` work from the terminal, rollbacks are primarily a dashboard/GraphQL operation, `llms.txt` coverage is less comprehensive than Cloudflare/Fly.io, and MCP support relies on community/template servers rather than a full first-party hosted control-plane MCP server (checked 2026-11-18). Also requires switching the Astro adapter from `@astrojs/cloudflare` to `@astrojs/node`.

### Shortlisted Platforms

#### 1. Cloudflare Workers (Recommended)

Cloudflare Workers wins because it is the only candidate that achieves 5/5 Pass on agent-friendly criteria, matches the developer's existing platform familiarity, and requires zero adapter migration—the repository is already configured with `@astrojs/cloudflare` `14.4.3`, `@cloudflare/vite-plugin` `^1.63.1`, and `wrangler.jsonc`. For `jargon-buster`'s `< 500 ms` cached lookup and `< 3 s` p95 Feynman generation requirements, Workers provides instant cold starts (~0 ms isolate spin-up), native `fetch` streaming for LLM responses, co-located KV/D1/R2/Queues primitives if needed, and Hyperdrive/Smart Placement to minimize latency against a single-region Supabase PostgreSQL instance.

#### 2. Netlify

Netlify is the strongest runner-up, matching Cloudflare's 5/5 score across CLI operations, serverless abstraction, agent-readable documentation, deterministic deploy APIs, and an official GA MCP server (`@netlify/mcp`). Its built-in Netlify Blobs and Netlify DB (Neon Postgres) directly address the co-location preference. It finishes second only because the codebase is already wired for Cloudflare Workers (`astro.config.mjs`, `wrangler.jsonc`) and the developer already has hands-on experience with Cloudflare.

#### 3. Vercel

Vercel places third with an idiomatic `@astrojs/vercel` SSR integration, instant atomic rollbacks via `vercel rollback`, and well-structured `llms.txt` documentation. It trails Cloudflare and Netlify because its official MCP server is still in `beta` (checked 2026-11-18), native database co-location was unbundled into third-party Marketplace providers, and switching from the existing Cloudflare setup adds migration friction with no net capability gain for this MVP.

## Anti-Bias Cross-Check: Cloudflare Workers

### Devil's Advocate — Weaknesses

1. **`workerd` vs. Node.js compatibility traps (`nodejs_compat`)**: Even with `"compatibility_flags": ["nodejs_compat"]` in `wrangler.jsonc`, Cloudflare Workers runs on V8 isolates (`workerd`), not a full Node.js `v26.13.0` binary. Any third-party LLM SDK, schema validator, or helper that relies on unsupported Node native C++ addons, local filesystem writes, or raw TCP sockets outside standard Web APIs will fail at runtime.
2. **Split data-plane vs. co-location preference**: Although the interview indicated a preference for co-located managed services from a single vendor, `jargon-buster` is already wired for external Supabase (`@supabase/ssr` in `src/lib/supabase.ts`). While Cloudflare offers co-located D1 (SQLite), KV, R2, and Queues, replacing Supabase would throw away built-in PostgreSQL Auth and Row-Level Security (RLS); keeping Supabase means compute (Cloudflare) and primary database/auth (Supabase) remain split across two vendors.
3. **Edge-to-single-region database latency paradox**: With users and the Supabase PostgreSQL cluster in a single region, running the Worker at a distant edge location can add cross-region TCP/TLS round-trip overhead on every uncached SSR request (`supabase.auth.getUser()` in `src/middleware.ts` plus knowledge-registry queries) unless Cloudflare Smart Placement or Hyperdrive is enabled.
4. **LLM streaming & subrequest wall-clock fragility**: `jargon-buster` must deliver Level I and II Feynman explanations plus prerequisite graphs in `< 3 s` p95. If upstream LLM API calls stall or retry sequentially inside a single Worker request without streaming or strict `AbortSignal.timeout()` budgets, requests can hit gateway timeouts or fail to persist completed explanations into the global registry if the client disconnects mid-flight.
5. **Workers Free-tier CPU ceiling (`10 ms` CPU time/request)**: On the Workers Free tier, SSR React 19 rendering combined with JSON schema validation and `@supabase/ssr` cookie handling can exceed the `10 ms` CPU time limit per invocation under burst load (requiring the `$5/month` Workers Paid plan, which raises CPU time limits up to `30 s` / `5 min`).

### Pre-Mortem — How This Could Fail

Six months after launching `jargon-buster` on Cloudflare Workers, the project stalled in a tangle of runtime mismatches, database latency spikes, and broken production builds. The trouble started when the solo developer and AI coding agents followed older Cloudflare Pages tutorials—mixing `wrangler pages deploy` commands and `context.locals.runtime.env` lookups into an Astro 7 codebase wired for `@astrojs/cloudflare` v14 and Workers Static Assets. Secrets worked locally in `.env` during Node smoke scripts but failed silently in `workerd` because `.dev.vars` and Workers production secrets drifted out of sync. Next, as the Feynman engine began chaining multi-step LLM prompts for disambiguation and three-tier explanations, slow upstream model responses hit unhandled Worker subrequest timeouts and left partial rows in Supabase. Because the user base and Supabase Postgres cluster sat in a single European region while default Worker invocations ran at the nearest edge pop without Smart Placement or connection pooling, every authenticated middleware check and knowledge-registry lookup paid repeated TLS handshake overhead. Finally, an unattended agent ran `wrangler deploy` with an unscoped token and overwrote production bindings, turning a fast MVP into an unreliable maintenance burden.

### Unknown Unknowns

- **Cloudflare Pages vs. Workers Static Assets migration trap**: `context/foundation/tech-stack.md` lists `deployment_target: cloudflare-pages` in its frontmatter hint, but `@astrojs/cloudflare` `14.4.3` and `wrangler.jsonc` actually target **Cloudflare Workers with Static Assets** (`"main": "@astrojs/cloudflare/entrypoints/server"` and `"assets": { "binding": "ASSETS", "directory": "./dist" }`). Running `wrangler pages deploy` instead of `npx wrangler deploy` will deploy the wrong artifact or break SSR routing.
- **`context.locals.runtime` removal in `@astrojs/cloudflare` v14**: Most online tutorials and LLM training data read Cloudflare bindings and secrets via `Astro.locals.runtime.env`. In `@astrojs/cloudflare` `14.4.3`, `locals.runtime` is deprecated; secrets declared in `astro.config.mjs` must be imported from `astro:env/server`, raw Worker bindings from `import { env } from "cloudflare:workers"`, and the execution context (`waitUntil`) from `Astro.locals.cfContext`.
- **`astro dev` already embeds `workerd` via `@cloudflare/vite-plugin`**: Because `@astrojs/cloudflare` `14.4.3` integrates `@cloudflare/vite-plugin` (`^1.63.1`), `npm run dev` (`astro dev`) runs server code directly inside Cloudflare's `workerd` runtime locally. Running `wrangler dev` separately is redundant for daily development, and local secrets must be present in `.dev.vars` (read by `workerd`) as well as `.env` (read by Node-based tooling/smoke scripts).
- **Automatic `SESSION` KV namespace provisioning on deploy**: By default, `@astrojs/cloudflare` v14 configures Astro Sessions to use a Cloudflare KV binding named `SESSION` and attempts to automatically provision a KV namespace in the Cloudflare account during `npx wrangler deploy` unless explicitly configured or overridden.
- **Persistent stateful connections require Durable Objects**: While standard stateless Workers easily handle SSE/streaming HTTP responses from external LLM APIs, adding stateful server-side WebSocket rooms or long-lived background coordination later would require Cloudflare Durable Objects (GA, requires the `$5/month` Workers Paid plan).

## Operational Story

How the chosen platform actually operates day to day. One concrete answer per line — not a category.

- **Preview deploys**: Non-production branch builds upload isolated Worker versions with dedicated preview URLs via `npx wrangler versions upload --preview-alias pr-<number>` (or Cloudflare Workers Builds automatic PR preview URLs); protect non-public preview `.workers.dev` URLs with Cloudflare Access if production secrets are attached, and disable preview builds on untrusted fork PRs in CI.
- **Secrets**: Local secrets live in `.dev.vars` (for `workerd` in `npm run dev`) and `.env` (for Node CLI/smoke scripts), both gitignored; production secrets (`SUPABASE_URL`, `SUPABASE_KEY`, and future LLM API keys) live encrypted in Cloudflare Workers Secrets (write-only via `npx wrangler secret put <KEY>` or synced from GitHub Actions Secrets via a scoped `CLOUDFLARE_API_TOKEN`) and are read at runtime through `astro:env/server`.
- **Rollback**: Run `npx wrangler deployments list` to inspect recent version IDs and `npx wrangler rollback [version-id] --message "Rollback to stable"` to shift 100% of Worker traffic back in under 5 seconds; Worker rollbacks do not revert Supabase PostgreSQL schema changes, so database migrations must remain backward-compatible (expand-and-contract).
- **Approval**: An AI agent may execute `npm run build`, `npx astro check`, `npx wrangler versions upload` (preview), and `npx wrangler tail` unattended; a human must explicitly approve production releases (`npx wrangler deploy` / `npx wrangler versions deploy`), production secret creation or rotation (`npx wrangler secret put` / `delete`), destructive Supabase migrations, and worker/resource deletion.
- **Logs**: Workers Observability is already enabled in `wrangler.jsonc` (`"observability": { "enabled": true }`); the agent streams real-time runtime logs and exceptions read-only from the terminal via `npx wrangler tail 10x-astro-starter --format json` (or queries historical invocation telemetry via the Cloudflare Observability MCP server with a read-only token).

## Risk Register

| Risk | Source | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| Agent or developer runs `wrangler pages deploy` instead of `npx wrangler deploy` due to `cloudflare-pages` hint in `tech-stack.md` | Unknown unknowns | H | H | Standardize all deploy scripts and docs on `npx wrangler deploy` (`wrangler.jsonc` Workers with Static Assets) and forbid `wrangler pages` commands in `AGENTS.md` and `deploy-plan.md`. |
| Agent generates legacy `Astro.locals.runtime.env` code that fails in `@astrojs/cloudflare` v14 | Unknown unknowns | H | M | Enforce `import { SUPABASE_URL, SUPABASE_KEY } from "astro:env/server"` for secrets and `Astro.locals.cfContext.waitUntil()` for background tasks in `AGENTS.md`. |
| Local `.env` and `.dev.vars` drift out of sync with production Workers Secrets | Pre-mortem | M | H | Keep `.env` and `.dev.vars` synchronized from `.env.example` locally, and verify every required key in `astro.config.mjs` (`env.schema`) before running `npx wrangler deploy`. |
| Node-only npm dependency (e.g., LLM SDK or native binary) crashes in `workerd` despite `nodejs_compat` | Devil's advocate | M | H | Use Web-standard `fetch`-based LLM clients (OpenAI/Anthropic/OpenRouter REST or Fetch SDKs) and verify every new dependency under `npm run dev` (`workerd`) and `npm run build && npm run preview`. |
| Single-region Europe users experience elevated SSR latency due to edge Worker-to-Supabase round-trips | Devil's advocate | M | M | Enable Cloudflare Smart Placement (`"placement": { "mode": "smart" }` in `wrangler.jsonc`) so SSR Workers execute close to the Supabase PostgreSQL region, and add Cloudflare Hyperdrive if direct Postgres pooling is needed. |
| Slow upstream LLM call exceeds request budget or loses background registry write when client disconnects | Devil's advocate | M | M | Enforce `AbortSignal.timeout(8000)` on upstream LLM calls, stream Level I/II payloads, and wrap non-blocking global registry persistence in `Astro.locals.cfContext.waitUntil()`. |
| `@astrojs/cloudflare` v14 attempts unexpected `SESSION` KV namespace auto-provisioning during deploy | Unknown unknowns | M | L | Avoid enabling Astro server sessions (auth already uses stateless `@supabase/ssr` cookies) or explicitly declare/disable the `SESSION` KV binding in `astro.config.mjs` / `wrangler.jsonc` if needed. |
| Workers Free-tier `10 ms` CPU limit exceeded during heavy SSR + schema parsing | Devil's advocate | L | M | Monitor CPU time per invocation in Workers Observability (`npx wrangler tail`); upgrade to the $5/month Workers Paid plan (30 s CPU limit) if p95 CPU approaches 8 ms. |
| Unscoped Cloudflare API token allows unattended destructive changes across account | Pre-mortem | L | H | Create a project-scoped Cloudflare API Token restricted to `Account -> Workers Scripts -> Edit` for `10x-astro-starter` (or `jargon-buster`), keeping secret rotation and deletion human-only. |

## Getting Started

1. **Synchronize local environment files for both Node and `workerd`**:
   Copy `.env.example` to both `.env` (used by Node scripts/smoke tests) and `.dev.vars` (loaded automatically by `@cloudflare/vite-plugin` inside `npm run dev`), then populate `SUPABASE_URL` and `SUPABASE_KEY`:
   ```bash
   cp .env.example .env && cp .env.example .dev.vars
   ```
2. **Verify local `workerd` runtime via Astro's built-in dev server**:
   Because `@astrojs/cloudflare` (`14.4.3`) runs `@cloudflare/vite-plugin` (`^1.63.1`), `npm run dev` already executes your SSR routes inside Cloudflare's `workerd` runtime (do not run `wrangler dev` or `wrangler pages dev`):
   ```bash
   npm run dev
   ```
3. **Authenticate Wrangler and set production Workers Secrets**:
   Log in with the pinned local Wrangler CLI (`^4.156.0`) and upload the server-only secrets defined in `astro.config.mjs` (`env.schema`):
   ```bash
   npx wrangler whoami || npx wrangler login
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_KEY
   ```
4. **Build, preview locally, and deploy to Cloudflare Workers (Static Assets)**:
   Run the type gate and production build (outputs Worker bundle + `./dist` assets referenced by `wrangler.jsonc`), verify with `npm run preview`, and deploy:
   ```bash
   npx astro sync && npx astro check
   npm run build
   npx wrangler deploy
   ```
5. **Verify live deployment and stream logs**:
   Run the auth smoke test against the deployed `.workers.dev` URL and tail live structured logs:
   ```bash
   BASE_URL=https://10x-astro-starter.<your-subdomain>.workers.dev npm run smoke
   npx wrangler tail 10x-astro-starter
   ```

## Out of Scope

The following were not evaluated in this research:
- Docker image configuration
- CI/CD pipeline setup
- Production-scale architecture (multi-region, HA, DR)
