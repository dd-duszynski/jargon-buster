---
change_id: dynamic-domain-suggestions
title: Dynamic domain suggestions via LLM
status: planned
created: 2026-11-30
updated: 2026-11-30
archived_at: null
---

## Notes

- Slice `S-07` from `context/foundation/roadmap.md` (`US-01`, `FR-003`).
- Replaces the static 7-domain list in Step 2 of `FeynmanWorkspace.tsx` with 4-6 LLM-suggested domains tailored to the entered term, with graceful fallback to `PREDEFINED_DOMAINS`.
