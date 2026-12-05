import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { ConceptValidationError } from "@/lib/concept-key";
import type { ConceptInsert, ConceptRow, ConceptUpdate, Database } from "@/lib/database.types";
import {
  CACHE_SLA_THRESHOLD_MS,
  createKnowledgeRegistry,
  KnowledgeRegistryError,
  type RegistryTelemetryEvent,
} from "@/lib/knowledge-registry";
import { LLM_SLA_THRESHOLD_MS, type LlmGateway } from "@/lib/llm-gateway";

interface MockDbError {
  message: string;
  code?: string;
}

interface QueryResponse<T> {
  data: T | null;
  error: MockDbError | null;
}

interface UpsertCallRecord {
  values: ConceptInsert;
  options: { onConflict?: string; ignoreDuplicates?: boolean } | undefined;
}

interface UpdateCallRecord {
  values: ConceptUpdate;
  filters: {
    normalizedTerm?: string;
    domain?: string;
    isLevel3Null?: boolean;
  };
}

interface MockConceptStoreOptions {
  initialRows?: ConceptRow[];
  selectError?: MockDbError;
  upsertError?: MockDbError;
  updateError?: MockDbError;
  onBeforeUpsert?: (rows: Map<string, ConceptRow>) => void;
  onBeforeUpdate?: (rows: Map<string, ConceptRow>) => void;
}

function makeRowKey(normalizedTerm: string, domain: string): string {
  return `${normalizedTerm}::${domain}`;
}

function createSteppedClock(timestampsMs: number[]): () => number {
  let index = 0;
  return (): number => {
    const fallback = timestampsMs[timestampsMs.length - 1] ?? 0;
    const value = timestampsMs[index] ?? fallback;
    index += 1;
    return value;
  };
}

function createSampleRow(overrides: Partial<ConceptRow> = {}): ConceptRow {
  return {
    id: "concept-uuid-1",
    normalized_term: "port sieciowy",
    display_term: "Port sieciowy",
    domain: "sieci-komputerowe",
    level_1: "Port jest jak numer mieszkania w bloku.",
    level_2: "W TCP/IP port to 16-bitowy numer wskazujący konkretny proces na hoście.",
    level_3: null,
    prerequisites: ["Adres IP", "Protokół TCP"],
    model: "gemini-2.5-flash",
    generation_ms: 820,
    created_at: "2026-11-26T10:00:00.000Z",
    updated_at: "2026-11-26T10:00:00.000Z",
    ...overrides,
  };
}

function createMockConceptStore(options: MockConceptStoreOptions = {}) {
  const rows = new Map<string, ConceptRow>();
  for (const row of options.initialRows ?? []) {
    rows.set(makeRowKey(row.normalized_term, row.domain), { ...row });
  }

  const selectCalls: { normalizedTerm?: string; domain?: string }[] = [];
  const upsertCalls: UpsertCallRecord[] = [];
  const updateCalls: UpdateCallRecord[] = [];

  const from = vi.fn((table: string) => {
    if (table !== "concepts") {
      throw new Error(`Unexpected table queried in mock: ${table}`);
    }

    const select = (_columns?: string) => {
      const filters: { normalizedTerm?: string; domain?: string } = {};
      const builder = {
        eq: (column: string, value: string) => {
          if (column === "normalized_term") {
            filters.normalizedTerm = value;
          } else if (column === "domain") {
            filters.domain = value;
          }
          return builder;
        },
        maybeSingle: (): Promise<QueryResponse<ConceptRow>> => {
          selectCalls.push({ ...filters });
          if (options.selectError !== undefined) {
            return Promise.resolve({ data: null, error: options.selectError });
          }
          if (filters.normalizedTerm === undefined || filters.domain === undefined) {
            return Promise.resolve({ data: null, error: null });
          }
          const found = rows.get(makeRowKey(filters.normalizedTerm, filters.domain)) ?? null;
          return Promise.resolve({ data: found !== null ? { ...found } : null, error: null });
        },
      };
      return builder;
    };

    const upsert = (values: ConceptInsert, upsertOptions?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
      upsertCalls.push({ values, options: upsertOptions });
      return {
        select: (_columns?: string) => ({
          maybeSingle: (): Promise<QueryResponse<ConceptRow>> => {
            options.onBeforeUpsert?.(rows);
            if (options.upsertError !== undefined) {
              return Promise.resolve({ data: null, error: options.upsertError });
            }

            const key = makeRowKey(values.normalized_term, values.domain);
            const existing = rows.get(key);
            if (existing !== undefined && upsertOptions?.ignoreDuplicates === true) {
              return Promise.resolve({ data: null, error: null });
            }

            const timestamp = "2026-11-26T12:00:00.000Z";
            const persisted: ConceptRow = {
              id: values.id ?? "concept-generated-1",
              normalized_term: values.normalized_term,
              display_term: values.display_term,
              domain: values.domain,
              level_1: values.level_1,
              level_2: values.level_2,
              level_3: values.level_3 ?? null,
              prerequisites: values.prerequisites ?? [],
              model: values.model,
              generation_ms: values.generation_ms,
              created_at: values.created_at ?? timestamp,
              updated_at: values.updated_at ?? timestamp,
            };
            rows.set(key, persisted);
            return Promise.resolve({ data: { ...persisted }, error: null });
          },
        }),
      };
    };

    const update = (values: ConceptUpdate) => {
      const filters: UpdateCallRecord["filters"] = {};
      const builder = {
        eq: (column: string, value: string) => {
          if (column === "normalized_term") {
            filters.normalizedTerm = value;
          } else if (column === "domain") {
            filters.domain = value;
          }
          return builder;
        },
        is: (column: string, value: unknown) => {
          if (column === "level_3" && value === null) {
            filters.isLevel3Null = true;
          }
          return builder;
        },
        select: (_columns?: string) => ({
          maybeSingle: (): Promise<QueryResponse<ConceptRow>> => {
            updateCalls.push({ values, filters: { ...filters } });
            options.onBeforeUpdate?.(rows);
            if (options.updateError !== undefined) {
              return Promise.resolve({ data: null, error: options.updateError });
            }
            if (filters.normalizedTerm === undefined || filters.domain === undefined) {
              return Promise.resolve({ data: null, error: null });
            }

            const key = makeRowKey(filters.normalizedTerm, filters.domain);
            const existing = rows.get(key);
            if (existing === undefined) {
              return Promise.resolve({ data: null, error: null });
            }
            if (filters.isLevel3Null === true && existing.level_3 !== null) {
              return Promise.resolve({ data: null, error: null });
            }

            const updated: ConceptRow = {
              ...existing,
              level_3: values.level_3 !== undefined ? values.level_3 : existing.level_3,
              updated_at: values.updated_at ?? existing.updated_at,
            };
            rows.set(key, updated);
            return Promise.resolve({ data: { ...updated }, error: null });
          },
        }),
      };
      return builder;
    };

    return { select, upsert, update };
  });

  return {
    client: { from } as unknown as SupabaseClient<Database>,
    fromSpy: from,
    rows,
    selectCalls,
    upsertCalls,
    updateCalls,
  };
}

function createMockLlmGateway(overrides: Partial<LlmGateway> = {}): {
  gateway: LlmGateway;
  generateFeynmanCoreSpy: ReturnType<typeof vi.fn<LlmGateway["generateFeynmanCore"]>>;
  generateFeynmanLevel3Spy: ReturnType<typeof vi.fn<LlmGateway["generateFeynmanLevel3"]>>;
} {
  const generateFeynmanCoreSpy = vi.fn<LlmGateway["generateFeynmanCore"]>(
    overrides.generateFeynmanCore ??
      (() =>
        Promise.resolve({
          data: {
            level1: "Port działa jak numer pokoju w hotelu.",
            level2: "Identyfikuje usługę lub proces komunikujący się przez TCP/UDP.",
            prerequisites: ["Adres IP", "TCP"],
          },
          metrics: {
            model: "gemini-2.5-flash",
            latencyMs: 910,
            slaThresholdMs: LLM_SLA_THRESHOLD_MS,
            slaBreached: false,
          },
        })),
  );

  const generateFeynmanLevel3Spy = vi.fn<LlmGateway["generateFeynmanLevel3"]>(
    overrides.generateFeynmanLevel3 ??
      (() =>
        Promise.resolve({
          data: {
            level3: "16-bitowe pole nagłówka warstwy transportowej (0..65535) wg RFC 9293.",
          },
          metrics: {
            model: "gemini-2.5-flash",
            latencyMs: 740,
            slaThresholdMs: LLM_SLA_THRESHOLD_MS,
            slaBreached: false,
          },
        })),
  );

  const generateStructured: LlmGateway["generateStructured"] =
    overrides.generateStructured ??
    (() => Promise.reject(new Error("generateStructured should not be called directly.")));

  const generateAlternativeLevel1: LlmGateway["generateAlternativeLevel1"] =
    overrides.generateAlternativeLevel1 ??
    (() => Promise.reject(new Error("generateAlternativeLevel1 should not be called directly.")));

  return {
    gateway: {
      generateStructured,
      generateFeynmanCore: generateFeynmanCoreSpy,
      generateFeynmanLevel3: generateFeynmanLevel3Spy,
      generateAlternativeLevel1,
    },
    generateFeynmanCoreSpy,
    generateFeynmanLevel3Spy,
  };
}

async function captureRegistryError(promise: Promise<unknown>): Promise<KnowledgeRegistryError> {
  try {
    await promise;
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(KnowledgeRegistryError);
    return error as KnowledgeRegistryError;
  }
  throw new Error("Expected KnowledgeRegistryError to be thrown.");
}

async function captureValidationError(promise: Promise<unknown>): Promise<ConceptValidationError> {
  try {
    await promise;
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(ConceptValidationError);
    return error as ConceptValidationError;
  }
  throw new Error("Expected ConceptValidationError to be thrown.");
}

describe("Global Knowledge Registry service", () => {
  it("rejects unauthenticated calls before any DB or LLM call", async () => {
    const store = createMockConceptStore();
    const { gateway, generateFeynmanCoreSpy, generateFeynmanLevel3Spy } = createMockLlmGateway();
    const telemetrySpy = vi.fn<(event: RegistryTelemetryEvent) => void>();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
      onTelemetry: telemetrySpy,
    });

    for (const badUserId of ["", "   \t\n  "]) {
      const lookupErr = await captureRegistryError(
        registry.getCachedConcept({ userId: badUserId, term: "Port", domain: "sieci" }),
      );
      expect(lookupErr.code).toBe("UNAUTHENTICATED");

      const resolveErr = await captureRegistryError(
        registry.resolveConcept({
          userId: badUserId,
          term: "Port",
          domain: "sieci",
          buildPrompt: (key) => ({ prompt: key.displayTerm }),
        }),
      );
      expect(resolveErr.code).toBe("UNAUTHENTICATED");

      const level3Err = await captureRegistryError(
        registry.resolveConceptLevel3({
          userId: badUserId,
          term: "Port",
          domain: "sieci",
          buildPrompt: (entry) => ({ prompt: entry.displayTerm }),
        }),
      );
      expect(level3Err.code).toBe("UNAUTHENTICATED");
    }

    expect(store.fromSpy).not.toHaveBeenCalled();
    expect(generateFeynmanCoreSpy).not.toHaveBeenCalled();
    expect(generateFeynmanLevel3Spy).not.toHaveBeenCalled();
    expect(telemetrySpy).not.toHaveBeenCalled();
  });

  it("propagates ConceptValidationError before any DB or LLM call", async () => {
    const store = createMockConceptStore();
    const { gateway, generateFeynmanCoreSpy, generateFeynmanLevel3Spy } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
    });

    const lookupErr = await captureValidationError(
      registry.getCachedConcept({ userId: "user-1", term: "  ?! ", domain: "sieci" }),
    );
    expect(lookupErr.code).toBe("EMPTY_TERM");

    const resolveErr = await captureValidationError(
      registry.resolveConcept({
        userId: "user-1",
        term: "one two three four five six seven",
        domain: "sieci",
        buildPrompt: (key) => ({ prompt: key.displayTerm }),
      }),
    );
    expect(resolveErr.code).toBe("TERM_TOO_MANY_WORDS");

    const level3Err = await captureValidationError(
      registry.resolveConceptLevel3({
        userId: "user-1",
        term: "Port",
        domain: "sieci?!",
        buildPrompt: (entry) => ({ prompt: entry.displayTerm }),
      }),
    );
    expect(level3Err.code).toBe("INVALID_DOMAIN");

    expect(store.fromSpy).not.toHaveBeenCalled();
    expect(generateFeynmanCoreSpy).not.toHaveBeenCalled();
    expect(generateFeynmanLevel3Spy).not.toHaveBeenCalled();
  });

  it("fails with UNCONFIGURED when readerClient is null", async () => {
    const { gateway, generateFeynmanCoreSpy, generateFeynmanLevel3Spy } = createMockLlmGateway();
    const registry = createKnowledgeRegistry({
      readerClient: null,
      adminClient: null,
      llmGateway: gateway,
    });

    const err = await captureRegistryError(
      registry.getCachedConcept({ userId: "user-1", term: "Port", domain: "sieci" }),
    );
    expect(err.code).toBe("UNCONFIGURED");
    expect(generateFeynmanCoreSpy).not.toHaveBeenCalled();
    expect(generateFeynmanLevel3Spy).not.toHaveBeenCalled();
  });

  it("getCachedConcept returns null on miss and emits cache SLA telemetry on hit", async () => {
    const storedRow = createSampleRow({
      prerequisites: ["Adres IP", 42 as unknown as string, "Protokół TCP"],
      model: "gemini-2.5-flash",
    });
    const store = createMockConceptStore({ initialRows: [storedRow] });
    const { gateway, generateFeynmanCoreSpy } = createMockLlmGateway();
    const events: RegistryTelemetryEvent[] = [];

    const fastRegistry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: null,
      llmGateway: gateway,
      onTelemetry: (event) => {
        events.push(event);
      },
      now: createSteppedClock([100, 200, 700]),
    });

    const miss = await fastRegistry.getCachedConcept({
      userId: "user-1",
      term: "Nieistniejące pojęcie",
      domain: "sieci-komputerowe",
    });
    expect(miss).toBeNull();
    expect(events).toHaveLength(0);

    const hitAtSlaBoundary = await fastRegistry.getCachedConcept({
      userId: "user-1",
      term: "  Port\t sieciowy? ",
      domain: "Sieci-Komputerowe",
    });
    expect(hitAtSlaBoundary).not.toBeNull();
    expect(hitAtSlaBoundary?.entry).toEqual({
      id: "concept-uuid-1",
      normalizedTerm: "port sieciowy",
      displayTerm: "Port sieciowy",
      domain: "sieci-komputerowe",
      level1: storedRow.level_1,
      level2: storedRow.level_2,
      level3: null,
      prerequisites: ["Adres IP", "Protokół TCP"],
      model: "gemini-2.5-flash",
      generationMs: 820,
      createdAt: storedRow.created_at,
      updatedAt: storedRow.updated_at,
    });
    expect(hitAtSlaBoundary?.telemetry).toEqual({
      operation: "lookup",
      source: "cache",
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      latencyMs: 500,
      slaThresholdMs: CACHE_SLA_THRESHOLD_MS,
      slaBreached: true,
      model: "gemini-2.5-flash",
    });

    const fastUnderSlaRegistry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: null,
      llmGateway: gateway,
      onTelemetry: (event) => {
        events.push(event);
      },
      now: createSteppedClock([10, 42]),
    });

    const hitFast = await fastUnderSlaRegistry.getCachedConcept({
      userId: "user-1",
      term: "Port sieciowy",
      domain: "sieci-komputerowe",
    });
    expect(hitFast?.telemetry.latencyMs).toBe(32);
    expect(hitFast?.telemetry.slaThresholdMs).toBe(CACHE_SLA_THRESHOLD_MS);
    expect(hitFast?.telemetry.slaBreached).toBe(false);
    expect(events).toHaveLength(2);
    expect(generateFeynmanCoreSpy).not.toHaveBeenCalled();
  });

  it("getCachedConcept throws DATABASE_ERROR when reader query fails", async () => {
    const dbFailure = { message: "connection timeout", code: "57014" };
    const store = createMockConceptStore({ selectError: dbFailure });
    const { gateway } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
    });

    const err = await captureRegistryError(
      registry.getCachedConcept({ userId: "user-1", term: "Port", domain: "sieci" }),
    );
    expect(err.code).toBe("DATABASE_ERROR");
    expect(err.cause).toEqual(dbFailure);
  });

  it("resolveConcept returns cached entry with zero LLM calls on hit", async () => {
    const storedRow = createSampleRow();
    const store = createMockConceptStore({ initialRows: [storedRow] });
    const { gateway, generateFeynmanCoreSpy } = createMockLlmGateway();
    const telemetryEvents: RegistryTelemetryEvent[] = [];

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: null,
      llmGateway: gateway,
      onTelemetry: (event) => {
        telemetryEvents.push(event);
      },
      now: createSteppedClock([50, 95]),
    });

    const buildPromptSpy = vi.fn(() => ({ prompt: "Should not run on cache hit" }));
    const result = await registry.resolveConcept({
      userId: "user-1",
      term: "Port sieciowy?",
      domain: "Sieci-Komputerowe",
      buildPrompt: buildPromptSpy,
    });

    expect(generateFeynmanCoreSpy).not.toHaveBeenCalled();
    expect(buildPromptSpy).not.toHaveBeenCalled();
    expect(store.upsertCalls).toHaveLength(0);
    expect(result.entry.normalizedTerm).toBe("port sieciowy");
    expect(result.telemetry).toEqual({
      operation: "resolve_level_1_2",
      source: "cache",
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      latencyMs: 45,
      slaThresholdMs: CACHE_SLA_THRESHOLD_MS,
      slaBreached: false,
      model: "gemini-2.5-flash",
    });
    expect(telemetryEvents).toEqual([result.telemetry]);
  });

  it("resolveConcept fails with UNCONFIGURED before calling LLM when adminClient is null on miss", async () => {
    const store = createMockConceptStore();
    const { gateway, generateFeynmanCoreSpy } = createMockLlmGateway();
    const telemetryEvents: RegistryTelemetryEvent[] = [];

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: null,
      llmGateway: gateway,
      onTelemetry: (event) => {
        telemetryEvents.push(event);
      },
    });

    const err = await captureRegistryError(
      registry.resolveConcept({
        userId: "user-1",
        term: "Port sieciowy",
        domain: "sieci-komputerowe",
        buildPrompt: (key) => ({ prompt: key.displayTerm }),
      }),
    );

    expect(err.code).toBe("UNCONFIGURED");
    expect(generateFeynmanCoreSpy).not.toHaveBeenCalled();
    expect(telemetryEvents).toHaveLength(0);
  });

  it("resolveConcept generates, upserts with ignoreDuplicates, and emits LLM telemetry on miss", async () => {
    const store = createMockConceptStore();
    const { gateway, generateFeynmanCoreSpy } = createMockLlmGateway();
    const telemetryEvents: RegistryTelemetryEvent[] = [];

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
      onTelemetry: (event) => {
        telemetryEvents.push(event);
      },
      now: createSteppedClock([1000, 4150]),
    });

    const result = await registry.resolveConcept({
      userId: "user-1",
      term: "  Port\t sieciowy?! ",
      domain: "Sieci-Komputerowe",
      buildPrompt: (key) => ({
        prompt: `Wyjaśnij: ${key.displayTerm} (${key.domain})`,
        systemInstruction: "Metoda Feynmana",
      }),
    });

    expect(generateFeynmanCoreSpy).toHaveBeenCalledTimes(1);
    expect(generateFeynmanCoreSpy).toHaveBeenCalledWith({
      prompt: "Wyjaśnij: Port sieciowy (sieci-komputerowe)",
      systemInstruction: "Metoda Feynmana",
    });

    expect(store.upsertCalls).toHaveLength(1);
    expect(store.upsertCalls[0]).toEqual({
      values: {
        normalized_term: "port sieciowy",
        display_term: "Port sieciowy",
        domain: "sieci-komputerowe",
        level_1: "Port działa jak numer pokoju w hotelu.",
        level_2: "Identyfikuje usługę lub proces komunikujący się przez TCP/UDP.",
        level_3: null,
        prerequisites: ["Adres IP", "TCP"],
        model: "gemini-2.5-flash",
        generation_ms: 910,
      },
      options: {
        onConflict: "normalized_term,domain",
        ignoreDuplicates: true,
      },
    });

    expect(result.entry).toMatchObject({
      normalizedTerm: "port sieciowy",
      displayTerm: "Port sieciowy",
      domain: "sieci-komputerowe",
      level1: "Port działa jak numer pokoju w hotelu.",
      level2: "Identyfikuje usługę lub proces komunikujący się przez TCP/UDP.",
      level3: null,
      prerequisites: ["Adres IP", "TCP"],
      model: "gemini-2.5-flash",
      generationMs: 910,
    });

    expect(result.telemetry).toEqual({
      operation: "resolve_level_1_2",
      source: "llm",
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      latencyMs: 3150,
      slaThresholdMs: LLM_SLA_THRESHOLD_MS,
      slaBreached: true,
      model: "gemini-2.5-flash",
    });
    expect(telemetryEvents).toEqual([result.telemetry]);
  });

  it("resolveConcept re-reads first-saved canonical row when concurrent upsert returns null", async () => {
    const competingCanonicalRow = createSampleRow({
      id: "winner-uuid",
      level_1: "Pierwszy zapis wygrywa niemutowalność.",
      level_2: "Kanon pierwszego zapisu.",
      model: "gemini-2.5-flash",
    });

    const store = createMockConceptStore({
      onBeforeUpsert: (rows) => {
        rows.set(makeRowKey(competingCanonicalRow.normalized_term, competingCanonicalRow.domain), {
          ...competingCanonicalRow,
        });
      },
    });
    const { gateway, generateFeynmanCoreSpy } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
      now: createSteppedClock([100, 1250]),
    });

    const result = await registry.resolveConcept({
      userId: "user-1",
      term: "Port sieciowy",
      domain: "sieci-komputerowe",
      buildPrompt: (key) => ({ prompt: key.displayTerm }),
    });

    expect(generateFeynmanCoreSpy).toHaveBeenCalledTimes(1);
    expect(store.upsertCalls).toHaveLength(1);
    expect(store.selectCalls).toHaveLength(2);
    expect(result.entry.id).toBe("winner-uuid");
    expect(result.entry.level1).toBe("Pierwszy zapis wygrywa niemutowalność.");
    expect(result.telemetry).toEqual({
      operation: "resolve_level_1_2",
      source: "llm",
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      latencyMs: 1150,
      slaThresholdMs: LLM_SLA_THRESHOLD_MS,
      slaBreached: false,
      model: "gemini-2.5-flash",
    });
  });

  it("resolveConcept throws DATABASE_ERROR when upsert fails", async () => {
    const dbError = { message: "write failed", code: "23514" };
    const store = createMockConceptStore({ upsertError: dbError });
    const { gateway } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
    });

    const err = await captureRegistryError(
      registry.resolveConcept({
        userId: "user-1",
        term: "Port sieciowy",
        domain: "sieci-komputerowe",
        buildPrompt: (key) => ({ prompt: key.displayTerm }),
      }),
    );
    expect(err.code).toBe("DATABASE_ERROR");
    expect(err.cause).toEqual(dbError);
  });

  it("resolveConceptLevel3 throws NOT_FOUND when base concept is absent", async () => {
    const store = createMockConceptStore();
    const { gateway, generateFeynmanLevel3Spy } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
    });

    const err = await captureRegistryError(
      registry.resolveConceptLevel3({
        userId: "user-1",
        term: "Port sieciowy",
        domain: "sieci-komputerowe",
        buildPrompt: (entry) => ({ prompt: entry.displayTerm }),
      }),
    );

    expect(err.code).toBe("NOT_FOUND");
    expect(generateFeynmanLevel3Spy).not.toHaveBeenCalled();
  });

  it("resolveConceptLevel3 returns cached row with zero LLM calls when level3 is already populated", async () => {
    const existingWithLevel3 = createSampleRow({
      level_3: "Istniejący formalny opis techniczny Poziomu III.",
    });
    const store = createMockConceptStore({ initialRows: [existingWithLevel3] });
    const { gateway, generateFeynmanLevel3Spy } = createMockLlmGateway();
    const telemetryEvents: RegistryTelemetryEvent[] = [];

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: null,
      llmGateway: gateway,
      onTelemetry: (event) => {
        telemetryEvents.push(event);
      },
      now: createSteppedClock([200, 260]),
    });

    const result = await registry.resolveConceptLevel3({
      userId: "user-1",
      term: "Port sieciowy",
      domain: "sieci-komputerowe",
      buildPrompt: (entry) => ({ prompt: entry.displayTerm }),
    });

    expect(generateFeynmanLevel3Spy).not.toHaveBeenCalled();
    expect(store.updateCalls).toHaveLength(0);
    expect(result.entry.level3).toBe("Istniejący formalny opis techniczny Poziomu III.");
    expect(result.telemetry).toEqual({
      operation: "resolve_level_3",
      source: "cache",
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      latencyMs: 60,
      slaThresholdMs: CACHE_SLA_THRESHOLD_MS,
      slaBreached: false,
      model: "gemini-2.5-flash",
    });
    expect(telemetryEvents).toEqual([result.telemetry]);
  });

  it("resolveConceptLevel3 fails with UNCONFIGURED before calling LLM when adminClient is null", async () => {
    const store = createMockConceptStore({ initialRows: [createSampleRow({ level_3: null })] });
    const { gateway, generateFeynmanLevel3Spy } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: null,
      llmGateway: gateway,
    });

    const err = await captureRegistryError(
      registry.resolveConceptLevel3({
        userId: "user-1",
        term: "Port sieciowy",
        domain: "sieci-komputerowe",
        buildPrompt: (entry) => ({ prompt: entry.displayTerm }),
      }),
    );

    expect(err.code).toBe("UNCONFIGURED");
    expect(generateFeynmanLevel3Spy).not.toHaveBeenCalled();
  });

  it("resolveConceptLevel3 generates level3, executes conditional .is(level_3, null) update, and emits telemetry", async () => {
    const store = createMockConceptStore({ initialRows: [createSampleRow({ level_3: null })] });
    const { gateway, generateFeynmanLevel3Spy } = createMockLlmGateway();
    const telemetryEvents: RegistryTelemetryEvent[] = [];

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
      onTelemetry: (event) => {
        telemetryEvents.push(event);
      },
      now: createSteppedClock([10, 890]),
    });

    const result = await registry.resolveConceptLevel3({
      userId: "user-1",
      term: "Port sieciowy",
      domain: "sieci-komputerowe",
      buildPrompt: (entry) => ({ prompt: `Rozwiń Poziom III dla: ${entry.displayTerm} (${entry.level2})` }),
    });

    expect(generateFeynmanLevel3Spy).toHaveBeenCalledTimes(1);
    expect(store.updateCalls).toHaveLength(1);
    const updateCall = store.updateCalls[0];
    expect(updateCall.filters).toEqual({
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      isLevel3Null: true,
    });
    expect(updateCall.values.level_3).toBe("16-bitowe pole nagłówka warstwy transportowej (0..65535) wg RFC 9293.");
    expect(typeof updateCall.values.updated_at).toBe("string");

    expect(result.entry.level3).toBe("16-bitowe pole nagłówka warstwy transportowej (0..65535) wg RFC 9293.");
    expect(result.telemetry).toEqual({
      operation: "resolve_level_3",
      source: "llm",
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      latencyMs: 880,
      slaThresholdMs: LLM_SLA_THRESHOLD_MS,
      slaBreached: false,
      model: "gemini-2.5-flash",
    });
    expect(telemetryEvents).toEqual([result.telemetry]);
  });

  it("resolveConceptLevel3 re-reads canonical row when conditional update loses a concurrent race", async () => {
    const baseRow = createSampleRow({ level_3: null });
    const store = createMockConceptStore({
      initialRows: [baseRow],
      onBeforeUpdate: (rows) => {
        const key = makeRowKey(baseRow.normalized_term, baseRow.domain);
        const current = rows.get(key);
        if (current !== undefined) {
          rows.set(key, {
            ...current,
            level_3: "Pierwszy zapisany Poziom III z równoległego żądania.",
            updated_at: "2026-11-26T12:05:00.000Z",
          });
        }
      },
    });
    const { gateway, generateFeynmanLevel3Spy } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
      now: createSteppedClock([0, 3200]),
    });

    const result = await registry.resolveConceptLevel3({
      userId: "user-1",
      term: "Port sieciowy",
      domain: "sieci-komputerowe",
      buildPrompt: (entry) => ({ prompt: entry.displayTerm }),
    });

    expect(generateFeynmanLevel3Spy).toHaveBeenCalledTimes(1);
    expect(store.updateCalls).toHaveLength(1);
    expect(store.selectCalls).toHaveLength(2);
    expect(result.entry.level3).toBe("Pierwszy zapisany Poziom III z równoległego żądania.");
    expect(result.telemetry).toEqual({
      operation: "resolve_level_3",
      source: "llm",
      normalizedTerm: "port sieciowy",
      domain: "sieci-komputerowe",
      latencyMs: 3200,
      slaThresholdMs: LLM_SLA_THRESHOLD_MS,
      slaBreached: true,
      model: "gemini-2.5-flash",
    });
  });

  it("resolveConceptLevel3 throws DATABASE_ERROR when conditional update fails", async () => {
    const dbError = { message: "update failed", code: "40001" };
    const store = createMockConceptStore({
      initialRows: [createSampleRow({ level_3: null })],
      updateError: dbError,
    });
    const { gateway } = createMockLlmGateway();

    const registry = createKnowledgeRegistry({
      readerClient: store.client,
      adminClient: store.client,
      llmGateway: gateway,
    });

    const err = await captureRegistryError(
      registry.resolveConceptLevel3({
        userId: "user-1",
        term: "Port sieciowy",
        domain: "sieci-komputerowe",
        buildPrompt: (entry) => ({ prompt: entry.displayTerm }),
      }),
    );
    expect(err.code).toBe("DATABASE_ERROR");
    expect(err.cause).toEqual(dbError);
  });
});
