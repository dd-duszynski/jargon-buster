# Landing Mind Tree Home Implementation Plan

## Overview

Implement Slice `S-08` (`landing-mind-tree-home`) from `context/foundation/roadmap.md`: replace the default `Welcome.astro` template on `/` with a visually striking `Jargon Buster` landing page featuring an interactive SVG/Canvas Mind Tree generated from the authenticated user's `search_history` (grouped by domain around a central hub), or a curated sample Mind Tree with sign-in/sign-up CTAs for guests.

## Phase 1: Mind Tree Component & Home Page Integration

### Changes Required:
- **`src/components/MindTreeCanvas.tsx`**:
  - React 19 island (NO `"use client"`, uses `cn()` from `@/lib/utils`): renders a radial SVG Mind Tree with glowing nodes, domain branches, and leaf concept nodes.
  - Supports interactive hover/click on concept nodes (navigating to `/dashboard` or displaying term/domain details).
  - Accepts `entries: Array<{ id: string; displayTerm: string; domain: string }>` and `isSample?: boolean`.
- **`src/pages/index.astro`**:
  - Checks `Astro.locals.user` and `Astro.locals.supabase`: if signed in, loads up to 18 recent entries via `listSearchHistory(supabase, user.id, 18)` (graceful empty/sample fallback if none yet); if guest, passes a curated sample Mind Tree.
  - Renders hero section, primary CTA (*"Otwórz przestrzeń Feynmana"* -> `/dashboard` or *"Zaloguj się"* / *"Załóż konto"*), and `<MindTreeCanvas client:load ... />`.

## Progress

### Phase 1: Mind Tree Component & Home Page Integration
- [ ] 1.1 Full test suite passes: npm test
- [ ] 1.2 Type checking passes: npx astro sync && npx astro check
- [ ] 1.3 Linting passes: npm run lint
- [ ] 1.4 Production Worker bundle builds cleanly: npm run build
