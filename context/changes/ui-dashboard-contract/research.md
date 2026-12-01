---
date: 2026-12-01T21:39:00+01:00
researcher: Antigravity
git_commit: 578c3fa58cc62759f1ba0840016bd0522bad7c33
branch: main
repository: 10xdevs
topic: "UI contract audit for /dashboard (ui-dashboard-contract)"
tags: [research, ui, design-system, tailwind, shadcn, dashboard]
status: complete
last_updated: 2026-12-01
last_updated_by: Antigravity
---

# Research: UI contract audit for `/dashboard` (`ui-dashboard-contract`)

**Date**: 2026-12-01T21:39:00+01:00
**Researcher**: Antigravity
**Git Commit**: 578c3fa58cc62759f1ba0840016bd0522bad7c33
**Branch**: main
**Repository**: 10xdevs

## Research Question

Conduct a two-way UI audit (`Source → views` and `View → source`) of `/dashboard` ([src/pages/dashboard.astro](file:///mnt/Dane/Projekty/10xdevs/src/pages/dashboard.astro) and [src/components/FeynmanWorkspace.tsx](file:///mnt/Dane/Projekty/10xdevs/src/components/FeynmanWorkspace.tsx)) against the design-system contract in [src/styles/global.css](file:///mnt/Dane/Projekty/10xdevs/src/styles/global.css) and `src/components/ui/`, inspect entry-point/accidental-architecture behavior and `AGENTS.md` UI rules, and record 3–5 actionable charges under `## Charges`.

## Summary

The `/dashboard` view fits the **fresh starter with a dead token file** pattern: `src/styles/global.css:6-111` defines a complete 32-token shadcn/ui Tailwind v4 theme (`:root`, `.dark`, `@theme inline`), and `components.json:1-21` configures `new-york` style with `lucide` icons, yet `dashboard.astro` and `FeynmanWorkspace.tsx` record **97** hardcoded color/palette literal hits and **1** contract import (`Button` at `FeynmanWorkspace.tsx:2`, overridden with literal `bg-blue-500`/`bg-emerald-500`/`bg-red-500/20` classes on every usage). Because `src/layouts/Layout.astro:14` never sets `class="dark"` on `<html>` while `dashboard.astro:9` applies a hardcoded dark `bg-cosmic` gradient (`src/styles/global.css:113-115`), `Button` variants that rely on semantic tokens (`outline`, `ghost`) evaluate against light-mode `:root` variables—causing near-black `hover:text-accent-foreground` text over dark surfaces. Five concrete charges below capture the token/theme mismatch, missing shared primitives, silent API error/empty-state gaps, monolithic view/entry-link issues, and missing `AGENTS.md` UI guardrails.

## Charges

1. **Charge 1 — Missing tokens & light/dark polarity mismatch (`Missing tokens`)**
   - **Location:** `src/layouts/Layout.astro:14`, `src/styles/global.css:6-73, 113-115`, `src/pages/dashboard.astro:9`, `src/components/FeynmanWorkspace.tsx:609-1216` (97 literal hits across `dashboard.astro` and `FeynmanWorkspace.tsx`, including `FeynmanWorkspace.tsx:612, 648, 744, 756, 764, 941, 1051`).
   - **User impact:** Because `.dark` is omitted on `<html>` while `/dashboard` paints a hardcoded dark `bg-cosmic` backdrop with `white/*` and `blue-*/emerald-*/red-*` literals, `Button` `variant="outline"` instances (`FeynmanWorkspace.tsx:761, 938, 1048`) resolve `hover:text-accent-foreground` to light-mode `--accent-foreground` (`oklch(0.205 0 0)`), turning button labels dark and nearly unreadable on hover.

2. **Charge 2 — Missing shared components & inconsistent interactive states (`Missing shared component`)**
   - **Location:** `src/pages/dashboard.astro:12-17` (raw `<button>`), `src/components/FeynmanWorkspace.tsx:622, 629-644, 682-715, 754-768, 824-826, 1005-1019, 1039, 1101` (missing `Input`, `Label`, `Select`, `Card`, `Badge`, `Alert`, `Skeleton`; 13 raw `<button>` sites without `focus-visible:ring-*`).
   - **User impact:** Keyboard users lose visible focus rings on the collection `<select>` (`FeynmanWorkspace.tsx:1012`), new-collection `<input>` (`:1119`), and raw `<button>` controls, while disabled chips (`:691, 708, 885, 987`) lack `disabled:pointer-events-none` and inline errors (`:1131`) lack `role="alert"` and `aria-describedby`.

3. **Charge 3 — Silent API failures & missing workspace empty state (`Accidental architecture`)**
   - **Location:** `src/components/FeynmanWorkspace.tsx:87-100, 113-125, 145-157, 464-535` (silent error swallowing on history/collections fetches and delete mutations) and `FeynmanWorkspace.tsx:772-1037` (nothing rendered below the search card when `!isLoading && !result && !errorMessage`).
   - **User impact:** When history or collection requests fail, or when a user opens `/dashboard` before searching, the UI either shows misleading empty-list copy (`"Brak zapisanych wyszukiwań."`) with no error/retry or leaves the main workspace blank with no onboarding prompt.

4. **Charge 4 — Monolithic workspace & disconnected landing links (`Accidental architecture`)**
   - **Location:** `src/components/FeynmanWorkspace.tsx:1-1218` (25 `useState` hooks and all dashboard sections in one file), `src/pages/dashboard.astro:10-20` (standalone sign-out form instead of shared header), and `src/pages/index.astro:55, 93` / `src/components/MindTreeCanvas.tsx:268-273` (`href="/dashboard"` without query params; `FeynmanWorkspace.tsx` does not read `window.location.search`).
   - **User impact:** Clicking a concept node on the landing Mind Tree navigates to `/dashboard` without prefilling or resolving that concept, leaving the user at an empty search box. *(Note: splitting the 1,218-line monolith or wiring URL query prefill may be deferred if scoped out of the first visual contract pass.)*

5. **Charge 5 — Missing UI contract rules in `AGENTS.md` (`Accidental architecture`)**
   - **Location:** `AGENTS.md:14-16` (covers `cn()` and `src/components/ui/` directory, but omits `src/styles/global.css`, literal-color bans, `.dark` polarity, and 7-state/visual-gate expectations).
   - **User impact:** Without explicit repository rules pointing future agents to `src/styles/global.css` and forbidding literal palette classes, subsequent feature slices will reintroduce hardcoded Tailwind colors and break contrast and state consistency.

## Detailed Findings

### 1. Source → Views (`src/styles/global.css`, `src/components/ui/`, `components.json`)

- **`src/styles/global.css:4, 6-111`**: Defines `:root` (light) and `.dark` (dark) values for `--radius` (`0.625rem`) and 32 color tokens (`--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1`..`--chart-5`, and 8 `--sidebar*` tokens), all published via `@theme inline`. Note that `--destructive-foreground`, `--warning`, and `--success` are not defined in `global.css`.
- **`src/styles/global.css:113-115`**: Defines `@utility bg-cosmic` with hardcoded hex values (`linear-gradient(to bottom, #0a0e1a, #0f1529, #0a0e1a)`).
- **`src/layouts/Layout.astro:14, 21-35`**: Renders `<html lang="en">` without `class="dark"`, so `.dark` tokens in `global.css:41-73` are inactive on `/dashboard`.
- **`components.json:1-21` & `src/components/ui/`**: Configured for `new-york` style, `cssVariables: true`, and `lucide` icons (`lucide-react` is in `package.json:31` but unused on `/dashboard`). `src/components/ui/` contains only **2** files: `button.tsx:1-50` and `LibBadge.astro:1-13` (unused on `/dashboard`).
- **Contract usage on `/dashboard`**: `src/pages/dashboard.astro` has **0** `src/components/ui/*` imports and **0** direct semantic color tokens. `src/components/FeynmanWorkspace.tsx` imports **1** UI primitive (`Button` at `:2`) and renders it **10** times (`:645, 744, 759, 936, 1020, 1046, 1085, 1121, 1157, 1195`), overriding colors with literal classes on every instance and using **0** direct `bg-card`, `text-muted-foreground`, `border-border`, `border-input`, `bg-destructive`, or `ring-ring` classes.

### 2. View → Source & 7-State Matrix (`/dashboard`)

- **Hardcoded-value scan**: **97** hits across `src/pages/dashboard.astro` and `src/components/FeynmanWorkspace.tsx` (e.g., `bg-white/10`, `border-white/20`, `text-white`, `text-blue-100/*`, `from-blue-200 to-purple-200`, `bg-blue-500`, `bg-emerald-500`, `border-red-400/40 bg-red-500/15`, `bg-slate-900/80`).
- **7-State Matrix observations on `/dashboard`**:
  - **`default`**: Hardcoded dark glassmorphism (`dashboard.astro:9`, `FeynmanWorkspace.tsx:609-1216`) without `.dark` on `<html>`.
  - **`hover`**: `Button` `variant="outline"` (`761, 938, 1048`) inherits `hover:text-accent-foreground` (`button.tsx:16`) against light-mode `--accent-foreground` (`global.css:21`), degrading contrast; collapsible accordion headers (`836-869, 950-971`) lack `hover:*` feedback.
  - **`focus-visible`**: 13 raw `<button>` sites in `FeynmanWorkspace.tsx` (`682, 702, 790, 802, 836, 855, 878, 900, 950, 980, 1069, 1144, 1179`) and `dashboard.astro:12-17` lack `focus-visible:ring-*`; inputs (`642, 737`) use hardcoded `focus:ring-blue-400/30` / `focus:ring-purple-400/30`; select (`1012`) and collection input (`1119`) use `focus:outline-none` with no focus ring.
  - **`disabled`**: Raw domain/prerequisite buttons (`691, 708, 885, 987`) omit `disabled:pointer-events-none`; raw inputs (`642, 737`) omit `disabled:cursor-not-allowed`; collection create input (`1110-1120`), select (`1005-1019`), and delete `<Button>`s (`1085, 1157, 1195`) lack `disabled` bindings during async mutations.
  - **`error`**: Resolve/Level 3 alerts (`753-769, 930-946`) use `red-*` instead of `--destructive`; collection creation error (`1131`) lacks `role="alert"`, `aria-invalid`, and `aria-describedby`; collection save errors (`401, 424, 1034`) render in `text-blue-100`; history/collections initial fetches (`96-100, 115-125, 147-157`) and delete mutations (`469-534`) swallow errors silently.
  - **`empty`**: Main workspace renders nothing below the search card when `!isLoading && !result && !errorMessage` (`772-1037`); sub-panels have inline empty text (`1030-1032, 1060-1061, 1135-1136, 1170-1171`).
  - **`loading`**: Domain pills (`669-678`), main explanation (`772-780` — 2-column skeleton grid mismatching single-column result cards at `834-896`), and Level III (`915-928`) use raw `bg-white/*` `animate-pulse` divs; History (`1058-1059`) and Collections (`1133-1134`) show plain loading text.

### 3. Entry-point, Accidental Architecture & Agent Rules

- **Logged-out entry (`src/middleware.ts:4, 9-22`)**: `PROTECTED_ROUTES = ["/dashboard"]` redirects unauthenticated requests (or requests when Supabase env vars are missing) to `/auth/signin` (302).
- **Direct link (`src/pages/index.astro:55, 93`, `src/components/MindTreeCanvas.tsx:268-273`)**: Links to plain `href="/dashboard"`; neither `dashboard.astro` nor `FeynmanWorkspace.tsx` reads query parameters.
- **Agent rules (`AGENTS.md:14-16`, `GEMINI.md:5-16`)**: `AGENTS.md` enforces `cn()` and `src/components/ui/` (`npx shadcn@latest add [name]`), but does not reference `src/styles/global.css`, forbid literal colors/arbitrary values, or document the 7-state matrix / visual gate. `GEMINI.md` carries the `<!-- BEGIN @przeprogramowani/10x-cli -->` managed block, so new repo UI rules belong in `AGENTS.md`.

## Code References

- `src/styles/global.css:4-124` — `:root`, `.dark`, `@theme inline` tokens, `@utility bg-cosmic`, and `@layer base`.
- `src/layouts/Layout.astro:14` — `<html lang="en">` without `.dark` class.
- `src/pages/dashboard.astro:8-21` — `/dashboard` wrapper, raw `<button>` sign-out form, and `FeynmanWorkspace` mount.
- `src/components/FeynmanWorkspace.tsx:1-1218` — Monolithic workspace island (96 of 97 literal hits, 13 raw `<button>` sites, 7-state gaps).
- `src/components/ui/button.tsx:1-50` — Only React UI primitive currently in `src/components/ui/`.
- `src/middleware.ts:4, 18-22` — `/dashboard` auth guard redirecting to `/auth/signin`.
- `AGENTS.md:14-16` — Existing UI & shadcn conventions.

## Architecture Insights

- Because `global.css` already defines full `:root` and `.dark` shadcn variables and `components.json` is configured for `new-york` + `lucide-react`, `/dashboard` should adopt the existing token contract (activating `.dark` or aligning the dark cosmic surface tokens in `global.css`) and install missing primitives via `npx shadcn@latest add` (`card`, `input`, `label`, `badge`, `alert`, `skeleton`, `select`), rather than running `shadcn init` or inventing a second palette.

## Historical Context (from prior changes)

- `context/changes/bootstrap-verification/verification.md:4-8, 50` — Cloned `10x-astro-starter` with `src/styles/global.css`, `button.tsx`, `LibBadge.astro`, and `Welcome.astro` (`bg-cosmic`, `bg-white/5`, `text-blue-100/60`).
- `context/changes/core-feynman-disambiguation/plan.md:11, 17, 121-129` — Built `FeynmanWorkspace.tsx` using only `cn()` + `Button` while replicating `Welcome.astro` literal glass classes.
- `context/changes/lazy-academic-level/plan.md:59-62`, `context/changes/prerequisite-concepts-navigation/plan.md:29-33`, `context/changes/personal-search-history/plan.md:66-68`, `context/changes/thematic-collections/plan.md:59-61`, `context/changes/dynamic-domain-suggestions/plan.md:18-19`, `context/changes/workspace-ux-refinements/plan.md:5-10` — Incrementally appended features directly into `FeynmanWorkspace.tsx`.
- `context/archive/2026-11-28-user-data-isolation-contract/plan.md:9, 22` — Preserved `/dashboard` middleware redirect and added `F-02` rules to `AGENTS.md` without UI rules.

## Related Research

- None (`ui-dashboard-contract` is the first UI contract audit in `context/changes/`).

## Open Questions

- Should `/dashboard` keep its dark cosmic aesthetic by enabling `.dark` on `<html>` (or on the dashboard container) and tuning `--background` / `--card` / `--primary` in `src/styles/global.css`, or should it adopt a light/toggleable theme?
- Should Charge 4 (splitting `FeynmanWorkspace.tsx` and wiring `?term=` query params from `MindTreeCanvas`) be addressed in this change or marked **deferred** in `plan.md` to keep this change focused on the visual contract and 7-state matrix?
