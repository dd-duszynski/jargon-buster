# Core Feynman Disambiguation — Plan Brief

> Full plan: `context/changes/core-feynman-disambiguation/plan.md`

## What & Why

Slice `S-01` (`core-feynman-disambiguation`, North Star) delivers the core user flow of `jargon-buster`: an authenticated user enters a term, resolves ambiguity by picking one of 7 predefined domains (or *"Inna dziedzina"*), and receives Feynman Level I & II explanations backed by the global `public.concepts` registry.

## Starting Point

`F-01` (`knowledge-registry.ts`, `llm-gateway.ts`, `concept-key.ts`) and `F-02` (`auth-guard.ts`) are complete and tested (`44/44`). `src/pages/dashboard.astro` currently renders a placeholder card.

## Desired End State

Authenticated users on `/dashboard` use a two-step search & disambiguation workspace (`FeynmanWorkspace.tsx`) calling `POST /api/concepts/resolve` to view Level I & II explanations, cache/latency telemetry, skeleton loading, and retryable error states, with placeholder hooks for `S-02` and `S-03`.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| Entry point | `/dashboard` (`index.astro` stays landing) | Reuses `PROTECTED_ROUTES = ["/dashboard"]` in `middleware.ts` without auth route churn. |
| Disambiguation UX | Two-step inline flow (term -> 7 chips + *"Inna"*) | Enforces `FR-004` with zero extra LLM calls before domain selection. |
| Prompt design | Polish prompt (`buildFeynmanCorePrompt`) | Matches PRD language and populates Level I, Level II, and 2–4 prerequisites. |
| Loading & errors | Skeleton cards + inline retry banner | Preserves term/domain on `TIMEOUT`/`429`/`5xx` per PRD Guardrail. |
| Verification | Vitest (prompt + API) + CI gates + manual check | Fast deterministic coverage; Playwright E2E deferred to Module 3. |

## Scope

**In scope:** `src/lib/feynman-prompt.ts`, `src/pages/api/concepts/resolve.ts`, `src/components/feynman/FeynmanWorkspace.tsx`, `src/pages/dashboard.astro`, unit tests.

**Out of scope:** Lazy Level III fetch (`S-02`), clickable prerequisites (`S-03`), history/collections (`S-04`, `S-05`).

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Prompt & Domain Contract | `src/lib/feynman-prompt.ts` + tests | Prompt clarity for consistent JSON output. |
| 2. Concept Resolution API Endpoint | `POST /api/concepts/resolve` + tests | Clean HTTP status mapping for all error codes. |
| 3. Feynman Workspace UI & Full Verification | `FeynmanWorkspace.tsx` on `/dashboard` + full gates | Keeping React 19 island free of `"use client"` and strict lint clean. |

**Prerequisites:** `F-01` and `F-02` (both `done`).
**Estimated effort:** ~1–2 focused sessions across 3 phases.

## Open Risks & Assumptions

- With `gemini-3.8-flash` in `.env`, first-time generation takes ~5–8 s (`slaBreached: true` vs 3 s target) unless `GEMINI_MODEL` is switched to `flash-lite` later.

## Success Criteria (Summary)

- Disambiguation blocks any API/LLM call until a domain is selected.
- First lookup generates Level I & II via Gemini and persists to `public.concepts`; repeat lookup returns from cache in `< 500 ms`.
- `npm test`, `npm run lint`, `npx astro check`, and `npm run build` pass cleanly.
