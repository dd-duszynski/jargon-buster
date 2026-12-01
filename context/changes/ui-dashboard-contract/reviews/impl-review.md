<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: UI Dashboard Contract

- **Plan**: context/changes/ui-dashboard-contract/plan.md
- **Scope**: Full plan (Phases 1–4 of 4)
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-12-01
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 3 observations

## Verdicts

| Dimension | Verdict |
|---|---|
| Plan Adherence | WARNING |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | WARNING |
| Success Criteria | PASS |

## Findings

### F1 — MindTreeCanvas.tsx still uses literal colors and lacks focus-visible

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Pattern Consistency
- **Location**: src/components/MindTreeCanvas.tsx:99-270
- **Detail**: `MindTreeCanvas.tsx` (touched in Phase 3 for `?term=` links) still contains raw palette classes (`bg-slate-950/60`, `border-white/15`, `text-indigo-200`), literal `rgba()` shadow, hardcoded SVG hexes, a raw `<a>` instead of `<Button asChild>`, and no `focus-visible` indicator on leaf `<g role="button" tabIndex={0}>` (`:191-213`).
- **Fix A ⭐ Recommended**: Refactor `MindTreeCanvas.tsx` to semantic tokens, `<Button asChild size="sm">`, and `focus-visible` ring styling.
  - Strength: Brings every touched component into full `AGENTS.md` compliance and fixes keyboard focus visibility on the landing tree.
  - Tradeoff: Touches `/` landing visuals, which were originally scoped out of this `/dashboard` change.
  - Confidence: HIGH — tokens and `Button` already exist in `global.css` and `src/components/ui/button.tsx`.
  - Blind spot: Needs a quick visual check on `/` after token migration.
- **Fix B**: Defer `MindTreeCanvas.tsx` styling to a dedicated `/` landing UI change.
  - Strength: Keeps `ui-dashboard-contract` strictly scoped to `/dashboard`.
  - Tradeoff: Leaves literal colors and missing `focus-visible` on `/` until a follow-up change.
  - Confidence: HIGH — `/` was listed under "What We're NOT Doing".
  - Blind spot: None significant.
- **Decision**: FIXED (Fix A)

### F2 — Missing AbortController unmount cleanups in useFeynmanWorkspace.ts

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/hooks/useFeynmanWorkspace.ts:93-95, 240-281
- **Detail**: The `initialSeedTerm` `useEffect` (`:240-281`) does not return `() => { controller.abort(); }`, and `suggestAbortRef`, `resolveAbortRef`, and `level3AbortRef` (`:93-95`) are not aborted on unmount.
- **Fix**: Return `() => { controller.abort(); }` from the `initialSeedTerm` effect and add an unmount cleanup aborting `suggestAbortRef.current`, `resolveAbortRef.current`, and `level3AbortRef.current`.
- **Decision**: FIXED

### F3 — Unguarded error state updates in fetchLevel3

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/hooks/useFeynmanWorkspace.ts:699-719
- **Detail**: In `fetchLevel3`, `!response.ok` (`:699-704`) and `catch` (`:713-718`) call `setLevel3ErrorMessage` and `setIsLevel3Open(false)` without checking `controller.signal.aborted || level3AbortRef.current !== controller`, risking stale error updates if superseded.
- **Fix**: Guard both branches with `if (controller.signal.aborted || level3AbortRef.current !== controller) return;`.
- **Decision**: FIXED

### F4 — aria-expanded omits "false" before first toggle in CollectionsPanel.tsx

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/components/dashboard/CollectionsPanel.tsx:134, 145
- **Detail**: `const isExpanded = expandedCollectionIds[collection.id];` evaluates to `undefined` before first toggle, causing React to omit `aria-expanded` instead of rendering `aria-expanded="false"` as planned.
- **Fix**: Change line 134 to `const isExpanded = expandedCollectionIds[collection.id] ?? false;` (satisfies both ESLint and boolean `aria-expanded`).
- **Decision**: FIXED

### F5 — Missing active state preview in DashboardKitchenSink.tsx

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/dashboard/DashboardKitchenSink.tsx:135-550
- **Detail**: `AGENTS.md` specifies `/kitchen-sink` covers `default, hover, focus-visible, active, disabled, loading, error/empty`, while `DashboardKitchenSink.tsx` omits an explicit `active` state preview.
- **Fix**: Add an `active` state button/chip preview alongside `hover` and `focus-visible` in `DashboardKitchenSink.tsx`.
- **Decision**: FIXED

### F6 — Unencoded URL path params in useFeynmanWorkspace.ts

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/hooks/useFeynmanWorkspace.ts:579, 641
- **Detail**: `collectionId` (`/api/collections/${collectionId}`) and `id` (`/api/history/${id}`) are interpolated without `encodeURIComponent(...)`, unlike line 603.
- **Fix**: Wrap `collectionId` and `id` with `encodeURIComponent(...)` on lines 579 and 641.
- **Decision**: FIXED
