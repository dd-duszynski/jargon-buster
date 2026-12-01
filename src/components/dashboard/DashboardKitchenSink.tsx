import { useRef } from "react";
import { CollectionsPanel } from "@/components/dashboard/CollectionsPanel";
import { ExplanationLevels } from "@/components/dashboard/ExplanationLevels";
import { HistoryPanel } from "@/components/dashboard/HistoryPanel";
import { SearchDisambiguationCard } from "@/components/dashboard/SearchDisambiguationCard";
import { WorkspaceEmptyState } from "@/components/dashboard/WorkspaceEmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ResolveConceptSuccessResponse } from "@/hooks/useFeynmanWorkspace";
import type { CollectionEntry } from "@/lib/collections";
import type { SearchHistoryEntry } from "@/lib/search-history";

const SAMPLE_DOMAINS = ["Informatyka i sieci", "Logistyka morska", "Elektronika"];

const SAMPLE_RESULT: ResolveConceptSuccessResponse = {
  entry: {
    id: "concept-port-it",
    normalizedTerm: "port",
    displayTerm: "Port",
    domain: "Informatyka i sieci",
    level1:
      "Port sieciowy działa jak numer mieszkania na budynku o jednym adresie IP — pozwala systemowi dostarczyć paczkę danych dokładnie do właściwego programu.",
    level2:
      "W stosie TCP/IP port to 16-bitowa liczba (0–65535) identyfikująca gniazdo procesu. Porty 0–1023 są zarezerwowane dla usług systemowych (np. 443 dla HTTPS).",
    level3: null,
    prerequisites: ["Adres IP", "Protokół TCP", "Gniazdo sieciowe"],
    model: "gemini-2.5-flash",
    generationMs: 420,
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
  },
  telemetry: {
    operation: "resolve_level_1_2",
    source: "cache",
    normalizedTerm: "port",
    domain: "Informatyka i sieci",
    latencyMs: 38,
    slaThresholdMs: 500,
    slaBreached: false,
    model: "gemini-2.5-flash",
  },
};

const SAMPLE_HISTORY: SearchHistoryEntry[] = [
  {
    id: "hist-1",
    userId: "user-1",
    conceptId: "concept-port-it",
    displayTerm: "Port",
    domain: "Informatyka i sieci",
    searchedAt: "2026-12-01T12:00:00.000Z",
  },
  {
    id: "hist-2",
    userId: "user-1",
    conceptId: "concept-rekurencja",
    displayTerm: "Rekurencja",
    domain: "Algorytmy",
    searchedAt: "2026-12-01T11:30:00.000Z",
  },
];

const SAMPLE_COLLECTIONS: CollectionEntry[] = [
  {
    id: "col-1",
    userId: "user-1",
    name: "Sieci i systemy",
    createdAt: "2026-12-01T10:00:00.000Z",
    items: [
      {
        id: "item-1",
        userId: "user-1",
        collectionId: "col-1",
        conceptId: "concept-port-it",
        displayTerm: "Port",
        domain: "Informatyka i sieci",
        addedAt: "2026-12-01T12:05:00.000Z",
      },
    ],
  },
];

const noop = (): void => undefined;
const noopValue = (): void => undefined;
const noopSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
  event.preventDefault();
};

function StateSection({
  label,
  title,
  description,
  children,
}: {
  label: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="border-border bg-card/40 space-y-4 rounded-2xl border p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-foreground text-base font-semibold">{title}</h2>
          <p className="text-muted-foreground text-xs">{description}</p>
        </div>
        <Badge variant="outline" className="font-mono text-xs uppercase">
          {label}
        </Badge>
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function DashboardKitchenSink() {
  const emptyRef = useRef<HTMLInputElement>(null);

  return (
    <main className="text-foreground mx-auto w-full max-w-7xl space-y-8">
      <header className="border-border bg-card/60 flex flex-col gap-2 rounded-2xl border p-5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-primary text-2xl font-bold sm:text-3xl">Kitchen Sink — 7-State Matrix</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Przegląd wszystkich 7 stanów komponentów dashboardu obok siebie (desktop + mobile).
          </p>
        </div>
        <Badge variant="secondary" className="w-fit">
          ui-dashboard-contract
        </Badge>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Default */}
        <StateSection
          label="default"
          title="1. Stan domyślny (Default)"
          description="Aktywne wyszukiwanie, wynik Poziom I–II, historia oraz rozwinięta kolekcja."
        >
          <SearchDisambiguationCard
            term="Port"
            trimmedTerm="Port"
            isDisambiguating={true}
            suggestedDomains={SAMPLE_DOMAINS}
            isSuggestingDomains={false}
            selectedDomainKey="Informatyka i sieci"
            isCustomSelected={false}
            customDomain=""
            customDomainInputRef={emptyRef}
            canGenerate={true}
            isLoading={false}
            onTermChange={noopValue}
            onCustomDomainChange={noopValue}
            onStepOneSubmit={noopSubmit}
            onSelectPredefinedDomain={noopValue}
            onSelectCustomDomain={noop}
            onGenerateSubmit={noopSubmit}
          />
          <ExplanationLevels
            isLoading={false}
            isDisambiguating={true}
            errorMessage={null}
            result={SAMPLE_RESULT}
            navigationHistory={[]}
            isLevel1Open={true}
            isLevel2Open={true}
            isLevel3Open={false}
            isLevel3Loading={false}
            level3ErrorMessage={null}
            level3Telemetry={null}
            collections={SAMPLE_COLLECTIONS}
            effectiveSelectedCollectionId="col-1"
            isSavingToCollection={false}
            collectionSaveMessage={null}
            onRetry={noop}
            onNavigateBack={noop}
            onToggleLevel1={noop}
            onToggleLevel2={noop}
            onToggleLevel3={noop}
            onPrerequisiteClick={noopValue}
            onLevel3Click={noop}
            onLevel3Retry={noop}
            onSelectCollection={noopValue}
            onSaveToCollection={noop}
          />
          <HistoryPanel
            historyEntries={SAMPLE_HISTORY}
            isHistoryLoading={false}
            isLoading={false}
            onSelectEntry={noop}
            onDeleteEntry={noopValue}
            onClearHistory={noop}
          />
          <CollectionsPanel
            collections={SAMPLE_COLLECTIONS}
            isCollectionsLoading={false}
            isLoading={false}
            newCollectionName=""
            isCreatingCollection={false}
            collectionError={null}
            expandedCollectionIds={{ "col-1": true }}
            onNewCollectionNameChange={noopValue}
            onCreateCollection={noopSubmit}
            onDeleteCollection={noopValue}
            onDeleteCollectionItem={noop}
            onToggleCollectionExpanded={noopValue}
            onSelectConcept={noop}
          />
        </StateSection>

        {/* 2. Hover & Active */}
        <StateSection
          label="hover / active"
          title="2. Stan najazdu i aktywności (Hover & Active)"
          description="Podgląd stylów hover oraz active (wciśnięcie / zaznaczenie) dla przycisków, chipów dziedzin, Poziomu III i akcji usuwania."
        >
          <Card className="border-border bg-card/80 backdrop-blur-xl">
            <CardHeader>
              <CardTitle className="text-primary text-sm tracking-wide uppercase">
                Kontrolki w stanie hover i active
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Button type="button" className="bg-primary/90">
                Wyjaśnij (hover)
              </Button>
              <Button type="button" className="bg-primary/80 ring-ring/50 ring-2">
                Wyjaśnij (active)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-accent text-accent-foreground rounded-full"
              >
                Informatyka (hover)
              </Button>
              <Button type="button" variant="default" size="sm" aria-pressed={true} className="rounded-full">
                Informatyka (active)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-warning/60 bg-warning/15 text-warning"
              >
                Poziom III (hover)
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive bg-accent/50 h-7 px-2 text-xs"
              >
                Usuń (hover)
              </Button>
            </CardContent>
          </Card>
        </StateSection>

        {/* 3. Focus-visible */}
        <StateSection
          label="focus-visible"
          title="3. Stan fokusu klawiatury (Focus-visible)"
          description="Wyraźny pierścień fokusu ring-ring/50 na polach tekstowych, przyciskach i nagłówkach."
        >
          <Card className="border-border bg-card/80 backdrop-blur-xl">
            <CardHeader>
              <CardTitle className="text-primary text-sm tracking-wide uppercase">Pierścień focus-visible</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                type="text"
                readOnly
                value="Port"
                aria-label="Pole z fokusem"
                className="border-ring ring-ring/50 ring-3"
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" className="border-ring ring-ring/50 ring-3">
                  Przycisk główny
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-ring ring-ring/50 rounded-full ring-3"
                >
                  Chip dziedziny
                </Button>
                <button
                  type="button"
                  aria-expanded={true}
                  className="ring-ring/50 rounded-md px-2 py-1 text-sm font-medium ring-3 outline-none"
                >
                  Nagłówek poziomu ▾
                </button>
              </div>
            </CardContent>
          </Card>
        </StateSection>

        {/* 4. Disabled */}
        <StateSection
          label="disabled"
          title="4. Stan wyłączony (Disabled)"
          description="Zablokowane pola, chipy, selektor kolekcji oraz przyciski mutacji podczas żądania."
        >
          <SearchDisambiguationCard
            term="Port"
            trimmedTerm="Port"
            isDisambiguating={true}
            suggestedDomains={SAMPLE_DOMAINS}
            isSuggestingDomains={false}
            selectedDomainKey="Informatyka i sieci"
            isCustomSelected={false}
            customDomain=""
            customDomainInputRef={emptyRef}
            canGenerate={false}
            isLoading={true}
            onTermChange={noopValue}
            onCustomDomainChange={noopValue}
            onStepOneSubmit={noopSubmit}
            onSelectPredefinedDomain={noopValue}
            onSelectCustomDomain={noop}
            onGenerateSubmit={noopSubmit}
          />
          <HistoryPanel
            historyEntries={SAMPLE_HISTORY}
            isHistoryLoading={false}
            isClearingHistory={true}
            isLoading={true}
            onSelectEntry={noop}
            onDeleteEntry={noopValue}
            onClearHistory={noop}
          />
        </StateSection>

        {/* 5. Error */}
        <StateSection
          label="error"
          title="5. Stan błędu (Error)"
          description="Błędy walidacji i API prezentowane przez destrukcyjne Alert z akcją ponowienia lub zamknięcia."
        >
          <SearchDisambiguationCard
            term="Port"
            trimmedTerm="Port"
            isDisambiguating={false}
            suggestedDomains={SAMPLE_DOMAINS}
            isSuggestingDomains={false}
            selectedDomainKey={null}
            isCustomSelected={false}
            customDomain=""
            customDomainInputRef={emptyRef}
            canGenerate={false}
            isLoading={false}
            hasError={true}
            errorDescribedBy="workspace-resolve-error"
            onTermChange={noopValue}
            onCustomDomainChange={noopValue}
            onStepOneSubmit={noopSubmit}
            onSelectPredefinedDomain={noopValue}
            onSelectCustomDomain={noop}
            onGenerateSubmit={noopSubmit}
          />
          <ExplanationLevels
            isLoading={false}
            isDisambiguating={true}
            errorMessage="Przekroczono czas oczekiwania na odpowiedź modelu. Spróbuj ponownie."
            result={null}
            navigationHistory={[]}
            isLevel1Open={true}
            isLevel2Open={true}
            isLevel3Open={false}
            isLevel3Loading={false}
            level3ErrorMessage={null}
            level3Telemetry={null}
            collections={[]}
            effectiveSelectedCollectionId=""
            isSavingToCollection={false}
            collectionSaveMessage={null}
            onRetry={noop}
            onNavigateBack={noop}
            onToggleLevel1={noop}
            onToggleLevel2={noop}
            onToggleLevel3={noop}
            onPrerequisiteClick={noopValue}
            onLevel3Click={noop}
            onLevel3Retry={noop}
            onSelectCollection={noopValue}
            onSaveToCollection={noop}
          />
          <HistoryPanel
            historyEntries={[]}
            isHistoryLoading={false}
            historyError="Nie udało się wczytać historii wyszukiwań. Spróbuj ponownie."
            isLoading={false}
            onSelectEntry={noop}
            onDeleteEntry={noopValue}
            onClearHistory={noop}
            onRetryHistory={noop}
            onDismissHistoryError={noop}
          />
          <CollectionsPanel
            collections={[]}
            isCollectionsLoading={false}
            collectionsLoadError="Nie udało się wczytać kolekcji. Spróbuj ponownie."
            isLoading={false}
            newCollectionName="Nowa kolekcja"
            isCreatingCollection={false}
            collectionError="Nie udało się utworzyć kolekcji."
            expandedCollectionIds={{}}
            onNewCollectionNameChange={noopValue}
            onCreateCollection={noopSubmit}
            onDeleteCollection={noopValue}
            onDeleteCollectionItem={noop}
            onToggleCollectionExpanded={noopValue}
            onSelectConcept={noop}
            onRetryCollections={noop}
            onDismissCollectionsLoadError={noop}
            onDismissCollectionError={noop}
          />
        </StateSection>

        {/* 6. Empty */}
        <StateSection
          label="empty"
          title="6. Stan pusty (Empty)"
          description="Brak wyników z klikalnymi przykładami oraz puste panele historii i kolekcji."
        >
          <SearchDisambiguationCard
            term=""
            trimmedTerm=""
            isDisambiguating={false}
            suggestedDomains={SAMPLE_DOMAINS}
            isSuggestingDomains={false}
            selectedDomainKey={null}
            isCustomSelected={false}
            customDomain=""
            customDomainInputRef={emptyRef}
            canGenerate={false}
            isLoading={false}
            onTermChange={noopValue}
            onCustomDomainChange={noopValue}
            onStepOneSubmit={noopSubmit}
            onSelectPredefinedDomain={noopValue}
            onSelectCustomDomain={noop}
            onGenerateSubmit={noopSubmit}
          />
          <WorkspaceEmptyState
            message="Wpisz dowolne pojęcie powyżej lub wybierz jeden z przykładów, aby zobaczyć wyjaśnienie na 3 poziomach."
            exampleTerms={["Port", "Kontener", "Rekurencja"]}
            onSelectExampleTerm={noopValue}
          />
          <HistoryPanel
            historyEntries={[]}
            isHistoryLoading={false}
            isLoading={false}
            onSelectEntry={noop}
            onDeleteEntry={noopValue}
            onClearHistory={noop}
          />
          <CollectionsPanel
            collections={[]}
            isCollectionsLoading={false}
            isLoading={false}
            newCollectionName=""
            isCreatingCollection={false}
            collectionError={null}
            expandedCollectionIds={{}}
            onNewCollectionNameChange={noopValue}
            onCreateCollection={noopSubmit}
            onDeleteCollection={noopValue}
            onDeleteCollectionItem={noop}
            onToggleCollectionExpanded={noopValue}
            onSelectConcept={noop}
          />
        </StateSection>

        {/* 7. Loading */}
        <StateSection
          label="loading"
          title="7. Stan ładowania (Loading)"
          description="Szkielety ładowania dopasowane do jednokolumnowego układu kart i list."
        >
          <SearchDisambiguationCard
            term="Port"
            trimmedTerm="Port"
            isDisambiguating={true}
            suggestedDomains={SAMPLE_DOMAINS}
            isSuggestingDomains={true}
            selectedDomainKey={null}
            isCustomSelected={false}
            customDomain=""
            customDomainInputRef={emptyRef}
            canGenerate={false}
            isLoading={false}
            onTermChange={noopValue}
            onCustomDomainChange={noopValue}
            onStepOneSubmit={noopSubmit}
            onSelectPredefinedDomain={noopValue}
            onSelectCustomDomain={noop}
            onGenerateSubmit={noopSubmit}
          />
          <ExplanationLevels
            isLoading={true}
            isDisambiguating={true}
            errorMessage={null}
            result={null}
            navigationHistory={[]}
            isLevel1Open={true}
            isLevel2Open={true}
            isLevel3Open={false}
            isLevel3Loading={false}
            level3ErrorMessage={null}
            level3Telemetry={null}
            collections={[]}
            effectiveSelectedCollectionId=""
            isSavingToCollection={false}
            collectionSaveMessage={null}
            onRetry={noop}
            onNavigateBack={noop}
            onToggleLevel1={noop}
            onToggleLevel2={noop}
            onToggleLevel3={noop}
            onPrerequisiteClick={noopValue}
            onLevel3Click={noop}
            onLevel3Retry={noop}
            onSelectCollection={noopValue}
            onSaveToCollection={noop}
          />
          <HistoryPanel
            historyEntries={[]}
            isHistoryLoading={true}
            isLoading={false}
            onSelectEntry={noop}
            onDeleteEntry={noopValue}
            onClearHistory={noop}
          />
          <CollectionsPanel
            collections={[]}
            isCollectionsLoading={true}
            isLoading={false}
            newCollectionName=""
            isCreatingCollection={false}
            collectionError={null}
            expandedCollectionIds={{}}
            onNewCollectionNameChange={noopValue}
            onCreateCollection={noopSubmit}
            onDeleteCollection={noopValue}
            onDeleteCollectionItem={noop}
            onToggleCollectionExpanded={noopValue}
            onSelectConcept={noop}
          />
        </StateSection>
      </div>
    </main>
  );
}
