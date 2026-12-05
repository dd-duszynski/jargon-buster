import { WorkspaceEmptyState } from "@/components/dashboard/WorkspaceEmptyState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { ResolveConceptSuccessResponse } from "@/hooks/useFeynmanWorkspace";
import type { CollectionEntry } from "@/lib/collections";
import type { RegistryTelemetryEvent } from "@/lib/knowledge-registry";

export interface ExplanationLevelsProps {
  isLoading: boolean;
  isDisambiguating?: boolean;
  errorMessage: string | null;
  result: ResolveConceptSuccessResponse | null;
  navigationHistory: ResolveConceptSuccessResponse[];
  isLevel1Open: boolean;
  isLevel2Open: boolean;
  isLevel3Open: boolean;
  isLevel3Loading: boolean;
  level3ErrorMessage: string | null;
  level3Telemetry: RegistryTelemetryEvent | null;
  alternativeAnalogies?: string[];
  activeAnalogyIndex?: number;
  isAlternativeAnalogyLoading?: boolean;
  alternativeAnalogyError?: string | null;
  collections: CollectionEntry[];
  effectiveSelectedCollectionId: string;
  isSavingToCollection: boolean;
  collectionSaveMessage: string | null;
  onSelectExampleTerm?: (term: string) => void;
  onRetry: () => void;
  onNavigateBack: (targetIndex: number) => void;
  onToggleLevel1: () => void;
  onToggleLevel2: () => void;
  onToggleLevel3: () => void;
  onPrerequisiteClick: (prerequisite: string) => void;
  onLevel3Click: () => void;
  onLevel3Retry: () => void;
  onRequestAlternativeAnalogy?: () => void;
  onRetryAlternativeAnalogy?: () => void;
  onSelectAnalogy?: (index: number) => void;
  onSelectCollection: (collectionId: string) => void;
  onSaveToCollection: () => void;
}

export function ExplanationLevels({
  isLoading,
  isDisambiguating = false,
  errorMessage,
  result,
  navigationHistory,
  isLevel1Open,
  isLevel2Open,
  isLevel3Open,
  isLevel3Loading,
  level3ErrorMessage,
  level3Telemetry,
  alternativeAnalogies = [],
  activeAnalogyIndex = 0,
  isAlternativeAnalogyLoading = false,
  alternativeAnalogyError = null,
  collections,
  effectiveSelectedCollectionId,
  isSavingToCollection,
  collectionSaveMessage,
  onSelectExampleTerm,
  onRetry,
  onNavigateBack,
  onToggleLevel1,
  onToggleLevel2,
  onToggleLevel3,
  onPrerequisiteClick,
  onLevel3Click,
  onLevel3Retry,
  onRequestAlternativeAnalogy,
  onRetryAlternativeAnalogy,
  onSelectAnalogy,
  onSelectCollection,
  onSaveToCollection,
}: ExplanationLevelsProps) {
  const allAnalogies = result ? [result.entry.level1, ...alternativeAnalogies] : [];
  const safeAnalogyIndex = activeAnalogyIndex >= 0 && activeAnalogyIndex < allAnalogies.length ? activeAnalogyIndex : 0;
  const displayedAnalogy = allAnalogies[safeAnalogyIndex] ?? "";

  return (
    <>
      {/* Error banner with retry */}
      {errorMessage ? (
        <Alert
          id="workspace-resolve-error"
          variant="destructive"
          className="border-destructive/40 bg-destructive/15 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <AlertDescription className="text-destructive-foreground">{errorMessage}</AlertDescription>
          <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isLoading}>
            Spróbuj ponownie
          </Button>
        </Alert>
      ) : null}

      {/* Empty state with clickable example terms */}
      {!isLoading && !result && !errorMessage && !isDisambiguating ? (
        <WorkspaceEmptyState
          message="Wpisz dowolne pojęcie powyżej lub wybierz jeden z przykładów, aby zobaczyć wyjaśnienie na 3 poziomach."
          exampleTerms={["Port", "Kontener", "Rekurencja"]}
          onSelectExampleTerm={onSelectExampleTerm}
          disabled={isLoading}
        />
      ) : null}

      {/* Loading skeleton matching single-column card geometry */}
      {isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Ładowanie wyjaśnienia">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-9 w-56 rounded-md" />
        </div>
      ) : null}

      {/* Result view */}
      {!isLoading && result ? (
        <div className="space-y-4">
          {navigationHistory.length > 0 ? (
            <nav
              aria-label="Historia pojęć"
              className="border-border bg-card/60 text-muted-foreground flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onNavigateBack(navigationHistory.length - 1);
                }}
              >
                ← Wróć
              </Button>
              <div className="flex flex-wrap items-center gap-1.5">
                {navigationHistory.map((item, index) => (
                  <span key={`${item.entry.id}-${index}`} className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onNavigateBack(index);
                      }}
                      className="text-primary h-auto px-1.5 py-0.5 text-xs"
                    >
                      {item.entry.displayTerm}
                    </Button>
                    <span aria-hidden="true" className="text-muted-foreground">
                      /
                    </span>
                  </span>
                ))}
                <span className="text-foreground font-medium">{result.entry.displayTerm}</span>
              </div>
            </nav>
          ) : null}

          <Card className="border-border bg-card/60 py-3">
            <CardContent className="flex flex-wrap items-center justify-between gap-2 px-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-foreground text-lg font-semibold">{result.entry.displayTerm}</h2>
                <Badge variant="secondary">{result.entry.domain}</Badge>
              </div>
              <span className="text-muted-foreground text-xs">
                {result.telemetry.source === "cache" ? "Z pamięci podręcznej" : "Wygenerowano teraz"} ·{" "}
                {result.telemetry.latencyMs} ms
              </span>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="border-border bg-card/80 backdrop-blur-xl">
              <CardContent>
                <article>
                  <button
                    type="button"
                    aria-expanded={isLevel1Open}
                    disabled={isLoading}
                    onClick={onToggleLevel1}
                    className="focus-visible:ring-ring/50 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md text-left outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-primary text-sm font-semibold tracking-wide uppercase">
                        Poziom I — Intuicja
                      </h3>
                      {safeAnalogyIndex > 0 ? <Badge variant="secondary">Alternatywa #{safeAnalogyIndex}</Badge> : null}
                    </div>
                    <span aria-hidden="true" className="text-primary text-xs">
                      {isLevel1Open ? "▾" : "▸"}
                    </span>
                  </button>
                  {isLevel1Open ? (
                    <>
                      <p className="text-foreground/90 mt-3 text-sm leading-relaxed">{displayedAnalogy}</p>

                      {isAlternativeAnalogyLoading ? (
                        <div
                          role="status"
                          aria-live="polite"
                          aria-label="Generowanie alternatywnej analogii"
                          className="border-border bg-muted/30 mt-3 space-y-2 rounded-lg border p-3"
                        >
                          <Skeleton className="h-3 w-full" />
                          <Skeleton className="h-3 w-4/5" />
                        </div>
                      ) : null}

                      {!isAlternativeAnalogyLoading && alternativeAnalogyError ? (
                        <Alert
                          variant="destructive"
                          className="border-destructive/40 bg-destructive/15 mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <AlertDescription className="text-destructive-foreground">
                            {alternativeAnalogyError}
                          </AlertDescription>
                          {onRetryAlternativeAnalogy ? (
                            <Button type="button" variant="outline" size="sm" onClick={onRetryAlternativeAnalogy}>
                              Spróbuj ponownie
                            </Button>
                          ) : null}
                        </Alert>
                      ) : null}

                      <div className="border-border mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                        {allAnalogies.length > 1 ? (
                          <div
                            className="flex flex-wrap items-center gap-1.5"
                            role="group"
                            aria-label="Wersje analogii"
                          >
                            {allAnalogies.map((_, index) => {
                              const isSelected = safeAnalogyIndex === index;
                              const label = index === 0 ? "Oryginalna" : `Alternatywa #${index}`;
                              return (
                                <Button
                                  key={`analogy-${index}`}
                                  type="button"
                                  size="sm"
                                  variant={isSelected ? "default" : "outline"}
                                  aria-pressed={isSelected}
                                  disabled={isAlternativeAnalogyLoading}
                                  onClick={() => {
                                    onSelectAnalogy?.(index);
                                  }}
                                  className="rounded-full text-xs"
                                >
                                  {label}
                                </Button>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">Ta metafora nie trafia?</span>
                        )}

                        {onRequestAlternativeAnalogy ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isAlternativeAnalogyLoading}
                            onClick={onRequestAlternativeAnalogy}
                            className="text-xs"
                          >
                            {isAlternativeAnalogyLoading ? "Generowanie..." : "Inna analogia"}
                          </Button>
                        ) : null}
                      </div>
                    </>
                  ) : null}
                </article>
              </CardContent>
            </Card>

            <Card className="border-border bg-card/80 backdrop-blur-xl">
              <CardContent>
                <article>
                  <button
                    type="button"
                    aria-expanded={isLevel2Open}
                    disabled={isLoading}
                    onClick={onToggleLevel2}
                    className="focus-visible:ring-ring/50 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md text-left outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50"
                  >
                    <h3 className="text-accent-foreground text-sm font-semibold tracking-wide uppercase">
                      Poziom II — Praktyka inżynieryjna
                    </h3>
                    <span aria-hidden="true" className="text-accent-foreground text-xs">
                      {isLevel2Open ? "▾" : "▸"}
                    </span>
                  </button>
                  {isLevel2Open ? (
                    <>
                      <p className="text-foreground/90 mt-3 text-sm leading-relaxed">{result.entry.level2}</p>
                      {result.entry.prerequisites.length > 0 ? (
                        <div className="border-border mt-4 border-t pt-4">
                          <p className="text-muted-foreground text-xs font-medium">
                            Rozszerz temat — powiązane pojęcia:
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {result.entry.prerequisites.map((prerequisite) => (
                              <Button
                                key={prerequisite}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isLoading}
                                onClick={() => {
                                  onPrerequisiteClick(prerequisite);
                                }}
                                className="rounded-full text-xs"
                              >
                                {prerequisite}
                              </Button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </article>
              </CardContent>
            </Card>
          </div>

          {result.entry.level3 === null ? (
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onLevel3Click}
                disabled={isLevel3Loading}
                aria-expanded={isLevel3Open}
                className="hover:border-warning/60 hover:bg-warning/15 hover:text-warning"
              >
                Poziom III — Formalizm akademicki
              </Button>
            </div>
          ) : null}

          {isLevel3Loading ? (
            <Card role="status" aria-live="polite" className="border-warning/30 bg-card/80 backdrop-blur-xl">
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-56" />
                <div className="space-y-2">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-5/6" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </CardContent>
            </Card>
          ) : null}

          {!isLevel3Loading && level3ErrorMessage ? (
            <Alert
              variant="destructive"
              className="border-destructive/40 bg-destructive/15 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <AlertDescription className="text-destructive-foreground">{level3ErrorMessage}</AlertDescription>
              <Button type="button" variant="outline" size="sm" onClick={onLevel3Retry}>
                Spróbuj ponownie
              </Button>
            </Alert>
          ) : null}

          {!isLevel3Loading && result.entry.level3 !== null ? (
            <Card className="border-warning/30 bg-card/80 backdrop-blur-xl">
              <CardContent>
                <article>
                  <button
                    type="button"
                    aria-expanded={isLevel3Open}
                    disabled={isLoading}
                    onClick={onToggleLevel3}
                    className="focus-visible:ring-ring/50 flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-md text-left outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-warning text-sm font-semibold tracking-wide uppercase">
                        Poziom III — Formalizm akademicki
                      </h3>
                      {level3Telemetry ? (
                        <Badge variant="outline">
                          {level3Telemetry.source === "cache" ? "Cache" : "LLM"} · {level3Telemetry.latencyMs} ms
                        </Badge>
                      ) : null}
                    </div>
                    <span aria-hidden="true" className="text-warning text-xs">
                      {isLevel3Open ? "▾" : "▸"}
                    </span>
                  </button>
                  {isLevel3Open ? (
                    <>
                      <p className="text-foreground/90 mt-3 text-sm leading-relaxed">{result.entry.level3}</p>
                      {result.entry.prerequisites.length > 0 ? (
                        <div className="border-warning/20 mt-4 border-t pt-4">
                          <p className="text-warning/80 text-xs font-medium">Rozszerz temat — powiązane pojęcia:</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {result.entry.prerequisites.map((prerequisite) => (
                              <Button
                                key={prerequisite}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isLoading}
                                onClick={() => {
                                  onPrerequisiteClick(prerequisite);
                                }}
                                className="border-warning/30 bg-warning/10 text-warning hover:border-warning/60 hover:bg-warning/20 rounded-full text-xs"
                              >
                                {prerequisite}
                              </Button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </article>
              </CardContent>
            </Card>
          ) : null}

          <Card className="border-border bg-card/60 py-4">
            <CardContent className="px-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-primary text-xs font-semibold tracking-wide uppercase">Zapisz w kolekcji</span>
                {collections.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={effectiveSelectedCollectionId}
                      onValueChange={onSelectCollection}
                      disabled={isSavingToCollection || isLoading}
                    >
                      <SelectTrigger size="sm" aria-label="Wybierz kolekcję" className="disabled:pointer-events-none">
                        <SelectValue placeholder="Wybierz kolekcję" />
                      </SelectTrigger>
                      <SelectContent>
                        {collections.map((collection) => (
                          <SelectItem key={collection.id} value={collection.id}>
                            {collection.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      onClick={onSaveToCollection}
                      disabled={isSavingToCollection || !effectiveSelectedCollectionId}
                    >
                      {isSavingToCollection ? "Zapisywanie..." : "Zapisz"}
                    </Button>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-xs">Utwórz kolekcję poniżej, aby zapisać pojęcie.</span>
                )}
              </div>
              {collectionSaveMessage ? (
                <p className="text-muted-foreground mt-2 text-xs">{collectionSaveMessage}</p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
