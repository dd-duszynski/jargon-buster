# UI Dashboard Contract — Plan Brief

> Full plan: `context/changes/ui-dashboard-contract/plan.md`
> Research: `context/changes/ui-dashboard-contract/research.md`

## What & Why

`/dashboard` currently bypasses the repo's Tailwind v4 + `shadcn/ui` token system with **97** hardcoded color/palette literals inside a 1,218-line `FeynmanWorkspace.tsx` monolith, causing broken `outline` button hover contrast, missing focus rings, silent API errors, and disconnected entry links from `MindTreeCanvas`. This change establishes the full design-system contract on `/dashboard` in dark cosmic mode, splits `FeynmanWorkspace.tsx`, wires `?term=` deep-linking, and gates on a 7-state `/kitchen-sink` view.

## Starting Point

`src/styles/global.css` already defines `:root`, `.dark`, and `@theme inline` tokens, and `src/components/ui/` has `button.tsx` + `LibBadge.astro`, but `Layout.astro` omits `.dark` and `/dashboard` uses raw HTML elements and literal Tailwind palette classes (`bg-white/10`, `text-blue-100`, `bg-blue-500`, `border-red-400/40`).

## Desired End State

`/dashboard` renders in dark cosmic mode powered exclusively by semantic tokens (`global.css`) and `shadcn/ui` primitives (`src/components/ui/*`), `FeynmanWorkspace.tsx` delegates state to `useFeynmanWorkspace` and modular `src/components/dashboard/*` components, `MindTreeCanvas` links prefill `/dashboard?term=...`, all API failures surface via destructive `Alert`s, and `/kitchen-sink` passes desktop + mobile (`390x844`) 7-state verification with **0** hardcoded literals.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Theme polarity & palette | Map cosmic dark palette into `.dark` tokens + enable `class="dark"` in `Layout.astro` | Preserves the cosmic dark brand look while fixing `outline` hover contrast and semantic token resolution. | Plan |
| `FeynmanWorkspace.tsx` split | Extract `useFeynmanWorkspace` hook + 5 focused components in `src/components/dashboard/` | Separates 25 `useState` hooks from presentation and makes every UI state reusable in `/kitchen-sink`. | Plan |
| `MindTreeCanvas` `?term=` flow | Prefill `?term=` and auto-trigger Step 2 domain suggestions | Respects the 2-step disambiguation flow without burning an LLM resolve call on load. | Plan |
| Silent API errors & empty state | Destructive `Alert`s with retry + onboarding `WorkspaceEmptyState` | Eliminates silent history/collections/delete failures and blank-workspace confusion. | Plan |
| Visual gate | Dedicated `/kitchen-sink` route + desktop & `390x844` screenshots | Verifies all 7 states side-by-side without installing a new Playwright test runner. | Plan |
| `AGENTS.md` guardrails | Add UI contract rules to `AGENTS.md` (outside `GEMINI.md` CLI block) | Prevents future sessions from reintroducing literal colors or raw primitives. | Plan |

## Scope

**In scope:** `shadcn/ui` primitives (`card`, `input`, `label`, `badge`, `alert`, `skeleton`, `select`), `.dark` cosmic tokens in `global.css` + `Layout.astro`, `AGENTS.md` UI rules, `dashboard.astro` + `FeynmanWorkspace.tsx` split & token migration, `?term=` from `MindTreeCanvas.tsx`, error alerts, onboarding empty state, `/kitchen-sink` 7-state gate.

**Out of scope:** Rebranding `/` or `/auth/*`, adding a light/dark toggle, installing `@playwright/test`, backend API or RLS changes.

## Architecture / Approach

Execute in `10x-ui` order: (1) install `shadcn/ui` primitives into `src/components/ui/`, (2) enable `.dark` in `Layout.astro`, align cosmic/functional tokens in `global.css`, and add UI rules to `AGENTS.md`, (3) split `FeynmanWorkspace.tsx` into `useFeynmanWorkspace.ts` + `src/components/dashboard/*` with `?term=` support and 0 literals, (4) complete error surfacing + 7-state matrix and verify via `/kitchen-sink` desktop/mobile screenshots.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Environment & Shared UI Primitives | 7 new `shadcn/ui` components in `src/components/ui/` | Generated components introducing incompatible Tailwind classes |
| 2. Token Values & Dark Polarity | `.dark` cosmic tokens in `global.css`, `Layout.astro`, `AGENTS.md` rule | Contrast regressions between cosmic surfaces and `muted`/`accent` text |
| 3. `/dashboard` View Contract, Split & `?term=` Flow | Modular `dashboard/*` + `useFeynmanWorkspace`, 0 literals, `?term=` | State-sync regressions when extracting 25 `useState` hooks |
| 4. 7-State Matrix, Error Surfacing & Visual Gate | Error `Alert`s, `EmptyState`, `/kitchen-sink`, desktop + `390x844` gate | Missed `focus-visible` or `disabled:pointer-events-none` on chips |

**Prerequisites:** `research.md` complete; Node.js v26.13.0 and `npx shadcn@latest` available.
**Estimated effort:** ~2–3 focused sessions across 4 phases.

## Open Risks & Assumptions

- Enabling `class="dark"` on `<html>` in `Layout.astro` affects `/`, `/auth/*`, and `/dashboard` globally; `bg-cosmic` pages already use dark surfaces, and we will verify no regressions in `Layout.astro` consumers.
- `/kitchen-sink` is intended as a visual gate route (no auth data required); ensure it does not expose any private user data.

## Success Criteria (Summary)

- Hardcoded-value scan on `/dashboard` and `/kitchen-sink` files drops from **97** to **0**.
- All 5 audit charges in `research.md` are resolved and all 7 interactive states render cleanly on `/kitchen-sink` at desktop and `390x844` mobile widths.
- `npx astro sync && npx astro check`, `npm test`, `npm run lint`, and `npm run build` all pass.
