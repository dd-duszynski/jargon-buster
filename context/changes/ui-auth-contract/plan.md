# UI Auth Contract Implementation Plan

## Overview

Migrate `/auth/signin`, `/auth/signup`, `/auth/confirm-email`, and `src/components/auth/*` onto the repository's existing Tailwind v4 OKLCH token system (`src/styles/global.css`, `.dark` in `src/layouts/Layout.astro`) and `shadcn/ui` primitives (`src/components/ui/{alert,button,card,input,label}.tsx`), achieve full 7-state matrix and ARIA compliance, eliminate duplicate OAuth error rendering on `/auth/signin`, and preserve all existing form endpoints and `scripts/smoke.mjs` behavior.

## Current State Analysis

- **Hardcoded palette literals (`Charge 1`)**: 33 matching lines in the hardcoded-value scan across `src/pages/auth/{signin,signup,confirm-email}.astro` (23 lines) and `src/components/auth/{SignUpForm,FormField,ServerError,SubmitButton,PasswordToggle}.tsx` (10 lines), plus `placeholder-white/40` and `text-transparent`.
- **Missing `shadcn/ui` primitives (`Charge 2`)**: Only `Button` is imported (`SubmitButton.tsx:3`, overridden with `bg-purple-600`). Auth pages duplicate `Card`, `Alert`, and Google/GitHub OAuth `<button>` elements; `FormField.tsx` uses raw `<label>`/`<input>`; `PasswordToggle.tsx` uses a raw `<button>`; `ServerError.tsx` uses a raw `<p>` alert box.
- **7-state & ARIA gaps (`Charge 3`)**: Missing `focus-visible:ring-*` on OAuth buttons, `PasswordToggle`, and navigation links; missing `active:*` feedback; missing `disabled` propagation and client `isSubmitting` pending tracking on native POST forms; `FormField` lacks `aria-invalid`, `aria-describedby`, `role="alert"`, and `pr-10` padding for `PasswordToggle`; `ServerError` lacks `role="alert"`.
- **Duplicate OAuth error rendering (`Charge 4`)**: `signin.astro:22-27` renders `oauthErrorMessage` in a top alert while still forwarding raw `serverError={error}` (e.g. `"oauth_failed"`) into `SignInForm`.

## Desired End State

- **0** literal Tailwind palette classes, hex/rgb/oklch literals, or arbitrary Tailwind values (`-[...]`) across `src/pages/auth/` and `src/components/auth/`.
- Auth pages and components compose `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Alert`, `AlertDescription`, `Button`, `Input`, and `Label` from `src/components/ui/` with semantic tokens (`bg-cosmic`, `bg-card`, `text-card-foreground`, `text-foreground`, `text-muted-foreground`, `text-primary`, `border-border`, `text-destructive`, `bg-destructive/*`, `ring-ring`).
- All interactive controls cover the 7-state matrix (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `error`), with proper ARIA (`role="alert"`, `aria-invalid`, `aria-describedby`, `aria-busy`) and clean handling of mapped OAuth errors vs. credential errors on `/auth/signin`.
- All existing form actions (`/api/auth/signin`, `/api/auth/signup`, `/api/auth/oauth`), field `name`/`type` attributes (`email`, `password`, `confirmPassword`, `provider`), and `?error=` query handling stay intact.

## What We're NOT Doing

- Modifying `src/styles/global.css`, `src/layouts/Layout.astro`, or `src/components/ui/*` (tokens and primitives are already established).
- Changing backend endpoints in `src/pages/api/auth/*`, middleware routes, or `scripts/smoke.mjs`.
- Refactoring `/`, `/dashboard`, or `src/components/Topbar.astro` (outside `S-10` scope).

## Implementation Approach

Execute in three phases aligned with `10x-ui`:

1. **Shared Auth Form Primitives (`src/components/auth/*`)**: Migrate `FormField`, `PasswordToggle`, `SubmitButton`, `ServerError`, `SignInForm`, and `SignUpForm` to `shadcn/ui` primitives, semantic tokens, ARIA attributes, and 7-state support.
2. **Auth Pages & Shared OAuth Block (`src/pages/auth/*`)**: Extract `src/components/auth/OAuthProviders.astro` for the shared divider + Google/GitHub `Button` forms and refactor `signin.astro`, `signup.astro`, and `confirm-email.astro` to `Card`, `Alert`, `Button`, and semantic link/heading styles while fixing duplicate OAuth error rendering.
3. **Verification Gate**: Run literal/arbitrary-value scan (expect 0 hits), `npm test`, `npm run lint`, `npx astro sync && npx astro check`, and `npm run build`.

---

## Phase 1: Auth React Components Contract & 7-State Coverage

### Overview

Migrate `FormField.tsx`, `PasswordToggle.tsx`, `SubmitButton.tsx`, `ServerError.tsx`, `SignInForm.tsx`, and `SignUpForm.tsx` to `shadcn/ui` primitives (`Input`, `Label`, `Button`, `Alert`, `AlertDescription`), semantic OKLCH tokens, accessible error/hint linking, and `isSubmitting` pending/disabled propagation.

### Changes Required:

- **`src/components/auth/FormField.tsx`**: Use `Label` (`@/components/ui/label`) and `Input` (`@/components/ui/input`); support `disabled` and `autoComplete` props; pass `aria-invalid={error ? true : undefined}` and `aria-describedby` (`${id}-error` or `${id}-hint`); reserve `pr-10` when `endContent` is rendered; style leading icon with `text-muted-foreground` (`aria-hidden="true"`) and error text with `role="alert"` + `text-destructive` (`CircleAlert` icon).
- **`src/components/auth/PasswordToggle.tsx`**: Replace raw `<button>` with `Button` (`variant="ghost"`, `size="icon"`) sized cleanly with standard Tailwind classes (`size-7`), supporting `disabled`, `active:opacity-80`, and `focus-visible:ring-*` inherited from `Button`.
- **`src/components/auth/ServerError.tsx`**: Replace literal red `<p>` with `Alert` (`variant="destructive"`) and `AlertDescription` (`border-destructive/40 bg-destructive/15`, `text-destructive-foreground`, `CircleAlert` icon).
- **`src/components/auth/SubmitButton.tsx`**: Use default `Button` semantic tokens (`bg-primary text-primary-foreground hover:bg-primary/90`) without purple/white overrides, accept optional `isPending`, combine with `useFormStatus().pending`, use `lucide-react` `Loader2` spinner, set `disabled={pending}`, `aria-busy={pending || undefined}`, and `active:opacity-90`.
- **`src/components/auth/SignInForm.tsx` & `src/components/auth/SignUpForm.tsx`**: Replace `text-blue-100/50` hint in `SignUpForm.tsx` with `text-muted-foreground` (`id="password-hint"`), track `isSubmitting` on valid submit (resetting on `pageshow` bfcache restore), pass `disabled={isSubmitting}` to `FormField` / `PasswordToggle` and `isPending={isSubmitting}` to `SubmitButton`, and preserve `action="/api/auth/signin"` / `action="/api/auth/signup"` and all input `name`/`type` attributes.

---

## Phase 2: Auth Pages (`signin.astro`, `signup.astro`, `confirm-email.astro`)

### Overview

Migrate the three Astro auth pages to `Card` and `Alert` (`src/components/ui/{card,alert}.tsx`), extract `src/components/auth/OAuthProviders.astro` using `Button` (`variant="outline"`), ensure accessible `focus-visible` and `active` states on all links and buttons, and prevent duplicate raw error codes when `OAUTH_ERROR_MESSAGES` matches on `/auth/signin`.

### Changes Required:

- **`src/components/auth/OAuthProviders.astro`** (new): Shared divider (`bg-border`, `text-muted-foreground`) and Google/GitHub `<form method="POST" action="/api/auth/oauth">` submit buttons rendered with `Button` (`variant="outline"`, `className="w-full cursor-pointer active:opacity-90"`).
- **`src/pages/auth/signin.astro`**: Use `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`; use `Alert` (`variant="destructive"`) + `AlertDescription` for `oauthErrorMessage`; pass `serverError={oauthErrorMessage ? undefined : error}` to `SignInForm`; use `<OAuthProviders />` and token-styled `Sign up` link with `focus-visible:ring-2 focus-visible:ring-ring`.
- **`src/pages/auth/signup.astro`**: Use `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`, `<OAuthProviders />`, and token-styled `Sign in` link with `focus-visible:ring-2 focus-visible:ring-ring`.
- **`src/pages/auth/confirm-email.astro`**: Use `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardFooter`, `lucide-react` semantic status icon (`CheckCircle2` with `text-success bg-success/15 border-success/30` in dev auto-confirm, `MailCheck` with `text-primary bg-primary/15 border-primary/30` in prod confirmation), and a token-styled `<a>` link using `buttonVariants({ variant: "default" })`.

---

## Phase 3: Automated Verification Gate

### Overview

Confirm zero literal colors or arbitrary Tailwind values in `src/pages/auth/` and `src/components/auth/`, and pass all repository unit tests, lint, Astro type/template checks, and production build.

---

## References

- Audit research: `context/changes/ui-auth-contract/research.md`
- Change identity: `context/changes/ui-auth-contract/change.md`
- Token source: `src/styles/global.css:1-144`
- Root layout: `src/layouts/Layout.astro:14`
- UI primitives: `src/components/ui/{alert,button,card,input,label}.tsx`
- Smoke contract: `scripts/smoke.mjs:38-59`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Auth React Components Contract & 7-State Coverage

- [x] 1.1 Refactor FormField, PasswordToggle, ServerError, and SubmitButton to shadcn/ui primitives and semantic tokens — 7d56585
- [x] 1.2 Update SignInForm and SignUpForm for semantic hint styling, disabled/loading state propagation, and ARIA linkage — 7d56585

### Phase 2: Auth Pages (`signin.astro`, `signup.astro`, `confirm-email.astro`)

- [x] 2.1 Extract OAuthProviders.astro with shadcn/ui Button and semantic divider tokens — 7d56585
- [x] 2.2 Refactor signin.astro, signup.astro, and confirm-email.astro to Card, Alert, Button, and accessible links — 7d56585

### Phase 3: Automated Verification Gate

- [x] 3.1 Verify zero literal palette classes and arbitrary Tailwind values in src/pages/auth/ and src/components/auth/ — 7d56585
- [x] 3.2 Run npm test — 7d56585
- [x] 3.3 Run npm run lint — 7d56585
- [x] 3.4 Run npx astro sync && npx astro check — 7d56585
- [x] 3.5 Run npm run build — 7d56585
