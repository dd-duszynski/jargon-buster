# OAuth Provider Sign-In Implementation Plan

## Overview

Implement Slice `S-06` (`oauth-provider-signin`) from `context/foundation/roadmap.md`: allow users to sign in or register using an external OAuth provider (`google` or `github`) via Supabase SSR PKCE flow alongside existing email/password authentication (`FR-001`).

## Current State Analysis

- `src/lib/supabase.ts` creates the cookie-based `@supabase/ssr` client (`createClient()`).
- `src/pages/api/auth/{signin,signup,signout}.ts` handle email/password auth.
- `src/pages/auth/signin.astro` and `src/pages/auth/signup.astro` render email/password forms.

## Desired End State

1. `src/pages/api/auth/oauth.ts` (`POST /api/auth/oauth`) validates `provider` (`"google" | "github"`), calls `supabase.auth.signInWithOAuth({ provider, options: { redirectTo: "${origin}/api/auth/callback" } })`, and redirects to `data.url` (or `/auth/signin?error=...` on failure).
2. `src/pages/api/auth/callback.ts` (`GET /api/auth/callback`) exchanges the `code` query parameter via `supabase.auth.exchangeCodeForSession(code)` and redirects to `/dashboard` (or `/auth/signin?error=...` on missing/invalid code).
3. `src/pages/auth/signin.astro` and `src/pages/auth/signup.astro` render OAuth buttons (*"Kontynuuj z Google"*, *"Kontynuuj z GitHub"*) submitting to `/api/auth/oauth`.

## What We're NOT Doing

- **No custom JWT/session storage**: Relies exclusively on `@supabase/ssr` cookie-based PKCE flow.
- **No `"use client"` directives** (`AGENTS.md`).

---

## Phase 1: OAuth & Callback API Endpoints

### Changes Required:
- **`src/pages/api/auth/oauth.ts` & `src/pages/api/auth/oauth.test.ts`**:
  - `POST: APIRoute` accepting formData or JSON `{ provider: "google" | "github" }`, calling `createClient({ request, cookies }).auth.signInWithOAuth(...)`, and redirecting to `data.url`.
- **`src/pages/api/auth/callback.ts` & `src/pages/api/auth/callback.test.ts`**:
  - `GET: APIRoute` reading `code` from URL searchParams, calling `exchangeCodeForSession(code)`, and redirecting to `/dashboard` on success or `/auth/signin?error=...` on failure.

### Success Criteria:
- `npm test`, `npx astro sync && npx astro check`, `npm run lint`

---

## Phase 2: Sign-In & Sign-Up UI Integration & Full Verification

### Changes Required:
- **`src/pages/auth/signin.astro` & `src/pages/auth/signup.astro`**:
  - Add OAuth provider buttons (*"Kontynuuj z Google"*, *"Kontynuuj z GitHub"*) posting to `/api/auth/oauth`.

### Success Criteria:
- `npm test`, `npx astro sync && npx astro check`, `npm run lint`, `npm run build`

---

## Progress

### Phase 1: OAuth & Callback API Endpoints
- [x] 1.1 Unit tests pass: npm test
- [x] 1.2 Type checking passes: npx astro sync && npx astro check
- [x] 1.3 Linting passes: npm run lint

### Phase 2: Sign-In & Sign-Up UI Integration & Full Verification
- [ ] 2.1 Full test suite passes: npm test
- [ ] 2.2 Type checking passes: npx astro sync && npx astro check
- [ ] 2.3 Linting passes: npm run lint
- [ ] 2.4 Production Worker bundle builds cleanly: npm run build
