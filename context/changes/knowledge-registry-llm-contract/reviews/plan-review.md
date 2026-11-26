<!-- PLAN-REVIEW-REPORT -->
# Plan Review: Knowledge Registry & LLM Gateway Contract Implementation Plan

- **Plan**: `context/changes/knowledge-registry-llm-contract/plan.md`
- **Mode**: Deep
- **Date**: 2026-11-25
- **Verdict**: SOUND (updated from REVISE after fixing F1–F4)
- **Findings**: 1 critical, 2 warnings, 1 observation

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| End-State Alignment | PASS |
| Lean Execution | PASS (was WARNING; F3 fixed) |
| Architectural Fitness | PASS |
| Blind Spots | PASS (was FAIL; F1 fixed) |
| Plan Completeness | PASS (was WARNING; F2, F4 fixed) |

## Grounding
Grounding: 7/7 paths ✓, 4/4 symbols ✓, brief↔plan ✓

## Findings

### F1 — `access: "public"` inlines `GEMINI_*` defaults at build time

- **Severity**: ❌ CRITICAL
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 1 — 3. Environment Schema & Local Template
- **Detail**: Plan declares `GEMINI_MODEL` and `GEMINI_TIMEOUT_MS` with `context: "server", access: "public"`. In `astro` 7.4.4 (`vite-plugin-env.js:115-126`) + `@astrojs/cloudflare` 14.4.3, every `access: "public"` field is statically inlined into `dist/server/` at `astro build` time, causing runtime overrides in `.dev.vars` (`astro preview`) or Cloudflare Worker secrets/bindings to be ignored. Using `access: "secret"` with `optional: true` and `default` reads live Worker `env` at runtime while keeping non-optional TypeScript types.
- **Fix**: Change `GEMINI_MODEL` and `GEMINI_TIMEOUT_MS` in `astro.config.mjs` from `access: "public"` to `access: "secret"` (retaining `optional: true` and `default`).
- **Decision**: FIXED

### F2 — Hand-written `Database` interfaces collapse PostgREST to `never`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 1 — 2. Checked-In Database Types & Supabase Client Factories
- **Detail**: In `@supabase/supabase-js` 2.118.0 (`index.d.mts:18-29,55-59`) under TypeScript 6.0.3, `GenericTable` requires `Row: Record<string, unknown>` plus `Relationships: GenericRelationship[]`, and `GenericSchema` requires `Views` and `Functions`. Using `interface ConceptRow` or omitting `Relationships: []`, `Views`, or `Functions` collapses `Schema` to `never` (`TS2353`).
- **Fix**: Specify in Phase 1.2's Contract that `Database`, `ConceptRow`, `ConceptInsert`, and `ConceptUpdate` use `type` aliases (not `interface`) and include `Relationships: []`, `Views: Record<string, never>`, and `Functions: Record<string, never>`.
- **Decision**: FIXED

### F3 — Unused `waitUntil` option on synchronous registry contract

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Lean Execution
- **Location**: Phase 3 — 1. Global Knowledge Registry Service & Telemetry Contract
- **Detail**: Phase 3.1 adds `waitUntil?: (promise: Promise<unknown>) => void` to `knowledge-registry.ts`, but `resolveConcept` and `resolveConceptLevel3` both `await` `.upsert(...).select().maybeSingle()` and `.update(...)` synchronously before returning `ConceptEntry`. Accepting an uncalled parameter trips `@typescript-eslint/no-unused-vars` (`eslint.config.js:27-36`).
- **Fix**: Drop `waitUntil` from `knowledge-registry.ts` in `F-01` and introduce it only if streaming background writes are added later.
- **Decision**: FIXED

### F4 — ESLint `unbound-method` on spies & lazy `astro:env` reads

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Critical Implementation Details & Phase 1.4 / Phase 2.2
- **Detail**: (1) `eslint.config.js:17` (`strictTypeChecked`) enforces `@typescript-eslint/unbound-method: error` on `src/**/*.test.ts`, so `expect(llmGateway.generateStructured).toHaveBeenCalledTimes(0)` fails `npm run lint` unless `LlmGateway` uses property-arrow method types; (2) `createAdminClient()` and `createGeminiGateway()` must read `astro:env/server` lazily per call so `workerd` runtime `env` bindings and Vitest stub mutations work without `vi.resetModules()`; and (3) `vitest` must match installed Vite `8.3.5`.
- **Fix**: Record lazy per-call `astro:env/server` reads, property-arrow `LlmGateway` signatures, and Vite-8-compatible `vitest` in `Critical Implementation Details` / Phase 1.4 & 2.2.
- **Decision**: FIXED
