# UI Dashboard Contract Implementation Plan

## Overview

Establish the Tailwind v4 + `shadcn/ui` design-system contract on `/dashboard` in dark cosmic mode, split the 1,218-line `FeynmanWorkspace.tsx` monolith into a state/API hook and focused UI components, wire `?term=` deep-linking from `MindTreeCanvas` / `index.astro`, surface silent API failures, and verify all 7 interactive states through a `/kitchen-sink` visual gate.

## Current State Analysis

- **Dead token file & polarity mismatch (`Charge 1`)**: `src/styles/global.css:6-111` defines a complete 32-token `:root`/`.dark`/`@theme inline` system, but `src/layouts/Layout.astro:14` omits `class="dark"` on `<html>`. Meanwhile `src/pages/dashboard.astro:9` applies a hardcoded `bg-cosmic` gradient (`#0a0e1a` / `#0f1529`) and `dashboard.astro` + `FeynmanWorkspace.tsx` contain **97** literal color/palette hits (`bg-white/10`, `text-blue-100`, `bg-blue-500`, `bg-emerald-500`, `border-red-400/40`), causing `Button` `variant="outline"` to resolve `hover:text-accent-foreground` against light-mode `:root` (`oklch(0.205 0 0)`).
- **Missing shared primitives (`Charge 2`)**: `src/components/ui/` contains only `button.tsx` and `LibBadge.astro`. `dashboard.astro:12-17` and 13 sites in `FeynmanWorkspace.tsx` use raw `<button>` elements without `focus-visible:ring-*`, `<select>` (`:1012`) and collection `<input>` (`:1119`) use `focus:outline-none` without a focus ring, disabled chips (`:691, 708, 885, 987`) lack `disabled:pointer-events-none`, and inline errors (`:1131`) lack `role="alert"` and `aria-describedby`.
- **Silent API errors & missing empty state (`Charge 3`)**: `FeynmanWorkspace.tsx:87-100, 113-125, 145-157, 464-535` swallow history/collections fetch and delete errors, and nothing renders below the search card when `!isLoading && !result && !errorMessage` (`:772-1037`).
- **Monolith & disconnected entry links (`Charge 4`)**: `FeynmanWorkspace.tsx:1-1218` mixes 25 `useState` hooks with all UI sections, and `src/pages/index.astro:55, 93` / `src/components/MindTreeCanvas.tsx:268-273` link to plain `/dashboard` without `?term=`.
- **Missing `AGENTS.md` UI rules (`Charge 5`)**: `AGENTS.md:14-16` documents `cn()` and `src/components/ui/` but omits `src/styles/global.css`, literal-color bans, `.dark` polarity, and visual gate rules.

## Desired End State

- `<html>` in `Layout.astro` activates `.dark`, and `src/styles/global.css` maps the cosmic dark palette (surface, card, primary, muted, border, ring, destructive, destructive-foreground, warning, success) into `.dark` and `@theme inline` with zero raw hexes in views.
- `/dashboard` uses `shadcn/ui` primitives (`Button`, `Card`, `Input`, `Label`, `Badge`, `Alert`, `Skeleton`, `Select`) and semantic tokens exclusively (**0** hardcoded literal hits in `dashboard.astro` and `src/components/dashboard/*`).
- `FeynmanWorkspace.tsx` is a thin shell delegating state/API logic to `src/hooks/useFeynmanWorkspace.ts` and presentation to `src/components/dashboard/*`.
- Clicking a concept in `MindTreeCanvas` / `index.astro` navigates to `/dashboard?term=<label>`, prefilling the search input and opening Step 2 domain suggestions.
- `/kitchen-sink` renders all 7 interactive states (`default`, `hover`, `focus-visible`, `disabled`, `error`, `empty`, `loading`) side-by-side and passes desktop + mobile (`390x844`) visual verification.
- `AGENTS.md` documents the UI contract so future sessions stay on the tokens and shared components.

## What We're NOT Doing

- Rebranding or refactoring unrelated pages (`/`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email`) beyond adding `?term=` link params in `index.astro` / `MindTreeCanvas.tsx` and enabling `.dark` in `Layout.astro`.
- Adding a light/dark theme toggle UI (the app remains dark-first in cosmic mode).
- Installing `@playwright/test` if not already present (the visual gate uses `/kitchen-sink` + `playwright-cli` / manual browser screenshots).
- Changing backend API schemas or Supabase RLS policies.

## Implementation Approach

Follow the `10x-ui` phase ordering strictly: **Environment/Library → Token Values & Guardrails → One View (`/dashboard` refactor + split + `?term=`) → 7-State Matrix & Visual Gate**. Each of the 5 charges from `research.md` maps directly to a phase below; none are deferred.

---

## Phase 1: Environment & Shared UI Primitives

### Overview

Install the missing `shadcn/ui` primitives (`card`, `input`, `label`, `badge`, `alert`, `skeleton`, `select`) into `src/components/ui/` using the repo's `components.json` configuration (`new-york`, Tailwind v4 CSS variables, `lucide-react`). *(Addresses Charge 2 prerequisite.)*

### Changes Required:

#### 1. Add `shadcn/ui` primitives
**Files**: `src/components/ui/{card,input,label,badge,alert,skeleton,select}.tsx` (plus any Radix peer deps installed by `shadcn`)
**Intent**: Provide accessible, token-backed React primitives in `src/components/ui/` so `/dashboard` never needs raw `<input>`, `<select>`, card `<div>`s, badge `<span>`s, alert `<div>`s, or `animate-pulse` skeletons.
**Contract**: Run `npx shadcn@latest add card input label badge alert skeleton select --yes` (or per-component if interactive), verify all generated files import `cn` from `@/lib/utils` and contain zero Next.js `"use client"` directives.

### Success Criteria:

#### Automated Verification:
- Missing primitives exist in `src/components/ui/`: `card.tsx`, `input.tsx`, `label.tsx`, `badge.tsx`, `alert.tsx`, `skeleton.tsx`, `select.tsx`
- No `"use client"` directives in `src/components/ui/*.tsx`
- Type/template check passes: `npx astro sync && npx astro check`
- Existing unit tests pass: `npm test`

#### Manual Verification:
- Inspect generated `src/components/ui/*` components to confirm they use semantic Tailwind v4 tokens (`bg-card`, `border-input`, `ring-ring`, `text-destructive`)

---

## Phase 2: Token Values & Dark Polarity

### Overview

Activate dark mode polarity in `Layout.astro`, map the cosmic dark palette and missing functional tokens (`--destructive-foreground`, `--warning`, `--warning-foreground`, `--success`, `--success-foreground`) into `src/styles/global.css` (`.dark` + `@theme inline`), make `bg-cosmic` token-backed, and codify the UI contract in `AGENTS.md`. *(Addresses Charge 1 and Charge 5.)*

### Changes Required:

#### 1. Enable `.dark` polarity in root layout
**File**: `src/layouts/Layout.astro`
**Intent**: Ensure `:root` `.dark` CSS variables are active on rendered pages so `shadcn/ui` primitives (`outline`, `ghost`, `ring`, `destructive`) resolve against dark-mode tokens instead of light-mode `:root` defaults.
**Contract**: Add `class="dark"` to `<html lang="pl" class="dark">` (or keep `lang="en"` if required by existing smoke checks — verify `scripts/smoke.mjs` first).

#### 2. Cosmic dark tokens & functional colors
**File**: `src/styles/global.css`
**Intent**: Align `.dark` OKLCH values with the cosmic navy aesthetic (deep navy `--background`/`--card`, high-contrast `--foreground`/`--card-foreground`, bright cosmic blue `--primary`, `--ring`, plus `--destructive-foreground`, `--warning`, `--warning-foreground`, `--success`, `--success-foreground`) and publish all new tokens in `@theme inline`. Replace raw hexes in `@utility bg-cosmic` with token-backed CSS variables (`var(--cosmic-top)`, `var(--cosmic-mid)` or `var(--background)`/`var(--secondary)`). Add a short attribution comment naming `ui-dashboard-contract` / `shadcn/ui` OKLCH source.
**Contract**: Every semantic role used by `/dashboard` (`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `warning`, `success`, `border`, `input`, `ring` + `-foreground` pairs) is defined in `.dark` and published in `@theme inline`.

#### 3. Codify UI contract in `AGENTS.md`
**File**: `AGENTS.md`
**Intent**: Keep future agents on the token and shared-component contract across sessions.
**Contract**: Extend the `UI & styling` section in `AGENTS.md` (not inside `GEMINI.md`'s `10x-cli` managed block) with: token source (`src/styles/global.css` `:root`/`.dark`/`@theme inline`), ban on literal colors/arbitrary values in views, requirement to check `src/components/ui/` before creating primitives, and reference to `/kitchen-sink` + the 7-state matrix.

### Success Criteria:

#### Automated Verification:
- `npx astro sync && npx astro check` passes
- `npm run build` succeeds
- `npm run lint` passes

#### Manual Verification:
- `AGENTS.md` contains the UI contract block outside any `10x-cli` managed markers
- Inspect `src/styles/global.css` to confirm `:root`/`.dark` hold values, `@theme inline` publishes `--color-*`, and `bg-cosmic` has no hardcoded hex literals

---

## Phase 3: `/dashboard` View Contract, Split & `?term=` Flow

### Overview

Replace the raw sign-out `<button>` in `src/pages/dashboard.astro` with `Button`, split `FeynmanWorkspace.tsx` (1,218 lines) into `src/hooks/useFeynmanWorkspace.ts` and focused `src/components/dashboard/*` modules, migrate all 97 hardcoded literals to semantic tokens and `shadcn/ui` primitives, and wire `?term=` deep-linking from `MindTreeCanvas.tsx` and `index.astro`. *(Addresses Charge 2 and Charge 4.)*

### Changes Required:

#### 1. Dashboard page shell
**File**: `src/pages/dashboard.astro`
**Intent**: Replace the hardcoded sign-out `<button>` (`:12-17`) with `Button` (`variant="outline"`), and pass any server-read `?term=` query param (or let the client island read `window.location.search`) cleanly.
**Contract**: `src/pages/dashboard.astro` contains **0** hardcoded literal color hits from the `10x-ui` scan.

#### 2. Extract state & API hook
**File**: `src/hooks/useFeynmanWorkspace.ts` (new)
**Intent**: Move the 25 `useState` hooks, 6 refs, mount effects (`GET /api/history`, `GET /api/collections`), handlers (`suggest-domains`, `resolve`, `level3`, `collections`, `history`, `retry`), and `?term=` URL initialization out of `FeynmanWorkspace.tsx`.
**Contract**: On mount, if `new URLSearchParams(window.location.search).get("term")` is non-empty (trimmed), prefill `term` and automatically trigger `suggest-domains` (Step 2 disambiguation) once; expose typed state, error states, and action handlers to `FeynmanWorkspace.tsx`.

#### 3. Focused dashboard UI components
**Files**:
- `src/components/dashboard/SearchDisambiguationCard.tsx` (new)
- `src/components/dashboard/ExplanationLevels.tsx` (new)
- `src/components/dashboard/HistoryPanel.tsx` (new)
- `src/components/dashboard/CollectionsPanel.tsx` (new)
- `src/components/dashboard/WorkspaceEmptyState.tsx` (new)
- `src/components/FeynmanWorkspace.tsx` (refactored thin orchestrator)
**Intent**: Replace all raw `<button>`, `<input>`, `<select>`, card `<div>`s, badge `<span>`s, alert `<div>`s, and `animate-pulse` divs with `Button`, `Card`, `Input`, `Label`, `Select`, `Badge`, `Alert`, and `Skeleton` from `src/components/ui/`, using only semantic tokens (`bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`, `ring-ring`, etc.).
**Contract**: Hardcoded-value scan on `src/pages/dashboard.astro`, `src/components/FeynmanWorkspace.tsx`, and `src/components/dashboard/*.tsx` returns **0** hits.

#### 4. Landing Mind Tree `?term=` deep-links
**Files**: `src/components/MindTreeCanvas.tsx`, `src/pages/index.astro`
**Intent**: Pass the clicked concept label as `/dashboard?term=<encodeURIComponent(label)>` from `MindTreeCanvas.tsx:268-273` (and keep `/dashboard` fallback for generic CTA buttons in `index.astro`).
**Contract**: Clicking a concept node in `MindTreeCanvas` navigates to `/dashboard?term=<label>` and opens Step 2 domain suggestions for that concept.

### Success Criteria:

#### Automated Verification:
- Hardcoded-value scan (`grep -nE ...`) on `src/pages/dashboard.astro`, `src/components/FeynmanWorkspace.tsx`, and `src/components/dashboard/*.tsx` returns **0** hits
- `npx astro sync && npx astro check` passes
- `npm test` passes
- `npm run lint` passes

#### Manual Verification:
- Clicking a concept in `MindTreeCanvas` opens `/dashboard?term=...` with the term prefilled and Step 2 domain chips loaded
- `/dashboard` renders with dark cosmic styling, `outline` button hover text remains high-contrast, and all panels work end-to-end

---

## Phase 4: 7-State Matrix, Error Surfacing & Visual Gate

### Overview

Surface silent API failures (`history`, `collections`, delete mutations) via destructive `Alert`s with retry, ensure every interactive control satisfies the 7-state matrix (`default`, `hover`, `focus-visible`, `disabled`, `error`, `empty`, `loading`), add a `/kitchen-sink` route rendering all 7 states side-by-side, and pass the desktop + mobile (`390x844`) screenshot gate. *(Addresses Charge 2 and Charge 3.)*

### Changes Required:

#### 1. Error surfacing & 7-state completion in dashboard components
**Files**: `src/hooks/useFeynmanWorkspace.ts`, `src/components/dashboard/{SearchDisambiguationCard,ExplanationLevels,HistoryPanel,CollectionsPanel,WorkspaceEmptyState}.tsx`
**Intent**:
- Surface non-OK / network errors on `GET /api/history`, `GET /api/collections`, and delete/clear mutations using `Alert` (`variant="destructive"`) with a retry or dismiss action.
- Render `WorkspaceEmptyState` with 2–3 clickable example terms when `!isLoading && !result && !errorMessage`.
- Ensure all controls have `focus-visible:ring-ring/50`, `disabled:pointer-events-none disabled:opacity-50` (including chips and mutating inputs/selects/delete buttons), `aria-invalid` + `aria-describedby` on errored inputs, `aria-expanded` always boolean (`Boolean(expandedCollectionIds[id])`), and `Skeleton` loaders matching single-column card geometry.
**Contract**: Every cell in the 7-state matrix (`default`, `hover`, `focus-visible`, `disabled`, `error`, `empty`, `loading`) is implemented and verifiable.

#### 2. Kitchen-sink visual gate route
**Files**: `src/pages/kitchen-sink.astro` (new), `src/components/dashboard/DashboardKitchenSink.tsx` (new)
**Intent**: Render the `/dashboard` workspace states (`default`, `hover`, `focus-visible`, `disabled`, `error`, `empty`, `loading`) side-by-side in one view for rapid visual inspection and desktop/mobile screenshotting.
**Contract**: `/kitchen-sink` renders without auth redirect (or in dev/preview) and displays all 7 labeled state sections using the exact same `src/components/dashboard/*` and `src/components/ui/*` components.

### Success Criteria:

#### Automated Verification:
- Hardcoded-value scan on `src/pages/dashboard.astro`, `src/pages/kitchen-sink.astro`, `src/components/FeynmanWorkspace.tsx`, and `src/components/dashboard/*.tsx` returns **0** hits
- `npx astro sync && npx astro check` passes
- `npm test` and `npm run build` pass
- `npm run lint` passes

#### Manual Verification:
- All 7 states (`default`, `hover`, `focus-visible`, `disabled`, `error`, `empty`, `loading`) verified visually on `/kitchen-sink`
- Desktop (`1280x800`+) and mobile (`390x844`) screenshots captured and reviewed for contrast, focus rings, layout shift, and zero overflow

---

## Testing Strategy

### Unit Tests:
- Existing Vitest suite (`npm test`) continues to pass; add/update unit tests if helper functions (e.g., `?term=` query parser) are extracted.

### Integration / Visual Gate:
- Hardcoded-value scan (`grep -nE ...`) confirms drop from **97** literals to **0**.
- `/kitchen-sink` rendered and screenshotted at desktop and `390x844` mobile widths (via `playwright-cli` or browser inspection).

### Manual Testing Steps:
1. Open `/dashboard` logged out → verify 302 redirect to `/auth/signin`.
2. Open `/dashboard` logged in with empty history/collections → verify `WorkspaceEmptyState` with clickable example terms.
3. Click a concept node on `/` (`MindTreeCanvas`) → verify `/dashboard?term=...` prefills and opens Step 2 domain chips.
4. Tab through all controls on `/dashboard` → verify visible `--ring` focus indicators on every button, chip, input, select, and accordion.
5. Open `/kitchen-sink` at desktop and `390x844` → verify all 7 states (`default`, `hover`, `focus-visible`, `disabled`, `error`, `empty`, `loading`) and contrast.

## References

- Audit research: `context/changes/ui-dashboard-contract/research.md`
- Change identity: `context/changes/ui-dashboard-contract/change.md`
- Token source: `src/styles/global.css:1-124`
- UI primitives: `src/components/ui/button.tsx:1-50`, `components.json:1-21`
- Target view: `src/pages/dashboard.astro:1-22`, `src/components/FeynmanWorkspace.tsx:1-1218`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Environment & Shared UI Primitives

#### Automated

- [x] 1.1 Install missing primitives in src/components/ui/ (card, input, label, badge, alert, skeleton, select) — c6858a7
- [x] 1.2 Verify no "use client" directives in src/components/ui/*.tsx — c6858a7
- [x] 1.3 Run npx astro sync && npx astro check — c6858a7
- [x] 1.4 Run npm test — c6858a7

#### Manual

- [x] 1.5 Inspect generated src/components/ui/* components for semantic token usage — c6858a7

### Phase 2: Token Values & Dark Polarity

#### Automated

- [x] 2.1 Run npx astro sync && npx astro check — 94319b9
- [x] 2.2 Run npm run build — 94319b9
- [x] 2.3 Run npm run lint — 94319b9

#### Manual

- [x] 2.4 Verify AGENTS.md contains UI contract rules outside 10x-cli managed markers — 97d4420
- [x] 2.5 Verify src/styles/global.css defines .dark values, publishes via @theme inline, and bg-cosmic has no raw hexes — 97d4420

### Phase 3: `/dashboard` View Contract, Split & `?term=` Flow

#### Automated

- [x] 3.1 Run hardcoded-value scan on dashboard.astro, FeynmanWorkspace.tsx, and src/components/dashboard/*.tsx (0 hits) — 96f7f45
- [x] 3.2 Run npx astro sync && npx astro check — 96f7f45
- [x] 3.3 Run npm test — 96f7f45
- [x] 3.4 Run npm run lint — 96f7f45

#### Manual

- [x] 3.5 Verify MindTreeCanvas concept click navigates to /dashboard?term=... and loads Step 2 domain chips — 97d4420
- [x] 3.6 Verify /dashboard dark cosmic styling and outline button hover contrast — 97d4420

### Phase 4: 7-State Matrix, Error Surfacing & Visual Gate

#### Automated

- [x] 4.1 Run hardcoded-value scan across dashboard and kitchen-sink files (0 hits) — 97d4420
- [x] 4.2 Run npx astro sync && npx astro check — 97d4420
- [x] 4.3 Run npm test && npm run build — 97d4420
- [x] 4.4 Run npm run lint — 97d4420

#### Manual

- [x] 4.5 Verify all 7 states (default, hover, focus-visible, disabled, error, empty, loading) on /kitchen-sink — 97d4420
- [x] 4.6 Capture and review desktop and mobile (390x844) screenshots of /kitchen-sink and /dashboard — 97d4420
