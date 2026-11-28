# Thematic Collections Implementation Plan

## Overview

Implement Slice `S-05` (`thematic-collections`) from `context/foundation/roadmap.md`: single-level user-owned thematic collections (`FR-008`, `F-02`). Authenticated users can create collections, save resolved concepts into a collection, browse their collections and saved concepts, and remove items or collections.

## Current State Analysis

- `src/lib/auth-guard.ts` (`F-02`) provides `requireAuthenticatedSession(context)`.
- `public.concepts` stores shared concept explanations; `FeynmanWorkspace.tsx` renders resolved concepts and search history (`S-04`).
- No `collections` or `collection_items` tables or `/api/collections` endpoints exist yet.

## Desired End State

1. `supabase/migrations/20261128010000_create_collections.sql` creates `public.collections` and `public.collection_items` with `auth.uid() = user_id` RLS policies, and `src/lib/database.types.ts` includes both tables.
2. `src/lib/collections.ts` provides `listCollections`, `createCollection`, `deleteCollection`, `addConceptToCollection`, and `removeConceptFromCollection` using exclusively the cookie-scoped `supabase` client (`F-02`).
3. `GET/POST /api/collections`, `DELETE /api/collections/[id]`, `POST /api/collections/[id]/items`, and `DELETE /api/collections/[id]/items/[conceptId]` enforce `requireAuthenticatedSession(context)` and `user_id` isolation.
4. `src/components/FeynmanWorkspace.tsx` renders a *"Zapisz w kolekcji"* action on resolved concepts and a *"Moje kolekcje"* panel to create collections, browse saved concepts, and remove items/collections.

## What We're NOT Doing

- **No nested/multi-level folders**: Single-level collections only (`FR-008`).
- **No `createAdminClient()` in private collection endpoints**: Strictly forbidden by `F-02` / `AGENTS.md`.
- **No `"use client"` directives** in React 19 islands (`AGENTS.md`).

---

## Phase 1: Database Migration, Types & Collections Service

### Changes Required:
- **`supabase/migrations/20261128010000_create_collections.sql`**:
  - Create `public.collections` (`id`, `user_id`, `name`, `created_at`) with unique `(user_id, name)` and RLS (`SELECT`, `INSERT`, `DELETE` for `auth.uid() = user_id`).
  - Create `public.collection_items` (`id`, `user_id`, `collection_id`, `concept_id`, `display_term`, `domain`, `added_at`) with unique `(collection_id, concept_id)` and RLS (`SELECT`, `INSERT`, `DELETE` for `auth.uid() = user_id`).
- **`src/lib/database.types.ts`**:
  - Add `collections` and `collection_items` definitions.
- **`src/lib/collections.ts` & `src/lib/collections.test.ts`**:
  - Implement service functions + `CollectionsError` with unit tests.

### Success Criteria:
- `npm test`, `npx astro sync && npx astro check`, `npm run lint`

---

## Phase 2: Collections API Endpoints

### Changes Required:
- **`src/pages/api/collections/index.ts` & `index.test.ts`**: `GET` (list collections with items) & `POST` (create collection `{ name }`).
- **`src/pages/api/collections/[id].ts` & `[id].test.ts`**: `DELETE` (delete collection).
- **`src/pages/api/collections/[id]/items.ts` & `items.test.ts`**: `POST` (add `{ conceptId, displayTerm, domain }`), `DELETE` (remove `?conceptId=...` or `{ conceptId }`).

### Success Criteria:
- `npm test`, `npx astro sync && npx astro check`, `npm run lint`

---

## Phase 3: Collections UI & Full Verification

### Changes Required:
- **`src/components/FeynmanWorkspace.tsx`**:
  - *"Moje kolekcje"* panel (create collection, expand/view items, click item to load concept, delete item/collection).
  - *"Zapisz w kolekcji"* selector/button on the resolved concept card.

### Success Criteria:
- `npm test`, `npx astro sync && npx astro check`, `npm run lint`, `npm run build`
- Manual verification on `/dashboard`

---

## Progress

### Phase 1: Database Migration, Types & Collections Service
- [x] 1.1 Unit tests pass: npm test
- [x] 1.2 Type checking passes: npx astro sync && npx astro check
- [x] 1.3 Linting passes: npm run lint

### Phase 2: Collections API Endpoints
- [ ] 2.1 Unit tests pass: npm test
- [ ] 2.2 Type checking passes: npx astro sync && npx astro check
- [ ] 2.3 Linting passes: npm run lint

### Phase 3: Collections UI & Full Verification
- [ ] 3.1 Full test suite passes: npm test
- [ ] 3.2 Type checking passes: npx astro sync && npx astro check
- [ ] 3.3 Linting passes: npm run lint
- [ ] 3.4 Production Worker bundle builds cleanly: npm run build
- [ ] 3.5 Manual verification on `/dashboard`
