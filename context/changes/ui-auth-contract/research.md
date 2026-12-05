---
date: 2026-12-05T14:38:00+01:00
researcher: Antigravity
git_commit: 0be469f8444a7b03a944271819ebcbb95886786b
branch: feat/s10-ui-auth-contract
repository: 10xdevs
topic: "UI contract audit for /auth/* screens (ui-auth-contract)"
tags: [research, ui, design-system, tailwind, shadcn, auth]
status: complete
last_updated: 2026-12-05
last_updated_by: Antigravity
---

# Research: UI contract audit for `/auth/*` (`ui-auth-contract`)

**Date**: 2026-12-05T14:38:00+01:00
**Researcher**: Antigravity
**Git Commit**: 0be469f8444a7b03a944271819ebcbb95886786b
**Branch**: feat/s10-ui-auth-contract
**Repository**: 10xdevs

## Research Question

Conduct a two-way UI audit (`Source → views` and `View → source`) of `/auth/signin`, `/auth/signup`, `/auth/confirm-email` (`src/pages/auth/{signin,signup,confirm-email}.astro`) and `src/components/auth/{SignInForm,SignUpForm,FormField,PasswordToggle,SubmitButton,ServerError}.tsx` against the design-system contract in `src/styles/global.css`, `src/layouts/Layout.astro`, and `src/components/ui/`, inspect entry-point/error-handling behavior and `AGENTS.md` UI rules, and record 3–5 concrete charges under `## Charges`.

## Summary

Unlike `/dashboard` prior to `ui-dashboard-contract`, the repository's design-system contract is already live: `src/styles/global.css` (`1-144`) defines the complete OKLCH `:root`/`.dark`/`@theme inline` token set and token-backed `@utility bg-cosmic`, `src/layouts/Layout.astro` (`14`) activates `<html lang="en" class="dark">`, and `src/components/ui/` already ships `alert.tsx`, `badge.tsx`, `button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`, `select.tsx`, and `skeleton.tsx`. However, the `/auth/*` views and `src/components/auth/*` components never migrated onto the contract: a literal-value scan finds **33** matching lines across 8 of the 9 auth files (`signin.astro`, `signup.astro`, `confirm-email.astro`, `SignUpForm.tsx`, `FormField.tsx`, `ServerError.tsx`, `SubmitButton.tsx`, `PasswordToggle.tsx`), and only **1** `src/components/ui/` import (`Button` in `SubmitButton.tsx:3`, immediately overridden with `bg-purple-600 text-white hover:bg-purple-500` on `:18`). Four concrete charges below capture the hardcoded palette literals, duplicated/missing `shadcn/ui` primitives, 7-state and ARIA accessibility gaps, and duplicated OAuth error surfacing on `/auth/signin`.

## Charges

1. **Charge 1 — Hardcoded palette literals instead of semantic OKLCH tokens (`Missing tokens`)**
   - **Location:** `src/pages/auth/signin.astro:18-19, 23, 28-31, 38, 47, 53, 55` (10 scan lines), `src/pages/auth/signup.astro:10-11, 15-18, 25, 34, 40, 42` (9 scan lines), `src/pages/auth/confirm-email.astro:23, 25, 28-29` (4 scan lines), `src/components/auth/FormField.tsx:6, 37, 41, 53, 59` (5 scan lines plus `placeholder-white/40`), `src/components/auth/SubmitButton.tsx:18, 22` (2 scan lines), `src/components/auth/SignUpForm.tsx:59`, `src/components/auth/ServerError.tsx:11`, `src/components/auth/PasswordToggle.tsx:13` (**33** total scan hits).
   - **User impact:** Auth pages render an isolated purple/white/red palette (`bg-purple-600`, `text-purple-300`, `bg-white/10`, `text-blue-100/*`, `bg-red-900/30`) that drifts visually from `/dashboard`'s semantic OKLCH theme (`bg-card`, `text-primary`, `text-muted-foreground`, `bg-destructive/*`) and bypasses `--ring`, `--border`, and `--foreground` contrast guarantees.

2. **Charge 2 — Missing `shadcn/ui` primitives & duplicated auth scaffolding (`Missing shared component`)**
   - **Location:** `src/pages/auth/signin.astro:18, 23, 36-50`, `src/pages/auth/signup.astro:10, 23-37`, `src/pages/auth/confirm-email.astro:23-24`, `src/components/auth/FormField.tsx:37, 42`, `src/components/auth/PasswordToggle.tsx:10`, and `src/components/auth/ServerError.tsx:11` (`Card`, `Alert`, `Input`, `Label`, and `Button` already exist in `src/components/ui/`).
   - **User impact:** Copy-pasted `<div class="rounded-2xl ...">` cards, raw `<input>`/`<label>` pairs, raw `<button>` controls (Google/GitHub OAuth submit buttons and password visibility toggles), and hand-rolled error boxes lose `shadcn/ui` variant consistency, keyboard focus-ring styling, and unified spacing across auth screens.

3. **Charge 3 — Incomplete 7-state matrix & ARIA error/focus accessibility (`Missing shared component` / `Accidental architecture`)**
   - **Location:** `src/pages/auth/signin.astro:36-50, 55`, `src/pages/auth/signup.astro:23-37, 42`, `src/pages/auth/confirm-email.astro:29`, `src/components/auth/FormField.tsx:16, 42-63`, `src/components/auth/PasswordToggle.tsx:8-17`, `src/components/auth/ServerError.tsx:11`, `src/components/auth/SubmitButton.tsx:11-32`, `src/components/auth/SignInForm.tsx:36-85`, and `src/components/auth/SignUpForm.tsx:51-133`.
   - **User impact:** Keyboard and screen-reader users get no `focus-visible:ring-*` on OAuth buttons, `PasswordToggle`, or navigation links; `FormField` inputs omit `aria-invalid`, `aria-describedby`, `disabled` support, and `role="alert"` on validation errors (plus missing `pr-10` clearance for `PasswordToggle`); `ServerError` omits `role="alert"`; and native `<form method="POST">` submissions do not trigger `useFormStatus()` pending state in React 19, leaving inputs and submit buttons interactive instead of showing `disabled` + `loading` state during submit.

4. **Charge 4 — Duplicate error banner when OAuth fails on `/auth/signin` (`Accidental architecture`)**
   - **Location:** `src/pages/auth/signin.astro:5-13, 22-27` (`oauthErrorMessage` rendered in `div[role="alert"]`, while `serverError={error}` is simultaneously passed to `<SignInForm serverError={error} client:load />`).
   - **User impact:** When `/api/auth/oauth` or `/api/auth/callback` redirects to `/auth/signin?error=oauth_failed` (or `missing_code` / `oauth_callback_failed`), the user sees both the mapped Polish alert banner at the top of the card and a second red box containing the raw `"oauth_failed"` code below the password field.

## Detailed Findings

### 1. Source → Views (`src/styles/global.css`, `src/layouts/Layout.astro`, `src/components/ui/`)

- **`src/styles/global.css:6-144`**: Defines full `:root` and `.dark` OKLCH variables (`background`, `foreground`, `card`, `card-foreground`, `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `muted`, `muted-foreground`, `accent`, `accent-foreground`, `destructive`, `destructive-foreground`, `warning`, `success`, `border`, `input`, `ring`), publishes them in `@theme inline`, and provides `@utility bg-cosmic` backed by `--cosmic-top` and `--cosmic-mid`.
- **`src/layouts/Layout.astro:14`**: Renders `<html lang="en" class="dark">`, so `.dark` tokens are active on all auth routes.
- **`src/components/ui/`**: Contains `alert.tsx`, `badge.tsx`, `button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`, `select.tsx`, `skeleton.tsx`, and `LibBadge.astro` — all using `cn()` from `@/lib/utils` with zero `"use client"` directives.
- **Contract usage in auth files**:
  - `src/pages/auth/{signin,signup,confirm-email}.astro`: **0** `src/components/ui/*` imports and **0** semantic color tokens (aside from `bg-cosmic` on the outer wrapper).
  - `src/components/auth/*`: **1** `src/components/ui/*` import (`Button` in `SubmitButton.tsx:3`), whose `bg-primary text-primary-foreground` tokens are overridden by `bg-purple-600 text-white hover:bg-purple-500`.

### 2. View → Source & 7-State Matrix (`/auth/signin`, `/auth/signup`, `/auth/confirm-email`)

- **Hardcoded-value scan**: **33** matching lines across `src/pages/auth/` and `src/components/auth/` (10 in `signin.astro`, 9 in `signup.astro`, 4 in `confirm-email.astro`, 5 in `FormField.tsx`, 2 in `SubmitButton.tsx`, 1 each in `SignUpForm.tsx`, `ServerError.tsx`, `PasswordToggle.tsx`), plus `placeholder-white/40` (`FormField.tsx:6`) and `text-transparent` (`signin.astro:19`, `signup.astro:11`, `confirm-email.astro:25`).
- **7-State Matrix observations**:
  - **`default`**: Raw glassmorphism (`bg-white/10`, `border-white/10`, `text-white`) instead of `Card` (`bg-card/80 border-border text-card-foreground backdrop-blur-xl`), `Input`, `Label`, and `Button`.
  - **`hover`**: `PasswordToggle` uses `hover:text-white/70`; OAuth buttons use `hover:bg-white/20`; `SubmitButton` uses `hover:bg-purple-500`; links use `hover:underline` without `underline-offset-4`.
  - **`focus-visible`**: Raw `<button>` elements (OAuth Google/GitHub, `PasswordToggle`) and `<a>` links have no `focus-visible:ring-*`; `FormField` uses `focus:outline-none focus:ring-2 focus:ring-purple-400` / `focus:ring-red-400` instead of `Input`'s `focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]`.
  - **`active`**: None of the OAuth buttons, `PasswordToggle`, `SubmitButton`, or links declare explicit `active:` feedback.
  - **`disabled`**: `FormField` and `PasswordToggle` accept no `disabled` prop; `SubmitButton` relies solely on `useFormStatus()` (which remains `false` on native string `action="/api/auth/..."` POST submissions in React 19).
  - **`loading`**: `SubmitButton` uses a hand-rolled `<span className="border-white/30 border-t-white ...">` spinner instead of a `lucide-react` `Loader2` icon and omits `aria-busy`; `isSubmitting` is not tracked on valid form submit.
  - **`error`**: `FormField` lacks `aria-invalid`, `aria-describedby`, and `role="alert"` on inline errors; `ServerError` lacks `role="alert"` and `Alert` primitive; `signin.astro` displays duplicate errors when `?error=oauth_failed` matches `OAUTH_ERROR_MESSAGES`.

### 3. Entry-point & Agent Rules Check

- **Redirects & smoke contract (`scripts/smoke.mjs:40-58`, `src/middleware.ts:20`, `src/pages/api/auth/{signin,signup,oauth,callback}.ts`)**:
  - `POST /api/auth/signup` expects `email` and `password` form fields and redirects to `/auth/confirm-email` (or `/auth/signup?error=...`).
  - `POST /api/auth/signin` expects `email` and `password` form fields and redirects to `/` (or `/auth/signin?error=...`).
  - `POST /api/auth/oauth` expects `provider` (`google` or `github`) and redirects to `/auth/signin?error=oauth_failed` on failure.
  - `GET /api/auth/callback` redirects to `/auth/signin?error=missing_code` or `/auth/signin?error=oauth_callback_failed` on failure.
- **`AGENTS.md` UI rules**: Already codify semantic OKLCH tokens in `src/styles/global.css`, `.dark` polarity in `Layout.astro`, zero literal colors or arbitrary Tailwind values, `src/components/ui/` reuse, and the 7-state matrix.

## Code References

- `src/styles/global.css:1-144` — `:root`, `.dark`, `@theme inline` tokens, `@utility bg-cosmic`, and `@layer base`.
- `src/layouts/Layout.astro:14` — `<html lang="en" class="dark">`.
- `src/components/ui/{alert,button,card,input,label}.tsx` — Existing `shadcn/ui` primitives.
- `src/pages/auth/{signin,signup,confirm-email}.astro` — Auth Astro pages (23 hardcoded-scan lines).
- `src/components/auth/{SignInForm,SignUpForm,FormField,PasswordToggle,SubmitButton,ServerError}.tsx` — Auth React island components (10 hardcoded-scan lines).
- `scripts/smoke.mjs:40-58` — Auth smoke expectations for `/api/auth/{signup,signin,signout}` and `/auth/{signin,confirm-email}`.

## Architecture Insights

- All required `shadcn/ui` primitives (`Button`, `Input`, `Label`, `Card`, `Alert`) are already installed in `src/components/ui/` and `.dark` is already active in `Layout.astro`. No new packages or `global.css` token additions are required for `/auth/*` — the refactor can align the 3 auth pages and 6 auth components directly to the existing contract, deduplicating the OAuth provider form block via a shared Astro component (`src/components/auth/OAuthProviders.astro`) while preserving all form actions, field `name`/`type` attributes, and `?error=` query behavior.
