import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGeminiGateway,
  DEFAULT_GEMINI_MODEL,
  FEYNMAN_ALTERNATIVE_LEVEL1_RESPONSE_SCHEMA,
  FEYNMAN_CORE_RESPONSE_SCHEMA,
  FEYNMAN_LEVEL3_RESPONSE_SCHEMA,
  feynmanCoreSchema,
  type GeminiFetch,
  LLM_SLA_THRESHOLD_MS,
  LlmGatewayError,
} from "@/lib/llm-gateway";
import { resetAstroEnvStub, setAstroEnvStub } from "@/test/astro-env-stub";

function createGeminiJsonResponse(candidateObject: unknown, status = 200): Response {
  const envelope = {
    candidates: [
      {
        content: {
          parts: [{ text: JSON.stringify(candidateObject) }],
        },
      },
    ],
  };
  return new Response(JSON.stringify(envelope), {
    status,
    headers: { "Content-Type": "application/json" },
  });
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

function parseJsonBody(init: RequestInit): Record<string, unknown> {
  if (typeof init.body !== "string") {
    throw new Error("Expected string JSON request body.");
  }
  const parsed: unknown = JSON.parse(init.body);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Expected JSON object request body.");
  }
  return parsed as Record<string, unknown>;
}

function createAbortableFetch(): GeminiFetch {
  return (_url: string, init: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init.signal;
      if (!signal) {
        reject(new Error("Expected AbortSignal on fetch request."));
        return;
      }
      const onAbort = (): void => {
        const reason: unknown = signal.reason;
        const error = reason instanceof Error ? reason : new DOMException("Aborted", "AbortError");
        reject(error);
      };
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    });
}

async function captureGatewayError(promise: Promise<unknown>): Promise<LlmGatewayError> {
  try {
    await promise;
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(LlmGatewayError);
    return error as LlmGatewayError;
  }
  throw new Error("Expected LlmGatewayError to be thrown.");
}

describe("Gemini LLM gateway", () => {
  beforeEach(() => {
    resetAstroEnvStub();
    setAstroEnvStub({ GEMINI_MODEL: DEFAULT_GEMINI_MODEL });
  });

  it("fails fast with UNCONFIGURED and zero fetch calls when GEMINI_API_KEY is missing", async () => {
    const fetchSpy = vi.fn<GeminiFetch>(() => Promise.resolve(new Response("{}")));
    const gateway = createGeminiGateway({
      fetch: fetchSpy,
      now: createSteppedClock([100, 102]),
    });

    const call = gateway.generateFeynmanCore({ prompt: "Wyjaśnij pojęcie Port w sieciach." });
    const error = await captureGatewayError(call);

    expect(error.code).toBe("UNCONFIGURED");
    expect(error.status).toBeUndefined();
    expect(error.latencyMs).toBe(2);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends x-goog-api-key header (never in URL), responseSchema, and thinkingBudget: 0", async () => {
    const fetchSpy = vi.fn<GeminiFetch>(() =>
      Promise.resolve(
        createGeminiJsonResponse({
          level1: "  Port jest jak numer mieszkania w bloku. ",
          level2: " W TCP/IP identyfikuje proces docelowy na hoście. ",
          prerequisites: [" Adres IP ", " Gniazdo sieciowe "],
        }),
      ),
    );

    const gateway = createGeminiGateway({
      fetch: fetchSpy,
      now: createSteppedClock([1000, 2200]),
    });

    setAstroEnvStub({ GEMINI_API_KEY: "secret-ai-studio-key" });

    const generateSpy = vi.spyOn(gateway, "generateStructured");
    const result = await gateway.generateFeynmanCore({
      prompt: "Hasło: Port (sieci-komputerowe)",
      systemInstruction: "Stosuj rygor Metody Feynmana.",
    });

    expect(generateSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [capturedUrl, capturedInit] = fetchSpy.mock.calls[0];
    const expectedUrl =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent";
    expect(capturedUrl).toBe(expectedUrl);
    expect(capturedUrl).not.toContain("secret-ai-studio-key");
    expect(capturedUrl).not.toContain("key=");

    expect(capturedInit.method).toBe("POST");
    expect(capturedInit.headers).toEqual({
      "Content-Type": "application/json",
      "x-goog-api-key": "secret-ai-studio-key",
    });

    const body = parseJsonBody(capturedInit);
    expect(body).toEqual({
      systemInstruction: {
        parts: [{ text: "Stosuj rygor Metody Feynmana." }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: "Hasło: Port (sieci-komputerowe)" }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        thinkingConfig: {
          thinkingBudget: 0,
        },
        responseMimeType: "application/json",
        responseSchema: FEYNMAN_CORE_RESPONSE_SCHEMA,
      },
    });

    expect(result).toEqual({
      data: {
        level1: "Port jest jak numer mieszkania w bloku.",
        level2: "W TCP/IP identyfikuje proces docelowy na hoście.",
        prerequisites: ["Adres IP", "Gniazdo sieciowe"],
      },
      metrics: {
        model: DEFAULT_GEMINI_MODEL,
        latencyMs: 1200,
        slaThresholdMs: LLM_SLA_THRESHOLD_MS,
        slaBreached: false,
      },
    });
  });

  it("flags slaBreached: true at 3400 ms while resolving valid responses under 8000 ms", async () => {
    const level3Text = "  Port — 16-bitowy identyfikator punktu końcowego warstwy transportowej RFC 9293. ";
    const fetchSpy = vi.fn<GeminiFetch>(() => Promise.resolve(createGeminiJsonResponse({ level3: level3Text })));

    const gateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: fetchSpy,
      now: createSteppedClock([500, 3900]),
    });

    const result = await gateway.generateFeynmanLevel3({
      prompt: "Wygeneruj Poziom III dla hasła Port.",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, firstInit] = fetchSpy.mock.calls[0];
    const capturedBody = parseJsonBody(firstInit);
    expect(capturedBody.generationConfig).toMatchObject({
      responseSchema: FEYNMAN_LEVEL3_RESPONSE_SCHEMA,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 0 },
    });
    expect(result.data).toEqual({
      level3: "Port — 16-bitowy identyfikator punktu końcowego warstwy transportowej RFC 9293.",
    });
    expect(result.metrics).toEqual({
      model: DEFAULT_GEMINI_MODEL,
      latencyMs: 3400,
      slaThresholdMs: 3000,
      slaBreached: true,
    });
  });

  it("aborts hung fetch calls at timeoutMs with code TIMEOUT and zero retries", async () => {
    const fetchSpy = vi.fn<GeminiFetch>(createAbortableFetch());
    const gateway = createGeminiGateway({
      apiKey: "test-key",
      timeoutMs: 25,
      fetch: fetchSpy,
    });

    const call = gateway.generateStructured({
      prompt: "Test timeout",
      responseSchema: FEYNMAN_CORE_RESPONSE_SCHEMA,
      schema: feynmanCoreSchema,
    });
    const error = await captureGatewayError(call);

    expect(error.code).toBe("TIMEOUT");
    expect(error.status).toBeUndefined();
    expect(error.latencyMs).toBeGreaterThanOrEqual(0);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("maps caller AbortSignal cancellation to code ABORTED without retrying", async () => {
    const fetchSpy = vi.fn<GeminiFetch>(createAbortableFetch());
    const gateway = createGeminiGateway({
      apiKey: "test-key",
      timeoutMs: 5000,
      fetch: fetchSpy,
    });

    const controller = new AbortController();
    setTimeout(() => {
      controller.abort(new DOMException("User navigated away", "AbortError"));
    }, 15);

    const activeCall = gateway.generateFeynmanCore({
      prompt: "Test caller abort",
      signal: controller.signal,
    });
    const error = await captureGatewayError(activeCall);

    expect(error.code).toBe("ABORTED");
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const preAbortedController = new AbortController();
    preAbortedController.abort();

    const preAbortedCall = gateway.generateFeynmanCore({
      prompt: "Test pre-aborted signal",
      signal: preAbortedController.signal,
    });
    const preAbortedError = await captureGatewayError(preAbortedCall);

    expect(preAbortedError.code).toBe("ABORTED");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("maps HTTP 429 to RATE_LIMITED and HTTP 503 / network failure to UPSTREAM_ERROR with 0 retries", async () => {
    const quotaResponse = new Response('{"error":"quota"}', { status: 429 });
    const rateLimitedFetch = vi.fn<GeminiFetch>(() => Promise.resolve(quotaResponse));
    const rateLimitedGateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: rateLimitedFetch,
      now: createSteppedClock([10, 95]),
    });

    const rateLimitCall = rateLimitedGateway.generateFeynmanCore({ prompt: "Port" });
    const rateLimitError = await captureGatewayError(rateLimitCall);
    expect(rateLimitError.code).toBe("RATE_LIMITED");
    expect(rateLimitError.status).toBe(429);
    expect(rateLimitError.latencyMs).toBe(85);
    expect(rateLimitedFetch).toHaveBeenCalledTimes(1);

    const unavailableResponse = new Response('{"error":"unavailable"}', { status: 503 });
    const upstreamErrorFetch = vi.fn<GeminiFetch>(() => Promise.resolve(unavailableResponse));
    const upstreamErrorGateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: upstreamErrorFetch,
      now: createSteppedClock([0, 140]),
    });

    const upstreamCall = upstreamErrorGateway.generateFeynmanCore({ prompt: "Port" });
    const upstreamError = await captureGatewayError(upstreamCall);
    expect(upstreamError.code).toBe("UPSTREAM_ERROR");
    expect(upstreamError.status).toBe(503);
    expect(upstreamError.latencyMs).toBe(140);
    expect(upstreamErrorFetch).toHaveBeenCalledTimes(1);

    const networkFailureFetch = vi.fn<GeminiFetch>(() => Promise.reject(new TypeError("fetch failed")));
    const networkFailureGateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: networkFailureFetch,
      now: createSteppedClock([0, 45]),
    });

    const networkCall = networkFailureGateway.generateFeynmanCore({ prompt: "Port" });
    const networkError = await captureGatewayError(networkCall);
    expect(networkError.code).toBe("UPSTREAM_ERROR");
    expect(networkError.status).toBeUndefined();
    expect(networkError.latencyMs).toBe(45);
    expect(networkFailureFetch).toHaveBeenCalledTimes(1);
  });

  it("maps malformed JSON, empty candidates, and schema mismatches to INVALID_RESPONSE", async () => {
    const notJsonResponse = new Response("not-json", { status: 200 });
    const malformedBodyFetch = vi.fn<GeminiFetch>(() => Promise.resolve(notJsonResponse));
    const malformedBodyGateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: malformedBodyFetch,
    });
    const malformedBodyCall = malformedBodyGateway.generateFeynmanCore({ prompt: "Port" });
    const malformedBodyError = await captureGatewayError(malformedBodyCall);
    expect(malformedBodyError.code).toBe("INVALID_RESPONSE");
    expect(malformedBodyError.status).toBe(200);
    expect(malformedBodyFetch).toHaveBeenCalledTimes(1);

    const emptyCandidateBody = JSON.stringify({ candidates: [] });
    const emptyCandidateFetch = vi.fn<GeminiFetch>(() => Promise.resolve(new Response(emptyCandidateBody)));
    const emptyCandidateGateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: emptyCandidateFetch,
    });
    const emptyCandidateCall = emptyCandidateGateway.generateFeynmanCore({ prompt: "Port" });
    const emptyCandidateError = await captureGatewayError(emptyCandidateCall);
    expect(emptyCandidateError.code).toBe("INVALID_RESPONSE");
    expect(emptyCandidateFetch).toHaveBeenCalledTimes(1);

    const badInnerJsonBody = JSON.stringify({
      candidates: [{ content: { parts: [{ text: "{unclosed-json" }] } }],
    });
    const malformedCandidateFetch = vi.fn<GeminiFetch>(() => Promise.resolve(new Response(badInnerJsonBody)));
    const malformedCandidateGateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: malformedCandidateFetch,
    });
    const malformedCandidateCall = malformedCandidateGateway.generateFeynmanCore({ prompt: "Port" });
    const malformedCandidateError = await captureGatewayError(malformedCandidateCall);
    expect(malformedCandidateError.code).toBe("INVALID_RESPONSE");
    expect(malformedCandidateFetch).toHaveBeenCalledTimes(1);

    const invalidCandidate = createGeminiJsonResponse({
      level1: "   ",
      level2: "Poprawny opis techniczny",
      prerequisites: ["Adres IP"],
    });
    const schemaMismatchFetch = vi.fn<GeminiFetch>(() => Promise.resolve(invalidCandidate));
    const schemaMismatchGateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: schemaMismatchFetch,
    });
    const schemaMismatchCall = schemaMismatchGateway.generateFeynmanCore({ prompt: "Port" });
    const schemaMismatchError = await captureGatewayError(schemaMismatchCall);
    expect(schemaMismatchError.code).toBe("INVALID_RESPONSE");
    expect(schemaMismatchFetch).toHaveBeenCalledTimes(1);
  });

  it("generateAlternativeLevel1 sends FEYNMAN_ALTERNATIVE_LEVEL1_RESPONSE_SCHEMA, validates level1, and emits SLA telemetry", async () => {
    const fetchSpy = vi.fn<GeminiFetch>(() =>
      Promise.resolve(createGeminiJsonResponse({ level1: "  Port jest jak peron na dworcu kolejowym. " })),
    );

    const gateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: fetchSpy,
      now: createSteppedClock([200, 1150]),
    });

    const result = await gateway.generateAlternativeLevel1({
      prompt: "Wygeneruj alternatywną analogię dla hasła Port.",
      systemInstruction: "Stosuj technikę Feynmana.",
      temperature: 0.7,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0];
    const body = parseJsonBody(init);
    expect(body.generationConfig).toEqual({
      temperature: 0.7,
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: "application/json",
      responseSchema: FEYNMAN_ALTERNATIVE_LEVEL1_RESPONSE_SCHEMA,
    });
    expect(result).toEqual({
      data: {
        level1: "Port jest jak peron na dworcu kolejowym.",
      },
      metrics: {
        model: DEFAULT_GEMINI_MODEL,
        latencyMs: 950,
        slaThresholdMs: LLM_SLA_THRESHOLD_MS,
        slaBreached: false,
      },
    });
  });

  it("generateAlternativeLevel1 rejects blank level1 with INVALID_RESPONSE and zero retries", async () => {
    const fetchSpy = vi.fn<GeminiFetch>(() => Promise.resolve(createGeminiJsonResponse({ level1: "   " })));
    const gateway = createGeminiGateway({
      apiKey: "test-key",
      fetch: fetchSpy,
    });

    const error = await captureGatewayError(
      gateway.generateAlternativeLevel1({ prompt: "Wygeneruj alternatywną analogię." }),
    );
    expect(error.code).toBe("INVALID_RESPONSE");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
