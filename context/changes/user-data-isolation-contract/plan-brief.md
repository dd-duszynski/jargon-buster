# User Data Isolation Contract — Plan Brief

> Full plan: `context/changes/user-data-isolation-contract/plan.md`

## What & Why

Foundation `F-02` establishes the minimal account-level data isolation and active-session verification contract required by `NFR: Prywatność danych` and `Access Control` (`prd.md:95,107-115`) before `S-04` (`personal-search-history`) and `S-05` (`flat-topic-collections`) are built.

## Starting Point

`src/middleware.ts` attaches `context.locals.user` and redirects `/dashboard` to `/auth/signin`, while `src/lib/supabase.ts` provides `createClient()` (cookie-scoped) and `createAdminClient()` (`service_role`). No JSON `/api/*` session guard or ownership helper exists yet.

## Desired End State

Private `/api/*` endpoints can call `requireAuthenticatedSession(context)` and `assertResourceOwner()` from `src/lib/auth-guard.ts` to enforce active sessions (`401`/`503`) and ownership (`403`), and `AGENTS.md` locks in the cookie-scoped `createClient()` + `auth.uid() = user_id` RLS rule for `S-04` and `S-05`.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) |
| --- | --- | --- |
| API session guard | Explicit `requireAuthenticatedSession(context)` helper | Gives `/api/*` routes typed `{ user, supabase }` and JSON `401`/`503` without changing HTML `302` middleware. |
| Isolation boundary | Cookie-scoped `createClient()` + PostgreSQL RLS (`auth.uid() = user_id`) | Defense-in-depth prevents cross-account leaks even if a query omits `.eq("user_id", ...)`. |
| Scope boundary | TypeScript guard + `AGENTS.md` rules + unit tests (no SQL tables yet) | Defers `search_history` and `collections` schemas to `S-04` and `S-05`. |
| Verification | Vitest unit tests + `lint` + `astro check` + `build` | Deterministically verifies `401`, `403`, `503`, and valid session branches. |

## Scope

**In scope:** `src/lib/auth-guard.ts`, `src/lib/auth-guard.test.ts`, `AGENTS.md` isolation guidelines.

**Out of scope:** SQL migrations for history/collections (`S-04`, `S-05`), `src/middleware.ts` changes, temporary HTTP endpoints.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Auth Guard & Ownership Contract | `src/lib/auth-guard.ts` + `src/lib/auth-guard.test.ts` | Keeping strict TypeScript/ESLint (`strictTypeChecked`) clean on `APIContext` mocks. |
| 2. Repository Guidelines & Full Verification | `AGENTS.md` isolation rule + full `test`/`lint`/`check`/`build` gates | None significant. |

**Prerequisites:** `F-01` Vitest harness and `src/lib/supabase.ts` (already present).
**Estimated effort:** ~1 short session across 2 phases.

## Open Risks & Assumptions

- Live cross-user PostgreSQL RLS tests will run when `S-04` and `S-05` add their user-owned tables.

## Success Criteria (Summary)

- `requireAuthenticatedSession` returns `401` JSON for anonymous callers, `503` when unconfigured, and `{ user, supabase }` for authenticated callers.
- `assertResourceOwner` throws `FORBIDDEN` (`403`) on cross-user access.
- `npm test`, `npm run lint`, `npx astro check`, and `npm run build` pass cleanly.
