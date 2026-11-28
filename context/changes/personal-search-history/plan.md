# Personal Search History Implementation Plan

## Overview

Implement Slice `S-04` (`personal-search-history`) from `context/foundation/roadmap.md`: isolated per-user search history with single-entry deletion and full clear (`FR-002`, `F-02`). Authenticated users see their recent searches on `/dashboard`, can click any entry to reload its explanation, delete individual entries, or clear their entire history.

## Current State Analysis

- `src/lib/auth-guard.ts` (`F-02`) provides `requireAuthenticatedSession(context)` and `assertResourceOwner()`.
- `public.concepts` (`supabase/migrations/20261125000000_create_concepts_registry.sql`) stores shared concept explanations.
- No `search_history` table or `/api/history` endpoints exist yet.

## Desired End State

1. `supabase/migrations/20261128000000_create_search_history.sql` creates `public.search_history` with `auth.uid() = user_id` RLS policies (`SELECT`, `INSERT`, `DELETE`) and `src/lib/database.types.ts` reflects the new table.
2. `src/lib/search-history.ts` provides `listSearchHistory`, `recordSearchHistory`, `deleteSearchHistoryEntry`, and `clearSearchHistory` using exclusively the cookie-scoped `supabase` client (`F-02`).
3. `GET /api/history`, `DELETE /api/history`, and `DELETE /api/history/[id]` enforce `requireAuthenticatedSession(context)` and `user_id` isolation; `POST /api/concepts/resolve` records a history entry on success.
4. `src/components/FeynmanWorkspace.tsx` renders a *"Historia wyszukiwań"* panel with click-to-reopen, single-item delete, and *"Wyczyść historię"* actions.

## What We're NOT Doing

- **No `createAdminClient()` in private history endpoints**: Strictly forbidden by `F-02` / `AGENTS.md`.
- **No collections / folders UI**: Belongs to `S-05` (`thematic-collections`).
- **No `"use client"` directives** in React 19 islands (`AGENTS.md`).

---

## Phase 1: Database Migration, Types & Search History Service

### Changes Required:
- **`supabase/migrations/20261128000000_create_search_history.sql`**:
  - Create `public.search_history` (`id`, `user_id`, `concept_id`, `display_term`, `domain`, `searched_at`), index `(user_id, searched_at desc)`, enable RLS, and add `SELECT`/`INSERT`/`DELETE` policies for `auth.uid() = user_id`.
- **`src/lib/database.types.ts`**:
  - Add `search_history` Row/Insert/Update/Relationships definitions.
- **`src/lib/search-history.ts` & `src/lib/search-history.test.ts`**:
  - Implement `listSearchHistory`, `recordSearchHistory`, `deleteSearchHistoryEntry`, `clearSearchHistory`, and `SearchHistoryError` with unit tests.

### Success Criteria:
- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`

---

## Phase 2: History API Endpoints & Resolve Recording

### Changes Required:
- **`src/pages/api/history/index.ts` & `src/pages/api/history/index.test.ts`**:
  - `GET`: returns `{ entries }` (`200`) for `session.user.id`.
  - `DELETE`: clears all history entries for `session.user.id` (`200` `{ deleted: true }`).
- **`src/pages/api/history/[id].ts` & `src/pages/api/history/[id].test.ts`**:
  - `DELETE`: validates `id` param, deletes single entry owned by `session.user.id` (`200` `{ deleted: true }`, or `404` if not found).
- **`src/pages/api/concepts/resolve.ts`**:
  - Best-effort `recordSearchHistory` call after `resolveConcept` succeeds (non-blocking if history insert fails).

### Success Criteria:
- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`

---

## Phase 3: History Panel UI & Full Verification

### Changes Required:
- **`src/components/FeynmanWorkspace.tsx`**:
  - Fetch `GET /api/history` on mount and refresh after `resolveConcept` succeeds.
  - Render *"Historia wyszukiwań"* list with click-to-load (`resolveConcept`), single-entry delete (`DELETE /api/history/[id]`), and *"Wyczyść historię"* (`DELETE /api/history`).

### Success Criteria:
- `npm test`
- `npx astro sync && npx astro check`
- `npm run lint`
- `npm run build`
- Manual: Sign in on `/dashboard`, search terms, verify history updates, delete one entry, clear all, and confirm isolation.

---

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands.

### Phase 1: Database Migration, Types & Search History Service
- [x] 1.1 Unit tests pass: npm test
- [x] 1.2 Type checking passes: npx astro sync && npx astro check
- [x] 1.3 Linting passes: npm run lint

### Phase 2: History API Endpoints & Resolve Recording
- [ ] 2.1 Unit tests pass: npm test
- [ ] 2.2 Type checking passes: npx astro sync && npx astro check
- [ ] 2.3 Linting passes: npm run lint

### Phase 3: History Panel UI & Full Verification
- [ ] 3.1 Full test suite passes: npm test
- [ ] 3.2 Type checking passes: npx astro sync && npx astro check
- [ ] 3.3 Linting passes: npm run lint
- [ ] 3.4 Production Worker bundle builds cleanly: npm run build
- [ ] 3.5 Manual verification on `/dashboard`
