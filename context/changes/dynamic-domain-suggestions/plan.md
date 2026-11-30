# Dynamic Domain Suggestions Implementation Plan

## Overview

Implement Slice `S-07` (`dynamic-domain-suggestions`) from `context/foundation/roadmap.md`: when the user enters a term in Step 1 and clicks *"Wyjaśnij"*, the backend asks Gemini for 4–6 most likely Polish domains for that specific term (with graceful fallback to `PREDEFINED_DOMAINS` on error), and `FeynmanWorkspace.tsx` renders those dynamic domain chips alongside *"Inna dziedzina"*.

## Phase 1: Domain Suggester Service & API Endpoint

### Changes Required:
- **`src/lib/domain-suggester.ts` & `src/lib/domain-suggester.test.ts`**:
  - `suggestDomainsForTerm(term, options?)`: calls Gemini `generateContent` with `x-goog-api-key`, `thinkingBudget: 0`, `responseSchema` (`domains: string[]`), and `AbortSignal.timeout`.
- **`src/pages/api/concepts/suggest-domains.ts` & `src/pages/api/concepts/suggest-domains.test.ts`**:
  - `POST: APIRoute`: `requireAuthenticatedSession(context)`, validates `{ term }` with `astro/zod`, calls `suggestDomainsForTerm`, falls back to `PREDEFINED_DOMAINS` labels on LLM error (`200 { domains, source: "llm" | "fallback" }`).

## Phase 2: Workspace Integration & Full Verification

### Changes Required:
- **`src/components/FeynmanWorkspace.tsx`**:
  - On Step 1 submit (*"Wyjaśnij"*), fetch `POST /api/concepts/suggest-domains` (with `AbortController` + loading chips skeleton), then render the returned domain chips + *"Inna dziedzina"*.

## Progress

### Phase 1: Domain Suggester Service & API Endpoint
- [ ] 1.1 Unit tests pass: npm test
- [ ] 1.2 Type checking passes: npx astro sync && npx astro check
- [ ] 1.3 Linting passes: npm run lint

### Phase 2: Workspace Integration & Full Verification
- [ ] 2.1 Full test suite passes: npm test
- [ ] 2.2 Type checking passes: npx astro sync && npx astro check
- [ ] 2.3 Linting passes: npm run lint
- [ ] 2.4 Production Worker bundle builds cleanly: npm run build
