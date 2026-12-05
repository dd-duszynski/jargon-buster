---
project: "jargon-buster"
version: 1
status: draft
created: 2026-11-23
updated: 2026-12-05
prd_version: 1
main_goal: speed
top_blocker: time
milestone_id: mvp-feynman-core
milestone_seq: 1
milestone_status: open
---

# Roadmap: jargon-buster

> Derived from `context/foundation/prd.md` (v1) + automatically verified baseline code state.
> Edited in place; the next milestone continues this file. Archive only when an independent roadmap is created.
> Slices below are ordered by dependency. The "At a glance" table serves as the index.

## Milestone

**M-01: Feynman Method MVP Core** — Status: open

- **Intent:** Deliver a complete, working MVP flow: from entering an ambiguous concept and selecting a domain, through the three-tier Feynman explanation with a global knowledge registry and prerequisite concepts graph, to personal history, flat collections, and OAuth sign-in.
- **Source materials:** `context/foundation/prd.md` (v1)
- **Done when:** every `F-NN` and `S-NN` item below has status `done`.
- **Scope anchors:** `US-01`, `FR-001`, `FR-002`, `FR-003`, `FR-004`, `FR-005`, `FR-006`, `FR-007`, `FR-009`, `FR-010`

## Vision recap

Self-directed learners and engineers exploring new domains encounter dense jargon and context mix-ups on ambiguous terms, while general AI chats require repeatedly instructing the model on difficulty level and analogies. The product differentiator — without which the app would be no different from a generic AI chat — is the mandatory domain disambiguation step preceding the three-tier Feynman ladder (everyday metaphor, engineering practice, lazily fetched academic formalism) and the prerequisite concepts graph, backed by a global knowledge registry eliminating repeated external costs.

## North star

**S-01: The user enters a concept (including ambiguous ones), selects a domain, and receives Level I and II explanations (instantly from the global registry on repeat)** — directly verifies the primary PRD success criterion (`US-01`) and, under the `speed` goal, fastest proves that the product core operates within the required latency thresholds.

> **North star** — the smallest complete slice (from UI to data) whose successful delivery proves the core product hypothesis — placed as early as dependencies allow, because the remaining features only make sense once this flow works.

## At a glance

| ID | Change ID | Outcome (user can …) | Prerequisites | PRD refs | Status |
| --- | --- | --- | --- | --- | --- |
| F-01 | knowledge-registry-llm-contract | (foundation) minimal contract for the global `(term, domain)` knowledge registry and LLM gateway with timeout and latency telemetry | — | FR-009, NFR: Performance & perception, NFR: Knowledge integrity | done |
| F-02 | user-data-isolation-contract | (foundation) minimal contract for account-level private user data isolation and active session verification for private resources | — | NFR: Data privacy, Access Control | done |
| S-01 | core-feynman-disambiguation | user enters a concept (including ambiguous ones), selects a domain, and receives Level I and II (instantly from the global registry on repeat) | F-01 | US-01, FR-003, FR-004, FR-005, FR-009 | done |
| S-02 | lazy-academic-level | user lazily loads Level III (academic formalism) with a single tab click, clear loading state, and registry persistence | S-01 | US-01, FR-006, FR-009 | done |
| S-03 | prerequisite-concepts-navigation | user sees a list of prerequisite concepts ("Prerequisites") and navigates with one click to the explanation of a selected child concept | S-01 | US-01, FR-007 | done |
| S-04 | personal-search-history | signed-in user views their isolated search history and deletes individual entries or clears the entire history | S-01, F-02 | FR-002 | done |
| S-05 | flat-topic-collections | signed-in user creates single-level thematic collections, saves explained concepts into them, and browses their private collections | S-01, F-02 | FR-010 | done |
| S-06 | oauth-provider-signin | user can sign up and sign in via an external identity provider (OAuth) alongside existing email and password sign-in | — | FR-001 | done |
| S-09 | alternative-level1-analogy | user generates an alternative Level I analogy on demand with a single click | S-01 | FR-008 | ready |
| S-10 | ui-auth-contract | `/auth/signin`, `/auth/signup`, and `/auth/confirm-email` screens follow the `global.css` + `shadcn/ui` contract | — | NFR: UX / Design System | ready |

## Streams

Navigation aid — groups items sharing a dependency chain. Canonical order follows the dependency graph in the sections below; this table shows parallel execution tracks.

| Stream | Theme | Chain | Note |
| --- | --- | --- | --- |
| A | Feynman Core & Knowledge Graph | `F-01` → `S-01` → `S-02` → `S-03` | Critical path for the `speed` goal; after `S-01`, slices `S-02` and `S-03` can run in parallel. |
| B | Private Learning Space | `F-02` → `S-04` → `S-05` | Joins Stream A at `S-01`; `S-04` and `S-05` can run in parallel after `S-01` and `F-02`. |
| C | OAuth Authentication | `S-06` | Independent slice with no required foundation; parallel to other tracks. |

## Baseline

Baseline code state as of `2026-11-23` (auto-audit + user confirmation). Foundations below assume layers marked `present` exist and do not rebuild them.

- **Frontend:** present — Astro 7 SSR + React 19 islands, Tailwind 4, shadcn/ui, base `index`, `dashboard`, and `auth` pages (`astro.config.mjs`, `src/pages/`, `src/components/`).
- **Backend / API:** partial — SSR server runs with three auth endpoints (`src/pages/api/auth/{signin,signup,signout}.ts`); missing domain endpoints and LLM provider integration.
- **Data:** partial — database client and CLI configured (`src/lib/supabase.ts`, `supabase/config.toml`); missing application tables, migrations, data isolation policies, and seed data.
- **Auth:** partial — email/password sign-in and `/dashboard` middleware work (`src/middleware.ts`, `src/pages/api/auth/*`), but OAuth sign-in (`FR-001`) is missing and production database secrets are not wired yet (fallback mode).
- **Deploy / infra:** present — Cloudflare Workers with Static Assets configured (`wrangler.jsonc`, `context/deployment/deploy-plan.md`) plus CI + smoke test (`.github/workflows/ci.yml`); production secrets await configuration.
- **Observability:** partial — platform logs enabled (`wrangler.jsonc`); missing application logging, error tracking, and latency measurement.

## Foundations

### F-01: Global Knowledge Registry & LLM Gateway Contract

- **Outcome:** (foundation) minimal contract for the global `(term, domain)` knowledge registry and LLM gateway with timeout and latency telemetry.
- **Change ID:** knowledge-registry-llm-contract
- **PRD refs:** FR-009, NFR: Performance & perception, NFR: Knowledge integrity
- **Unlocks:** S-01 (north star) and verification of latency thresholds (`< 500 ms` from registry, `< 3 s p95` on generation) and the ban on redundant external calls
- **Prerequisites:** —
- **Parallel with:** F-02, S-06
- **Blockers:** —
- **Unknowns:**
  - Which specific LLM provider and model meets the `< 3 s p95` threshold at minimal call cost? — Owner: user. Block: no.
- **Risk:** Establishing this foundation upfront prevents repeated call costs and timeouts in `S-01`, without prematurely building the entire data layer for non-core features.
- **Status:** done

### F-02: Private User Data Isolation Contract

- **Outcome:** (foundation) minimal contract for account-level private user data isolation and active session verification for private resources.
- **Change ID:** user-data-isolation-contract
- **PRD refs:** NFR: Data privacy, Access Control
- **Unlocks:** S-04, S-05 and verification of 100% private data isolation between accounts
- **Prerequisites:** —
- **Parallel with:** F-01, S-01, S-02, S-03, S-06
- **Blockers:** Wiring production database and auth secrets in the target environment (required before production verification; does not block local work)
- **Unknowns:** —
- **Risk:** Separating the minimal data isolation rule before `S-04` and `S-05` prevents cross-account leaks and allows history and collections to be built in parallel once `S-01` is running.
- **Status:** done

## Slices

### S-01: Feynman Core — Disambiguation, Levels I–II, and Global Registry

- **Outcome:** user enters a concept (including ambiguous ones), selects a domain, and receives Level I and II (instantly from the global registry on repeat).
- **Change ID:** core-feynman-disambiguation
- **PRD refs:** US-01, FR-003, FR-004, FR-005, FR-009
- **Prerequisites:** F-01
- **Parallel with:** F-02, S-06
- **Blockers:** —
- **Unknowns:** — (resolved: 7 predefined categories — *Programming & IT*, *Networking & Infrastructure*, *AI & Data*, *Mathematics*, *Physics*, *Chemistry & Biology*, *Business & Product* + "Other domain" option with a short text input).
- **Risk:** This is the first complete flow proving product value and the core PRD differentiator; resolving the domain list before planning prevents later rewrites of prompts and registry keys.
- **Status:** done

### S-02: Lazy Loading of Level III (Academic Formalism)

- **Outcome:** user lazily loads Level III (academic formalism) with a single tab click, clear loading state, and registry persistence.
- **Change ID:** lazy-academic-level
- **PRD refs:** US-01, FR-006, FR-009
- **Prerequisites:** S-01
- **Parallel with:** S-03, F-02, S-04, S-05, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Separating Level III from `S-01` preserves fast initial display of Levels I and II (`< 3 s p95`) and allows completing academic rigor in a separate, small step.
- **Status:** done

### S-03: Prerequisite Concepts Graph and Parent-Child Navigation

- **Outcome:** user sees a list of prerequisite concepts ("Prerequisites") and navigates with one click to the explanation of a selected child concept.
- **Change ID:** prerequisite-concepts-navigation
- **PRD refs:** US-01, FR-007
- **Prerequisites:** S-01
- **Parallel with:** S-02, F-02, S-04, S-05, S-06
- **Blockers:** —
- **Unknowns:** — (resolved: 2–4 prerequisite concepts per term, per PRD).
- **Risk:** Depending solely on `S-01` allows building the parent-child learning path in parallel with Level III without expanding the scope of the first slice.
- **Status:** done

### S-04: Personal Search History with Entry Deletion

- **Outcome:** signed-in user views their isolated search history and deletes individual entries or clears the entire history.
- **Change ID:** personal-search-history
- **PRD refs:** FR-002
- **Prerequisites:** S-01, F-02
- **Parallel with:** S-02, S-03, S-05, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Grounding history in `F-02` guarantees permanent record deletion and full profile privacy without delaying delivery of the `S-01` core.
- **Status:** done

### S-05: Saving Concepts in Custom Thematic Collections

- **Outcome:** signed-in user creates single-level thematic collections, saves explained concepts into them, and browses their private collections.
- **Change ID:** flat-topic-collections
- **PRD refs:** FR-010
- **Prerequisites:** S-01, F-02
- **Parallel with:** S-02, S-03, S-04, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Keeping a flat collection structure without nesting minimizes work overhead under the `time` constraint and allows running this slice in parallel with `S-04` history.
- **Status:** done

### S-06: External Identity Provider Sign-In (OAuth)

- **Outcome:** user can sign up and sign in via an external identity provider (OAuth) alongside existing email and password sign-in.
- **Change ID:** oauth-provider-signin
- **PRD refs:** FR-001
- **Prerequisites:** —
- **Parallel with:** F-01, F-02, S-01, S-02, S-03, S-04, S-05
- **Blockers:** Configuring the OAuth application with the selected external identity provider
- **Unknowns:** — (resolved: in MVP we support **GitHub OAuth** only).
- **Risk:** Since email and password sign-in already works in the baseline codebase, OAuth does not block the product core and can be completed independently at a convenient time.
- **Status:** done

### S-07: Dynamic LLM Domain Suggestions

- **Outcome:** after entering a concept, the LLM dynamically suggests 4–6 most likely domains for that specific term instead of a fixed list of 7 categories (preserving the "Other domain" option).
- **Change ID:** dynamic-domain-suggestions
- **PRD refs:** US-01, FR-003
- **Prerequisites:** S-01
- **Parallel with:** S-08
- **Blockers:** —
- **Unknowns:** —
- **Risk:** The extra LLM call at the disambiguation stage should be fast (`< 1.5 s`, low `maxOutputTokens` and `thinkingBudget: 0`), with graceful fallback to the default list on error.
- **Status:** done

### S-08: Mind Tree Home Page from Search History

- **Outcome:** the home page (`/`) replaces the *10x Astro Starter* template with an engaging Mind Tree visualization generated from the signed-in user's private "Search History" (or a sample tree for guests with a sign-in CTA).
- **Change ID:** landing-mind-tree-home
- **PRD refs:** FR-002, US-01
- **Prerequisites:** S-04
- **Parallel with:** S-07
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Maintaining a clean SSR + React island split without violating `F-02` isolation (history data strictly for authenticated sessions).
- **Status:** done

### S-09: On-Demand Alternative Analogy for Level I

- **Outcome:** user generates an alternative Level I analogy on demand with a single click when the first metaphor does not click with their intuition (`FR-008`).
- **Change ID:** alternative-level1-analogy
- **PRD refs:** FR-008
- **Prerequisites:** S-01
- **Parallel with:** S-10
- **Blockers:** —
- **Unknowns:** —
- **Risk:** The extra on-demand LLM call must not overwrite the canonical Level I entry in the global knowledge registry or exceed the `< 3 s p95` threshold.
- **Status:** ready

### S-10: UI Contract (`global.css` + `shadcn/ui`) for Auth Screens

- **Outcome:** `/auth/signin`, `/auth/signup`, and `/auth/confirm-email` screens and their form components migrate from literal colors to semantic OKLCH tokens from `global.css` and `shadcn/ui` primitives.
- **Change ID:** ui-auth-contract
- **PRD refs:** NFR: UX / Design System
- **Prerequisites:** —
- **Parallel with:** S-09
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Refactoring Tailwind classes and React forms must not break existing smoke tests (`scripts/smoke.mjs`) or the email/password and OAuth sign-in flows.
- **Status:** ready

## Backlog Handoff

| Roadmap ID | Change ID | Suggested issue title | Ready for `/10x-plan` | Notes |
| --- | --- | --- | --- | --- |
| F-01 | knowledge-registry-llm-contract | Foundation: global knowledge registry and LLM gateway contract | yes | Run `/10x-plan knowledge-registry-llm-contract` |
| F-02 | user-data-isolation-contract | Foundation: private user data isolation contract | yes | Run `/10x-plan user-data-isolation-contract` |
| S-01 | core-feynman-disambiguation | Feynman Core: disambiguation, Levels I–II, and global registry | yes | `F-01` done, domain list resolved — Run `/10x-new core-feynman-disambiguation` |
| S-02 | lazy-academic-level | Lazy loading of Level III (academic formalism) | no | Waiting on `S-01` |
| S-03 | prerequisite-concepts-navigation | Prerequisite concepts graph and parent-child navigation | no | Waiting on `S-01` |
| S-04 | personal-search-history | Personal search history with entry deletion and clearing | no | Waiting on `S-01` and `F-02` |
| S-05 | flat-topic-collections | Saving concepts in single-level thematic collections | no | Waiting on `S-01` and `F-02` |
| S-06 | oauth-provider-signin | Sign-in and sign-up via external OAuth provider | yes | Run `/10x-plan oauth-provider-signin` |
| S-07 | dynamic-domain-suggestions | Dynamic LLM domain suggestions | yes | Run `/10x-new-plan dynamic-domain-suggestions` |
| S-08 | landing-mind-tree-home | Mind Tree home page from Search History | yes | Run `/10x-new-plan landing-mind-tree-home` |
| S-09 | alternative-level1-analogy | On-demand alternative analogy for Level I (`FR-008`) | yes | `S-01` done, parallel with `S-10` — Run `/10x-new-plan alternative-level1-analogy` |
| S-10 | ui-auth-contract | UI contract (`global.css` + `shadcn/ui`) for `/auth/*` screens | yes | No prerequisites, parallel with `S-09` — Run `/10x-ui` or `/10x-new-plan ui-auth-contract` |

## Open Roadmap Questions

_No open questions — all decisions for `S-01` (7 categories + "Other domain"), `S-03` (2–4 prerequisite concepts), and `S-06` (GitHub OAuth) were resolved on `2026-11-28`._

## Parked

- **"Explore" social module** — Why parked: PRD §Non-Goals (priority is a private learning tool, no public catalog in MVP).
- **Export to PDF / Anki packages (`.apkg`)** — Why parked: PRD §Non-Goals (avoiding complex binary parsers in MVP).
- **Shared folders and team roles** — Why parked: PRD §Non-Goals (simple single-user model without admin roles).
- **Self-hosted / local inference model** — Why parked: PRD §Non-Goals (application relies exclusively on external LLM services).
- **Offline-first mode** — Why parked: PRD §Non-Goals (requires persistent connection to database and external services).

## Milestone History

## Done

- **F-01: (foundation) minimal contract for the global `(term, domain)` knowledge registry and LLM gateway with timeout and latency telemetry** — Archived 2026-11-26 → `context/archive/2026-11-25-knowledge-registry-llm-contract/`. Lesson: —.
- **F-02: (foundation) minimal contract for account-level private user data isolation and active session verification for private resources** — Archived 2026-11-28 → `context/archive/2026-11-28-user-data-isolation-contract/`. Lesson: —.
