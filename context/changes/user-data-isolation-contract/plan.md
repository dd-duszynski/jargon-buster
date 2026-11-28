# User Data Isolation Contract Implementation Plan

## Overview

Implement Foundation `F-02` (`user-data-isolation-contract`) from `context/foundation/roadmap.md`: a minimal, typed server-side contract for active-session verification and account-level data isolation (`NFR: Prywatność danych`, `Access Control` in `context/foundation/prd.md`). This unblocks `S-04` (`personal-search-history`) and `S-05` (`flat-topic-collections`) without prematurely creating their specific SQL tables.

## Current State Analysis

- `src/middleware.ts:6-25` attaches `context.locals.user` (`User | null`) via `supabase.auth.getUser()` and redirects unauthenticated requests from `PROTECTED_ROUTES = ["/dashboard"]` with a `302` to `/auth/signin`.
- `src/pages/api/auth/{signin,signup,signout}.ts` are HTML form `POST` handlers returning `302` redirects; no JSON `/api/*` session guard or ownership helper exists yet.
- `src/lib/supabase.ts:7-36` provides both `createClient(requestHeaders, cookies)` (cookie-backed `@supabase/ssr` client governed by RLS) and `createAdminClient()` (`service_role`, used exclusively for the shared `public.concepts` registry in `F-01`).

## Desired End State

1. `src/lib/auth-guard.ts` provides `requireAuthenticatedSession(context)` (returning `{ user, supabase }` or a JSON `401`/`503` `Response`), `assertResourceOwner(userId, ownerId)` (throwing `AuthGuardError` with `code: "FORBIDDEN"` on mismatch), and `authErrorResponse(error)` for consistent JSON error envelopes.
2. `AGENTS.md` documents the mandatory private-data isolation rules for `S-04` and `S-05`: private routes must call `requireAuthenticatedSession(context)`, use the cookie-scoped `supabase` client (never `createAdminClient()`), filter by `user.id`, and enforce `auth.uid() = user_id` via PostgreSQL RLS.
3. Unit tests in `src/lib/auth-guard.test.ts` verify all session and ownership branches, and `npm test`, `npm run lint`, `npx astro check`, and `npm run build` pass cleanly.

## What We're NOT Doing

- **No SQL migrations or private tables (`search_history`, `collections`)**: Schema and RLS migrations for history and collections belong to `S-04` and `S-05`.
- **No changes to `src/middleware.ts` HTML redirect behavior**: `/dashboard` continues redirecting to `/auth/signin`; private `/api/*` routes opt into JSON `401` via `requireAuthenticatedSession(context)`.
- **No temporary `/api/*` test endpoints or `scripts/smoke.mjs` changes**: Verification is handled by deterministic Vitest unit tests.

## Implementation Approach

1. **Auth Guard & Ownership Contract (Phase 1)**: Build `src/lib/auth-guard.ts` with typed `AuthGuardError`, `requireAuthenticatedSession(context)` (checking `context.locals.user` and cookie-scoped `createClient()`), and `assertResourceOwner(userId, ownerId)`, backed by `src/lib/auth-guard.test.ts`.
2. **Repository Guidelines & Full Verification (Phase 2)**: Document the `F-02` isolation contract and RLS pattern in `AGENTS.md`, then run the full test, lint, typecheck, and production build gates.

## Phase 1: Auth Guard & Ownership Contract

### Overview

Create `src/lib/auth-guard.ts` and `src/lib/auth-guard.test.ts` to enforce active-session verification and account-level ownership checks for private API routes.

### Changes Required:

#### 1. Session & Ownership Guard Module

**File**: `src/lib/auth-guard.ts`

**Intent**: Provide a reusable server-side guard that returns a typed `{ user, supabase }` session for authenticated callers or structured JSON `401`/`403`/`503` responses for unauthenticated, forbidden, or unconfigured requests.

**Contract**:
- Exports `AuthGuardErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "UNCONFIGURED"` and `AuthGuardError` (`code`, `status`: `401 | 403 | 503`).
- Exports `AuthenticatedSession { user: User; supabase: SupabaseClient<Database> }` and `SessionGuardResult = { ok: true; session: AuthenticatedSession } | { ok: false; response: Response }`.
- `requireAuthenticatedSession(context: Pick<APIContext, "locals" | "request" | "cookies">): SessionGuardResult`:
  - Returns `{ ok: false, response: Response.json({ error: { code: "UNAUTHENTICATED", message: "..." } }, { status: 401 }) }` when `context.locals.user` is `null` or `user.id` is blank.
  - Calls `createClient(context.request.headers, context.cookies)`; returns `{ ok: false, response: ... }` with status `503` (`UNCONFIGURED`) if `null`.
  - Otherwise returns `{ ok: true, session: { user: context.locals.user, supabase } }`.
- `assertResourceOwner(authenticatedUserId: string, resourceOwnerId: string): void` throws `AuthGuardError("FORBIDDEN", ...)` if `authenticatedUserId !== resourceOwnerId` or either ID is blank.
- `authErrorResponse(error: AuthGuardError): Response` serializes `{ error: { code: error.code, message: error.message } }` with `error.status`.

#### 2. Auth Guard Unit Tests

**File**: `src/lib/auth-guard.test.ts`

**Intent**: Verify all happy and failure paths of `requireAuthenticatedSession`, `assertResourceOwner`, and `authErrorResponse` deterministically in Vitest.

**Contract**:
- Covers: authenticated user + configured Supabase returns `{ ok: true, session }`; missing `locals.user` returns `401` JSON without creating a client; unconfigured Supabase returns `503` JSON; `assertResourceOwner` passes on matching IDs and throws `FORBIDDEN` (`403`) on cross-user IDs or empty IDs; `authErrorResponse` emits matching status and JSON body.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: npm test
- Type checking passes: npx astro sync && npx astro check
- Linting passes: npm run lint

#### Manual Verification:

- None required for Phase 1

**Implementation Note**: After completing this phase and all automated verification passes, proceed to Phase 2. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes live in `## Progress`.

---

## Phase 2: Repository Guidelines & Full Verification

### Overview

Document the private data isolation & RLS contract in `AGENTS.md` and run the complete repository verification suite.

### Changes Required:

#### 1. Document Private Data Isolation Contract

**File**: `AGENTS.md`

**Intent**: Ensure downstream slices (`S-04`, `S-05`) follow the `F-02` isolation contract instead of using `createAdminClient()` or ad-hoc session checks.

**Contract**:
- Adds a concise `Private data isolation` bullet under `## Architecture & Conventions` referencing `@src/lib/auth-guard.ts` (`requireAuthenticatedSession`, `assertResourceOwner`), cookie-scoped `createClient()`, and mandatory `auth.uid() = user_id` RLS policies on user-owned tables.

### Success Criteria:

#### Automated Verification:

- Full test suite passes: npm test
- Type checking passes: npx astro sync && npx astro check
- Linting passes: npm run lint
- Production Worker bundle builds cleanly: npm run build

#### Manual Verification:

- Review `AGENTS.md` diff to confirm isolation rules are clear and concise for `S-04` and `S-05`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human before proceeding to the commit step.

---

## Testing Strategy

### Unit Tests:
- `src/lib/auth-guard.test.ts` covers `401` unauthenticated, `503` unconfigured, `200` valid session, and `403` cross-user ownership rejection.

### Manual Testing Steps:
1. Review the `AGENTS.md` isolation rule to confirm `S-04` and `S-05` have clear guidance.

## References

- Change identity: `context/changes/user-data-isolation-contract/change.md`
- Roadmap (`F-02`): `context/foundation/roadmap.md:45,90-101`
- PRD (`NFR: Prywatność danych`, `Access Control`): `context/foundation/prd.md:95,107-115`
- Existing auth & Supabase: `src/middleware.ts:1-25`, `src/lib/supabase.ts:1-36`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Auth Guard & Ownership Contract

#### Automated

- [x] 1.1 Unit tests pass: npm test — 30e49c1
- [x] 1.2 Type checking passes: npx astro sync && npx astro check — 30e49c1
- [x] 1.3 Linting passes: npm run lint — 30e49c1

#### Manual

- [x] 1.4 None required for Phase 1 — 30e49c1

### Phase 2: Repository Guidelines & Full Verification

#### Automated

- [x] 2.1 Full test suite passes: npm test — 7e3ed03
- [x] 2.2 Type checking passes: npx astro sync && npx astro check — 7e3ed03
- [x] 2.3 Linting passes: npm run lint — 7e3ed03
- [x] 2.4 Production Worker bundle builds cleanly: npm run build — 7e3ed03

#### Manual

- [x] 2.5 Review `AGENTS.md` diff to confirm isolation rules are clear and concise for `S-04` and `S-05` — 7e3ed03
