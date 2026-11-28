# Core Feynman Disambiguation Implementation Plan

## Overview

Implement Slice `S-01` (`core-feynman-disambiguation`, North Star) from `context/foundation/roadmap.md`: the complete end-to-end Feynman explanation flow (`US-01`, `FR-003`, `FR-004`, `FR-005`, `FR-009`). An authenticated user on `/dashboard` enters a scientific or technical term, selects one of 7 predefined domains (or enters a custom domain via *"Inna dziedzina"*), and receives Level I (everyday analogy) and Level II (practical engineering/business usage) explanations—served from `public.concepts` in `< 500 ms` on repeat lookups or generated via `gemini-3.8-flash` / configured Gemini model on miss.

## Current State Analysis

- `src/lib/concept-key.ts`, `src/lib/llm-gateway.ts`, and `src/lib/knowledge-registry.ts` (`F-01`) provide normalized `(term, domain)` keys, Gemini REST calls, cache-first lookup, race-safe `ON CONFLICT DO NOTHING` persistence, and SLA telemetry.
- `src/lib/auth-guard.ts` (`F-02`) provides `requireAuthenticatedSession(context)` and `authErrorResponse()` for JSON `/api/*` routes.
- `src/pages/dashboard.astro` currently renders a placeholder card; `src/components/ui/` has `button.tsx` and `LibBadge.astro`.

## Desired End State

1. `src/lib/feynman-prompt.ts` defines the 7 predefined disambiguation domains and builds Polish Feynman prompts instructing Gemini to return Level I (everyday analogy for a 10-year-old, zero jargon), Level II (practical engineering/business usage), and 2–4 prerequisite concepts.
2. `src/pages/api/concepts/resolve.ts` exposes `POST /api/concepts/resolve`, enforcing `requireAuthenticatedSession(context)`, validating `{ term, domain }` with `astro/zod`, calling `createKnowledgeRegistry().resolveConcept(...)`, and mapping validation/gateway/registry errors to clean JSON HTTP statuses (`400`, `401`, `429`, `502`, `503`, `504`).
3. `src/components/feynman/FeynmanWorkspace.tsx` (mounted in `src/pages/dashboard.astro`) implements the two-step inline flow (term input -> mandatory domain chips + *"Inna dziedzina"* -> `POST /api/concepts/resolve`), skeleton loading state, Level I & II cards, cache/latency badge, retryable Polish error banner, and disabled/placeholder hooks for `S-02` (Level III tab) and `S-03` (prerequisites list).
4. Unit tests cover prompt construction and `/api/concepts/resolve`, and `npm test`, `npm run lint`, `npx astro check`, and `npm run build` pass cleanly.

## What We're NOT Doing

- **No lazy Level III generation endpoint or interactive tab fetch**: Level III UI/API belongs to `S-02` (`lazy-academic-level`); `S-01` renders a placeholder/disabled tab hook only.
- **No clickable prerequisite navigation**: `S-03` (`prerequisite-concepts-navigation`) owns clickable prerequisite traversal; `S-01` stores `prerequisites` in DB and may display them as non-interactive chips/list.
- **No search history or collections UI/DB**: Belongs to `S-04` and `S-05`.
- **No `"use client"` directives** in React 19 islands (`AGENTS.md`).

## Implementation Approach

1. **Prompt & Domain Contract (Phase 1)**: Create `src/lib/feynman-prompt.ts` with the 7 predefined domains and Polish Feynman prompt builder, verified by `src/lib/feynman-prompt.test.ts`.
2. **Concept Resolution API Endpoint (Phase 2)**: Create `src/pages/api/concepts/resolve.ts` wiring `requireAuthenticatedSession`, `astro/zod` body validation, `createAdminClient()`, `createGeminiGateway()`, and `createKnowledgeRegistry()`, verified by `src/pages/api/concepts/resolve.test.ts`.
3. **Feynman Workspace UI & Full Verification (Phase 3)**: Build `src/components/feynman/FeynmanWorkspace.tsx`, mount it in `src/pages/dashboard.astro` (with a direct link from `Welcome.astro` when signed in), and run full automated gates + manual browser check.

## Phase 1: Prompt & Domain Contract

### Overview

Define the canonical list of 7 predefined domains and the Polish Feynman prompt builder in `src/lib/feynman-prompt.ts` with unit tests.

### Changes Required:

#### 1. Predefined Domains & Polish Feynman Prompt Builder

**File**: `src/lib/feynman-prompt.ts`, `src/lib/feynman-prompt.test.ts`

**Intent**: Provide a single source of truth for the 7 predefined disambiguation domains and generate structured Polish Feynman prompts for `resolveConcept`.

**Contract**:
- Exports `PREDEFINED_DOMAINS` (`readonly` array of `{ id: string; label: string }` for: `Programowanie i IT`, `Sieci i Infrastruktura`, `AI i Dane`, `Matematyka`, `Fizyka`, `Chemia i Biologia`, `Biznes i Produkt`).
- Exports `buildFeynmanCorePrompt(key: ConceptKey): LlmPromptRequest` returning `{ systemInstruction, prompt, temperature: 0.2 }` instructing Gemini in Polish to produce:
  - `level1`: everyday analogy understandable by a 10-year-old, zero technical jargon.
  - `level2`: concrete engineering/business application and how it works in practice.
  - `prerequisites`: array of 2–4 foundational prerequisite concept names.
- `src/lib/feynman-prompt.test.ts` verifies all 7 domains are present and `buildFeynmanCorePrompt` includes `displayTerm`, `domain`, Level I/II instructions, and 2–4 prerequisites constraint.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: npm test
- Type checking passes: npx astro sync && npx astro check
- Linting passes: npm run lint

#### Manual Verification:

- None required for Phase 1

**Implementation Note**: Proceed to Phase 2 once all automated checks pass.

---

## Phase 2: Concept Resolution API Endpoint

### Overview

Implement `POST /api/concepts/resolve` to authenticate callers, validate `{ term, domain }`, and resolve explanations via `knowledge-registry.ts`.

### Changes Required:

#### 1. `POST /api/concepts/resolve` Handler

**File**: `src/pages/api/concepts/resolve.ts`, `src/pages/api/concepts/resolve.test.ts`

**Intent**: Expose the authenticated JSON endpoint that `FeynmanWorkspace.tsx` calls after domain disambiguation.

**Contract**:
- `POST: APIRoute` calls `requireAuthenticatedSession(context)` (returns `401` or `503` JSON on failure).
- Parses JSON body with `astro/zod` (`term: z.string()`, `domain: z.string()`); returns `400` (`INVALID_INPUT`) on malformed JSON or missing fields.
- Calls `createKnowledgeRegistry({ readerClient: session.supabase, adminClient: createAdminClient(), llmGateway: createGeminiGateway() }).resolveConcept({ userId: session.user.id, term, domain, buildPrompt: buildFeynmanCorePrompt })`.
- Maps errors to JSON `{ error: { code, message } }`: `ConceptValidationError` -> `400`, `LlmGatewayError`: `TIMEOUT` -> `504`, `RATE_LIMITED` -> `429`, `UNCONFIGURED` -> `503`, `UPSTREAM_ERROR`/`INVALID_RESPONSE` -> `502`; `KnowledgeRegistryError`: `UNAUTHENTICATED` -> `401`, `UNCONFIGURED` -> `503`, `DATABASE_ERROR` -> `502`.
- Returns `200` JSON `{ entry, telemetry }`.
- `src/pages/api/concepts/resolve.test.ts` tests `401`, `400` (bad JSON & `ConceptValidationError`), `200` (cache hit & miss), `504` (`TIMEOUT`), and `429` (`RATE_LIMITED`).

### Success Criteria:

#### Automated Verification:

- Unit tests pass: npm test
- Type checking passes: npx astro sync && npx astro check
- Linting passes: npm run lint

#### Manual Verification:

- None required for Phase 2

**Implementation Note**: Proceed to Phase 3 once all automated checks pass.

---

## Phase 3: Feynman Workspace UI & Full Verification

### Overview

Build `FeynmanWorkspace.tsx`, mount it in `/dashboard`, and verify the complete vertical slice end-to-end.

### Changes Required:

#### 1. Feynman Workspace React Island & `/dashboard` Integration

**File**: `src/components/feynman/FeynmanWorkspace.tsx`, `src/pages/dashboard.astro`

**Intent**: Deliver the two-step disambiguation and Level I/II explanation UI on `/dashboard` using Tailwind 4 + `cn()` + `Button` (`src/components/ui/button.tsx`).

**Contract**:
- `FeynmanWorkspace.tsx` (React 19 island, NO `"use client"`):
  - Step 1: Search input + `"Wyjaśnij"` button; submitting reveals/focuses Step 2 (7 domain chips from `PREDEFINED_DOMAINS` + `"Inna dziedzina"` toggle with custom text input + submit). No API call fires before domain selection.
  - Loading state: Skeleton cards matching Level I & II layout while `POST /api/concepts/resolve` is in flight.
  - Result state: Renders `displayTerm` + `domain` badge, cache/LLM latency badge (`telemetry.source`, `telemetry.latencyMs`), Level I card (*"Poziom I — Intuicja"*), Level II card (*"Poziom II — Praktyka inżynieryjna"*), non-interactive prerequisites chips (`S-03` placeholder), and a disabled `"Poziom III — Formalizm akademicki (wkrótce)"` tab (`S-02` placeholder).
  - Error state: Inline Polish error banner with `"Spróbuj ponownie"` button that retries with preserved `term` and `domain`.
- `src/pages/dashboard.astro` mounts `<FeynmanWorkspace client:load userEmail={user?.email ?? ""} />` inside `Layout`.

### Success Criteria:

#### Automated Verification:

- Full test suite passes: npm test
- Type checking passes: npx astro sync && npx astro check
- Linting passes: npm run lint
- Production Worker bundle builds cleanly: npm run build

#### Manual Verification:

- Sign in locally, visit `/dashboard`, enter `"Port"`, verify disambiguation blocks generation until domain is chosen, pick `"Sieci i Infrastruktura"`, and confirm Level I & II render and repeat lookup returns from cache

**Implementation Note**: Pause after automated verification for manual browser verification before committing Phase 3.

---

## Testing Strategy

### Unit Tests:
- `src/lib/feynman-prompt.test.ts` and `src/pages/api/concepts/resolve.test.ts`.

### Manual Testing Steps:
1. Run `npm run dev` with local Supabase + `.dev.vars`, sign in, and test `"Port"` -> `"Sieci i Infrastruktura"` -> Level I & II -> repeat lookup on `/dashboard`.

## References

- Change identity: `context/changes/core-feynman-disambiguation/change.md`
- Roadmap (`S-01`): `context/foundation/roadmap.md:46,105-116`
- PRD (`US-01`, `FR-003`..`FR-005`, `FR-009`): `context/foundation/prd.md:46-87`
- Foundation modules: `src/lib/knowledge-registry.ts`, `src/lib/llm-gateway.ts`, `src/lib/auth-guard.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Prompt & Domain Contract

#### Automated

- [x] 1.1 Unit tests pass: npm test — 4c03ee1
- [x] 1.2 Type checking passes: npx astro sync && npx astro check — 4c03ee1
- [x] 1.3 Linting passes: npm run lint — 4c03ee1

#### Manual

- [x] 1.4 None required for Phase 1 — 4c03ee1

### Phase 2: Concept Resolution API Endpoint

#### Automated

- [x] 2.1 Unit tests pass: npm test — 4342a75
- [x] 2.2 Type checking passes: npx astro sync && npx astro check — 4342a75
- [x] 2.3 Linting passes: npm run lint — 4342a75

#### Manual

- [x] 2.4 None required for Phase 2 — 4342a75

### Phase 3: Feynman Workspace UI & Full Verification

#### Automated

- [x] 3.1 Full test suite passes: npm test
- [x] 3.2 Type checking passes: npx astro sync && npx astro check
- [x] 3.3 Linting passes: npm run lint
- [x] 3.4 Production Worker bundle builds cleanly: npm run build

#### Manual

- [ ] 3.5 Sign in locally, visit `/dashboard`, enter `"Port"`, verify disambiguation blocks generation until domain is chosen, pick `"Sieci i Infrastruktura"`, and confirm Level I & II render and repeat lookup returns from cache
