import { CollectionsPanel } from "@/components/dashboard/CollectionsPanel";
import { ExplanationLevels } from "@/components/dashboard/ExplanationLevels";
import { HistoryPanel } from "@/components/dashboard/HistoryPanel";
import { SearchDisambiguationCard } from "@/components/dashboard/SearchDisambiguationCard";
import { useFeynmanWorkspace } from "@/hooks/useFeynmanWorkspace";

export interface FeynmanWorkspaceProps {
  userEmail?: string;
  initialTerm?: string;
}

export function FeynmanWorkspace({ userEmail, initialTerm }: FeynmanWorkspaceProps) {
  const workspace = useFeynmanWorkspace({ initialTerm });

  return (
    <section className="text-foreground mx-auto w-full max-w-4xl space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-primary text-3xl font-bold">Technika Feynmana</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Wpisz pojęcie i doprecyzuj dziedzinę, aby otrzymać intuicyjne oraz praktyczne wyjaśnienie.
          </p>
        </div>
        {userEmail ? <p className="text-muted-foreground text-xs">Zalogowano jako {userEmail}</p> : null}
      </header>

      <SearchDisambiguationCard
        term={workspace.term}
        trimmedTerm={workspace.trimmedTerm}
        isDisambiguating={workspace.isDisambiguating}
        suggestedDomains={workspace.suggestedDomains}
        isSuggestingDomains={workspace.isSuggestingDomains}
        selectedDomainKey={workspace.selectedDomainKey}
        isCustomSelected={workspace.isCustomSelected}
        customDomain={workspace.customDomain}
        customDomainInputRef={workspace.customDomainInputRef}
        canGenerate={workspace.canGenerate}
        isLoading={workspace.isLoading}
        hasError={Boolean(workspace.errorMessage)}
        errorDescribedBy="workspace-resolve-error"
        onTermChange={workspace.handleTermChange}
        onCustomDomainChange={workspace.handleCustomDomainChange}
        onStepOneSubmit={workspace.handleStepOneSubmit}
        onSelectPredefinedDomain={workspace.handleSelectPredefinedDomain}
        onSelectCustomDomain={workspace.handleSelectCustomDomain}
        onGenerateSubmit={workspace.handleGenerateSubmit}
      />

      <ExplanationLevels
        isLoading={workspace.isLoading}
        isDisambiguating={workspace.isDisambiguating}
        errorMessage={workspace.errorMessage}
        result={workspace.result}
        navigationHistory={workspace.navigationHistory}
        isLevel1Open={workspace.isLevel1Open}
        isLevel2Open={workspace.isLevel2Open}
        isLevel3Open={workspace.isLevel3Open}
        isLevel3Loading={workspace.isLevel3Loading}
        level3ErrorMessage={workspace.level3ErrorMessage}
        level3Telemetry={workspace.level3Telemetry}
        alternativeAnalogies={workspace.alternativeAnalogies}
        activeAnalogyIndex={workspace.activeAnalogyIndex}
        isAlternativeAnalogyLoading={workspace.isAlternativeAnalogyLoading}
        alternativeAnalogyError={workspace.alternativeAnalogyError}
        collections={workspace.collections}
        effectiveSelectedCollectionId={workspace.effectiveSelectedCollectionId}
        isSavingToCollection={workspace.isSavingToCollection}
        collectionSaveMessage={workspace.collectionSaveMessage}
        onSelectExampleTerm={workspace.handleSelectExampleTerm}
        onRetry={workspace.handleRetry}
        onNavigateBack={workspace.handleNavigateBack}
        onToggleLevel1={workspace.toggleLevel1}
        onToggleLevel2={workspace.toggleLevel2}
        onToggleLevel3={workspace.toggleLevel3}
        onPrerequisiteClick={workspace.handlePrerequisiteClick}
        onLevel3Click={workspace.handleLevel3Click}
        onLevel3Retry={workspace.handleLevel3Retry}
        onRequestAlternativeAnalogy={workspace.handleRequestAlternativeAnalogy}
        onRetryAlternativeAnalogy={workspace.handleRetryAlternativeAnalogy}
        onSelectAnalogy={workspace.handleSelectAnalogy}
        onSelectCollection={workspace.handleSelectCollection}
        onSaveToCollection={() => {
          void workspace.handleSaveToCollection();
        }}
      />

      <HistoryPanel
        historyEntries={workspace.historyEntries}
        isHistoryLoading={workspace.isHistoryLoading}
        historyError={workspace.historyError}
        deletingHistoryId={workspace.deletingHistoryId}
        isClearingHistory={workspace.isClearingHistory}
        isLoading={workspace.isLoading}
        onSelectEntry={workspace.handleSelectHistoryEntry}
        onDeleteEntry={(id) => {
          void workspace.handleDeleteHistoryEntry(id);
        }}
        onClearHistory={() => {
          void workspace.handleClearHistory();
        }}
        onRetryHistory={workspace.handleRetryHistory}
        onDismissHistoryError={workspace.handleDismissHistoryError}
      />

      <CollectionsPanel
        collections={workspace.collections}
        isCollectionsLoading={workspace.isCollectionsLoading}
        collectionsLoadError={workspace.collectionsLoadError}
        isLoading={workspace.isLoading}
        newCollectionName={workspace.newCollectionName}
        isCreatingCollection={workspace.isCreatingCollection}
        collectionError={workspace.collectionError}
        deletingCollectionId={workspace.deletingCollectionId}
        deletingCollectionItemKey={workspace.deletingCollectionItemKey}
        expandedCollectionIds={workspace.expandedCollectionIds}
        onNewCollectionNameChange={workspace.setNewCollectionName}
        onCreateCollection={(event) => {
          void workspace.handleCreateCollection(event);
        }}
        onDeleteCollection={(collectionId) => {
          void workspace.handleDeleteCollection(collectionId);
        }}
        onDeleteCollectionItem={(collectionId, conceptId) => {
          void workspace.handleDeleteCollectionItem(collectionId, conceptId);
        }}
        onToggleCollectionExpanded={workspace.toggleCollectionExpanded}
        onSelectConcept={workspace.selectConceptFromSaved}
        onRetryCollections={workspace.handleRetryCollections}
        onDismissCollectionsLoadError={workspace.handleDismissCollectionsLoadError}
        onDismissCollectionError={workspace.handleDismissCollectionError}
      />
    </section>
  );
}
