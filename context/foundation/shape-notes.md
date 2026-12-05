---
project: "jargon-buster"
context_type: greenfield
product_type: web-app
target_scale:
  users: small
timeline_budget:
  mvp_weeks: 8
  hard_deadline: "2026-12-06"
  after_hours_only: true
created: 2026-10-11
updated: 2026-10-11
checkpoint:
  current_phase: 8
  phases_completed: [1, 2, 3, 4, 5, 6, 7]
  gray_areas_resolved:
    - topic: "pain and insight"
      decision: "A three-tier Feynman method with disambiguation and a prerequisites graph eliminates jargon and ad-hoc AI prompting chaos."
    - topic: "project name"
      decision: "jargon-buster"
    - topic: "persona scope"
      decision: "Engineer / self-directed learner exploring new fields of science and technology for themselves and a close circle of peers."
    - topic: "auth strategy"
      decision: "Standard sign-in (email+password or OAuth), full user data isolation."
    - topic: "role model"
      decision: "Flat permission model (single authenticated user role, no admin roles in MVP)."
    - topic: "mvp flow and timeline"
      decision: "Full end-to-end flow with disambiguation, cache, Levels I-III, and collections within an 8-week horizon."
    - topic: "socrates fr resolution"
      decision: "10 FRs reviewed: query normalization for cache hits, history clearing, flat collection structure without nesting."
    - topic: "business logic & nfrs"
      decision: "Single-sentence Feynman rule, disambiguation as a prerequisite, strict data isolation, and full responsiveness."
    - topic: "non-goals & framing"
      decision: "Exclude Explore module, Anki/PDF export, teams, local LLMs, and offline-first from MVP scope."
  frs_drafted: 10
  quality_check_status: accepted
---

# Shape Notes: jargon-buster

## Vision & Problem Statement

Self-directed learners and engineers exploring new domains of science and technology hit a wall of dense jargon in academic sources and Wikipedia, while ad-hoc use of AI chats requires repeatedly instructing the model on difficulty level and analogies. Moreover, general search engines and models mix up contexts for ambiguous terms (e.g., port, vector, transformer) and throw the user into the deep end without identifying the foundational concepts required to understand an advanced topic.

The solution is an application enforcing the rigor of the Feynman Technique: a three-tier progression (from an intuitive metaphor for a 10-year-old, through practical engineering, to academic formalism) preceded by a mandatory domain disambiguation step and a prerequisite concepts graph. Combining a structured template with lazy loading of the academic layer and a global cache guarantees immediate understanding at minimal token cost.

> **Scale note (Socrates):** At 100x scale, a shared global cache and moderation of reported definitions become critical; at MVP scale (solo and small group), an automatic cache populated by querying a trusted model is sufficient.

## User & Persona

### Primary Persona
- **Role:** Curious engineer / self-directed technical learner.
- **Context:** A technically experienced specialist who regularly enters unfamiliar scientific domains (physics, chemistry, biology) or engineering areas (networking, architecture, low-level systems) and needs to build solid mental intuition quickly.
- **Trigger moment:** Encountering a new, unfamiliar term in an article, documentation, or conversation, when Wikipedia is too dry and formal and a general AI chat produces an unstructured wall of text.

## Success Criteria

### Primary
- The user enters a scientific or technical term, selects the appropriate domain (when ambiguous), and receives an accurate everyday-world analogy (Level I) and practical/engineering application (Level II) in under 3 seconds (instantly on cache hits).

### Secondary
- The user can lazily load Level III (formal academic) with a single tab click, save an explained concept to a thematic collection, and navigate with one click to an explanation of a foundational concept from the generated prerequisites graph.

### Guardrails
- No query hits the external LLM API without first checking for a matching record in the global database cache.
- Ambiguous terms never generate definitions before explicit domain disambiguation by the user.
- Network failures or AI provider rate limits do not crash the user's session and present a clear error message with a retry option.

## Timeline acknowledgment
Acknowledged on 2026-10-11: 8-week MVP requires sustained dedication; user accepted. Target deadline: 2026-12-06.

## User Stories

### US-01: Explaining an ambiguous concept using the Feynman Technique
- **Given** A signed-in user on the main application screen with a search input
- **When** They enter an ambiguous term (e.g., "Port") and select a technical domain ("Computer Networks") in the disambiguation step
- **Then** They receive rendered explanations for Level I (everyday metaphor) and Level II (engineering practice), a list of prerequisite concepts (e.g., "IP Address", "Network Socket"), and a tab to lazily fetch Level III

#### Acceptance Criteria
- Time to display Level I and II is `< 3 s` for a new query and `< 500 ms` on a cache hit.
- The disambiguation step blocks generation until the user selects a domain.
- Prerequisite concepts are clickable and immediately trigger the explanation flow for the selected child concept.

## Functional Requirements

### Authentication & User Profile
- FR-001: The user can sign up and sign in via email/password or OAuth. Priority: must-have
  > Socrates: No counter-argument; kept as written.

- FR-002: The user can view and delete entries from their personal search history. Priority: must-have
  > Socrates: Considered clutter and privacy risks. Resolution: the user can delete individual queries or clear the entire history.

### Search & Ambiguity Detection
- FR-003: The user can enter a scientific or technical concept to explain. Priority: must-have
  > Socrates: Considered the risk of entering full sentences/questions that hinder deduplication. Resolution: input normalization (trimming whitespace, lowercase) and conciseness validation.

- FR-004: The user must select the concept's domain in a dedicated disambiguation step if the term has multiple meanings. Priority: must-have
  > Socrates: No counter-argument; the domain selection step is the core differentiator preventing context mix-ups.

### Feynman Engine & Knowledge Graph
- FR-005: The user receives a Level I explanation (everyday-world metaphor, zero jargon) and Level II explanation (engineering and business practice). Priority: must-have
  > Socrates: Considered the risk of oversimplifying complex topics with a 10-year-old metaphor. Resolution: Level I serves only for fast intuition, while substantive rigor is immediately provided by Levels II and III.

- FR-006: The user can lazily trigger generation and display of Level III (academic formalism and conceptual apparatus) by clicking a dedicated tab. Priority: must-have
  > Socrates: Considered the extra loading state in the UI. Resolution: a clear progress indicator and immediate availability of Levels I and II prevent any sense of idle waiting.

- FR-007: The user sees a list of prerequisite concepts ("Prerequisites") and can navigate with one click to the explanation of a selected concept. Priority: must-have
  > Socrates: No counter-argument; creates a natural parent-child learning path.

- FR-008: The user can request an alternative analogy for Level I on demand. Priority: nice-to-have
  > Socrates: No counter-argument; remains a nice-to-have bypassing the cache on user request.

### Cache & Data Organization
- FR-009: The user receives an instant definition from the global database cache if the `(term, domain)` pair has already been generated. Priority: must-have
  > Socrates: No counter-argument; critical for token budget protection and response speed.

- FR-010: The user can save explained concepts into custom, single-level thematic collections/folders. Priority: must-have
  > Socrates: Considered CRUD overhead. Resolution: keep a flat collection/tag structure without multi-level nesting.

## Non-Functional Requirements

- **Knowledge integrity:** Every query is assigned exactly one verified domain; no explanation can be generated in an ambiguous or unresolved context.
- **Data privacy:** A user's private search history and custom collections are 100% isolated and inaccessible to other accounts; deleting a term from history permanently removes the record from the user's profile.
- **Performance & perception:** The user receives a cached definition in `< 500 ms`; when generating a new definition, initial feedback appears in `< 1 s`, and Levels I and II are fully readable in `< 3 s`.
- **Accessibility & devices:** Full UI responsiveness (desktop and mobile) maintained on the latest two major releases of Chrome, Safari, Firefox, and Edge.

## Business Logic

The application transforms a technical or scientific concept into a three-tier Feynman cognitive ladder and a graph of foundational concepts, enforcing domain unambiguity and serving definitions from a global knowledge registry.

The operational rule takes a string representing the target concept as input. If the term spans multiple distinct fields of knowledge (e.g., physics, programming, maritime), the system pauses the explanation flow and requires the user to select one specific domain. Only the unambiguous `(concept, domain)` pair forms the lookup key.

For a confirmed key, the application first checks the global registry for an existing definition. On a miss, a three-tier structure is generated: Level I (vivid everyday-world analogy), Level II (concrete engineering or business application), and Level III (formal academic definition). In parallel, foundational concepts are extracted to form a prerequisites graph ("before you understand X, learn Y and Z"). The user immediately receives Levels I and II, while Level III remains dormant until explicitly requested by the user.

## Access Control

- **User model:** Flat permission model. Every registered user has identical permissions in the system; no administrative roles in MVP.
- **Authentication:** Standard sign-in (email + password or popular OAuth such as GitHub/Google) and new account registration.
- **Data isolation:** Each user has exclusive, isolated access to their search history, bookmarks, and custom concept collections/folders.
- **Public vs protected access:**
  - An unauthenticated guest attempting to access protected resources (history, collections) is redirected to the sign-in/sign-up screen.
  - Concept explanations and the global definition cache are queried within an authenticated session.

## Non-Goals

### Functional Non-Goals
- **No "Explore" social module:** The MVP does not provide a public catalog of explanations or mechanisms for sharing concepts between users (priority is a private learning tool).
- **No binary / Anki export:** The MVP does not generate PDF files or `.apkg` Anki flashcard packages (avoiding complex binary parsers in the browser).
- **No shared folders or team roles:** The system does not support multi-user workspaces or collection sharing (simple single-user model).
- **No self-hosted / local LLM:** The application does not host inference models on its own infrastructure and relies on an external LLM API.

### Non-Functional Non-Goals
- **No offline-first mode:** The application does not operate in full readiness without network connectivity (a persistent connection to the database and LLM API is required).

## Open Questions

1. **Which set of default categories/domains will be predefined in the disambiguation step?** — Owner: dev / implementation session. Status: to be decided before prompt engineering.
2. **What is the maximum number of prerequisite concepts generated per term?** — Suggestion: 2–4 key concepts to avoid overwhelming the view.
