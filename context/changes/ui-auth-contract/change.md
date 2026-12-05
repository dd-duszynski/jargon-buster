---
change_id: ui-auth-contract
title: Ui auth contract
status: active
created: 2026-12-05
updated: 2026-12-05
---

## Notes

- **Target views:** `/auth/signin`, `/auth/signup`, `/auth/confirm-email` (`src/pages/auth/{signin,signup,confirm-email}.astro`, `src/components/auth/{SignInForm,SignUpForm,FormField,PasswordToggle,SubmitButton,ServerError}.tsx`)
- **Token source:** `src/styles/global.css` (`:root`, `.dark`, `@theme inline`, `@utility bg-cosmic`)
- **Shared components:** `src/components/ui/` (`button.tsx`, `input.tsx`, `label.tsx`, `card.tsx`, `alert.tsx`)
- **Variant:** Partial contract drift — `src/styles/global.css` and `src/components/ui/` are complete and `.dark` is active in `src/layouts/Layout.astro`, yet `/auth/*` pages and `src/components/auth/*` still use 33 lines of hardcoded palette literals and only 1 contract import (`Button` overridden with `bg-purple-600`).
