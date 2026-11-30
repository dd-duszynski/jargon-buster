import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PREDEFINED_DOMAINS } from "@/lib/feynman-prompt";
import type { CollectionEntry, CollectionItemEntry } from "@/lib/collections";
import type { ConceptEntry, RegistryTelemetryEvent } from "@/lib/knowledge-registry";
import type { SearchHistoryEntry } from "@/lib/search-history";
import { cn } from "@/lib/utils";

interface ResolveConceptSuccessResponse {
  entry: ConceptEntry;
  telemetry: RegistryTelemetryEvent;
}

interface ResolveConceptErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface FeynmanWorkspaceProps {
  userEmail?: string;
}

const CUSTOM_DOMAIN_KEY = "__custom__";
const DEFAULT_DOMAINS = PREDEFINED_DOMAINS.map((domain) => domain.label);

function mapErrorMessage(status: number, payload: ResolveConceptErrorResponse | null): string {
  const code = payload?.error?.code;
  if (status === 401 || code === "UNAUTHENTICATED") {
    return "Sesja wygasła. Zaloguj się ponownie, aby kontynuować.";
  }
  if (status === 400 || code === "INVALID_INPUT") {
    return "Sprawdź wpisane pojęcie i dziedzinę (maksymalnie 80 znaków i 6 słów).";
  }
  if (status === 429 || code === "RATE_LIMITED") {
    return "Przekroczono limit zapytań. Odczekaj chwilę i spróbuj ponownie.";
  }
  if (status === 504 || code === "TIMEOUT") {
    return "Przekroczono czas oczekiwania na odpowiedź modelu. Spróbuj ponownie.";
  }
  return "Nie udało się wygenerować wyjaśnienia. Spróbuj ponownie.";
}

export function FeynmanWorkspace({ userEmail }: FeynmanWorkspaceProps) {
  const [term, setTerm] = useState("");
  const [isDisambiguating, setIsDisambiguating] = useState(false);
  const [suggestedDomains, setSuggestedDomains] = useState<string[]>(DEFAULT_DOMAINS);
  const [isSuggestingDomains, setIsSuggestingDomains] = useState(false);
  const [selectedDomainKey, setSelectedDomainKey] = useState<string | null>(null);
  const [customDomain, setCustomDomain] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ResolveConceptSuccessResponse | null>(null);
  const [navigationHistory, setNavigationHistory] = useState<ResolveConceptSuccessResponse[]>([]);
  const [isLevel1Open, setIsLevel1Open] = useState(true);
  const [isLevel2Open, setIsLevel2Open] = useState(true);
  const [isLevel3Open, setIsLevel3Open] = useState(false);
  const [isLevel3Loading, setIsLevel3Loading] = useState(false);
  const [level3ErrorMessage, setLevel3ErrorMessage] = useState<string | null>(null);
  const [level3Telemetry, setLevel3Telemetry] = useState<RegistryTelemetryEvent | null>(null);
  const [historyEntries, setHistoryEntries] = useState<SearchHistoryEntry[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [collections, setCollections] = useState<CollectionEntry[]>([]);
  const [isCollectionsLoading, setIsCollectionsLoading] = useState(true);
  const [selectedCollectionId, setSelectedCollectionId] = useState("");
  const [isSavingToCollection, setIsSavingToCollection] = useState(false);
  const [collectionSaveMessage, setCollectionSaveMessage] = useState<string | null>(null);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [collectionError, setCollectionError] = useState<string | null>(null);
  const [expandedCollectionIds, setExpandedCollectionIds] = useState<Record<string, boolean>>({});

  const customDomainInputRef = useRef<HTMLInputElement>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const resolveAbortRef = useRef<AbortController | null>(null);
  const level3AbortRef = useRef<AbortController | null>(null);
  const historyAbortRef = useRef<AbortController | null>(null);
  const collectionsAbortRef = useRef<AbortController | null>(null);

  const loadHistory = useCallback(async () => {
    historyAbortRef.current?.abort();
    const controller = new AbortController();
    historyAbortRef.current = controller;

    setIsHistoryLoading(true);
    try {
      const response = await fetch("/api/history", { signal: controller.signal });
      if (!response.ok || controller.signal.aborted) {
        return;
      }
      const data = (await response.json()) as { entries?: SearchHistoryEntry[] };
      if (historyAbortRef.current === controller) {
        setHistoryEntries(Array.isArray(data.entries) ? data.entries : []);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      // Ignore transient network errors when loading history.
    } finally {
      if (historyAbortRef.current === controller) {
        historyAbortRef.current = null;
        setIsHistoryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    historyAbortRef.current = controller;

    fetch("/api/history", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as { entries?: SearchHistoryEntry[] };
        if (historyAbortRef.current === controller) {
          setHistoryEntries(Array.isArray(data.entries) ? data.entries : []);
        }
      })
      .catch(() => {
        // Ignore transient network errors when loading history.
      })
      .finally(() => {
        if (historyAbortRef.current === controller) {
          historyAbortRef.current = null;
          setIsHistoryLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (historyAbortRef.current === controller) {
        historyAbortRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    collectionsAbortRef.current = controller;

    fetch("/api/collections", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as { collections?: CollectionEntry[] };
        if (collectionsAbortRef.current === controller) {
          setCollections(Array.isArray(data.collections) ? data.collections : []);
        }
      })
      .catch(() => {
        // Ignore transient network errors when loading collections.
      })
      .finally(() => {
        if (collectionsAbortRef.current === controller) {
          collectionsAbortRef.current = null;
          setIsCollectionsLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (collectionsAbortRef.current === controller) {
        collectionsAbortRef.current = null;
      }
    };
  }, []);

  const trimmedTerm = term.trim();
  const isCustomSelected = selectedDomainKey === CUSTOM_DOMAIN_KEY;
  const effectiveDomain = isCustomSelected ? customDomain.trim() : (selectedDomainKey ?? "");
  const canGenerate = trimmedTerm.length > 0 && effectiveDomain.length > 0 && !isLoading;

  function handleStepOneSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmedTerm.length === 0) {
      return;
    }

    setIsDisambiguating(true);
    setSelectedDomainKey(null);
    setCustomDomain("");
    setErrorMessage(null);

    suggestAbortRef.current?.abort();
    const controller = new AbortController();
    suggestAbortRef.current = controller;
    setIsSuggestingDomains(true);

    void fetch("/api/concepts/suggest-domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term: trimmedTerm }),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok || controller.signal.aborted) {
          if (!controller.signal.aborted) {
            setSuggestedDomains(DEFAULT_DOMAINS);
          }
          return;
        }
        const data = (await response.json()) as { domains?: string[] };
        if (suggestAbortRef.current === controller) {
          setSuggestedDomains(Array.isArray(data.domains) && data.domains.length > 0 ? data.domains : DEFAULT_DOMAINS);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (suggestAbortRef.current === controller) {
          setSuggestedDomains(DEFAULT_DOMAINS);
        }
      })
      .finally(() => {
        if (suggestAbortRef.current === controller) {
          suggestAbortRef.current = null;
          setIsSuggestingDomains(false);
        }
      });
  }

  function handleSelectPredefinedDomain(label: string) {
    setSelectedDomainKey(label);
    setErrorMessage(null);
  }

  function handleSelectCustomDomain() {
    setSelectedDomainKey(CUSTOM_DOMAIN_KEY);
    setErrorMessage(null);
    queueMicrotask(() => {
      customDomainInputRef.current?.focus();
    });
  }

  async function resolveConcept(
    targetTerm: string,
    targetDomain: string,
    options?: { preserveHistory?: boolean; pushParent?: ResolveConceptSuccessResponse },
  ) {
    if (!options?.preserveHistory) {
      setNavigationHistory([]);
    }

    resolveAbortRef.current?.abort();
    const controller = new AbortController();
    resolveAbortRef.current = controller;

    level3AbortRef.current?.abort();
    level3AbortRef.current = null;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/concepts/resolve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          term: targetTerm,
          domain: targetDomain,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as ResolveConceptErrorResponse | null;
        if (controller.signal.aborted || resolveAbortRef.current !== controller) {
          return;
        }
        setErrorMessage(mapErrorMessage(response.status, errorPayload));
        return;
      }

      const data = (await response.json()) as ResolveConceptSuccessResponse;
      if (controller.signal.aborted || resolveAbortRef.current !== controller) {
        return;
      }
      if (options?.pushParent) {
        const parent = options.pushParent;
        setNavigationHistory((prev) => [...prev, parent]);
      }
      setResult(data);
      setIsLevel1Open(true);
      setIsLevel2Open(true);
      setIsLevel3Open(false);
      setIsLevel3Loading(false);
      setLevel3ErrorMessage(null);
      setLevel3Telemetry(null);
      void loadHistory();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      setErrorMessage("Błąd połączenia z serwerem. Sprawdź sieć i spróbuj ponownie.");
    } finally {
      if (resolveAbortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }

  function handlePrerequisiteClick(prerequisite: string) {
    if (!result || isLoading) {
      return;
    }

    setTerm(prerequisite);
    void resolveConcept(prerequisite, result.entry.domain, {
      preserveHistory: true,
      pushParent: result,
    });
  }

  function handleNavigateBack(targetIndex: number) {
    const targetResult = navigationHistory.at(targetIndex);
    if (!targetResult) {
      return;
    }

    resolveAbortRef.current?.abort();
    resolveAbortRef.current = null;
    level3AbortRef.current?.abort();
    level3AbortRef.current = null;

    setNavigationHistory((prev) => prev.slice(0, targetIndex));
    setResult(targetResult);
    setTerm(targetResult.entry.displayTerm);
    setErrorMessage(null);
    setIsLevel1Open(true);
    setIsLevel2Open(true);
    setIsLevel3Open(false);
    setIsLevel3Loading(false);
    setLevel3ErrorMessage(null);
    setLevel3Telemetry(null);
  }

  function handleGenerateSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canGenerate) {
      return;
    }
    void resolveConcept(trimmedTerm, effectiveDomain);
  }

  function handleRetry() {
    if (trimmedTerm.length === 0 || effectiveDomain.length === 0 || isLoading) {
      return;
    }
    void resolveConcept(trimmedTerm, effectiveDomain);
  }

  function selectConceptFromSaved(displayTerm: string, domain: string) {
    setTerm(displayTerm);
    const isPredefined = PREDEFINED_DOMAINS.some((domainItem) => domainItem.label === domain);
    if (isPredefined) {
      setSelectedDomainKey(domain);
      setCustomDomain("");
    } else {
      setSelectedDomainKey(CUSTOM_DOMAIN_KEY);
      setCustomDomain(domain);
    }
    setIsDisambiguating(true);
    setErrorMessage(null);
    setCollectionSaveMessage(null);
    void resolveConcept(displayTerm, domain);
  }

  function handleSelectHistoryEntry(entry: SearchHistoryEntry) {
    selectConceptFromSaved(entry.displayTerm, entry.domain);
  }

  const effectiveSelectedCollectionId = collections.some((c) => c.id === selectedCollectionId)
    ? selectedCollectionId
    : (collections[0]?.id ?? "");

  async function handleSaveToCollection() {
    if (!result || !effectiveSelectedCollectionId || isSavingToCollection) {
      return;
    }

    setIsSavingToCollection(true);
    setCollectionSaveMessage(null);
    try {
      const response = await fetch(`/api/collections/${effectiveSelectedCollectionId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conceptId: result.entry.id,
          displayTerm: result.entry.displayTerm,
          domain: result.entry.domain,
        }),
      });
      if (!response.ok) {
        setCollectionSaveMessage("Nie udało się zapisać pojęcia w kolekcji.");
        return;
      }
      const data = (await response.json()) as { item?: CollectionItemEntry };
      if (data.item) {
        const savedItem = data.item;
        setCollections((prev) =>
          prev.map((collection) => {
            if (collection.id !== effectiveSelectedCollectionId) {
              return collection;
            }
            const exists = collection.items.some((item) => item.conceptId === savedItem.conceptId);
            return exists
              ? collection
              : {
                  ...collection,
                  items: [savedItem, ...collection.items],
                };
          }),
        );
      }
      setCollectionSaveMessage("Zapisano w kolekcji.");
    } catch {
      setCollectionSaveMessage("Nie udało się zapisać pojęcia w kolekcji.");
    } finally {
      setIsSavingToCollection(false);
    }
  }

  async function handleCreateCollection(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = newCollectionName.trim();
    if (!trimmedName || isCreatingCollection) {
      return;
    }

    setIsCreatingCollection(true);
    setCollectionError(null);
    try {
      const response = await fetch("/api/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });
      if (!response.ok) {
        setCollectionError("Nie udało się utworzyć kolekcji.");
        return;
      }
      const data = (await response.json()) as { collection?: CollectionEntry };
      if (data.collection) {
        const created = data.collection;
        setCollections((prev) => [created, ...prev]);
        setSelectedCollectionId(created.id);
        setExpandedCollectionIds((prev) => ({ ...prev, [created.id]: true }));
      }
      setNewCollectionName("");
    } catch {
      setCollectionError("Nie udało się utworzyć kolekcji.");
    } finally {
      setIsCreatingCollection(false);
    }
  }

  async function handleDeleteCollection(collectionId: string) {
    try {
      const response = await fetch(`/api/collections/${collectionId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        return;
      }
      setCollections((prev) => prev.filter((collection) => collection.id !== collectionId));
    } catch {
      // Ignore transient network errors when deleting collection.
    }
  }

  async function handleDeleteCollectionItem(collectionId: string, conceptId: string) {
    try {
      const response = await fetch(
        `/api/collections/${collectionId}/items?conceptId=${encodeURIComponent(conceptId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        return;
      }
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === collectionId
            ? {
                ...collection,
                items: collection.items.filter((item) => item.conceptId !== conceptId),
              }
            : collection,
        ),
      );
    } catch {
      // Ignore transient network errors when deleting collection item.
    }
  }

  function toggleCollectionExpanded(collectionId: string) {
    setExpandedCollectionIds((prev) => ({
      ...prev,
      [collectionId]: !prev[collectionId],
    }));
  }

  async function handleDeleteHistoryEntry(id: string) {
    try {
      const response = await fetch(`/api/history/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        return;
      }
      setHistoryEntries((prev) => prev.filter((entry) => entry.id !== id));
    } catch {
      // Ignore transient network errors when deleting history entry.
    }
  }

  async function handleClearHistory() {
    try {
      const response = await fetch("/api/history", {
        method: "DELETE",
      });
      if (!response.ok) {
        return;
      }
      setHistoryEntries([]);
    } catch {
      // Ignore transient network errors when clearing history.
    }
  }

  async function fetchLevel3(targetTerm: string, targetDomain: string) {
    level3AbortRef.current?.abort();
    const controller = new AbortController();
    level3AbortRef.current = controller;

    setIsLevel3Loading(true);
    setLevel3ErrorMessage(null);

    try {
      const response = await fetch("/api/concepts/level3", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          term: targetTerm,
          domain: targetDomain,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as ResolveConceptErrorResponse | null;
        setLevel3ErrorMessage(mapErrorMessage(response.status, errorPayload));
        setIsLevel3Open(false);
        return;
      }

      const data = (await response.json()) as ResolveConceptSuccessResponse;
      if (controller.signal.aborted) {
        return;
      }
      setResult((prev) => (prev ? { ...prev, entry: data.entry } : data));
      setLevel3Telemetry(data.telemetry);
      setIsLevel3Open(true);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setLevel3ErrorMessage("Błąd połączenia z serwerem. Sprawdź sieć i spróbuj ponownie.");
      setIsLevel3Open(false);
    } finally {
      if (level3AbortRef.current === controller) {
        level3AbortRef.current = null;
        setIsLevel3Loading(false);
      }
    }
  }

  function handleLevel3Click() {
    if (!result || isLevel3Loading) {
      return;
    }

    if (result.entry.level3 !== null) {
      setIsLevel3Open((prev) => !prev);
      setLevel3ErrorMessage(null);
      return;
    }

    setIsLevel3Open(true);
    void fetchLevel3(result.entry.displayTerm, result.entry.domain);
  }

  function handleLevel3Retry() {
    if (!result || isLevel3Loading) {
      return;
    }
    void fetchLevel3(result.entry.displayTerm, result.entry.domain);
  }

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 text-white">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-3xl font-bold text-transparent">
            Technika Feynmana
          </h1>
          <p className="mt-1 text-sm text-blue-100/75">
            Wpisz pojęcie i doprecyzuj dziedzinę, aby otrzymać intuicyjne oraz praktyczne wyjaśnienie.
          </p>
        </div>
        {userEmail ? <p className="text-xs text-blue-100/60">Zalogowano jako {userEmail}</p> : null}
      </header>

      <div className="rounded-2xl border border-white/10 bg-white/10 p-6 backdrop-blur-xl">
        {/* Step 1: Concept term input */}
        <form onSubmit={handleStepOneSubmit} className="space-y-3">
          <label htmlFor="feynman-term-input" className="block text-sm font-medium text-blue-100">
            Pojęcie do wyjaśnienia
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="feynman-term-input"
              type="text"
              value={term}
              onChange={(event) => {
                setTerm(event.target.value);
                setErrorMessage(null);
              }}
              placeholder="Np. Port, Kontener, Rekurencja..."
              maxLength={80}
              disabled={isLoading}
              className={cn(
                "h-10 flex-1 rounded-lg border border-white/20 bg-white/10 px-3 text-sm text-white placeholder:text-blue-100/45",
                "focus:border-blue-300/60 focus:ring-2 focus:ring-blue-400/30 focus:outline-none disabled:opacity-50",
              )}
            />
            <Button
              type="submit"
              disabled={trimmedTerm.length === 0 || isLoading}
              className="h-10 bg-blue-500 text-white hover:bg-blue-400"
            >
              Wyjaśnij
            </Button>
          </div>
        </form>

        {/* Step 2: Inline domain disambiguation */}
        {isDisambiguating ? (
          <form onSubmit={handleGenerateSubmit} className="mt-6 space-y-4 border-t border-white/10 pt-5">
            <div>
              <p className="text-sm font-medium text-blue-100">W jakim kontekście chcesz zrozumieć to pojęcie?</p>
              <p className="mt-1 text-xs text-blue-100/65">
                Wybierz jedną z dziedzin lub wpisz własną, aby odblokować generowanie.
              </p>
            </div>

            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Wybór dziedziny"
              aria-busy={isSuggestingDomains}
            >
              {isSuggestingDomains
                ? Array.from({ length: 4 }, (_, index) => (
                    <span
                      key={`domain-skeleton-${index}`}
                      aria-hidden="true"
                      className="h-7 w-24 animate-pulse rounded-full border border-white/15 bg-white/10"
                    />
                  ))
                : suggestedDomains.map((domainLabel) => {
                    const isSelected = selectedDomainKey === domainLabel;
                    return (
                      <button
                        key={domainLabel}
                        type="button"
                        disabled={isLoading}
                        onClick={() => {
                          handleSelectPredefinedDomain(domainLabel);
                        }}
                        aria-pressed={isSelected}
                        className={cn(
                          "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                          isSelected
                            ? "border-blue-300 bg-blue-500/35 text-white"
                            : "border-white/20 bg-white/5 text-blue-100/85 hover:border-blue-300/70 hover:bg-blue-500/25 hover:text-white",
                        )}
                      >
                        {domainLabel}
                      </button>
                    );
                  })}

              <button
                type="button"
                disabled={isLoading}
                onClick={handleSelectCustomDomain}
                aria-pressed={isCustomSelected}
                className={cn(
                  "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                  isCustomSelected
                    ? "border-purple-300 bg-purple-500/35 text-white"
                    : "border-white/20 bg-white/5 text-blue-100/85 hover:border-blue-300/70 hover:bg-blue-500/25 hover:text-white",
                )}
              >
                Inna dziedzina
              </button>
            </div>

            {isCustomSelected ? (
              <div className="space-y-1.5">
                <label htmlFor="feynman-custom-domain" className="block text-xs font-medium text-blue-100/80">
                  Własna dziedzina
                </label>
                <input
                  ref={customDomainInputRef}
                  id="feynman-custom-domain"
                  type="text"
                  value={customDomain}
                  onChange={(event) => {
                    setCustomDomain(event.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Np. Astronomia, Prawo podatkowe..."
                  maxLength={80}
                  disabled={isLoading}
                  className={cn(
                    "h-10 w-full rounded-lg border border-white/20 bg-white/10 px-3 text-sm text-white placeholder:text-blue-100/45",
                    "focus:border-purple-300/60 focus:ring-2 focus:ring-purple-400/30 focus:outline-none disabled:opacity-50",
                  )}
                />
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button type="submit" disabled={!canGenerate} className="bg-emerald-500 text-white hover:bg-emerald-400">
                {isLoading ? "Generowanie..." : "Generuj wyjaśnienie"}
              </Button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Error banner with retry */}
      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-400/40 bg-red-500/15 p-4 text-sm text-red-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{errorMessage}</p>
          <Button
            type="button"
            variant="outline"
            onClick={handleRetry}
            disabled={isLoading}
            className="border-red-300/40 bg-red-500/20 text-red-50 hover:bg-red-500/30"
          >
            Spróbuj ponownie
          </Button>
        </div>
      ) : null}

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Ładowanie wyjaśnienia">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-white/10 p-6" />
            <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-white/10 p-6" />
          </div>
          <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/10 p-6" />
        </div>
      ) : null}

      {/* Result view */}
      {!isLoading && result ? (
        <div className="space-y-4">
          {navigationHistory.length > 0 ? (
            <nav
              aria-label="Historia pojęć"
              className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-blue-100/80"
            >
              <button
                type="button"
                onClick={() => {
                  handleNavigateBack(navigationHistory.length - 1);
                }}
                className="rounded-md border border-white/20 bg-white/10 px-2.5 py-1 font-medium text-white transition-colors hover:bg-white/20"
              >
                ← Wróć
              </button>
              <div className="flex flex-wrap items-center gap-1.5">
                {navigationHistory.map((item, index) => (
                  <span key={`${item.entry.id}-${index}`} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleNavigateBack(index);
                      }}
                      className="rounded px-1.5 py-0.5 text-blue-200 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      {item.entry.displayTerm}
                    </button>
                    <span aria-hidden="true" className="text-blue-100/40">
                      /
                    </span>
                  </span>
                ))}
                <span className="font-medium text-white">{result.entry.displayTerm}</span>
              </div>
            </nav>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-white">{result.entry.displayTerm}</h2>
              <span className="rounded-full border border-blue-300/30 bg-blue-500/20 px-2.5 py-0.5 text-xs text-blue-100">
                {result.entry.domain}
              </span>
            </div>
            <span className="text-xs text-blue-100/70">
              {result.telemetry.source === "cache" ? "Z pamięci podręcznej" : "Wygenerowano teraz"} ·{" "}
              {result.telemetry.latencyMs} ms
            </span>
          </div>

          <div className="space-y-4">
            <article className="rounded-2xl border border-white/10 bg-white/10 p-6 backdrop-blur-xl">
              <button
                type="button"
                aria-expanded={isLevel1Open}
                onClick={() => {
                  setIsLevel1Open((prev) => !prev);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
              >
                <h3 className="text-sm font-semibold tracking-wide text-blue-200 uppercase">Poziom I — Intuicja</h3>
                <span aria-hidden="true" className="text-xs text-blue-200/80">
                  {isLevel1Open ? "▾" : "▸"}
                </span>
              </button>
              {isLevel1Open ? (
                <p className="mt-3 text-sm leading-relaxed text-blue-50/90">{result.entry.level1}</p>
              ) : null}
            </article>

            <article className="rounded-2xl border border-white/10 bg-white/10 p-6 backdrop-blur-xl">
              <button
                type="button"
                aria-expanded={isLevel2Open}
                onClick={() => {
                  setIsLevel2Open((prev) => !prev);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
              >
                <h3 className="text-sm font-semibold tracking-wide text-purple-200 uppercase">
                  Poziom II — Praktyka inżynieryjna
                </h3>
                <span aria-hidden="true" className="text-xs text-purple-200/80">
                  {isLevel2Open ? "▾" : "▸"}
                </span>
              </button>
              {isLevel2Open ? (
                <>
                  <p className="mt-3 text-sm leading-relaxed text-blue-50/90">{result.entry.level2}</p>
                  {result.entry.prerequisites.length > 0 ? (
                    <div className="mt-4 border-t border-white/10 pt-4">
                      <p className="text-xs font-medium text-blue-100/80">Rozszerz temat — powiązane pojęcia:</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {result.entry.prerequisites.map((prerequisite) => (
                          <button
                            key={prerequisite}
                            type="button"
                            disabled={isLoading}
                            onClick={() => {
                              handlePrerequisiteClick(prerequisite);
                            }}
                            className="cursor-pointer rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-blue-100 transition-colors hover:border-blue-300/70 hover:bg-blue-500/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {prerequisite}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}
            </article>
          </div>

          {result.entry.level3 === null ? (
            <div>
              <button
                type="button"
                onClick={handleLevel3Click}
                disabled={isLevel3Loading}
                aria-expanded={isLevel3Open}
                className={cn(
                  "cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-blue-100 transition-colors hover:border-amber-300/60 hover:bg-amber-500/20 hover:text-amber-100",
                  isLevel3Loading && "cursor-wait opacity-70",
                )}
              >
                Poziom III — Formalizm akademicki
              </button>
            </div>
          ) : null}

          {isLevel3Loading ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-amber-300/25 bg-white/10 p-6 backdrop-blur-xl"
            >
              <div className="h-4 w-56 animate-pulse rounded bg-white/20" />
              <div className="mt-4 space-y-2">
                <div className="h-3 w-full animate-pulse rounded bg-white/15" />
                <div className="h-3 w-5/6 animate-pulse rounded bg-white/15" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-white/15" />
              </div>
            </div>
          ) : null}

          {!isLevel3Loading && level3ErrorMessage ? (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-red-300/40 bg-red-500/15 p-4 text-sm text-red-100 sm:flex-row sm:items-center sm:justify-between"
            >
              <p>{level3ErrorMessage}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLevel3Retry}
                className="border-red-200/40 bg-red-500/20 text-red-50 hover:bg-red-500/30"
              >
                Spróbuj ponownie
              </Button>
            </div>
          ) : null}

          {!isLevel3Loading && result.entry.level3 !== null ? (
            <article className="rounded-2xl border border-amber-300/30 bg-white/10 p-6 backdrop-blur-xl">
              <button
                type="button"
                aria-expanded={isLevel3Open}
                onClick={() => {
                  setIsLevel3Open((prev) => !prev);
                }}
                className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold tracking-wide text-amber-200 uppercase">
                    Poziom III — Formalizm akademicki
                  </h3>
                  {level3Telemetry ? (
                    <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs text-blue-100">
                      {level3Telemetry.source === "cache" ? "Cache" : "LLM"} · {level3Telemetry.latencyMs} ms
                    </span>
                  ) : null}
                </div>
                <span aria-hidden="true" className="text-xs text-amber-200/80">
                  {isLevel3Open ? "▾" : "▸"}
                </span>
              </button>
              {isLevel3Open ? (
                <>
                  <p className="mt-3 text-sm leading-relaxed text-blue-50/90">{result.entry.level3}</p>
                  {result.entry.prerequisites.length > 0 ? (
                    <div className="mt-4 border-t border-amber-300/20 pt-4">
                      <p className="text-xs font-medium text-amber-100/80">Rozszerz temat — powiązane pojęcia:</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {result.entry.prerequisites.map((prerequisite) => (
                          <button
                            key={prerequisite}
                            type="button"
                            disabled={isLoading}
                            onClick={() => {
                              handlePrerequisiteClick(prerequisite);
                            }}
                            className="cursor-pointer rounded-full border border-amber-300/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-100 transition-colors hover:border-amber-300/70 hover:bg-amber-500/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {prerequisite}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}
            </article>
          ) : null}

          <div className="rounded-xl border border-white/15 bg-white/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold tracking-wide text-blue-200 uppercase">Zapisz w kolekcji</span>
              {collections.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Wybierz kolekcję"
                    value={effectiveSelectedCollectionId}
                    onChange={(event) => {
                      setSelectedCollectionId(event.target.value);
                      setCollectionSaveMessage(null);
                    }}
                    className="rounded-lg border border-white/20 bg-slate-900/80 px-3 py-1.5 text-xs text-white focus:border-blue-400 focus:outline-none"
                  >
                    {collections.map((collection) => (
                      <option key={collection.id} value={collection.id}>
                        {collection.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSaveToCollection()}
                    disabled={isSavingToCollection || !effectiveSelectedCollectionId}
                    className="bg-blue-600 text-xs text-white hover:bg-blue-500"
                  >
                    {isSavingToCollection ? "Zapisywanie..." : "Zapisz"}
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-blue-100/70">Utwórz kolekcję poniżej, aby zapisać pojęcie.</span>
              )}
            </div>
            {collectionSaveMessage ? <p className="mt-2 text-xs text-blue-100">{collectionSaveMessage}</p> : null}
          </div>
        </div>
      ) : null}

      <section
        aria-label="Historia wyszukiwań"
        className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-blue-200 uppercase">Historia wyszukiwań</h2>
          {historyEntries.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleClearHistory()}
              className="border-white/20 bg-white/10 text-xs text-blue-100 hover:bg-white/20"
            >
              Wyczyść historię
            </Button>
          ) : null}
        </div>

        {isHistoryLoading && historyEntries.length === 0 ? (
          <p className="mt-3 text-sm text-blue-100/70">Ładowanie historii...</p>
        ) : historyEntries.length === 0 ? (
          <p className="mt-3 text-sm text-blue-100/70">Brak zapisanych wyszukiwań.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {historyEntries.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/5 px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    handleSelectHistoryEntry(entry);
                  }}
                  disabled={isLoading}
                  className={cn(
                    "flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-sm transition-colors hover:text-white",
                    isLoading && "cursor-wait opacity-70",
                  )}
                >
                  <span className="truncate font-medium text-white">{entry.displayTerm}</span>
                  <span className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-xs text-blue-100">
                    {entry.domain}
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleDeleteHistoryEntry(entry.id)}
                  aria-label={`Usuń ${entry.displayTerm} z historii`}
                  className="h-7 px-2 text-xs text-blue-200/80 hover:bg-white/10 hover:text-red-200"
                >
                  Usuń
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-label="Moje kolekcje"
        className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-blue-200 uppercase">Moje kolekcje</h2>
        </div>

        <form onSubmit={(event) => void handleCreateCollection(event)} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            value={newCollectionName}
            onChange={(event) => {
              setNewCollectionName(event.target.value);
            }}
            placeholder="Nazwa nowej kolekcji..."
            maxLength={80}
            aria-label="Nazwa nowej kolekcji"
            className="min-w-0 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-sm text-white placeholder:text-blue-200/60 focus:border-blue-400 focus:outline-none"
          />
          <Button
            type="submit"
            size="sm"
            disabled={isCreatingCollection || !newCollectionName.trim()}
            className="bg-blue-600 text-xs text-white hover:bg-blue-500"
          >
            {isCreatingCollection ? "Tworzenie..." : "Utwórz"}
          </Button>
        </form>

        {collectionError ? <p className="mt-2 text-xs text-red-200">{collectionError}</p> : null}

        {isCollectionsLoading && collections.length === 0 ? (
          <p className="mt-3 text-sm text-blue-100/70">Ładowanie kolekcji...</p>
        ) : collections.length === 0 ? (
          <p className="mt-3 text-sm text-blue-100/70">Brak utworzonych kolekcji.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {collections.map((collection) => {
              const isExpanded = expandedCollectionIds[collection.id];
              return (
                <li key={collection.id} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        toggleCollectionExpanded(collection.id);
                      }}
                      aria-expanded={isExpanded}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-sm font-medium text-white hover:text-blue-100"
                    >
                      <span className="truncate">{collection.name}</span>
                      <span className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-xs text-blue-100">
                        {collection.items.length}
                      </span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleDeleteCollection(collection.id)}
                      aria-label={`Usuń kolekcję ${collection.name}`}
                      className="h-7 px-2 text-xs text-blue-200/80 hover:bg-white/10 hover:text-red-200"
                    >
                      Usuń
                    </Button>
                  </div>

                  {isExpanded ? (
                    collection.items.length === 0 ? (
                      <p className="mt-2 text-xs text-blue-100/70">Brak zapisanych pojęć w tej kolekcji.</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
                        {collection.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                selectConceptFromSaved(item.displayTerm, item.domain);
                              }}
                              disabled={isLoading}
                              className={cn(
                                "flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-xs transition-colors hover:text-white",
                                isLoading && "cursor-wait opacity-70",
                              )}
                            >
                              <span className="truncate font-medium text-white">{item.displayTerm}</span>
                              <span className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] text-blue-100">
                                {item.domain}
                              </span>
                            </button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleDeleteCollectionItem(collection.id, item.conceptId)}
                              aria-label={`Usuń ${item.displayTerm} z kolekcji ${collection.name}`}
                              className="h-6 px-2 text-[11px] text-blue-200/80 hover:bg-white/10 hover:text-red-200"
                            >
                              Usuń
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}
