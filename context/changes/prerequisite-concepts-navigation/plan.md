# Prerequisite Concepts Navigation Implementation Plan

## Overview

Implement Slice `S-03` (`prerequisite-concepts-navigation`) from `context/foundation/roadmap.md`: interactive prerequisite concept chips and parent-child navigation (`US-01`, `FR-007`). Inside `FeynmanWorkspace.tsx`, clicking any prerequisite chip under *"Wymagania wstępne"* resolves that prerequisite in the active domain via `POST /api/concepts/resolve`, pushes the current concept onto a local navigation stack (breadcrumb / *"Wróć"*), and lets the user traverse back up to parent concepts.

## Current State Analysis

- `src/components/FeynmanWorkspace.tsx` (`S-01` + `S-02`) currently renders `result.entry.prerequisites` as non-interactive `<span>` badges.
- `POST /api/concepts/resolve` (`S-01`) already supports resolving any `{ term, domain }` pair, returning cached entries in `< 500 ms` or generating new ones via Gemini.

## Desired End State

1. Prerequisite chips in `src/components/FeynmanWorkspace.tsx` are interactive `<button>` elements (disabled while `isLoading`) that navigate to the clicked prerequisite concept within the current `result.entry.domain`.
2. A local `navigationHistory` stack tracks visited parent concepts (`{ term, domain, result }`), rendering a compact breadcrumb / *"Wróć"* bar when `navigationHistory.length > 0` so the user can return to any ancestor concept without re-fetching.
3. Starting a fresh search from the Step 1/Step 2 form resets `navigationHistory`, and an `AbortController` guards `resolveConcept` against stale responses from rapid prerequisite clicks.

## What We're NOT Doing

- **No persistent DB search history or collections**: Belongs to `S-04` and `S-05`.
- **No new backend endpoint**: Reuses `POST /api/concepts/resolve` (`S-01`).
- **No `"use client"` directives** in React 19 islands (`AGENTS.md`).

---

## Phase 1: Interactive Prerequisite Navigation & Breadcrumb Stack

### Changes Required:
- **`src/components/FeynmanWorkspace.tsx`**:
  - Add `navigationHistory` state (`Array<ResolveConceptSuccessResponse>`) and `resolveAbortRef` (`AbortController | null`).
  - Convert prerequisite `<span>` chips to interactive `<button>` elements calling `handlePrerequisiteClick(prerequisite)`, which pushes the current `result` onto `navigationHistory`, updates `term` / domain state, and calls `resolveConcept(prerequisite, result.entry.domain, { preserveHistory: true })`.
  - Render a breadcrumb / *"Wróć"* navigation bar above the result header whenever `navigationHistory.length > 0`, allowing instant back-navigation to any parent concept.
  - Reset `navigationHistory` when submitting a new search from the main form.

### Success Criteria:
- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`
- `npm run build`
- Manual: Sign in on `/dashboard`, resolve `"Port"` -> `"Sieci i Infrastruktura"`, click a prerequisite chip, verify it loads the child concept and *"Wróć"* / breadcrumb returns to `"Port"`.

---

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands.

### Phase 1: Interactive Prerequisite Navigation & Breadcrumb Stack
- [x] 1.1 Full test suite passes: npm test
- [x] 1.2 Type checking passes: npx astro sync && npx astro check
- [x] 1.3 Linting passes: npm run lint
- [x] 1.4 Production Worker bundle builds cleanly: npm run build
- [ ] 1.5 Manual verification on `/dashboard`
