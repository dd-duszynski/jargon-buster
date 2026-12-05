# Alternative Level I Analogy Implementation Plan

## Overview

Implement Slice `S-09` (`alternative-level1-analogy`) from `context/foundation/roadmap.md`: on-demand generation of an alternative Level I (everyday intuition) analogy when the canonical Level I metaphor does not click with the user (`FR-008`). On `/dashboard`, clicking the alternative analogy control inside the Level I card triggers `POST /api/concepts/alternative-analogy`, avoids previously shown metaphors, displays a loading indicator and inline error recovery, and lets the user switch between the original and generated analogies without overwriting the canonical `level_1` row in `public.concepts`.

## Current State Analysis

- `src/lib/feynman-prompt.ts` defines `buildFeynmanCorePrompt` and `buildFeynmanLevel3Prompt` using `FEYNMAN_SYSTEM_INSTRUCTION`.
- `src/lib/llm-gateway.ts` exposes `LlmGateway` and `createGeminiGateway()` with `generateFeynmanCore` and `generateFeynmanLevel3`, enforcing `x-goog-api-key`, `thinkingBudget: 0`, `responseSchema`, `astro/zod` validation, `AbortSignal.timeout`, zero retries, and SLA telemetry (`LLM_SLA_THRESHOLD_MS`).
- `src/pages/api/concepts/level3.ts` establishes the authenticated JSON endpoint pattern (`requireAuthenticatedSession`, `astro/zod`, `ConceptValidationError` and `LlmGatewayError` status mapping).
- `src/hooks/useFeynmanWorkspace.ts`, `src/components/FeynmanWorkspace.tsx`, and `src/components/dashboard/ExplanationLevels.tsx` manage and render Levels I–III using semantic OKLCH tokens and `shadcn/ui` primitives.

## Desired End State

1. `src/lib/feynman-prompt.ts` exports `buildAlternativeLevel1Prompt(key: ConceptKey, previousAnalogies: readonly string[]): LlmPromptRequest` (`temperature: 0.7`) instructing Gemini in Polish to produce a fresh everyday analogy for a 10-year-old while explicitly avoiding metaphors in `previousAnalogies`.
2. `src/lib/llm-gateway.ts` exposes `generateAlternativeLevel1` on `LlmGateway` and `createGeminiGateway()` using `responseSchema` (`{ level1: string }`), `astro/zod` validation, `thinkingBudget: 0`, `AbortSignal.timeout`, zero retries, and SLA telemetry.
3. `src/pages/api/concepts/alternative-analogy.ts` exposes `POST /api/concepts/alternative-analogy`, guarded by `requireAuthenticatedSession(context)`, validating `{ term, domain, previousAnalogies? }` (up to 5 items) with `astro/zod` and `buildConceptKey()`, calling `createGeminiGateway().generateAlternativeLevel1(...)` without modifying `public.concepts`, and returning `200` `{ analogy, telemetry }` (or `400`/`401`/`429`/`502`/`503`/`504` JSON errors).
4. `src/hooks/useFeynmanWorkspace.ts`, `src/components/FeynmanWorkspace.tsx`, and `src/components/dashboard/ExplanationLevels.tsx` wire `alternativeAnalogies`, `activeAnalogyIndex`, `isAlternativeAnalogyLoading`, and `alternativeAnalogyError`, allowing users to request new analogies on demand, recover from errors, and switch between original and alternative analogies using semantic OKLCH tokens and `shadcn/ui` primitives.

## What We're NOT Doing

- **No overwriting canonical `public.concepts.level_1`**: Alternative analogies are session-ephemeral and never mutate the global knowledge registry.
- **No database schema changes**: No new tables or migrations are needed for `FR-008`.
- **No `"use client"` directives** in React 19 islands (`AGENTS.md`).

---

## Phase 1: Alternative Level I Prompt & Gateway Contract

### Changes Required:

- **`src/lib/feynman-prompt.ts` & `src/lib/feynman-prompt.test.ts`**:
  - Export `buildAlternativeLevel1Prompt(key: ConceptKey, previousAnalogies: readonly string[]): LlmPromptRequest` (`temperature: 0.7`) instructing Gemini in Polish to produce a genuinely different everyday analogy for a 10-year-old while avoiding metaphors in `previousAnalogies`.
  - Add unit tests in `src/lib/feynman-prompt.test.ts`.
- **`src/lib/llm-gateway.ts` & `src/lib/llm-gateway.test.ts`**:
  - Export `FeynmanAlternativeLevel1Output`, `feynmanAlternativeLevel1Schema`, `FEYNMAN_ALTERNATIVE_LEVEL1_RESPONSE_SCHEMA`, `buildAlternativeLevel1Request`, and add `generateAlternativeLevel1` to `LlmGateway` and `createGeminiGateway()`.
  - Update existing `LlmGateway` test mocks (`knowledge-registry.test.ts`, `level3.test.ts`, `resolve.test.ts`) and add `generateAlternativeLevel1` unit tests in `src/lib/llm-gateway.test.ts`.

### Success Criteria:

- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`

---

## Phase 2: Alternative Analogy API Endpoint

### Changes Required:

- **`src/pages/api/concepts/alternative-analogy.ts` & `src/pages/api/concepts/alternative-analogy.test.ts`**:
  - Implement `POST: APIRoute` with `requireAuthenticatedSession(context)`, `astro/zod` validation for `{ term, domain, previousAnalogies? }` (max 5 items), `buildConceptKey()`, `buildAlternativeLevel1Prompt()`, and `createGeminiGateway().generateAlternativeLevel1()`.
  - Return `200` `{ analogy, telemetry }` without touching `public.concepts` or `createKnowledgeRegistry()`.
  - Map `ConceptValidationError` (`400`) and `LlmGatewayError` (`429`/`502`/`503`/`504`) consistently with `src/pages/api/concepts/level3.ts`.
  - Add unit/contract tests in `src/pages/api/concepts/alternative-analogy.test.ts`.

### Success Criteria:

- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`

---

## Phase 3: Workspace Level I Analogy Switcher & Full Verification

### Changes Required:

- **`src/hooks/useFeynmanWorkspace.ts`**:
  - Add `alternativeAnalogies`, `activeAnalogyIndex`, `isAlternativeAnalogyLoading`, `alternativeAnalogyError`, request/retry/selection handlers, abort-on-navigation/unmount, and state reset on new concept resolution or back-navigation.
- **`src/components/FeynmanWorkspace.tsx` & `src/components/dashboard/ExplanationLevels.tsx`**:
  - Render the Level I alternative analogy trigger button, loading skeleton, inline error alert with retry, and analogy switcher between `"Oryginalna"` and `"Alternatywa #N"` using semantic OKLCH tokens and `shadcn/ui` primitives.

### Success Criteria:

- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`
- `npm run build`

---

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands.

### Phase 1: Alternative Level I Prompt & Gateway Contract

- [x] 1.1 Prompt builder and gateway contract implemented
- [x] 1.2 Unit tests pass: npm test

### Phase 2: Alternative Analogy API Endpoint

- [x] 2.1 API endpoint implemented without mutating `public.concepts`
- [x] 2.2 API contract tests pass: npm test

### Phase 3: Workspace Level I Analogy Switcher & Full Verification

- [x] 3.1 Workspace hook and Level I UI switcher implemented
- [x] 3.2 Full test suite passes: npm test
- [x] 3.3 Type checking passes: npx astro sync && npx astro check
- [x] 3.4 Linting passes: npm run lint
- [x] 3.5 Production Worker bundle builds cleanly: npm run build
