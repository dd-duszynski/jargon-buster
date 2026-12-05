import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { APIContext } from "astro";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthGuardError, authErrorResponse, requireAuthenticatedSession } from "@/lib/auth-guard";
import { ConceptValidationError } from "@/lib/concept-key";
import type { Database } from "@/lib/database.types";
import {
  createKnowledgeRegistry,
  KnowledgeRegistryError,
  type KnowledgeRegistryResult,
} from "@/lib/knowledge-registry";
import { createGeminiGateway, LlmGatewayError } from "@/lib/llm-gateway";
import { createAdminClient } from "@/lib/supabase";
import { POST } from "./level3";

vi.mock("@/lib/auth-guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-guard")>();
  return {
    ...actual,
    requireAuthenticatedSession: vi.fn(),
  };
});

vi.mock("@/lib/supabase", () => ({
  createAdminClient: vi.fn(() => ({}) as SupabaseClient<Database>),
}));

vi.mock("@/lib/llm-gateway", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/llm-gateway")>();
  return {
    ...actual,
    createGeminiGateway: vi.fn(() => ({})),
  };
});

vi.mock("@/lib/knowledge-registry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/knowledge-registry")>();
  return {
    ...actual,
    createKnowledgeRegistry: vi.fn(),
  };
});

const mockRequireAuthenticatedSession = vi.mocked(requireAuthenticatedSession);
const mockCreateKnowledgeRegistry = vi.mocked(createKnowledgeRegistry);
const mockCreateAdminClient = vi.mocked(createAdminClient);
const mockCreateGeminiGateway = vi.mocked(createGeminiGateway);

function createMockContext(body: unknown, rawBody?: string): APIContext {
  const request = new Request("http://localhost/api/concepts/level3", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody ?? JSON.stringify(body),
  });

  return {
    request,
    locals: {},
    cookies: {},
  } as unknown as APIContext;
}

function mockAuthenticatedSession(): void {
  mockRequireAuthenticatedSession.mockReturnValue({
    ok: true,
    session: {
      user: { id: "user-123" } as User,
      supabase: {} as SupabaseClient<Database>,
    },
  });
}

function makeRegistryResult(source: "cache" | "llm"): KnowledgeRegistryResult {
  return {
    entry: {
      id: "concept-1",
      normalizedTerm: "rekurencja",
      displayTerm: "Rekurencja",
      domain: "programowanie-i-it",
      level1: "Lustro w lustrze.",
      level2: "Funkcja wywołująca samą siebie.",
      level3: "Formalna definicja rekurencji w teorii obliczeń.",
      prerequisites: ["Funkcja", "Stos wywołań"],
      model: "gemini-2.5-flash",
      generationMs: source === "cache" ? 0 : 420,
      createdAt: "2026-11-28T10:00:00.000Z",
      updatedAt: "2026-11-28T10:05:00.000Z",
    },
    telemetry: {
      operation: "resolve_level_3",
      source,
      normalizedTerm: "rekurencja",
      domain: "programowanie-i-it",
      latencyMs: source === "cache" ? 12 : 430,
      slaThresholdMs: source === "cache" ? 500 : 3000,
      slaBreached: false,
      model: "gemini-2.5-flash",
    },
  };
}

describe("POST /api/concepts/level3", () => {
  const resolveConceptLevel3Mock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateAdminClient.mockReturnValue({} as SupabaseClient<Database>);
    mockCreateGeminiGateway.mockReturnValue({
      generateStructured: vi.fn(),
      generateFeynmanCore: vi.fn(),
      generateFeynmanLevel3: vi.fn(),
      generateAlternativeLevel1: vi.fn(),
    });
    mockCreateKnowledgeRegistry.mockReturnValue({
      getCachedConcept: vi.fn(),
      resolveConcept: vi.fn(),
      resolveConceptLevel3: resolveConceptLevel3Mock,
    });
  });

  it("returns 401 when the caller is unauthenticated", async () => {
    mockRequireAuthenticatedSession.mockReturnValue({
      ok: false,
      response: authErrorResponse(new AuthGuardError("UNAUTHENTICATED", "Authentication required.")),
    });

    const response = await POST(createMockContext({ term: "Rekurencja", domain: "programowanie-i-it" }));
    expect(response.status).toBe(401);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns 400 INVALID_INPUT on malformed JSON", async () => {
    mockAuthenticatedSession();

    const response = await POST(createMockContext(undefined, "{not-valid-json"));
    expect(response.status).toBe(400);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("INVALID_INPUT");
  });

  it("returns 400 INVALID_INPUT when required fields are missing", async () => {
    mockAuthenticatedSession();

    const response = await POST(createMockContext({ term: "Rekurencja" }));
    expect(response.status).toBe(400);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("INVALID_INPUT");
  });

  it("returns 400 when resolveConceptLevel3 throws ConceptValidationError", async () => {
    mockAuthenticatedSession();
    resolveConceptLevel3Mock.mockRejectedValueOnce(
      new ConceptValidationError("EMPTY_TERM", "Concept term must not be empty."),
    );

    const response = await POST(createMockContext({ term: "   ", domain: "programowanie-i-it" }));
    expect(response.status).toBe(400);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("EMPTY_TERM");
  });

  it("returns 404 when resolveConceptLevel3 throws KnowledgeRegistryError NOT_FOUND", async () => {
    mockAuthenticatedSession();
    resolveConceptLevel3Mock.mockRejectedValueOnce(
      new KnowledgeRegistryError("NOT_FOUND", "Concept must be resolved at levels 1-2 before requesting level 3."),
    );

    const response = await POST(createMockContext({ term: "Rekurencja", domain: "programowanie-i-it" }));
    expect(response.status).toBe(404);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("NOT_FOUND");
  });

  it("returns 200 with entry and telemetry on cache hit", async () => {
    mockAuthenticatedSession();
    const expected = makeRegistryResult("cache");
    resolveConceptLevel3Mock.mockResolvedValueOnce(expected);

    const response = await POST(createMockContext({ term: "Rekurencja", domain: "programowanie-i-it" }));
    expect(response.status).toBe(200);

    const payload = (await response.json()) as KnowledgeRegistryResult;
    expect(payload).toEqual(expected);
    expect(payload.telemetry.source).toBe("cache");
  });

  it("returns 200 with entry and telemetry on cache miss (LLM)", async () => {
    mockAuthenticatedSession();
    const expected = makeRegistryResult("llm");
    resolveConceptLevel3Mock.mockResolvedValueOnce(expected);

    const response = await POST(createMockContext({ term: "Rekurencja", domain: "programowanie-i-it" }));
    expect(response.status).toBe(200);

    const payload = (await response.json()) as KnowledgeRegistryResult;
    expect(payload).toEqual(expected);
    expect(payload.telemetry.source).toBe("llm");
  });

  it("returns 504 when LlmGatewayError has code TIMEOUT", async () => {
    mockAuthenticatedSession();
    resolveConceptLevel3Mock.mockRejectedValueOnce(
      new LlmGatewayError("TIMEOUT", "Gemini API request timed out after 8000ms.", { latencyMs: 8000 }),
    );

    const response = await POST(createMockContext({ term: "Rekurencja", domain: "programowanie-i-it" }));
    expect(response.status).toBe(504);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("TIMEOUT");
  });

  it("returns 429 when LlmGatewayError has code RATE_LIMITED", async () => {
    mockAuthenticatedSession();
    resolveConceptLevel3Mock.mockRejectedValueOnce(
      new LlmGatewayError("RATE_LIMITED", "Gemini API rate limit exceeded (HTTP 429).", {
        status: 429,
        latencyMs: 120,
      }),
    );

    const response = await POST(createMockContext({ term: "Rekurencja", domain: "programowanie-i-it" }));
    expect(response.status).toBe(429);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("RATE_LIMITED");
  });
});
