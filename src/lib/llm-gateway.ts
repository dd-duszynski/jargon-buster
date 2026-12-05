import { GEMINI_API_KEY, GEMINI_MODEL, GEMINI_TIMEOUT_MS } from "astro:env/server";
import { z, type ZodType } from "astro/zod";

export const LLM_SLA_THRESHOLD_MS = 3000;
export const DEFAULT_GEMINI_MODEL = "gemini-3-flash-preview";
export const DEFAULT_GEMINI_TIMEOUT_MS = 8000;
export const DEFAULT_GEMINI_TEMPERATURE = 0.2;

export type LlmGatewayErrorCode =
  "UNCONFIGURED" | "TIMEOUT" | "ABORTED" | "RATE_LIMITED" | "UPSTREAM_ERROR" | "INVALID_RESPONSE";

export interface LlmGatewayErrorOptions {
  status?: number;
  latencyMs: number;
  cause?: unknown;
}

export class LlmGatewayError extends Error {
  readonly code: LlmGatewayErrorCode;
  readonly status?: number;
  readonly latencyMs: number;

  constructor(code: LlmGatewayErrorCode, message: string, options: LlmGatewayErrorOptions) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "LlmGatewayError";
    this.code = code;
    this.latencyMs = options.latencyMs;
    if (options.status !== undefined) {
      this.status = options.status;
    }
  }
}

export interface LlmCallMetrics {
  model: string;
  latencyMs: number;
  slaThresholdMs: number;
  slaBreached: boolean;
}

export type GeminiSchemaType =
  | "OBJECT"
  | "ARRAY"
  | "STRING"
  | "NUMBER"
  | "INTEGER"
  | "BOOLEAN"
  | "object"
  | "array"
  | "string"
  | "number"
  | "integer"
  | "boolean";

export interface GeminiResponseSchema {
  type: GeminiSchemaType;
  description?: string;
  nullable?: boolean;
  enum?: string[];
  items?: GeminiResponseSchema;
  properties?: Record<string, GeminiResponseSchema>;
  required?: string[];
  propertyOrdering?: string[];
  minItems?: number;
  maxItems?: number;
}

export interface LlmPromptRequest {
  prompt: string;
  systemInstruction?: string;
  temperature?: number;
  signal?: AbortSignal;
}

export interface StructuredLlmRequest<T> extends LlmPromptRequest {
  responseSchema: GeminiResponseSchema;
  schema: ZodType<T>;
}

export interface StructuredLlmResult<T> {
  data: T;
  metrics: LlmCallMetrics;
}

export interface FeynmanCoreOutput {
  level1: string;
  level2: string;
  prerequisites: string[];
}

export interface FeynmanLevel3Output {
  level3: string;
}

export interface FeynmanAlternativeLevel1Output {
  level1: string;
}

export const feynmanCoreSchema = z.object({
  level1: z.string().trim().min(1),
  level2: z.string().trim().min(1),
  prerequisites: z.array(z.string().trim().min(1)),
});

export const FEYNMAN_CORE_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    level1: { type: "STRING" },
    level2: { type: "STRING" },
    prerequisites: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: ["level1", "level2", "prerequisites"],
};

export const feynmanLevel3Schema = z.object({
  level3: z.string().trim().min(1),
});

export const FEYNMAN_LEVEL3_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    level3: { type: "STRING" },
  },
  required: ["level3"],
};

export const feynmanAlternativeLevel1Schema = z.object({
  level1: z.string().trim().min(1),
});

export const FEYNMAN_ALTERNATIVE_LEVEL1_RESPONSE_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    level1: { type: "STRING" },
  },
  required: ["level1"],
};

export function buildFeynmanCoreRequest(request: LlmPromptRequest): StructuredLlmRequest<FeynmanCoreOutput> {
  return {
    ...request,
    responseSchema: FEYNMAN_CORE_RESPONSE_SCHEMA,
    schema: feynmanCoreSchema,
  };
}

export function buildFeynmanLevel3Request(request: LlmPromptRequest): StructuredLlmRequest<FeynmanLevel3Output> {
  return {
    ...request,
    responseSchema: FEYNMAN_LEVEL3_RESPONSE_SCHEMA,
    schema: feynmanLevel3Schema,
  };
}

export function buildAlternativeLevel1Request(
  request: LlmPromptRequest,
): StructuredLlmRequest<FeynmanAlternativeLevel1Output> {
  return {
    ...request,
    responseSchema: FEYNMAN_ALTERNATIVE_LEVEL1_RESPONSE_SCHEMA,
    schema: feynmanAlternativeLevel1Schema,
  };
}

export interface LlmGateway {
  generateStructured: <T>(request: StructuredLlmRequest<T>) => Promise<StructuredLlmResult<T>>;
  generateFeynmanCore: (request: LlmPromptRequest) => Promise<StructuredLlmResult<FeynmanCoreOutput>>;
  generateFeynmanLevel3: (request: LlmPromptRequest) => Promise<StructuredLlmResult<FeynmanLevel3Output>>;
  generateAlternativeLevel1: (
    request: LlmPromptRequest,
  ) => Promise<StructuredLlmResult<FeynmanAlternativeLevel1Output>>;
}

export type GeminiFetch = (url: string, init: RequestInit) => Promise<Response>;

export interface GeminiGatewayOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetch?: GeminiFetch;
  now?: () => number;
}

interface ResolvedGatewayConfig {
  apiKey: string | undefined;
  model: string;
  timeoutMs: number;
}

interface GeminiGenerateContentPayload {
  systemInstruction?: {
    parts: { text: string }[];
  };
  contents: {
    role: "user";
    parts: { text: string }[];
  }[];
  generationConfig: {
    temperature: number;
    thinkingConfig: {
      thinkingBudget: 0;
    };
    responseMimeType: "application/json";
    responseSchema: GeminiResponseSchema;
  };
}

const geminiPartSchema = z.object({
  text: z.string().optional(),
});

const geminiContentSchema = z.object({
  parts: z.array(geminiPartSchema).optional(),
});

const geminiCandidateSchema = z.object({
  content: geminiContentSchema.optional(),
});

const geminiEnvelopeSchema = z.object({
  candidates: z.array(geminiCandidateSchema).optional(),
});

function resolveGatewayConfig(options: GeminiGatewayOptions): ResolvedGatewayConfig {
  const candidateKey = options.apiKey ?? GEMINI_API_KEY;
  const trimmedKey = candidateKey?.trim();
  const apiKey = trimmedKey !== undefined && trimmedKey.length > 0 ? trimmedKey : undefined;

  const candidateModel = (options.model ?? GEMINI_MODEL).trim();
  const model = candidateModel.length > 0 ? candidateModel : DEFAULT_GEMINI_MODEL;

  const candidateTimeout = options.timeoutMs ?? GEMINI_TIMEOUT_MS;
  const isValidTimeout = Number.isFinite(candidateTimeout) && candidateTimeout > 0;
  const timeoutMs = isValidTimeout ? candidateTimeout : DEFAULT_GEMINI_TIMEOUT_MS;

  return {
    apiKey,
    model,
    timeoutMs,
  };
}

function hasErrorName(error: unknown, expectedName: string): boolean {
  if (error instanceof Error) {
    return error.name === expectedName;
  }
  if (typeof error === "object" && error !== null && "name" in error) {
    return error.name === expectedName;
  }
  return false;
}

type JsonParseResult = { ok: true; value: unknown } | { ok: false; error: unknown };

function parseJsonUnknown(rawText: string): JsonParseResult {
  try {
    const value: unknown = JSON.parse(rawText);
    return { ok: true, value };
  } catch (error: unknown) {
    return { ok: false, error };
  }
}

function mapTransportFailure(
  error: unknown,
  timeoutSignal: AbortSignal,
  callerSignal: AbortSignal | undefined,
  timeoutMs: number,
  latencyMs: number,
): LlmGatewayError {
  if (timeoutSignal.aborted || hasErrorName(error, "TimeoutError")) {
    const message = `Gemini API request timed out after ${timeoutMs}ms.`;
    return new LlmGatewayError("TIMEOUT", message, { latencyMs, cause: error });
  }

  if ((callerSignal?.aborted ?? false) || hasErrorName(error, "AbortError")) {
    const message = "Gemini API request was aborted.";
    return new LlmGatewayError("ABORTED", message, { latencyMs, cause: error });
  }

  const message = "Network error while calling Gemini API.";
  return new LlmGatewayError("UPSTREAM_ERROR", message, { latencyMs, cause: error });
}

export function createGeminiGateway(options: GeminiGatewayOptions = {}): LlmGateway {
  const fetchImpl: GeminiFetch = options.fetch ?? ((url, init) => globalThis.fetch(url, init));
  const nowImpl = options.now ?? (() => performance.now());

  const generateStructured = async <T>(request: StructuredLlmRequest<T>): Promise<StructuredLlmResult<T>> => {
    const startedAt = nowImpl();
    const getLatencyMs = (): number => Math.max(0, Math.round(nowImpl() - startedAt));

    const { apiKey, model, timeoutMs } = resolveGatewayConfig(options);
    if (!apiKey) {
      throw new LlmGatewayError("UNCONFIGURED", "GEMINI_API_KEY is not configured.", {
        latencyMs: getLatencyMs(),
      });
    }

    if (request.signal?.aborted) {
      const abortReason: unknown = request.signal.reason;
      throw new LlmGatewayError("ABORTED", "Gemini API request was aborted before dispatch.", {
        latencyMs: getLatencyMs(),
        cause: abortReason,
      });
    }

    const encodedModel = encodeURIComponent(model);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;

    const payload: GeminiGenerateContentPayload = {
      contents: [
        {
          role: "user",
          parts: [{ text: request.prompt }],
        },
      ],
      generationConfig: {
        temperature: request.temperature ?? DEFAULT_GEMINI_TEMPERATURE,
        thinkingConfig: {
          thinkingBudget: 0,
        },
        responseMimeType: "application/json",
        responseSchema: request.responseSchema,
      },
    };

    if (request.systemInstruction !== undefined && request.systemInstruction.trim().length > 0) {
      payload.systemInstruction = {
        parts: [{ text: request.systemInstruction }],
      };
    }

    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = request.signal ? AbortSignal.any([timeoutSignal, request.signal]) : timeoutSignal;

    let response: Response;
    let rawBody: string;
    try {
      response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: combinedSignal,
      });

      if (response.status === 429) {
        throw new LlmGatewayError("RATE_LIMITED", "Gemini API rate limit exceeded (HTTP 429).", {
          status: 429,
          latencyMs: getLatencyMs(),
        });
      }

      if (!response.ok) {
        const statusMsg = `Gemini API returned HTTP ${response.status}.`;
        throw new LlmGatewayError("UPSTREAM_ERROR", statusMsg, {
          status: response.status,
          latencyMs: getLatencyMs(),
        });
      }

      rawBody = await response.text();
    } catch (error: unknown) {
      if (error instanceof LlmGatewayError) {
        throw error;
      }
      throw mapTransportFailure(error, timeoutSignal, request.signal, timeoutMs, getLatencyMs());
    }

    const envelopeJson = parseJsonUnknown(rawBody);
    if (!envelopeJson.ok) {
      throw new LlmGatewayError("INVALID_RESPONSE", "Gemini API returned malformed JSON.", {
        status: response.status,
        latencyMs: getLatencyMs(),
        cause: envelopeJson.error,
      });
    }

    const envelopeParsed = geminiEnvelopeSchema.safeParse(envelopeJson.value);
    if (!envelopeParsed.success) {
      const msg = "Gemini API response envelope failed validation.";
      throw new LlmGatewayError("INVALID_RESPONSE", msg, {
        status: response.status,
        latencyMs: getLatencyMs(),
        cause: envelopeParsed.error,
      });
    }

    const parts = envelopeParsed.data.candidates?.[0]?.content?.parts;
    const candidatePartsText = parts?.map((part) => part.text ?? "").join("") ?? "";
    const candidateText = candidatePartsText.trim();

    if (candidateText.length === 0) {
      const msg = "Gemini API response did not include candidate text.";
      throw new LlmGatewayError("INVALID_RESPONSE", msg, {
        status: response.status,
        latencyMs: getLatencyMs(),
      });
    }

    const structuredJson = parseJsonUnknown(candidateText);
    if (!structuredJson.ok) {
      const msg = "Gemini candidate text was not valid JSON.";
      throw new LlmGatewayError("INVALID_RESPONSE", msg, {
        status: response.status,
        latencyMs: getLatencyMs(),
        cause: structuredJson.error,
      });
    }

    const validated = request.schema.safeParse(structuredJson.value);
    if (!validated.success) {
      const msg = "Gemini candidate JSON did not match expected schema.";
      throw new LlmGatewayError("INVALID_RESPONSE", msg, {
        status: response.status,
        latencyMs: getLatencyMs(),
        cause: validated.error,
      });
    }

    const latencyMs = getLatencyMs();
    const metrics: LlmCallMetrics = {
      model,
      latencyMs,
      slaThresholdMs: LLM_SLA_THRESHOLD_MS,
      slaBreached: latencyMs >= LLM_SLA_THRESHOLD_MS,
    };

    return {
      data: validated.data,
      metrics,
    };
  };

  const gateway: LlmGateway = {
    generateStructured,
    generateFeynmanCore: (request) => gateway.generateStructured(buildFeynmanCoreRequest(request)),
    generateFeynmanLevel3: (request) => gateway.generateStructured(buildFeynmanLevel3Request(request)),
    generateAlternativeLevel1: (request) => gateway.generateStructured(buildAlternativeLevel1Request(request)),
  };

  return gateway;
}
