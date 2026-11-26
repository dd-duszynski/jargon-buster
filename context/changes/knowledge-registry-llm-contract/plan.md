# Knowledge Registry & LLM Gateway Contract Implementation Plan

## Overview

Implement Foundation `F-01` (`knowledge-registry-llm-contract`) from `context/foundation/roadmap.md`: the minimal, typed server-side contract for the global `(term, domain)` knowledge registry in Supabase PostgreSQL and a Cloudflare `workerd`-compatible Google Gemini REST gateway with hard timeout enforcement, zero-duplicate-cost guardrails, concurrent cache-miss safety, and latency telemetry (`< 500 ms` registry lookup, `< 3000 ms` p95 generation). This foundation unlocks `S-01` (`core-feynman-disambiguation`) and `S-02` (`lazy-academic-level`) without coupling to `S-01`'s still-open domain UI or prompt copy.

## Current State Analysis

The repository is a freshly scaffolded and deployed Astro 7 SSR + React 19 + Supabase + Cloudflare Workers application (`wrangler.jsonc`, `astro.config.mjs`) with working email/password auth routes, middleware session attachment, CI gates, and a zero-dependency auth smoke script. No application database schema, domain helpers, external LLM integration, or unit test runner exist yet.

### Key Discoveries:

- **Zero application schema or DB types**: `supabase/` contains only `supabase/config.toml:1-388` and `supabase/.gitignore:1-8`; neither `supabase/migrations/` nor generated `Database` types exist, while `supabase/config.toml:60-65` sets `[db.seed] enabled = true` with `sql_paths = ["./seed.sql"]` (missing file).
- **Single-key untyped Supabase client**: `src/lib/supabase.ts:5-21` creates an untyped `@supabase/ssr` client using `SUPABASE_URL` and `SUPABASE_KEY` (`anon` key) from `astro:env/server` and returns `null` when unconfigured; no `SUPABASE_SERVICE_ROLE_KEY` server write client exists.
- **Optional build-time env contract**: `astro.config.mjs:17-22` marks `SUPABASE_URL` and `SUPABASE_KEY` as `optional: true` so CI builds (`.github/workflows/ci.yml:22-25`) and unconfigured Worker deploys (`context/deployment/deploy-plan.md:24,77`) succeed without cloud secrets.
- **Cloudflare `workerd` runtime constraints**: `wrangler.jsonc:3-17` deploys to Cloudflare Workers with Static Assets (`compatibility_date: "2026-05-08"`, `nodejs_compat`, `placement.mode: "smart"`). `context/foundation/infrastructure.md:60,73,95-97` requires Web-standard `fetch` + `AbortSignal.timeout(8000)` and `astro:env/server` imports (never `Astro.locals.runtime.env` or Node native addons).
- **Strict lint rules & missing unit test runner**: `eslint.config.js:17-39` enforces `strictTypeChecked`, `stylisticTypeChecked`, and `"no-console": "warn"` across `src/`. `package.json:5-14` has no `test` script or Vitest setup (`README.md:181`), while `astro/zod` is already available via `astro` (`^7.4.4`).

## Desired End State

After completing this plan:

1. `supabase/migrations/20261125000000_create_concepts_registry.sql` defines `public.concepts` keyed by `UNIQUE (normalized_term, domain)` (`domain` as validated non-empty `text`, forward-compatible with `S-01`..`S-03` via `level_1`, `level_2`, nullable `level_3`, `prerequisites jsonb`, `model`, and `generation_ms`), with RLS allowing `SELECT` only for `authenticated` users and blocking direct client mutations.
2. `astro.config.mjs` and `.env.example` declare optional server-only configuration (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`), and `src/lib/supabase.ts` provides both the typed session-scoped client and a stateless service-role admin client (`createAdminClient()`).
3. `src/lib/concept-key.ts` deterministically normalizes `(term, domain)` while preserving Polish diacritics (`NFC`, `.toLocaleLowerCase("pl")`, whitespace collapse, outer `?!.` stripping) and rejects empty or chat-sentence inputs (`> 80` chars or `> 6` words) before any database or network call.
4. `src/lib/llm-gateway.ts` calls Google Gemini Developer API (`generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` via `x-goog-api-key`, defaulting to `gemini-2.5-flash` with `thinkingBudget: 0` and structured `responseSchema`), enforces an `8000 ms` `AbortSignal.timeout`, performs `0` automatic retries, validates JSON via `astro/zod`, and measures wall-clock latency against the `< 3000 ms` SLA threshold.
5. `src/lib/knowledge-registry.ts` enforces authenticated-caller access, checks `public.concepts` before invoking the LLM gateway (`< 500 ms` cache SLA threshold), handles simultaneous cache misses via `ON CONFLICT (normalized_term, domain) DO NOTHING` followed by canonical row re-read, exposes an atomic `level_3 IS NULL` update contract for `S-02`, and returns typed telemetry without triggering ESLint `no-console` warnings.
6. `vitest` (`npm test`) runs deterministic unit and contract tests locally and in `.github/workflows/ci.yml`, while `npm run lint`, `npx astro check`, and secret-free `npm run build` remain green.

## What We're NOT Doing

- **No public HTTP `/api/*` endpoints or Astro/React UI components**: Route handlers, disambiguation screens, and Feynman rendering belong to `S-01` (`core-feynman-disambiguation`).
- **No hardcoded domain enum or finalized Feynman prompt engineering**: Predefined disambiguation categories remain an open `S-01` decision (`context/foundation/roadmap.md:114,195`); `F-01` accepts caller-supplied generation specs/prompts through a typed gateway interface and stores `domain` as normalized `text`.
- **No ASCII diacritic folding on Polish terms**: Distinct Polish words differing only by diacritics (e.g., `"łuk"` vs `"luk"`, `"żółć"` vs `"zolc"`) intentionally resolve to distinct keys rather than colliding.
- **No automatic upstream retries or `3000 ms` hard aborts**: Responses taking `3000..8000 ms` succeed with `slaBreached: true` rather than discarding paid Gemini tokens, and transient `429`/`5xx` errors fail fast for user-initiated retry (`context/foundation/prd.md:42`).
- **No per-user search history or collections tables/RLS**: Private user-owned tables and account isolation belong to `F-02` (`user-data-isolation-contract`), `S-04`, and `S-05`.
- **No consumer Google OAuth session scraping**: Server-side generation authenticates strictly via standard Google AI Studio `GEMINI_API_KEY` (backed by the user's Google AI Pro monthly developer credits or AI Studio Free Tier).

## Implementation Approach

Build `F-01` bottom-up in three small, independently verifiable layers under `src/lib/` backed by a forward-compatible PostgreSQL schema:

1. **Data, Env & Test Foundation (Phase 1)**: Establish `public.concepts` + RLS in `supabase/migrations/`, check in TypeScript `Database` definitions, add optional env schema fields in `astro.config.mjs`, add `createAdminClient()` in `src/lib/supabase.ts`, and install `vitest` + CI wiring so subsequent phases are test-driven.
2. **Pure Key Contract & Stateless Gemini Gateway (Phase 2)**: Implement pure, dependency-free `(term, domain)` normalization/validation (`src/lib/concept-key.ts`) and a `fetch`-injectable Gemini REST gateway (`src/lib/llm-gateway.ts`) using `astro/zod` runtime validation, `AbortSignal.timeout`, and `performance.now()` timing.
3. **Cache-First Registry Orchestrator (Phase 3)**: Compose the normalizer, Supabase clients, and LLM gateway in `src/lib/knowledge-registry.ts` to guarantee zero duplicate external calls on hits, first-write-wins immutability on concurrent misses, atomic `level_3` backfill for `S-02`, and structured latency telemetry.

## Critical Implementation Details

- **Timing & lifecycle**: `supabase/config.toml:60-65` enables `./seed.sql` on `db reset`, so an empty/comment-only `supabase/seed.sql` must accompany the first migration; likewise, `.github/workflows/ci.yml:22-25` runs `npm run build` without `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY`, so every new `envField` in `astro.config.mjs` must remain `optional: true` (or carry a non-secret default).
- **Performance constraints**: `gemini-2.5-flash` enables dynamic thinking tokens unless explicitly disabled; requests must set `generationConfig.thinkingConfig = { thinkingBudget: 0 }` alongside `responseMimeType: "application/json"` and `responseSchema` to hit `< 3000 ms` p95 while keeping `AbortSignal.timeout(timeoutMs)` at `8000 ms`.
- **Debug & observability**: `eslint.config.js:25` warns on any `console.*` in `src/`, and `strictTypeChecked` (`eslint.config.js:17`) forbids untyped `response.json()` access; parse all upstream JSON as `unknown` through `astro/zod` schemas and return typed telemetry objects (plus an optional `onTelemetry` callback) instead of logging directly.

## Phase 1: Database Schema, Env Contract & Test Harness

### Overview

Create the global `public.concepts` migration and RLS policies, add the missing `supabase/seed.sql` stub, check in typed Supabase `Database` definitions, extend `astro.config.mjs` and `src/lib/supabase.ts` with optional service-role and Gemini settings, and configure `vitest` in local scripts and GitHub Actions CI.

### Changes Required:

#### 1. Initial Knowledge Registry Migration & Seed Stub

**File**: `supabase/migrations/20261125000000_create_concepts_registry.sql`, `supabase/seed.sql`

**Intent**: Create the forward-compatible global concept registry table with database-enforced key invariants and strict RLS (`SELECT` for `authenticated` only), plus a no-op `seed.sql` so `npx supabase db reset` succeeds under `supabase/config.toml:60-65`.

**Contract**:
- Table `public.concepts`:
  - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
  - `normalized_term text NOT NULL CHECK (char_length(normalized_term) BETWEEN 1 AND 80)`
  - `display_term text NOT NULL CHECK (char_length(btrim(display_term)) BETWEEN 1 AND 80)`
  - `domain text NOT NULL CHECK (char_length(domain) BETWEEN 1 AND 64)`
  - `level_1 text NOT NULL CHECK (char_length(btrim(level_1)) > 0)`
  - `level_2 text NOT NULL CHECK (char_length(btrim(level_2)) > 0)`
  - `level_3 text NULL CHECK (level_3 IS NULL OR char_length(btrim(level_3)) > 0)`
  - `prerequisites jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(prerequisites) = 'array')`
  - `model text NOT NULL CHECK (char_length(btrim(model)) > 0)`
  - `generation_ms integer NOT NULL CHECK (generation_ms >= 0)`
  - `created_at timestamptz NOT NULL DEFAULT now()`
  - `updated_at timestamptz NOT NULL DEFAULT now()`
  - `CONSTRAINT concepts_normalized_term_domain_key UNIQUE (normalized_term, domain)`
- Enable RLS (`ALTER TABLE public.concepts ENABLE ROW LEVEL SECURITY`) with policy `"Authenticated users can read concepts"` (`FOR SELECT TO authenticated USING (true)`); grant `SELECT` to `authenticated`, revoke write privileges from `anon` and `authenticated`, and keep `service_role` full access.

#### 2. Checked-In Database Types & Supabase Client Factories

**File**: `src/lib/database.types.ts`, `src/lib/supabase.ts`

**Intent**: Provide strict TypeScript row/insert/update definitions for `public.concepts` and add a stateless server-only admin Supabase client for privileged registry writes alongside the existing cookie-scoped session client.

**Contract**:
- `src/lib/database.types.ts` exports `Database` and convenience aliases (`ConceptRow`, `ConceptInsert`, `ConceptUpdate`) matching `public.concepts`.
- `src/lib/supabase.ts` types `createClient(requestHeaders, cookies)` as `SupabaseClient<Database> | null` and adds `createAdminClient(): SupabaseClient<Database> | null` reading `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `astro:env/server` via `@supabase/supabase-js` `createClient<Database>` with `auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }` (returning `null` when either secret is absent).

#### 3. Environment Schema & Local Template

**File**: `astro.config.mjs`, `.env.example`

**Intent**: Register the new server-only secrets and Gemini runtime defaults in Astro's typed `astro:env/server` schema without breaking unconfigured builds or previews, and document them in `.env.example`.

**Contract**:
- `astro.config.mjs` `env.schema` adds:
  - `SUPABASE_SERVICE_ROLE_KEY: envField.string({ context: "server", access: "secret", optional: true })`
  - `GEMINI_API_KEY: envField.string({ context: "server", access: "secret", optional: true })`
  - `GEMINI_MODEL: envField.string({ context: "server", access: "public", optional: true, default: "gemini-2.5-flash" })`
  - `GEMINI_TIMEOUT_MS: envField.number({ context: "server", access: "public", optional: true, default: 8000 })`
- `.env.example` documents `SUPABASE_SERVICE_ROLE_KEY=###`, `GEMINI_API_KEY=###`, `GEMINI_MODEL=gemini-2.5-flash`, and `GEMINI_TIMEOUT_MS=8000`.

#### 4. Vitest Test Harness & CI Workflow Wiring

**File**: `package.json`, `vitest.config.ts`, `src/test/astro-env-stub.ts`, `src/lib/supabase.test.ts`, `.github/workflows/ci.yml`

**Intent**: Install `vitest`, map `@/*` and virtual `astro:env/server` imports so unit tests run cleanly in Node without a live Astro server, add a baseline client factory test, and wire `npm test` + `SERVICE_ROLE_KEY` into CI.

**Contract**:
- `package.json` adds `vitest` to `devDependencies` and `"test": "vitest run"` to `scripts`.
- `vitest.config.ts` resolves `@/` to `./src/` and aliases `astro:env/server` to `src/test/astro-env-stub.ts` (exporting mutable/mockable test bindings matching `.astro/env.d.ts`).
- `src/lib/supabase.test.ts` verifies `createClient` and `createAdminClient` return `null` when secrets are missing and construct typed clients when configured.
- `.github/workflows/ci.yml` adds `- run: npm test` to the `ci` job after `npx astro check`, and updates the `smoke` job's `supabase status -o env` extraction (lines 42–46) to also write `SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY` into `.env` and `.dev.vars`.

### Success Criteria:

#### Automated Verification:

- Migration SQL and seed stub exist at supabase/migrations/20261125000000_create_concepts_registry.sql and supabase/seed.sql
- Astro env types sync and typecheck pass: npx astro sync && npx astro check
- Test runner executes cleanly: npm test
- Linting passes with zero errors or warnings: npm run lint

#### Manual Verification:

- Local Supabase resets cleanly with npx supabase db reset (when Docker is running) and RLS blocks direct anon/authenticated writes to public.concepts

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Term/Domain Normalization & Gemini LLM Gateway

### Overview

Implement deterministic Polish-aware `(term, domain)` normalization with conciseness validation (`FR-003`, `FR-009`) and the `workerd`-safe Google Gemini REST gateway (`gemini-2.5-flash`, `8000 ms` timeout, `0` retries, `< 3000 ms` SLA tracking), covered by exhaustive unit tests.

### Changes Required:

#### 1. Concept Key Normalizer & Conciseness Validator

**File**: `src/lib/concept-key.ts`, `src/lib/concept-key.test.ts`

**Intent**: Enforce canonical `(normalized_term, domain)` identity and reject empty or sentence-length chat prompts before touching Supabase or Gemini while preserving Polish diacritics.

**Contract**:
- Exports `MAX_TERM_LENGTH = 80`, `MAX_TERM_WORDS = 6`, `MAX_DOMAIN_LENGTH = 64`, typed `ConceptValidationError` (`code: "EMPTY_TERM" | "TERM_TOO_LONG" | "TERM_TOO_MANY_WORDS" | "EMPTY_DOMAIN" | "INVALID_DOMAIN"`), `normalizeTerm(rawTerm: string): { normalizedTerm: string; displayTerm: string }`, `normalizeDomain(rawDomain: string): string`, and `buildConceptKey(rawTerm: string, rawDomain: string): ConceptKey`.
- `normalizeTerm` applies `.normalize("NFC")`, collapses whitespace runs (`/\s+/g` -> `" "`), trims, strips leading/trailing sentence punctuation (`^[?!.,:;]+|[?!.,:;]+$` followed by trim), preserves `displayTerm` casing, sets `normalizedTerm = displayTerm.toLocaleLowerCase("pl")`, and throws `ConceptValidationError` if empty, `> 80` code points/chars, or `> 6` space-separated words (keeping `"Żółć"` -> `"żółć"` distinct from `"zolc"`, and `"  Port\t sieciowy? "` -> `"port sieciowy"`).
- `normalizeDomain` applies `.normalize("NFC")`, collapses whitespace, trims, lowercases via `.toLocaleLowerCase("pl")`, and validates `1..64` chars without control/punctuation noise.

#### 2. Google Gemini REST Gateway with Timeout & SLA Telemetry

**File**: `src/lib/llm-gateway.ts`, `src/lib/llm-gateway.test.ts`

**Intent**: Provide a zero-SDK, Cloudflare `workerd`-native client for Google Gemini Developer API (`generateContent`) with strict JSON schema validation, `8000 ms` hard abort, `0` retries, and wall-clock latency + SLA measurement.

**Contract**:
- Exports `LLM_SLA_THRESHOLD_MS = 3000`, `DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"`, `DEFAULT_GEMINI_TIMEOUT_MS = 8000`, `LlmGatewayError` (`code: "UNCONFIGURED" | "TIMEOUT" | "ABORTED" | "RATE_LIMITED" | "UPSTREAM_ERROR" | "INVALID_RESPONSE"`, `status?: number`, `latencyMs: number`), `LlmCallMetrics` (`{ model: string; latencyMs: number; slaThresholdMs: number; slaBreached: boolean }`), and `createGeminiGateway(options?)`.
- Calls `POST https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent` using `headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }` (never placing the API key in URL query strings where URLs could leak in error traces).
- Sends `generationConfig: { temperature, thinkingConfig: { thinkingBudget: 0 }, responseMimeType: "application/json", responseSchema }` and combines `AbortSignal.timeout(timeoutMs)` with any caller `signal` via `AbortSignal.any`.
- Exposes a generic structured call `generateStructured<T>(request: StructuredLlmRequest<T>): Promise<{ data: T; metrics: LlmCallMetrics }>` validated with `astro/zod` `ZodType<T>`, plus prebuilt schemas/contracts for initial Feynman concept generation (`{ level1: string; level2: string; prerequisites: string[] }`) and lazy Level III generation (`{ level3: string }`) so `S-01` and `S-02` supply prompt text without re-implementing HTTP, timeout, or schema plumbing.
- Measures `latencyMs = Math.round(performance.now() - startedAt)`, flags `slaBreached = latencyMs >= LLM_SLA_THRESHOLD_MS` without aborting responses under `timeoutMs`, and performs `0` retries.

### Success Criteria:

#### Automated Verification:

- Unit tests for normalization and Gemini gateway pass: npm test
- Type checking passes: npx astro sync && npx astro check
- Linting passes with zero console or strictTypeChecked violations: npm run lint

#### Manual Verification:

- Optional live probe with a Google AI Studio GEMINI_API_KEY confirms gemini-2.5-flash returns structured Level I and II JSON within < 3000 ms

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 3: Global Knowledge Registry Contract & Verification

### Overview

Implement `src/lib/knowledge-registry.ts` combining session guardrails, cache-first lookup (`< 500 ms` SLA), `ON CONFLICT DO NOTHING` + canonical re-read race safety, lazy `level_3` backfill (`S-02` contract), and structured telemetry, then verify the complete foundation against all automated tests and production Worker build gates.

### Changes Required:

#### 1. Global Knowledge Registry Service & Telemetry Contract

**File**: `src/lib/knowledge-registry.ts`, `src/lib/knowledge-registry.test.ts`

**Intent**: Enforce the core product guardrails (`FR-009`, NFR: Performance & Knowledge Integrity, `prd.md:40,86,94-96,114`) in one cohesive server module that `S-01`, `S-02`, and `S-03` consume directly.

**Contract**:
```ts
export const CACHE_SLA_THRESHOLD_MS = 500;

export interface RegistryTelemetryEvent {
  operation: "lookup" | "resolve_level_1_2" | "resolve_level_3";
  source: "cache" | "llm";
  normalizedTerm: string;
  domain: string;
  latencyMs: number;
  slaThresholdMs: number;
  slaBreached: boolean;
  model: string;
}

export interface KnowledgeRegistryResult {
  entry: ConceptEntry;
  telemetry: RegistryTelemetryEvent;
}
```
- Requires an authenticated `userId: string` (`KnowledgeRegistryError` with `code: "UNAUTHENTICATED"` if blank/null, enforcing `prd.md:114`), a reader `SupabaseClient<Database>` (or admin client), an admin writer `SupabaseClient<Database> | null` (`UNCONFIGURED` when writes are needed without `SUPABASE_SERVICE_ROLE_KEY`), an `LlmGateway`, and optional `onTelemetry?: (event: RegistryTelemetryEvent) => void` + `waitUntil?: (promise: Promise<unknown>) => void` hooks.
- `getCachedConcept({ userId, term, domain })`: normalizes `(term, domain)`, queries `public.concepts` by `(normalized_term, domain)`, and returns `{ entry, telemetry }` (`slaThresholdMs: 500`, `slaBreached: latencyMs >= 500`) or `null` on miss without touching Gemini.
- `resolveConcept({ userId, term, domain, buildPrompt })`:
  1. Normalizes `(term, domain)` via `buildConceptKey` (throwing `ConceptValidationError` before any I/O).
  2. Queries `public.concepts` first; on hit, returns `{ entry, telemetry: { source: "cache", slaThresholdMs: 500, ... } }` with **zero** `llmGateway` invocations.
  3. On miss, calls `llmGateway` using `buildPrompt(key)`, then inserts into `public.concepts` via the service-role client using `.upsert(..., { onConflict: "normalized_term,domain", ignoreDuplicates: true }).select().maybeSingle()`.
  4. If `maybeSingle()` returns `null` (concurrent cache-miss race won by another request), immediately selects the existing `(normalized_term, domain)` row and returns that canonical entry (preserving first-write immutability).
- `resolveConceptLevel3({ userId, term, domain, buildPrompt })`: checks existing row (`NOT_FOUND` if base concept does not exist); if `entry.level3 !== null`, returns cached entry immediately (`< 500 ms` SLA, zero LLM calls); otherwise generates `level3`, executes conditional update `.update({ level_3, updated_at }).eq("normalized_term", ...).eq("domain", ...).is("level_3", null).select().maybeSingle()`, and re-reads the row if another concurrent request populated `level_3` first.

#### 2. Repository Documentation Alignment

**File**: `AGENTS.md`

**Intent**: Record the new `npm test` command, `SUPABASE_SERVICE_ROLE_KEY` / `GEMINI_*` secret conventions, and `src/lib/{concept-key,llm-gateway,knowledge-registry}.ts` contracts in `AGENTS.md` so downstream slices (`S-01`..`S-05`) reuse them rather than re-inventing DB or LLM calls.

**Contract**:
- Updates `## Architecture & Conventions`, `## Commands`, and `## Environment & CI` sections in `AGENTS.md` concisely (staying compact and reference-driven).

### Success Criteria:

#### Automated Verification:

- Full unit and registry contract test suite passes: npm test
- Type checking passes: npx astro sync && npx astro check
- Linting passes: npm run lint
- Production Cloudflare Worker bundle builds without LLM or Supabase secrets set: npm run build

#### Manual Verification:

- End-to-end local check against local Supabase confirms first lookup populates public.concepts via service-role client and second lookup returns cached row in < 500 ms with zero Gemini fetch calls

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Testing Strategy

### Unit Tests:

- **`src/lib/concept-key.test.ts`**:
  - Preserves Polish diacritics (`"Żółć"` -> `"żółć"` != `"zolc"`, `"Łuk elektryczny"` -> `"łuk elektryczny"`).
  - Collapses tabs/multiple spaces and strips outer punctuation (`"  Port\t  sieciowy?! "` -> `"port sieciowy"`, `displayTerm: "Port sieciowy"`).
  - Applies Unicode `NFC` normalization so decomposed and precomposed diacritics match one key.
  - Rejects empty whitespace, `> 80` char inputs, and `> 6` word chat-sentence prompts (`"Wyjaśnij mi proszę bardzo dokładnie czym jest port sieciowy"`) with `ConceptValidationError`.
- **`src/lib/llm-gateway.test.ts`**:
  - Sends `x-goog-api-key` header (not URL query string), `responseMimeType: "application/json"`, `responseSchema`, and `thinkingConfig: { thinkingBudget: 0 }` to `gemini-2.5-flash`.
  - Flags `slaBreached: false` at `1200 ms` and `slaBreached: true` at `3400 ms` while still resolving valid responses under `8000 ms`.
  - Aborts hung `fetch` calls at `timeoutMs` (`LlmGatewayError` with `code: "TIMEOUT"`) and performs `0` retries on `429` (`RATE_LIMITED`), `503` (`UPSTREAM_ERROR`), or malformed JSON (`INVALID_RESPONSE`).
  - Fails fast with `code: "UNCONFIGURED"` when `GEMINI_API_KEY` is absent.
- **`src/lib/knowledge-registry.test.ts`**:
  - Rejects unauthenticated calls (`userId: ""`) before any DB or LLM call.
  - Cache hit returns stored row, emits `source: "cache"` telemetry (`slaThresholdMs: 500`), and asserts `llmGateway` spy call count is `0`.
  - Cache miss invokes `llmGateway` once, persists via admin client, and emits `source: "llm"` telemetry (`slaThresholdMs: 3000`).
  - Concurrent miss simulation (`upsert` returning `null` due to `ignoreDuplicates: true`) re-reads and returns the first-saved canonical row without overwriting it.
  - `resolveConceptLevel3` skips Gemini when `level_3` is already present and performs `.is("level_3", null)` conditional update when `null`.

### Integration Tests:

- CI `smoke` workflow (`.github/workflows/ci.yml:27-55`) starts local Supabase via CLI (applying `supabase/migrations/20261125000000_create_concepts_registry.sql` automatically), wires `SUPABASE_URL`, `SUPABASE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, builds the Worker bundle, and runs `npm run smoke` against `astro preview`.

### Manual Testing Steps:

1. Start local Supabase (`npx supabase start`) and run `npx supabase db reset` to confirm the migration and `supabase/seed.sql` apply cleanly.
2. Verify via `psql` or Supabase Studio (`http://localhost:54323`) that `public.concepts` has `UNIQUE (normalized_term, domain)` and RLS enabled with `SELECT`-only access for `authenticated`.
3. Copy a Google AI Studio `GEMINI_API_KEY` (backed by Google AI Pro developer credits) and local `SUPABASE_SERVICE_ROLE_KEY` into `.env` / `.dev.vars`, execute a one-off lookup for `("Port", "sieci-komputerowe")`, and verify:
   - First call populates `public.concepts` in `< 3000 ms`.
   - Repeating `("  port? ", "sieci-komputerowe")` returns `source: "cache"` in `< 500 ms` without calling Gemini.

## Performance Considerations

- **Single indexed round-trip on hits**: `UNIQUE (normalized_term, domain)` creates a composite B-tree index in PostgreSQL, keeping registry hits well below `< 500 ms` under Cloudflare Smart Placement (`wrangler.jsonc:7-9`).
- **Disabling Gemini 2.5 thinking overhead**: Passing `thinkingConfig: { thinkingBudget: 0 }` eliminates hidden chain-of-thought latency and token burn on `gemini-2.5-flash`, directly targeting `< 3000 ms` p95 for Level I + II structured output.
- **CPU budget on Cloudflare Workers**: Using native `fetch` + lightweight `astro/zod` schemas avoids heavy SDK initialization inside the `10 ms` Free-tier Worker CPU ceiling (`context/foundation/infrastructure.md:64,99`).

## Migration Notes

- Expand-only initial schema (`20261125000000_create_concepts_registry.sql`); no existing tables or auth flows are altered, so Cloudflare Worker rollbacks (`npx wrangler rollback`) remain safe (`context/foundation/infrastructure.md:84`).
- Production deployment later requires adding `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` via human-gated `npx wrangler secret put` (`context/deployment/deploy-plan.md:24`); until set, `optional: true` keeps the deployed Worker healthy in fallback mode.

## References

- Change identity: `context/changes/knowledge-registry-llm-contract/change.md`
- Upstream roadmap (`F-01`): `context/foundation/roadmap.md:44,76-89,184`
- Product requirements (`FR-003`, `FR-006`, `FR-009`, NFRs): `context/foundation/prd.md:40-42,52,66-97,103-115`
- Infrastructure & runtime constraints: `context/foundation/infrastructure.md:60-65,72-76,83-100`
- Deployment contract: `context/deployment/deploy-plan.md:14-33,69-84`
- Existing Supabase & env setup: `src/lib/supabase.ts:1-21`, `astro.config.mjs:17-22`, `.github/workflows/ci.yml:19-55`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Database Schema, Env Contract & Test Harness

#### Automated

- [x] 1.1 Migration SQL and seed stub exist at supabase/migrations/20261125000000_create_concepts_registry.sql and supabase/seed.sql — cb57d5a
- [x] 1.2 Astro env types sync and typecheck pass: npx astro sync && npx astro check — cb57d5a
- [x] 1.3 Test runner executes cleanly: npm test — cb57d5a
- [x] 1.4 Linting passes with zero errors or warnings: npm run lint — cb57d5a

#### Manual

- [x] 1.5 Local Supabase resets cleanly with npx supabase db reset (when Docker is running) and RLS blocks direct anon/authenticated writes to public.concepts — cb57d5a

### Phase 2: Term/Domain Normalization & Gemini LLM Gateway

#### Automated

- [x] 2.1 Unit tests for normalization and Gemini gateway pass: npm test — 98f5352
- [x] 2.2 Type checking passes: npx astro sync && npx astro check — 98f5352
- [x] 2.3 Linting passes with zero console or strictTypeChecked violations: npm run lint — 98f5352

#### Manual

- [ ] 2.4 Optional live probe with a Google AI Studio GEMINI_API_KEY confirms gemini-2.5-flash returns structured Level I and II JSON within < 3000 ms

### Phase 3: Global Knowledge Registry Contract & Verification

#### Automated

- [x] 3.1 Full unit and registry contract test suite passes: npm test — 2ffe33b
- [x] 3.2 Type checking passes: npx astro sync && npx astro check — 2ffe33b
- [x] 3.3 Linting passes: npm run lint — 2ffe33b
- [x] 3.4 Production Cloudflare Worker bundle builds without LLM or Supabase secrets set: npm run build — 2ffe33b

#### Manual

- [ ] 3.5 End-to-end local check against local Supabase confirms first lookup populates public.concepts via service-role client and second lookup returns cached row in < 500 ms with zero Gemini fetch calls
