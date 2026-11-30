---
project: "jargon-buster"
version: 1
status: draft
created: 2026-11-23
updated: 2026-11-28
prd_version: 1
main_goal: speed
top_blocker: time
milestone_id: mvp-feynman-core
milestone_seq: 1
milestone_status: open
---

# Roadmap: jargon-buster

> Wyprowadzono z `context/foundation/prd.md` (v1) + automatycznie zweryfikowanego stanu wyjściowego kodu.
> Edytowany w miejscu; kolejny kamień milowy kontynuuje ten plik. Archiwizuj wyłącznie wtedy, gdy powstaje niezależna roadmapa.
> Plastry poniżej są ułożone w kolejności zależności. Tabela „At a glance” pełni rolę indeksu.

## Milestone

**M-01: Rdzeń MVP Metody Feynmana** — Status: open

- **Intent:** Dostarczyć kompletny, działający przepływ MVP: od wpisania wieloznacznego pojęcia i wyboru dziedziny, przez trójstopniowe wyjaśnienie Feynmana z globalnym rejestrem wiedzy i grafem pojęć bazowych, po prywatną historię, płaskie kolekcje i logowanie OAuth.
- **Source materials:** `context/foundation/prd.md` (v1)
- **Done when:** każdy element `F-NN` i `S-NN` poniżej ma status `done`.
- **Scope anchors:** `US-01`, `FR-001`, `FR-002`, `FR-003`, `FR-004`, `FR-005`, `FR-006`, `FR-007`, `FR-009`, `FR-010`

## Vision recap

Samoucy i inżynierowie eksplorujący nowe dziedziny zderzają się z hermetycznym żargonem i mieszaniem kontekstów przy hasłach wieloznacznych, a ogólne czaty AI wymagają każdorazowego instruowania o poziom trudności i analogie. Wyróżnikiem produktu — czyli cechą, bez której aplikacja nie różniłaby się od zwykłego czatu AI — jest obowiązkowy krok ujednoznacznienia dziedziny poprzedzający trójstopniową drabinę Feynmana (metafora codzienna, praktyka inżynieryjna, leniwie doczytywany formalizm akademicki) oraz graf pojęć bazowych, wspierane przez globalny rejestr wiedzy eliminujący powtórne koszty zewnętrzne.

## North star

**S-01: Użytkownik wpisuje pojęcie (również wieloznaczne), wybiera dziedzinę i otrzymuje wyjaśnienie Poziomu I oraz II (z globalnego rejestru przy powtórce)** — bezpośrednio weryfikuje główne kryterium sukcesu PRD (`US-01`) i przy celu `speed` najszybciej potwierdza, że rdzeń produktu działa w wymaganych progach opóźnień.

> **Gwiazda przewodnia (north star)** — najmniejszy pełny plaster (od interfejsu po dane), którego pomyślne dostarczenie udowadnia główną hipotezę produktu — umieszczony tak wcześnie, jak pozwalają zależności, ponieważ pozostałe funkcje mają sens dopiero wtedy, gdy ten przepływ działa.

## At a glance

| ID | Change ID | Outcome (user can …) | Prerequisites | PRD refs | Status |
| --- | --- | --- | --- | --- | --- |
| F-01 | knowledge-registry-llm-contract | (foundation) minimalny kontrakt globalnego rejestru wiedzy `(hasło, dziedzina)` i bramki wywołań modelu językowego z limitem czasu oraz pomiarem opóźnień | — | FR-009, NFR: Wydajność i percepcja, NFR: Integralność wiedzy | done |
| F-02 | user-data-isolation-contract | (foundation) minimalny kontrakt izolacji prywatnych danych użytkownika na poziomie konta i weryfikacja aktywnej sesji dla zasobów prywatnych | — | NFR: Prywatność danych, Access Control | done |
| S-01 | core-feynman-disambiguation | użytkownik wpisuje pojęcie (również wieloznaczne), wybiera dziedzinę i otrzymuje Poziom I oraz II (natychmiast z globalnego rejestru przy powtórce) | F-01 | US-01, FR-003, FR-004, FR-005, FR-009 | in-progress |
| S-02 | lazy-academic-level | użytkownik jednym kliknięciem zakładki leniwie doczytuje Poziom III (formalizm akademicki) z czytelnym stanem ładowania i zapisem w rejestrze | S-01 | US-01, FR-006, FR-009 | proposed |
| S-03 | prerequisite-concepts-navigation | użytkownik widzi listę pojęć bazowych („Wymagania wstępne”) i jednym kliknięciem przechodzi do wyjaśnienia wybranego pojęcia podrzędnego | S-01 | US-01, FR-007 | proposed |
| S-04 | personal-search-history | zalogowany użytkownik przegląda swoją odizolowaną historię wyszukiwań oraz usuwa pojedyncze wpisy lub czyści całą historię | S-01, F-02 | FR-002 | proposed |
| S-05 | flat-topic-collections | zalogowany użytkownik tworzy jednopoziomowe kolekcje tematyczne, zapisuje w nich opracowane pojęcia i przegląda swoje prywatne zbiory | S-01, F-02 | FR-010 | proposed |
| S-06 | oauth-provider-signin | użytkownik może zarejestrować się i zalogować przez zewnętrznego dostawcę tożsamości (OAuth) obok istniejącego logowania emailem i hasłem | — | FR-001 | ready |

## Streams

Pomoc nawigacyjna — grupuje elementy współdzielące łańcuch zależności. Kanoniczna kolejność wynika z grafu zależności w sekcjach poniżej; ta tabela pokazuje równoległe ścieżki realizacji.

| Stream | Theme | Chain | Note |
| --- | --- | --- | --- |
| A | Rdzeń Feynmana i graf wiedzy | `F-01` → `S-01` → `S-02` → `S-03` | Ścieżka krytyczna pod cel `speed`; po `S-01` plastry `S-02` i `S-03` mogą iść równolegle. |
| B | Prywatna przestrzeń nauki | `F-02` → `S-04` → `S-05` | Łączy się ze Strumieniem A w `S-01`; `S-04` i `S-05` mogą iść równolegle po `S-01` i `F-02`. |
| C | Uwierzytelnianie OAuth | `S-06` | Niezależny plaster bez wymaganego fundamentu; równoległy do pozostałych ścieżek. |

## Baseline

Stan wyjściowy kodu na dzień `2026-11-23` (auto-audyt + potwierdzenie użytkownika). Fundamenty poniżej zakładają obecność warstw oznaczonych jako `present` i nie budują ich od nowa.

- **Frontend:** present — Astro 7 SSR + React 19 islands, Tailwind 4, shadcn/ui, bazowe strony `index`, `dashboard` i `auth` (`astro.config.mjs`, `src/pages/`, `src/components/`).
- **Backend / API:** partial — serwer SSR działa z trzema endpointami uwierzytelniania (`src/pages/api/auth/{signin,signup,signout}.ts`), brak endpointów domenowych i integracji z dostawcą modelu językowego.
- **Data:** partial — skonfigurowany klient i CLI bazy (`src/lib/supabase.ts`, `supabase/config.toml`), brak tabel aplikacyjnych, migracji, polityk izolacji danych i danych startowych.
- **Auth:** partial — działa logowanie email/hasło i middleware dla `/dashboard` (`src/middleware.ts`, `src/pages/api/auth/*`), ale brak logowania OAuth (`FR-001`) oraz sekrety produkcyjne bazy nie są jeszcze wpięte (tryb fallback).
- **Deploy / infra:** present — wdrożony Cloudflare Workers z Static Assets (`wrangler.jsonc`, `context/deployment/deploy-plan.md`) oraz CI + smoke test (`.github/workflows/ci.yml`); sekrety produkcyjne czekają na konfigurację.
- **Observability:** partial — włączone logi platformowe (`wrangler.jsonc`), brak logowania aplikacyjnego, śledzenia błędów i pomiaru opóźnień.

## Foundations

### F-01: Kontrakt globalnego rejestru wiedzy i bramki modelu językowego

- **Outcome:** (foundation) minimalny kontrakt globalnego rejestru wiedzy `(hasło, dziedzina)` i bramki wywołań modelu językowego z limitem czasu oraz pomiarem opóźnień.
- **Change ID:** knowledge-registry-llm-contract
- **PRD refs:** FR-009, NFR: Wydajność i percepcja, NFR: Integralność wiedzy
- **Unlocks:** S-01 (gwiazda przewodnia) oraz weryfikacja progów opóźnień (`< 500 ms` z rejestru, `< 3 s p95` przy generowaniu) i zakazu zbędnych wywołań zewnętrznych
- **Prerequisites:** —
- **Parallel with:** F-02, S-06
- **Blockers:** —
- **Unknowns:**
  - Który konkretny dostawca i model językowy spełnia próg `< 3 s p95` przy minimalnym koszcie wywołań? — Owner: user. Block: no.
- **Risk:** Ustawienie tego fundamentu na początku chroni przed powtarzalnymi kosztami wywołań i przekroczeniem limitów czasu w `S-01`, bez budowania przedwcześnie całej warstwy danych dla funkcji spoza rdzenia.
- **Status:** done

### F-02: Kontrakt izolacji prywatnych danych użytkownika

- **Outcome:** (foundation) minimalny kontrakt izolacji prywatnych danych użytkownika na poziomie konta i weryfikacja aktywnej sesji dla zasobów prywatnych.
- **Change ID:** user-data-isolation-contract
- **PRD refs:** NFR: Prywatność danych, Access Control
- **Unlocks:** S-04, S-05 oraz weryfikacja 100% izolacji prywatnych danych między kontami
- **Prerequisites:** —
- **Parallel with:** F-01, S-01, S-02, S-03, S-06
- **Blockers:** Wpięcie produkcyjnych sekretów bazy i uwierzytelniania w środowisku docelowym (wymagane przed weryfikacją na produkcji; nie blokuje prac lokalnych)
- **Unknowns:** —
- **Risk:** Wydzielenie minimalnej reguły izolacji danych przed `S-04` i `S-05` zapobiega wyciekom między kontami i pozwala równolegle realizować historię oraz kolekcje po uruchomieniu `S-01`.
- **Status:** done

## Slices

### S-01: Rdzeń Feynmana — ujednoznacznienie, Poziomy I–II i globalny rejestr

- **Outcome:** użytkownik wpisuje pojęcie (również wieloznaczne), wybiera dziedzinę i otrzymuje Poziom I oraz II (natychmiast z globalnego rejestru przy powtórce).
- **Change ID:** core-feynman-disambiguation
- **PRD refs:** US-01, FR-003, FR-004, FR-005, FR-009
- **Prerequisites:** F-01
- **Parallel with:** F-02, S-06
- **Blockers:** —
- **Unknowns:** — (rozstrzygnięte: 7 predefiniowanych kategorii — *Programowanie i IT*, *Sieci i Infrastruktura*, *AI i Dane*, *Matematyka*, *Fizyka*, *Chemia i Biologia*, *Biznes i Produkt* + opcja „Inna dziedzina” z krótkim polem tekstowym).
- **Risk:** To pierwszy pełny przepływ udowadniający wartość produktu i główny wyróżnik z PRD; odblokowanie listy dziedzin przed planowaniem zapobiega późniejszemu przepisywaniu promptów i kluczy w rejestrze.
- **Status:** done

### S-02: Leniwe dociąganie Poziomu III (formalizm akademicki)

- **Outcome:** użytkownik jednym kliknięciem zakładki leniwie doczytuje Poziom III (formalizm akademicki) z czytelnym stanem ładowania i zapisem w rejestrze.
- **Change ID:** lazy-academic-level
- **PRD refs:** US-01, FR-006, FR-009
- **Prerequisites:** S-01
- **Parallel with:** S-03, F-02, S-04, S-05, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Rozdzielenie Poziomu III od `S-01` utrzymuje szybkie pierwsze wyświetlenie Poziomów I i II (`< 3 s p95`) i pozwala domknąć rygor akademicki w osobnym, małym kroku.
- **Status:** done

### S-03: Graf pojęć bazowych i nawigacja rodzic-dziecko

- **Outcome:** użytkownik widzi listę pojęć bazowych („Wymagania wstępne”) i jednym kliknięciem przechodzi do wyjaśnienia wybranego pojęcia podrzędnego.
- **Change ID:** prerequisite-concepts-navigation
- **PRD refs:** US-01, FR-007
- **Prerequisites:** S-01
- **Parallel with:** S-02, F-02, S-04, S-05, S-06
- **Blockers:** —
- **Unknowns:** — (rozstrzygnięte: 2–4 pojęcia bazowe per hasło, zgodnie z PRD).
- **Risk:** Zależność wyłącznie od `S-01` pozwala dobudować ścieżkę edukacyjną rodzic-dziecko równolegle z Poziomem III bez powiększania zakresu pierwszego plastra.
- **Status:** done

### S-04: Prywatna historia wyszukiwań z usuwaniem wpisów

- **Outcome:** zalogowany użytkownik przegląda swoją odizolowaną historię wyszukiwań oraz usuwa pojedyncze wpisy lub czyści całą historię.
- **Change ID:** personal-search-history
- **PRD refs:** FR-002
- **Prerequisites:** S-01, F-02
- **Parallel with:** S-02, S-03, S-05, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Oparcie historii o `F-02` gwarantuje trwałe usuwanie rekordów i pełną prywatność profilu bez opóźniania dostarczenia rdzenia `S-01`.
- **Status:** done

### S-05: Zapisywanie pojęć w autorskich kolekcjach tematycznych

- **Outcome:** zalogowany użytkownik tworzy jednopoziomowe kolekcje tematyczne, zapisuje w nich opracowane pojęcia i przegląda swoje prywatne zbiory.
- **Change ID:** flat-topic-collections
- **PRD refs:** FR-010
- **Prerequisites:** S-01, F-02
- **Parallel with:** S-02, S-03, S-04, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Zachowanie płaskiej struktury kolekcji bez zagnieżdżania minimalizuje narzut prac przy ograniczeniu `time` i pozwala prowadzić ten plaster równolegle z historią `S-04`.
- **Status:** done

### S-06: Logowanie przez zewnętrznego dostawcę tożsamości (OAuth)

- **Outcome:** użytkownik może zarejestrować się i zalogować przez zewnętrznego dostawcę tożsamości (OAuth) obok istniejącego logowania emailem i hasłem.
- **Change ID:** oauth-provider-signin
- **PRD refs:** FR-001
- **Prerequisites:** —
- **Parallel with:** F-01, F-02, S-01, S-02, S-03, S-04, S-05
- **Blockers:** Konfiguracja aplikacji OAuth u wybranego zewnętrznego dostawcy tożsamości
- **Unknowns:** — (rozstrzygnięte: w MVP wspieramy wyłącznie **GitHub OAuth**).
- **Risk:** Ponieważ logowanie emailem i hasłem już działa w kodzie bazowym, OAuth nie blokuje rdzenia produktu i może zostać domknięte niezależnie w dogodnym momencie.
- **Status:** done

### S-07: Dynamiczne propozycje dziedzin przez LLM

- **Outcome:** po wpisaniu pojęcia LLM dynamicznie proponuje 4–6 najbardziej prawdopodobnych dziedzin dla tego konkretnego terminu zamiast sztywnej listy 7 kategorii (z zachowaniem opcji „Inna dziedzina”).
- **Change ID:** dynamic-domain-suggestions
- **PRD refs:** US-01, FR-003
- **Prerequisites:** S-01
- **Parallel with:** S-08
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Dodatkowe wywołanie LLM na etapie dezambiguacji powinno być szybkie (`< 1.5 s`, niski `maxOutputTokens` i `thinkingBudget: 0`), z łagodnym fallbackiem do listy domyślnej przy błędzie.
- **Status:** done

### S-08: Efektowna strona główna z drzewem myśli z Historii wyszukiwań

- **Outcome:** strona główna (`/`) zastępuje szablon *10x Astro Starter* efektowną wizualizacją drzewa myśli (Mind Tree) generowaną na podstawie prywatnej „Historii wyszukiwań” zalogowanego użytkownika (lub przykładowym drzewem dla gości z CTA do logowania).
- **Change ID:** landing-mind-tree-home
- **PRD refs:** FR-002, US-01
- **Prerequisites:** S-04
- **Parallel with:** S-07
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Utrzymanie czystego podziału SSR + wyspa React bez naruszenia izolacji `F-02` (dane historii wyłącznie dla zalogowanej sesji).
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID | Suggested issue title | Ready for `/10x-plan` | Notes |
| --- | --- | --- | --- | --- |
| F-01 | knowledge-registry-llm-contract | Fundament: kontrakt globalnego rejestru wiedzy i bramki LLM | yes | Run `/10x-plan knowledge-registry-llm-contract` |
| F-02 | user-data-isolation-contract | Fundament: kontrakt izolacji prywatnych danych użytkownika | yes | Run `/10x-plan user-data-isolation-contract` |
| S-01 | core-feynman-disambiguation | Rdzeń Feynmana: ujednoznacznienie, Poziomy I–II i globalny rejestr | yes | `F-01` ukończone, lista dziedzin ustalona — Run `/10x-new core-feynman-disambiguation` |
| S-02 | lazy-academic-level | Leniwe doczytywanie Poziomu III (formalizm akademicki) | no | Czeka na `S-01` |
| S-03 | prerequisite-concepts-navigation | Graf pojęć bazowych i nawigacja rodzic-dziecko | no | Czeka na `S-01` |
| S-04 | personal-search-history | Prywatna historia wyszukiwań z usuwaniem i czyszczeniem | no | Czeka na `S-01` i `F-02` |
| S-05 | flat-topic-collections | Zapisywanie pojęć w jednopoziomowych kolekcjach tematycznych | no | Czeka na `S-01` i `F-02` |
| S-06 | oauth-provider-signin | Logowanie i rejestracja przez zewnętrznego dostawcę OAuth | yes | Run `/10x-plan oauth-provider-signin` |
| S-07 | dynamic-domain-suggestions | Dynamiczne propozycje dziedzin przez LLM | yes | Run `/10x-new-plan dynamic-domain-suggestions` |
| S-08 | landing-mind-tree-home | Efektowna strona główna z drzewem myśli z Historii wyszukiwań | yes | Run `/10x-new-plan landing-mind-tree-home` |

## Open Roadmap Questions

_Brak otwartych pytań — wszystkie decyzje dla `S-01` (7 kategorii + „Inna dziedzina”), `S-03` (2–4 pojęcia bazowe) i `S-06` (GitHub OAuth) zostały rozstrzygnięte `2026-11-28`._

## Parked

- **Alternatywna analogia dla Poziomu I na żądanie (`FR-008`)** — Why parked: oznaczone w PRD jako `nice-to-have`; odłożone ze względu na cel `speed` i główne ograniczenie `time`.
- **Moduł społecznościowy „Explore”** — Why parked: PRD §Non-Goals (priorytetem jest prywatne narzędzie nauki, brak publicznego katalogu w MVP).
- **Eksport do PDF / paczek Anki (`.apkg`)** — Why parked: PRD §Non-Goals (uniknięcie złożonych parserów binarnych w MVP).
- **Współdzielone foldery i role zespołowe** — Why parked: PRD §Non-Goals (prosty model pojedynczego użytkownika bez ról administracyjnych).
- **Własny / lokalny model inferencyjny** — Why parked: PRD §Non-Goals (aplikacja korzysta wyłącznie z zewnętrznych usług modeli językowych).
- **Tryb offline-first** — Why parked: PRD §Non-Goals (wymagane stałe połączenie z bazą danych i usługami zewnętrznymi).

## Milestone History

## Done

- **F-01: (foundation) minimalny kontrakt globalnego rejestru wiedzy `(hasło, dziedzina)` i bramki wywołań modelu językowego z limitem czasu oraz pomiarem opóźnień** — Archived 2026-11-26 → `context/archive/2026-11-25-knowledge-registry-llm-contract/`. Lesson: —.
- **F-02: (foundation) minimalny kontrakt izolacji prywatnych danych użytkownika na poziomie konta i weryfikacja aktywnej sesji dla zasobów prywatnych** — Archived 2026-11-28 → `context/archive/2026-11-28-user-data-isolation-contract/`. Lesson: —.
