---
starter_id: 10x-astro-starter
package_manager: npm
project_name: jargon-buster
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-pages
  ci_provider: github-actions
  ci_default_flow: auto-deploy-on-merge
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: true
  has_background_jobs: false
---

## Why this stack

`jargon-buster` is a solo-built educational web application requiring fast content delivery, integrated authentication, and direct LLM integration. The `10x-astro-starter` template combines Astro 7 (islands architecture and performant edge rendering) with React 19, TypeScript, and Supabase (PostgreSQL with built-in auth and RLS), which aligns directly with the need for a global concept registry and per-user data isolation. Deploying on Cloudflare Pages ensures minimal edge latency at negligible infrastructure cost, while full TypeScript typing and established project conventions enable reliable collaboration with AI coding agents.
