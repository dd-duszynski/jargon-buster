---
change_id: thematic-collections
title: Thematic collections
status: planned
created: 2026-11-28
updated: 2026-11-28
archived_at: null
---

## Notes

- Slice `S-05` from `context/foundation/roadmap.md` (`FR-008`).
- Depends on `S-01` (`core-feynman-disambiguation`) and `F-02` (`user-data-isolation-contract`).
- Single-level user-owned collections (`public.collections`, `public.collection_items`) with `auth.uid() = user_id` RLS and cookie-scoped `session.supabase` queries.
