# Knowledge Registry & LLM Gateway Contract — Plan Brief

> Full plan: `context/changes/knowledge-registry-llm-contract/plan.md`

## What & Why

Foundation `F-01` establishes the shared `(term, domain)` knowledge registry in Supabase PostgreSQL and a Cloudflare `workerd`-native Google Gemini REST gateway with timeout and latency instrumentation. Settling this contract first enforces `jargon-buster`'s core cost and latency guardrails (`< 500 ms` cached lookup, `< 3000 ms` p95 generation, zero duplicate LLM calls) before `S-01` builds the disambiguation UI and Feynman prompts.

## Starting Point

The Astro 7 + Cloudflare Workers app has cookie-based Supabase email/password auth (`src/lib/supabase.ts`, `src/middleware.ts`), CI lint/type/build/smoke gates (`.github/workflows/ci.yml`), and zero database migrations, LLM clients, or unit test runners (`package.json`, `supabase/config.toml`).

## Desired End State

Downstream slices (`S-01`..`S-03`) can call a single typed server contract (`src/lib/knowledge-registry.ts`) that validates and normalizes Polish/technical `(term, domain)` keys, returns cached definitions from `public.concepts` in `< 500 ms` without external API cost, generates missing definitions via `gemini-2.5-flash` with strict JSON schema validation and an `8000 ms` timeout, safely resolves concurrent cache misses without overwriting existing entries, and reports structured latency/SLA telemetry verified by `vitest` in CI.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Delivery boundary | Server `src/lib/` modules + SQL migration + `vitest` only (no `/api/*` routes) | Keeps `F-01` unblocked while `S-01`'s disambiguation domain list and prompt UX remain open. |
| LLM provider & auth | Direct Google Gemini REST (`GEMINI_API_KEY`, default `gemini-2.5-flash`, `thinkingBudget: 0`) | Uses your Google AI Pro monthly AI Studio developer credits over `workerd`-safe `fetch` at `< 3000 ms` p95. |
| Registry SQL schema | Forward-compatible `public.concepts` (`text` domain, `level_1`, `level_2`, nullable `level_3`, `prerequisites jsonb`) | Supports `S-01`..`S-03` without breaking migrations or locking domains into a rigid SQL enum. |
| Registry write security | RLS `SELECT` for `authenticated` + stateless `SUPABASE_SERVICE_ROLE_KEY` server client for writes | Prevents logged-in users from tampering with global definitions via the public `anon` key. |
| Key normalization | `NFC` + `.toLocaleLowerCase("pl")` + collapse spaces + strip outer `?!.` + `1..80` chars / `1..6` words | Deduplicates formatting variants and blocks chat-sentence prompts while keeping `"żółć"` distinct from `"zolc"`. |
| Timeouts, retries & races | `8000 ms` `AbortSignal.timeout`, `0` retries, `ON CONFLICT DO NOTHING` + canonical re-read | Avoids discarding paid `3..8 s` responses while bounding Worker hangs and preserving first-write immutability. |
| Telemetry & testing | Typed `{ source, latencyMs, slaBreached, model }` return + `generation_ms` column + `vitest` in CI | Satisfies strict ESLint (`no-console`: warn) and adds fast deterministic contract verification. |

## Scope

**In scope:** `public.concepts` migration + RLS + `supabase/seed.sql`; checked-in `Database` types + `createAdminClient()`; optional `SUPABASE_SERVICE_ROLE_KEY` & `GEMINI_*` env schema; `(term, domain)` normalizer; Gemini REST gateway; cache-first registry orchestrator (including `level_3` lazy-fill hook); `vitest` setup + CI integration.

**Out of scope:** Public `/api/*` endpoints and UI components (`S-01`); predefined disambiguation categories and final prompt copy (`S-01`); ASCII accent stripping; automatic LLM retries; per-user history/collections tables (`F-02`, `S-04`, `S-05`).

## Architecture / Approach

```text
Caller (S-01 / S-02)
  -> knowledge-registry.ts (auth userId check + telemetry)
       1. concept-key.ts (NFC, pl lowercase, 1..80 chars, 1..6 words)
       2. Supabase SELECT on (normalized_term, domain) [< 500 ms SLA]
       3. On miss -> llm-gateway.ts (Gemini REST fetch, thinkingBudget: 0, 8000 ms abort) [< 3000 ms SLA]
       4. Service-role INSERT ON CONFLICT DO NOTHING (+ canonical re-read on race)
```

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Database Schema, Env Contract & Test Harness | `public.concepts` migration + RLS, `seed.sql`, `Database` types, `createAdminClient`, `astro:env` fields, `vitest` + CI | Keeping all new env vars `optional: true` so secret-free CI builds still pass. |
| 2. Term/Domain Normalization & Gemini LLM Gateway | Polish-aware `(term, domain)` normalizer and `workerd`-safe Gemini REST client with `astro/zod` + timeout/SLA unit tests | Passing `strictTypeChecked` ESLint on untyped `fetch` payloads and disabling Gemini thinking latency. |
| 3. Global Knowledge Registry Contract & Verification | Cache-first `knowledge-registry.ts` (`resolveConcept`, `resolveConceptLevel3`), race handling, `AGENTS.md` update, full CI check | Preserving first-write immutability on concurrent cache misses and `level_3 IS NULL` updates. |

**Prerequisites:** Node `v26.13.0` (`npm install`); Docker optional for `npx supabase db reset` manual check; Google AI Studio `GEMINI_API_KEY` optional for manual live probe.
**Estimated effort:** ~1–2 focused implementation sessions across 3 phases.

## Open Risks & Assumptions

- Google AI Pro credits must be claimed in Google AI Studio (`aistudio.google.com`) and supplied as `GEMINI_API_KEY` (consumer Gemini web cookies cannot authenticate Worker requests).
- Cross-region Worker-to-Supabase round-trips depend on Cloudflare Smart Placement (`wrangler.jsonc`) and co-locating the Supabase Cloud project in Europe to stay under `< 500 ms` on cached reads.

## Success Criteria (Summary)

- Repeated lookups for normalized equivalents (e.g., `"  Port? "` and `"port"` in the same domain) return the stored `public.concepts` entry in `< 500 ms` with zero Gemini `fetch` calls.
- Cache misses generate validated JSON via `gemini-2.5-flash` (`thinkingBudget: 0`), abort cleanly at `8000 ms`, record `generation_ms` and `< 3000 ms` SLA status, and never overwrite an existing row under concurrent requests.
- `npm test`, `npm run lint`, `npx astro sync && npx astro check`, and secret-free `npm run build` all pass cleanly.
