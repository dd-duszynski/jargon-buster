# Workspace UX Refinements Implementation Plan

## Overview

Refine `FeynmanWorkspace.tsx`, `domain-suggester.ts`, and `suggest-domains.ts`:
1. Cap suggested domains to 2–4 (2 for unambiguous terms, max 4 overall).
2. Move related-concept suggestions inside Level II and Level III cards (*"Rozszerz temat — powiązane pojęcia:"*).
3. Add `cursor-pointer` and crisp hover states on domain chips and related-concept buttons.
4. Make Level I, Level II, and loaded Level III cards collapsible accordions.
5. Stack Level I, Level II, and Level III full-width (`space-y-4`).

## Progress

- [x] 1.1 Full test suite passes: npm test — 46c1d0d
- [x] 1.2 Type checking passes: npx astro sync && npx astro check — 46c1d0d
- [x] 1.3 Linting passes: npm run lint — 46c1d0d
- [x] 1.4 Production Worker bundle builds cleanly: npm run build — 46c1d0d
