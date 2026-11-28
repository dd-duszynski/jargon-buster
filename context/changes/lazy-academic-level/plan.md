# Lazy Academic Level (Level III) Implementation Plan

## Overview

Implement Slice `S-02` (`lazy-academic-level`) from `context/foundation/roadmap.md`: lazy-loading Level III (academic formalism) for an already-resolved concept (`US-01`, `FR-006`, `FR-009`). On `/dashboard`, clicking the Level III tab triggers `POST /api/concepts/level3` (only when `level3` is not already present), shows a loading skeleton, and renders the academic explanation persisted in `public.concepts`.

## Current State Analysis

- `src/lib/knowledge-registry.ts` (`F-01`) already implements `resolveConceptLevel3({ userId, term, domain, buildPrompt })`, returning cached `level3` if non-null, throwing `KnowledgeRegistryError("NOT_FOUND")` if the concept does not exist, or generating and backfilling `level_3` via `adminClient`.
- `src/pages/api/concepts/resolve.ts` (`S-01`) establishes the authenticated JSON endpoint pattern (`requireAuthenticatedSession`, `astro/zod`, `ConceptValidationError` / `LlmGatewayError` / `KnowledgeRegistryError` mapping).
- `src/components/FeynmanWorkspace.tsx` (`S-01`) currently renders a disabled placeholder button for *"Poziom III — Formalizm akademicki (wkrótce)"*.

## Desired End State

1. `src/lib/feynman-prompt.ts` exports `buildFeynmanLevel3Prompt(key: ConceptKey): LlmPromptRequest` instructing Gemini in Polish to produce a rigorous, academic-level explanation (`level3`) tailored to `key.displayTerm` and `key.domain`.
2. `src/pages/api/concepts/level3.ts` exposes `POST /api/concepts/level3`, enforcing `requireAuthenticatedSession(context)`, validating `{ term, domain }`, calling `createKnowledgeRegistry(...).resolveConceptLevel3(...)`, and returning `200` `{ entry, telemetry }` (or `400`/`401`/`404`/`429`/`502`/`503`/`504` JSON errors).
3. `src/components/FeynmanWorkspace.tsx` enables the Level III tab when a concept is resolved, lazily fetches `POST /api/concepts/level3` on first click (reusing cached `result.entry.level3` on subsequent clicks), shows a skeleton while loading, and renders an inline Polish error banner with `"Spróbuj ponownie"` on failure.

## What We're NOT Doing

- **No clickable prerequisite navigation**: Belongs to `S-03` (`prerequisite-concepts-navigation`).
- **No search history or collections**: Belongs to `S-04` and `S-05`.
- **No `"use client"` directives** in React 19 islands (`AGENTS.md`).

---

## Phase 1: Level III Prompt Contract

### Changes Required:
- **`src/lib/feynman-prompt.ts` & `src/lib/feynman-prompt.test.ts`**:
  - Export `buildFeynmanLevel3Prompt(key: ConceptKey): LlmPromptRequest` (`temperature: 0.2`) instructing Gemini in Polish to provide rigorous academic formalism, definitions, and domain-accurate terminology for `key.displayTerm` in `key.domain`.
  - Add unit tests in `src/lib/feynman-prompt.test.ts` verifying `displayTerm`, `domain`, `temperature: 0.2`, and academic/formalism instructions.

### Success Criteria:
- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`

---

## Phase 2: Level III API Endpoint

### Changes Required:
- **`src/pages/api/concepts/level3.ts` & `src/pages/api/concepts/level3.test.ts`**:
  - `POST: APIRoute` calling `requireAuthenticatedSession(context)`, validating `{ term, domain }` with `astro/zod`, calling `createKnowledgeRegistry({ readerClient: session.supabase, adminClient: createAdminClient(), llmGateway: createGeminiGateway() }).resolveConceptLevel3({ userId: session.user.id, term, domain, buildPrompt: buildFeynmanLevel3Prompt })`.
  - Reuse the same error-to-HTTP-status mapping as `resolve.ts` (including `404` for `KnowledgeRegistryError("NOT_FOUND")`).
  - Add unit/contract tests in `src/pages/api/concepts/level3.test.ts` covering `401`, `400`, `404`, `200` (cache hit & miss), `429`, and `504`.

### Success Criteria:
- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`

---

## Phase 3: Workspace Level III Tab & Full Verification

### Changes Required:
- **`src/components/FeynmanWorkspace.tsx`**:
  - Replace the disabled Level III placeholder with an interactive tab/button that lazily calls `POST /api/concepts/level3` when `result.entry.level3 === null`.
  - Display a loading skeleton while fetching, render the Level III card when available (with cache/LLM latency badge), and show an inline Polish error banner with `"Spróbuj ponownie"` on failure.
  - Reset Level III local state when a new concept is resolved.

### Success Criteria:
- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`
- `npm run build`
- Manual: Sign in, resolve a concept on `/dashboard`, click the Level III tab, verify loading skeleton -> academic explanation renders -> repeat click uses cached `level3` without refetching.

---

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands.

### Phase 1: Level III Prompt Contract
- [x] 1.1 Unit tests pass: npm test
- [x] 1.2 Type checking passes: npx astro sync && npx astro check
- [x] 1.3 Linting passes: npm run lint

### Phase 2: Level III API Endpoint
- [x] 2.1 Unit tests pass: npm test
- [x] 2.2 Type checking passes: npx astro sync && npx astro check
- [x] 2.3 Linting passes: npm run lint

### Phase 3: Workspace Level III Tab & Full Verification
- [x] 3.1 Full test suite passes: npm test
- [x] 3.2 Type checking passes: npx astro sync && npx astro check
- [x] 3.3 Linting passes: npm run lint
- [x] 3.4 Production Worker bundle builds cleanly: npm run build
- [ ] 3.5 Manual verification on `/dashboard`
