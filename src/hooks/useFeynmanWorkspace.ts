import { useCallback, useEffect, useRef, useState } from "react";
import { PREDEFINED_DOMAINS } from "@/lib/feynman-prompt";
import type { CollectionEntry, CollectionItemEntry } from "@/lib/collections";
import type { ConceptEntry, RegistryTelemetryEvent } from "@/lib/knowledge-registry";
import type { SearchHistoryEntry } from "@/lib/search-history";

export interface ResolveConceptSuccessResponse {
  entry: ConceptEntry;
  telemetry: RegistryTelemetryEvent;
}

interface ResolveConceptErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}

export const CUSTOM_DOMAIN_KEY = "__custom__";
const MAX_PREVIOUS_ANALOGIES = 5;
const DEFAULT_DOMAINS = PREDEFINED_DOMAINS.map((domain) => domain.label);

function mapErrorMessage(
  status: number,
  payload: ResolveConceptErrorResponse | null,
  defaultMessage = "Nie udało się wygenerować wyjaśnienia. Spróbuj ponownie.",
): string {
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
  return defaultMessage;
}

export interface UseFeynmanWorkspaceOptions {
  initialTerm?: string;
}

function getInitialSeedTerm(initialTerm?: string): string {
  const trimmedInitial = initialTerm?.trim() ?? "";
  if (trimmedInitial.length > 0) {
    return trimmedInitial.slice(0, 80);
  }
  if (typeof window !== "undefined") {
    return (new URLSearchParams(window.location.search).get("term")?.trim() ?? "").slice(0, 80);
  }
  return "";
}

export function useFeynmanWorkspace(options: UseFeynmanWorkspaceOptions = {}) {
  const { initialTerm } = options;
  const [initialSeedTerm] = useState(() => getInitialSeedTerm(initialTerm));

  const [term, setTerm] = useState(initialSeedTerm);
  const [isDisambiguating, setIsDisambiguating] = useState(initialSeedTerm.length > 0);
  const [suggestedDomains, setSuggestedDomains] = useState<string[]>(DEFAULT_DOMAINS);
  const [isSuggestingDomains, setIsSuggestingDomains] = useState(initialSeedTerm.length > 0);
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
  const [alternativeAnalogies, setAlternativeAnalogies] = useState<string[]>([]);
  const [activeAnalogyIndex, setActiveAnalogyIndex] = useState(0);
  const [isAlternativeAnalogyLoading, setIsAlternativeAnalogyLoading] = useState(false);
  const [alternativeAnalogyError, setAlternativeAnalogyError] = useState<string | null>(null);
  const [historyEntries, setHistoryEntries] = useState<SearchHistoryEntry[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [collections, setCollections] = useState<CollectionEntry[]>([]);
  const [isCollectionsLoading, setIsCollectionsLoading] = useState(true);
  const [collectionsLoadError, setCollectionsLoadError] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState("");
  const [isSavingToCollection, setIsSavingToCollection] = useState(false);
  const [collectionSaveMessage, setCollectionSaveMessage] = useState<string | null>(null);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [collectionError, setCollectionError] = useState<string | null>(null);
  const [deletingCollectionId, setDeletingCollectionId] = useState<string | null>(null);
  const [deletingCollectionItemKey, setDeletingCollectionItemKey] = useState<string | null>(null);
  const [expandedCollectionIds, setExpandedCollectionIds] = useState<Record<string, boolean>>({});

  const customDomainInputRef = useRef<HTMLInputElement>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const resolveAbortRef = useRef<AbortController | null>(null);
  const level3AbortRef = useRef<AbortController | null>(null);
  const alternativeAnalogyAbortRef = useRef<AbortController | null>(null);
  const historyAbortRef = useRef<AbortController | null>(null);
  const collectionsAbortRef = useRef<AbortController | null>(null);
  const didInitTermRef = useRef(false);

  const loadHistory = useCallback(async () => {
    historyAbortRef.current?.abort();
    const controller = new AbortController();
    historyAbortRef.current = controller;

    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const response = await fetch("/api/history", { signal: controller.signal });
      if (controller.signal.aborted || historyAbortRef.current !== controller) {
        return;
      }
      if (!response.ok) {
        setHistoryError("Nie udało się wczytać historii wyszukiwań. Spróbuj ponownie.");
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
      if (historyAbortRef.current === controller) {
        setHistoryError("Błąd połączenia podczas wczytywania historii wyszukiwań.");
      }
    } finally {
      if (historyAbortRef.current === controller) {
        historyAbortRef.current = null;
        setIsHistoryLoading(false);
      }
    }
  }, []);

  const loadCollections = useCallback(async () => {
    collectionsAbortRef.current?.abort();
    const controller = new AbortController();
    collectionsAbortRef.current = controller;

    setIsCollectionsLoading(true);
    setCollectionsLoadError(null);
    try {
      const response = await fetch("/api/collections", { signal: controller.signal });
      if (controller.signal.aborted || collectionsAbortRef.current !== controller) {
        return;
      }
      if (!response.ok) {
        setCollectionsLoadError("Nie udało się wczytać kolekcji. Spróbuj ponownie.");
        return;
      }
      const data = (await response.json()) as { collections?: CollectionEntry[] };
      if (collectionsAbortRef.current === controller) {
        setCollections(Array.isArray(data.collections) ? data.collections : []);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      if (collectionsAbortRef.current === controller) {
        setCollectionsLoadError("Błąd połączenia podczas wczytywania kolekcji.");
      }
    } finally {
      if (collectionsAbortRef.current === controller) {
        collectionsAbortRef.current = null;
        setIsCollectionsLoading(false);
      }
    }
  }, []);

  const triggerSuggestDomains = useCallback((targetTerm: string) => {
    const cleanTerm = targetTerm.trim();
    if (cleanTerm.length === 0) {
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
      body: JSON.stringify({ term: cleanTerm }),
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
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadHistory();
    });
    return () => {
      historyAbortRef.current?.abort();
      historyAbortRef.current = null;
    };
  }, [loadHistory]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadCollections();
    });
    return () => {
      collectionsAbortRef.current?.abort();
      collectionsAbortRef.current = null;
    };
  }, [loadCollections]);

  useEffect(() => {
    if (didInitTermRef.current || initialSeedTerm.length === 0) {
      return;
    }
    didInitTermRef.current = true;

    const controller = new AbortController();
    suggestAbortRef.current = controller;

    void fetch("/api/concepts/suggest-domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term: initialSeedTerm }),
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

    return () => {
      controller.abort();
      if (suggestAbortRef.current === controller) {
        suggestAbortRef.current = null;
      }
    };
  }, [initialSeedTerm]);

  useEffect(() => {
    return () => {
      suggestAbortRef.current?.abort();
      suggestAbortRef.current = null;
      resolveAbortRef.current?.abort();
      resolveAbortRef.current = null;
      level3AbortRef.current?.abort();
      level3AbortRef.current = null;
      alternativeAnalogyAbortRef.current?.abort();
      alternativeAnalogyAbortRef.current = null;
    };
  }, []);

  const trimmedTerm = term.trim();
  const isCustomSelected = selectedDomainKey === CUSTOM_DOMAIN_KEY;
  const effectiveDomain = isCustomSelected ? customDomain.trim() : (selectedDomainKey ?? "");
  const canGenerate = trimmedTerm.length > 0 && effectiveDomain.length > 0 && !isLoading;

  const effectiveSelectedCollectionId = collections.some((c) => c.id === selectedCollectionId)
    ? selectedCollectionId
    : (collections[0]?.id ?? "");

  function handleTermChange(value: string) {
    setTerm(value);
    setErrorMessage(null);
  }

  function handleCustomDomainChange(value: string) {
    setCustomDomain(value);
    setErrorMessage(null);
  }

  function handleStepOneSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmedTerm.length === 0) {
      return;
    }
    triggerSuggestDomains(trimmedTerm);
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

  function resetAlternativeAnalogies() {
    alternativeAnalogyAbortRef.current?.abort();
    alternativeAnalogyAbortRef.current = null;
    setAlternativeAnalogies([]);
    setActiveAnalogyIndex(0);
    setIsAlternativeAnalogyLoading(false);
    setAlternativeAnalogyError(null);
  }

  async function resolveConcept(
    targetTerm: string,
    targetDomain: string,
    resolveOptions?: { preserveHistory?: boolean; pushParent?: ResolveConceptSuccessResponse },
  ) {
    if (!resolveOptions?.preserveHistory) {
      setNavigationHistory([]);
    }

    resolveAbortRef.current?.abort();
    const controller = new AbortController();
    resolveAbortRef.current = controller;

    level3AbortRef.current?.abort();
    level3AbortRef.current = null;
    resetAlternativeAnalogies();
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
      if (resolveOptions?.pushParent) {
        const parent = resolveOptions.pushParent;
        setNavigationHistory((prev) => [...prev, parent]);
      }
      setResult(data);
      setIsLevel1Open(true);
      setIsLevel2Open(true);
      setIsLevel3Open(false);
      setIsLevel3Loading(false);
      setLevel3ErrorMessage(null);
      setLevel3Telemetry(null);
      resetAlternativeAnalogies();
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
    resetAlternativeAnalogies();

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

  function handleSelectCollection(value: string) {
    setSelectedCollectionId(value);
    setCollectionSaveMessage(null);
  }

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

  function handleSelectExampleTerm(exampleTerm: string) {
    setTerm(exampleTerm);
    triggerSuggestDomains(exampleTerm);
  }

  function handleRetryHistory() {
    void loadHistory();
  }

  function handleDismissHistoryError() {
    setHistoryError(null);
  }

  function handleRetryCollections() {
    void loadCollections();
  }

  function handleDismissCollectionsLoadError() {
    setCollectionsLoadError(null);
  }

  function handleDismissCollectionError() {
    setCollectionError(null);
  }

  async function handleDeleteCollection(collectionId: string) {
    if (deletingCollectionId) {
      return;
    }
    setDeletingCollectionId(collectionId);
    setCollectionError(null);
    try {
      const response = await fetch(`/api/collections/${encodeURIComponent(collectionId)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setCollectionError("Nie udało się usunąć kolekcji.");
        return;
      }
      setCollections((prev) => prev.filter((collection) => collection.id !== collectionId));
    } catch {
      setCollectionError("Błąd połączenia podczas usuwania kolekcji.");
    } finally {
      setDeletingCollectionId(null);
    }
  }

  async function handleDeleteCollectionItem(collectionId: string, conceptId: string) {
    const itemKey = `${collectionId}:${conceptId}`;
    if (deletingCollectionItemKey) {
      return;
    }
    setDeletingCollectionItemKey(itemKey);
    setCollectionError(null);
    try {
      const response = await fetch(
        `/api/collections/${collectionId}/items?conceptId=${encodeURIComponent(conceptId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        setCollectionError("Nie udało się usunąć pojęcia z kolekcji.");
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
      setCollectionError("Błąd połączenia podczas usuwania pojęcia z kolekcji.");
    } finally {
      setDeletingCollectionItemKey(null);
    }
  }

  function toggleCollectionExpanded(collectionId: string) {
    setExpandedCollectionIds((prev) => ({
      ...prev,
      [collectionId]: !prev[collectionId],
    }));
  }

  async function handleDeleteHistoryEntry(id: string) {
    if (deletingHistoryId || isClearingHistory) {
      return;
    }
    setDeletingHistoryId(id);
    setHistoryError(null);
    try {
      const response = await fetch(`/api/history/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setHistoryError("Nie udało się usunąć wpisu z historii.");
        return;
      }
      setHistoryEntries((prev) => prev.filter((entry) => entry.id !== id));
    } catch {
      setHistoryError("Błąd połączenia podczas usuwania wpisu z historii.");
    } finally {
      setDeletingHistoryId(null);
    }
  }

  async function handleClearHistory() {
    if (isClearingHistory) {
      return;
    }
    setIsClearingHistory(true);
    setHistoryError(null);
    try {
      const response = await fetch("/api/history", {
        method: "DELETE",
      });
      if (!response.ok) {
        setHistoryError("Nie udało się wyczyścić historii wyszukiwań.");
        return;
      }
      setHistoryEntries([]);
    } catch {
      setHistoryError("Błąd połączenia podczas czyszczenia historii wyszukiwań.");
    } finally {
      setIsClearingHistory(false);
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
        if (controller.signal.aborted || level3AbortRef.current !== controller) {
          return;
        }
        setLevel3ErrorMessage(mapErrorMessage(response.status, errorPayload));
        setIsLevel3Open(false);
        return;
      }

      const data = (await response.json()) as ResolveConceptSuccessResponse;
      if (controller.signal.aborted || level3AbortRef.current !== controller) {
        return;
      }
      setResult((prev) => (prev ? { ...prev, entry: data.entry } : data));
      setLevel3Telemetry(data.telemetry);
      setIsLevel3Open(true);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      if (controller.signal.aborted || level3AbortRef.current !== controller) {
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

  function toggleLevel1() {
    setIsLevel1Open((prev) => !prev);
  }

  function toggleLevel2() {
    setIsLevel2Open((prev) => !prev);
  }

  function toggleLevel3() {
    setIsLevel3Open((prev) => !prev);
  }

  async function fetchAlternativeAnalogy(
    targetTerm: string,
    targetDomain: string,
    originalAnalogy: string,
    existingAlternatives: readonly string[],
  ) {
    alternativeAnalogyAbortRef.current?.abort();
    const controller = new AbortController();
    alternativeAnalogyAbortRef.current = controller;

    setIsAlternativeAnalogyLoading(true);
    setAlternativeAnalogyError(null);

    const allPrevious = [originalAnalogy, ...existingAlternatives];
    const previousAnalogies =
      allPrevious.length <= MAX_PREVIOUS_ANALOGIES
        ? allPrevious
        : [originalAnalogy, ...existingAlternatives.slice(-(MAX_PREVIOUS_ANALOGIES - 1))];

    try {
      const response = await fetch("/api/concepts/alternative-analogy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          term: targetTerm,
          domain: targetDomain,
          previousAnalogies,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as ResolveConceptErrorResponse | null;
        if (controller.signal.aborted || alternativeAnalogyAbortRef.current !== controller) {
          return;
        }
        setAlternativeAnalogyError(
          mapErrorMessage(
            response.status,
            errorPayload,
            "Nie udało się wygenerować alternatywnej analogii. Spróbuj ponownie.",
          ),
        );
        return;
      }

      const data = (await response.json()) as { analogy?: string };
      if (controller.signal.aborted || alternativeAnalogyAbortRef.current !== controller) {
        return;
      }

      const nextAnalogy = typeof data.analogy === "string" ? data.analogy.trim() : "";
      if (nextAnalogy.length === 0) {
        setAlternativeAnalogyError("Nie udało się wygenerować alternatywnej analogii. Spróbuj ponownie.");
        return;
      }

      const nextAlternatives = [...existingAlternatives, nextAnalogy];
      setAlternativeAnalogies(nextAlternatives);
      setActiveAnalogyIndex(nextAlternatives.length);
      setIsLevel1Open(true);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      if (controller.signal.aborted || alternativeAnalogyAbortRef.current !== controller) {
        return;
      }
      setAlternativeAnalogyError("Błąd połączenia z serwerem. Sprawdź sieć i spróbuj ponownie.");
    } finally {
      if (alternativeAnalogyAbortRef.current === controller) {
        alternativeAnalogyAbortRef.current = null;
        setIsAlternativeAnalogyLoading(false);
      }
    }
  }

  function handleRequestAlternativeAnalogy() {
    if (!result || isLoading || isAlternativeAnalogyLoading) {
      return;
    }
    void fetchAlternativeAnalogy(
      result.entry.displayTerm,
      result.entry.domain,
      result.entry.level1,
      alternativeAnalogies,
    );
  }

  function handleRetryAlternativeAnalogy() {
    handleRequestAlternativeAnalogy();
  }

  function handleSelectAnalogy(index: number) {
    if (index < 0 || index > alternativeAnalogies.length) {
      return;
    }
    setActiveAnalogyIndex(index);
  }

  return {
    term,
    trimmedTerm,
    isDisambiguating,
    suggestedDomains,
    isSuggestingDomains,
    selectedDomainKey,
    isCustomSelected,
    customDomain,
    customDomainInputRef,
    canGenerate,
    isLoading,
    errorMessage,
    result,
    navigationHistory,
    isLevel1Open,
    isLevel2Open,
    isLevel3Open,
    isLevel3Loading,
    level3ErrorMessage,
    level3Telemetry,
    alternativeAnalogies,
    activeAnalogyIndex,
    isAlternativeAnalogyLoading,
    alternativeAnalogyError,
    historyEntries,
    isHistoryLoading,
    historyError,
    deletingHistoryId,
    isClearingHistory,
    collections,
    isCollectionsLoading,
    collectionsLoadError,
    effectiveSelectedCollectionId,
    isSavingToCollection,
    collectionSaveMessage,
    newCollectionName,
    isCreatingCollection,
    collectionError,
    deletingCollectionId,
    deletingCollectionItemKey,
    expandedCollectionIds,
    handleTermChange,
    handleCustomDomainChange,
    handleStepOneSubmit,
    handleSelectExampleTerm,
    handleSelectPredefinedDomain,
    handleSelectCustomDomain,
    handleGenerateSubmit,
    handleRetry,
    handlePrerequisiteClick,
    handleNavigateBack,
    toggleLevel1,
    toggleLevel2,
    toggleLevel3,
    handleLevel3Click,
    handleLevel3Retry,
    handleRequestAlternativeAnalogy,
    handleRetryAlternativeAnalogy,
    handleSelectAnalogy,
    handleSelectHistoryEntry,
    handleDeleteHistoryEntry,
    handleClearHistory,
    handleRetryHistory,
    handleDismissHistoryError,
    handleSelectCollection,
    handleSaveToCollection,
    setNewCollectionName,
    handleCreateCollection,
    handleDeleteCollection,
    handleDeleteCollectionItem,
    handleRetryCollections,
    handleDismissCollectionsLoadError,
    handleDismissCollectionError,
    toggleCollectionExpanded,
    selectConceptFromSaved,
  };
}
