# Repository Guidelines

`jargon-buster` is an Astro 7 SSR web app with React 19 islands, Tailwind 4, Supabase auth, and shadcn/ui, deployed to Cloudflare Workers (`@context/foundation/prd.md`, `@context/foundation/tech-stack.md`).

## Language Policy

- **Conversation**: Communicate with the user in **Polish** (`pl`).
- **Artifacts & Code**: Always write all repository artifacts in **English** (`en`), including `.md` files (plans, research, specs, docs), code comments, docstrings, function/variable/type names, and commit messages.

## Architecture & Conventions

- **Rendering**: Full SSR (`output: "server"` in `@astro.config.mjs`); all routes render server-side by default.
- **Auth flow**: `@src/lib/supabase.ts` creates a cookie-based `@supabase/ssr` client (`createClient()`) using server-only `astro:env/server` secrets (`SUPABASE_URL`, `SUPABASE_KEY`) and a `service_role` admin client (`createAdminClient()`, requiring `SUPABASE_SERVICE_ROLE_KEY`). `@src/middleware.ts` attaches `context.locals.user` (typed in `@src/env.d.ts`) and redirects unauthenticated requests from `PROTECTED_ROUTES` (`/dashboard`). Endpoints live in `src/pages/api/auth/{signin,signup,signout}.ts`; pages in `src/pages/auth/{signin,signup,confirm-email}.astro` and `src/pages/dashboard.astro`.
- **Private data isolation (`F-02`)**: All private `/api/*` endpoints (`S-04`, `S-05`) must call `requireAuthenticatedSession(context)` and `assertResourceOwner()` from `@src/lib/auth-guard.ts`, query exclusively via the cookie-scoped `supabase` client (never `createAdminClient()`), filter by `user.id`, and enforce `auth.uid() = user_id` via PostgreSQL RLS on user-owned tables.
- **Knowledge registry & LLM contract**: Downstream slices (`S-01`..`S-05`) must use these server modules instead of querying `public.concepts` (`@supabase/migrations/20261125000000_create_concepts_registry.sql`, `@src/lib/database.types.ts`) or calling Gemini directly:
  - `@src/lib/concept-key.ts` — `normalizeTerm()`, `normalizeDomain()`, `buildConceptKey()`, `ConceptValidationError` (NFC/Polish-locale normalization, `<= 80` chars, `<= 6` words).
  - `@src/lib/llm-gateway.ts` — `createGeminiGateway()`, `LLM_SLA_THRESHOLD_MS` (`3000`), `LlmGatewayError` (`x-goog-api-key` header, `thinkingBudget: 0`, `responseSchema` + `astro/zod` validation, `AbortSignal.timeout`, zero retries).
  - `@src/lib/knowledge-registry.ts` — `createKnowledgeRegistry()`, `CACHE_SLA_THRESHOLD_MS` (`500`), `KnowledgeRegistryError` (`getCachedConcept`, race-safe `ON CONFLICT DO NOTHING` `resolveConcept`, lazy `level_3` backfill `resolveConceptLevel3`, SLA telemetry).
- **UI & styling**:
  - Never use Next.js directives such as `"use client"` in React islands. Merge Tailwind classes via `cn()` from `@/lib/utils`; never concatenate class strings manually.
  - **Design-system contract**: Semantic OKLCH tokens live in `@src/styles/global.css` (`:root`, `.dark`, `@theme inline`), and `@src/layouts/Layout.astro` activates `.dark` polarity on `<html>`. Never use literal colors (`#hex`, `rgb()`, raw Tailwind palette classes) or arbitrary values (`w-[...]`, `text-[...]`) in views or components — always reference semantic tokens (`bg-background`, `text-foreground`, `bg-card`, `text-primary`, `bg-cosmic`, `text-warning`, `text-success`, `text-destructive`, etc.).
  - **Shared primitives**: Always check `src/components/ui/` (`new-york` style, `@components.json`) before creating new UI primitives; add missing `shadcn/ui` primitives with `npx shadcn@latest add [name]`.
  - **Verification**: Interactive primitives and states are showcased on `/kitchen-sink` and must cover the 7-state matrix (default, hover, focus-visible, active, disabled, loading, error/empty).
- **Helpers**: Place shared helpers in `src/lib/`.

## Commands

- `npm run dev` — start dev server (Cloudflare workerd runtime)
- `npm run build` / `npm run preview` — production SSR build (`@astrojs/cloudflare`) and local preview
- `npm test` — run Vitest unit and contract tests (`@vitest.config.ts`)
- `npm run lint` / `npm run lint:fix` — ESLint (`@eslint.config.js`)
- `npm run format` — Prettier (`@.prettierrc.json`)
- `npx astro sync && npx astro check` — sync Astro types and run type/template checks (CI gate)
- `npm run smoke` — auth-flow smoke test (`@scripts/smoke.mjs`) against running server (`BASE_URL`, default `http://localhost:4321`)

Pre-commit hooks run `lint-staged` via `@.husky/pre-commit` (`@package.json`).

## Environment & CI

- **Runtime & secrets**: Node.js `v26.13.0` (`@.nvmrc`). Copy `@.env.example` (`SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, optional `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`) to `.env` for Node and `.dev.vars` for Cloudflare local dev; all server secrets are `optional: true` in `@astro.config.mjs`.
- **Local Supabase & deploy**: `npx supabase start` (Docker, config in `@supabase/config.toml`); deploy with `npx wrangler deploy` (`@wrangler.jsonc`).
- **CI**: Gates and smoke job definitions live in `@.github/workflows/ci.yml` (requires `SUPABASE_URL` and `SUPABASE_KEY` secrets).
- **Commits**: Prefix commit subjects with a Conventional Commit type (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`) or a milestone tag matching `M<n> L<n>` (per `git log`), keeping subject lines <= 72 characters.
