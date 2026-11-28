---
change_id: personal-search-history
title: Personal search history
status: planned
created: 2026-11-28
updated: 2026-11-28
archived_at: null
---

## Notes

- Slice `S-04` from `context/foundation/roadmap.md` (`FR-002`).
- Depends on `S-01` (`core-feynman-disambiguation`) and `F-02` (`user-data-isolation-contract`).
- Must use `requireAuthenticatedSession(context)` and cookie-scoped `session.supabase` (never `createAdminClient()`) for all private history queries/mutations, backed by PostgreSQL RLS (`auth.uid() = user_id`).
