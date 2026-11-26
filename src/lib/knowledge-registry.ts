import type { SupabaseClient } from "@supabase/supabase-js";
import { buildConceptKey, type ConceptKey } from "@/lib/concept-key";
import type { ConceptRow, Database } from "@/lib/database.types";
import { LLM_SLA_THRESHOLD_MS, type LlmGateway, type LlmPromptRequest } from "@/lib/llm-gateway";

export const CACHE_SLA_THRESHOLD_MS = 500;

export interface ConceptEntry {
  id: string;
  normalizedTerm: string;
  displayTerm: string;
  domain: string;
  level1: string;
  level2: string;
  level3: string | null;
  prerequisites: string[];
  model: string;
  generationMs: number;
  createdAt: string;
  updatedAt: string;
}

export interface RegistryTelemetryEvent {
  operation: "lookup" | "resolve_level_1_2" | "resolve_level_3";
  source: "cache" | "llm";
  normalizedTerm: string;
  domain: string;
  latencyMs: number;
  slaThresholdMs: number;
  slaBreached: boolean;
  model: string;
}

export interface KnowledgeRegistryResult {
  entry: ConceptEntry;
  telemetry: RegistryTelemetryEvent;
}

export type KnowledgeRegistryErrorCode = "UNAUTHENTICATED" | "UNCONFIGURED" | "NOT_FOUND" | "DATABASE_ERROR";

export interface KnowledgeRegistryErrorOptions {
  cause?: unknown;
}

export class KnowledgeRegistryError extends Error {
  readonly code: KnowledgeRegistryErrorCode;

  constructor(code: KnowledgeRegistryErrorCode, message: string, options?: KnowledgeRegistryErrorOptions) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "KnowledgeRegistryError";
    this.code = code;
  }
}

export interface KnowledgeRegistryOptions {
  readerClient: SupabaseClient<Database> | null;
  adminClient: SupabaseClient<Database> | null;
  llmGateway: LlmGateway;
  onTelemetry?: (event: RegistryTelemetryEvent) => void;
  now?: () => number;
}

export interface GetCachedConceptInput {
  userId: string;
  term: string;
  domain: string;
}

export interface ResolveConceptInput {
  userId: string;
  term: string;
  domain: string;
  buildPrompt: (key: ConceptKey) => LlmPromptRequest;
}

export interface ResolveConceptLevel3Input {
  userId: string;
  term: string;
  domain: string;
  buildPrompt: (entry: ConceptEntry) => LlmPromptRequest;
}

export interface KnowledgeRegistry {
  getCachedConcept: (input: GetCachedConceptInput) => Promise<KnowledgeRegistryResult | null>;
  resolveConcept: (input: ResolveConceptInput) => Promise<KnowledgeRegistryResult>;
  resolveConceptLevel3: (input: ResolveConceptLevel3Input) => Promise<KnowledgeRegistryResult>;
}

function assertAuthenticatedUser(userId: string): void {
  if (!userId || userId.trim().length === 0) {
    throw new KnowledgeRegistryError("UNAUTHENTICATED", "Authenticated user ID is required.");
  }
}

function requireClient(client: SupabaseClient<Database> | null, role: "reader" | "admin"): SupabaseClient<Database> {
  if (client === null) {
    const message =
      role === "reader" ? "Supabase reader client is not configured." : "Supabase admin client is not configured.";
    throw new KnowledgeRegistryError("UNCONFIGURED", message);
  }
  return client;
}

function parsePrerequisites(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === "string");
}

function mapRowToConceptEntry(row: ConceptRow): ConceptEntry {
  return {
    id: row.id,
    normalizedTerm: row.normalized_term,
    displayTerm: row.display_term,
    domain: row.domain,
    level1: row.level_1,
    level2: row.level_2,
    level3: row.level_3,
    prerequisites: parsePrerequisites(row.prerequisites),
    model: row.model,
    generationMs: row.generation_ms,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildTelemetryEvent(params: {
  operation: RegistryTelemetryEvent["operation"];
  source: RegistryTelemetryEvent["source"];
  normalizedTerm: string;
  domain: string;
  latencyMs: number;
  model: string;
}): RegistryTelemetryEvent {
  const slaThresholdMs = params.source === "cache" ? CACHE_SLA_THRESHOLD_MS : LLM_SLA_THRESHOLD_MS;
  return {
    operation: params.operation,
    source: params.source,
    normalizedTerm: params.normalizedTerm,
    domain: params.domain,
    latencyMs: params.latencyMs,
    slaThresholdMs,
    slaBreached: params.latencyMs >= slaThresholdMs,
    model: params.model,
  };
}

async function fetchConceptRow(
  client: SupabaseClient<Database>,
  key: { normalizedTerm: string; domain: string },
): Promise<ConceptRow | null> {
  const { data, error } = await client
    .from("concepts")
    .select("*")
    .eq("normalized_term", key.normalizedTerm)
    .eq("domain", key.domain)
    .maybeSingle();

  if (error !== null) {
    throw new KnowledgeRegistryError("DATABASE_ERROR", "Failed to query concept registry.", { cause: error });
  }

  return data;
}

/**
 * Creates the server-side global knowledge registry service combining session guardrails,
 * cache-first lookup, race-safe writes, lazy level-3 backfill, and SLA telemetry.
 */
export function createKnowledgeRegistry(options: KnowledgeRegistryOptions): KnowledgeRegistry {
  const { readerClient, adminClient, llmGateway, onTelemetry } = options;
  const nowImpl = options.now ?? (() => performance.now());

  const getElapsedMs = (startedAt: number): number => Math.max(0, Math.round(nowImpl() - startedAt));

  const emitTelemetry = (event: RegistryTelemetryEvent): RegistryTelemetryEvent => {
    onTelemetry?.(event);
    return event;
  };

  const getCachedConcept = async (input: GetCachedConceptInput): Promise<KnowledgeRegistryResult | null> => {
    assertAuthenticatedUser(input.userId);
    const key = buildConceptKey(input.term, input.domain);
    const readableClient = requireClient(readerClient, "reader");

    const startedAt = nowImpl();
    const row = await fetchConceptRow(readableClient, key);
    if (row === null) {
      return null;
    }

    const entry = mapRowToConceptEntry(row);
    const telemetry = emitTelemetry(
      buildTelemetryEvent({
        operation: "lookup",
        source: "cache",
        normalizedTerm: entry.normalizedTerm,
        domain: entry.domain,
        latencyMs: getElapsedMs(startedAt),
        model: entry.model,
      }),
    );

    return { entry, telemetry };
  };

  const resolveConcept = async (input: ResolveConceptInput): Promise<KnowledgeRegistryResult> => {
    assertAuthenticatedUser(input.userId);
    const key = buildConceptKey(input.term, input.domain);
    const readableClient = requireClient(readerClient, "reader");

    const startedAt = nowImpl();
    const cachedRow = await fetchConceptRow(readableClient, key);
    if (cachedRow !== null) {
      const entry = mapRowToConceptEntry(cachedRow);
      const telemetry = emitTelemetry(
        buildTelemetryEvent({
          operation: "resolve_level_1_2",
          source: "cache",
          normalizedTerm: entry.normalizedTerm,
          domain: entry.domain,
          latencyMs: getElapsedMs(startedAt),
          model: entry.model,
        }),
      );
      return { entry, telemetry };
    }

    // Check adminClient before invoking Gemini so missing write config never burns paid LLM tokens.
    const writableClient = requireClient(adminClient, "admin");
    const { data, metrics } = await llmGateway.generateFeynmanCore(input.buildPrompt(key));

    const { data: insertedRow, error: upsertError } = await writableClient
      .from("concepts")
      .upsert(
        {
          normalized_term: key.normalizedTerm,
          display_term: key.displayTerm,
          domain: key.domain,
          level_1: data.level1,
          level_2: data.level2,
          level_3: null,
          prerequisites: data.prerequisites,
          model: metrics.model,
          generation_ms: metrics.latencyMs,
        },
        { onConflict: "normalized_term,domain", ignoreDuplicates: true },
      )
      .select("*")
      .maybeSingle();

    if (upsertError !== null) {
      throw new KnowledgeRegistryError("DATABASE_ERROR", "Failed to persist concept entry.", { cause: upsertError });
    }

    const canonicalRow = insertedRow ?? (await fetchConceptRow(writableClient, key));
    if (canonicalRow === null) {
      throw new KnowledgeRegistryError(
        "DATABASE_ERROR",
        "Concept entry could not be read after concurrent upsert conflict.",
      );
    }

    const entry = mapRowToConceptEntry(canonicalRow);
    const telemetry = emitTelemetry(
      buildTelemetryEvent({
        operation: "resolve_level_1_2",
        source: "llm",
        normalizedTerm: entry.normalizedTerm,
        domain: entry.domain,
        latencyMs: getElapsedMs(startedAt),
        model: metrics.model,
      }),
    );

    return { entry, telemetry };
  };

  const resolveConceptLevel3 = async (input: ResolveConceptLevel3Input): Promise<KnowledgeRegistryResult> => {
    assertAuthenticatedUser(input.userId);
    const key = buildConceptKey(input.term, input.domain);
    const readableClient = requireClient(readerClient, "reader");

    const startedAt = nowImpl();
    const existingRow = await fetchConceptRow(readableClient, key);
    if (existingRow === null) {
      throw new KnowledgeRegistryError("NOT_FOUND", "Concept must exist in registry before resolving level 3.");
    }

    const existingEntry = mapRowToConceptEntry(existingRow);
    if (existingEntry.level3 !== null) {
      const telemetry = emitTelemetry(
        buildTelemetryEvent({
          operation: "resolve_level_3",
          source: "cache",
          normalizedTerm: existingEntry.normalizedTerm,
          domain: existingEntry.domain,
          latencyMs: getElapsedMs(startedAt),
          model: existingEntry.model,
        }),
      );
      return { entry: existingEntry, telemetry };
    }

    // Check adminClient before invoking Gemini so missing write config never burns paid LLM tokens.
    const writableClient = requireClient(adminClient, "admin");
    const { data, metrics } = await llmGateway.generateFeynmanLevel3(input.buildPrompt(existingEntry));

    const { data: updatedRow, error: updateError } = await writableClient
      .from("concepts")
      .update({
        level_3: data.level3,
        updated_at: new Date().toISOString(),
      })
      .eq("normalized_term", existingEntry.normalizedTerm)
      .eq("domain", existingEntry.domain)
      .is("level_3", null)
      .select("*")
      .maybeSingle();

    if (updateError !== null) {
      throw new KnowledgeRegistryError("DATABASE_ERROR", "Failed to persist concept level 3.", { cause: updateError });
    }

    const canonicalRow =
      updatedRow ??
      (await fetchConceptRow(writableClient, {
        normalizedTerm: existingEntry.normalizedTerm,
        domain: existingEntry.domain,
      }));
    if (canonicalRow === null) {
      throw new KnowledgeRegistryError(
        "DATABASE_ERROR",
        "Concept entry could not be read after concurrent level 3 update.",
      );
    }

    const entry = mapRowToConceptEntry(canonicalRow);
    const telemetry = emitTelemetry(
      buildTelemetryEvent({
        operation: "resolve_level_3",
        source: "llm",
        normalizedTerm: entry.normalizedTerm,
        domain: entry.domain,
        latencyMs: getElapsedMs(startedAt),
        model: metrics.model,
      }),
    );

    return { entry, telemetry };
  };

  return {
    getCachedConcept,
    resolveConcept,
    resolveConceptLevel3,
  };
}
