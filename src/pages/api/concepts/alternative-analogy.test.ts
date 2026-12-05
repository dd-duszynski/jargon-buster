import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { APIContext } from "astro";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthGuardError, authErrorResponse, requireAuthenticatedSession } from "@/lib/auth-guard";
import type { Database } from "@/lib/database.types";
import { createGeminiGateway, LLM_SLA_THRESHOLD_MS, LlmGatewayError } from "@/lib/llm-gateway";
import { POST } from "./alternative-analogy";

vi.mock("@/lib/auth-guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-guard")>();
  return {
    ...actual,
    requireAuthenticatedSession: vi.fn(),
  };
});

vi.mock("@/lib/llm-gateway", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/llm-gateway")>();
  return {
    ...actual,
    createGeminiGateway: vi.fn(),
  };
});

const mockRequireAuthenticatedSession = vi.mocked(requireAuthenticatedSession);
const mockCreateGeminiGateway = vi.mocked(createGeminiGateway);

function createMockContext(body: unknown, rawBody?: string): APIContext {
  const request = new Request("http://localhost/api/concepts/alternative-analogy", {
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

describe("POST /api/concepts/alternative-analogy", () => {
  const generateAlternativeLevel1Mock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateGeminiGateway.mockReturnValue({
      generateStructured: vi.fn(),
      generateFeynmanCore: vi.fn(),
      generateFeynmanLevel3: vi.fn(),
      generateAlternativeLevel1: generateAlternativeLevel1Mock,
    });
  });

  it("returns 401 when the caller is unauthenticated", async () => {
    mockRequireAuthenticatedSession.mockReturnValue({
      ok: false,
      response: authErrorResponse(new AuthGuardError("UNAUTHENTICATED", "Authentication required.")),
    });

    const response = await POST(createMockContext({ term: "Port", domain: "programowanie-i-it" }));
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

  it("returns 400 INVALID_INPUT when required fields are missing or previousAnalogies exceeds 5", async () => {
    mockAuthenticatedSession();

    const missingDomain = await POST(createMockContext({ term: "Port" }));
    expect(missingDomain.status).toBe(400);
    expect(((await missingDomain.json()) as { error: { code: string } }).error.code).toBe("INVALID_INPUT");

    const tooManyAnalogies = await POST(
      createMockContext({
        term: "Port",
        domain: "Programowanie i IT",
        previousAnalogies: ["A1", "A2", "A3", "A4", "A5", "A6"],
      }),
    );
    expect(tooManyAnalogies.status).toBe(400);
    expect(((await tooManyAnalogies.json()) as { error: { code: string } }).error.code).toBe("INVALID_INPUT");
  });

  it("returns 400 EMPTY_TERM when term fails ConceptValidationError", async () => {
    mockAuthenticatedSession();

    const response = await POST(createMockContext({ term: "   ", domain: "Programowanie i IT" }));
    expect(response.status).toBe(400);

    const payload = (await response.json()) as { error: { code: string; message: string } };
    expect(payload.error.code).toBe("EMPTY_TERM");
    expect(generateAlternativeLevel1Mock).not.toHaveBeenCalled();
  });

  it("returns 200 with analogy and telemetry when previousAnalogies is provided or omitted", async () => {
    mockAuthenticatedSession();
    const metrics = {
      model: "gemini-3-flash-preview",
      latencyMs: 640,
      slaThresholdMs: LLM_SLA_THRESHOLD_MS,
      slaBreached: false,
    };
    generateAlternativeLevel1Mock.mockResolvedValueOnce({
      data: { level1: "Port jest jak stanowisko odprawy na lotnisku." },
      metrics,
    });

    const response = await POST(
      createMockContext({
        term: "Port",
        domain: "Programowanie i IT",
        previousAnalogies: ["Port jest jak numer mieszkania w bloku."],
      }),
    );
    expect(response.status).toBe(200);

    const payload = (await response.json()) as { analogy: string; telemetry: typeof metrics };
    expect(payload).toEqual({
      analogy: "Port jest jak stanowisko odprawy na lotnisku.",
      telemetry: metrics,
    });

    expect(generateAlternativeLevel1Mock).toHaveBeenCalledTimes(1);
    const promptArg = generateAlternativeLevel1Mock.mock.calls[0]?.[0] as { prompt: string; temperature: number };
    expect(promptArg.temperature).toBe(0.7);
    expect(promptArg.prompt).toContain("Port jest jak numer mieszkania w bloku.");

    generateAlternativeLevel1Mock.mockResolvedValueOnce({
      data: { level1: "Port jest jak skrytka pocztowa na dworcu." },
      metrics,
    });
    const withoutPrev = await POST(createMockContext({ term: "Port", domain: "Programowanie i IT" }));
    expect(withoutPrev.status).toBe(200);
  });

  it("maps LlmGatewayError codes to HTTP 504, 429, 503, and 502", async () => {
    mockAuthenticatedSession();

    generateAlternativeLevel1Mock.mockRejectedValueOnce(
      new LlmGatewayError("TIMEOUT", "Gemini API request timed out after 8000ms.", { latencyMs: 8000 }),
    );
    const timeoutRes = await POST(createMockContext({ term: "Port", domain: "Programowanie i IT" }));
    expect(timeoutRes.status).toBe(504);
    expect(((await timeoutRes.json()) as { error: { code: string } }).error.code).toBe("TIMEOUT");

    generateAlternativeLevel1Mock.mockRejectedValueOnce(
      new LlmGatewayError("RATE_LIMITED", "Gemini API rate limit exceeded (HTTP 429).", {
        status: 429,
        latencyMs: 120,
      }),
    );
    const rateLimitRes = await POST(createMockContext({ term: "Port", domain: "Programowanie i IT" }));
    expect(rateLimitRes.status).toBe(429);
    expect(((await rateLimitRes.json()) as { error: { code: string } }).error.code).toBe("RATE_LIMITED");

    generateAlternativeLevel1Mock.mockRejectedValueOnce(
      new LlmGatewayError("UNCONFIGURED", "GEMINI_API_KEY is not configured.", { latencyMs: 1 }),
    );
    const unconfiguredRes = await POST(createMockContext({ term: "Port", domain: "Programowanie i IT" }));
    expect(unconfiguredRes.status).toBe(503);
    expect(((await unconfiguredRes.json()) as { error: { code: string } }).error.code).toBe("UNCONFIGURED");

    generateAlternativeLevel1Mock.mockRejectedValueOnce(
      new LlmGatewayError("UPSTREAM_ERROR", "Gemini API returned HTTP 500.", { status: 500, latencyMs: 90 }),
    );
    const upstreamRes = await POST(createMockContext({ term: "Port", domain: "Programowanie i IT" }));
    expect(upstreamRes.status).toBe(502);
    expect(((await upstreamRes.json()) as { error: { code: string } }).error.code).toBe("UPSTREAM_ERROR");
  });
});
