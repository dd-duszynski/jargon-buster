import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import { buildConceptKey, ConceptValidationError } from "@/lib/concept-key";
import { buildAlternativeLevel1Prompt } from "@/lib/feynman-prompt";
import { createGeminiGateway, LlmGatewayError, type LlmGatewayErrorCode } from "@/lib/llm-gateway";

export const MAX_PREVIOUS_ANALOGIES = 5;

const alternativeAnalogyBodySchema = z.object({
  term: z.string(),
  domain: z.string(),
  previousAnalogies: z.array(z.string().trim().min(1).max(4000)).max(MAX_PREVIOUS_ANALOGIES).optional(),
});

const LLM_ERROR_STATUS: Record<LlmGatewayErrorCode, number> = {
  TIMEOUT: 504,
  RATE_LIMITED: 429,
  UNCONFIGURED: 503,
  UPSTREAM_ERROR: 502,
  INVALID_RESPONSE: 502,
  ABORTED: 502,
};

function errorResponse(code: string, message: string, status: number): Response {
  return Response.json(
    {
      error: {
        code,
        message,
      },
    },
    { status },
  );
}

export const POST: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return errorResponse("INVALID_INPUT", "Request body must be valid JSON.", 400);
  }

  const parsed = alternativeAnalogyBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse(
      "INVALID_INPUT",
      "Request body must include string 'term' and 'domain' fields and at most 5 'previousAnalogies'.",
      400,
    );
  }

  try {
    const conceptKey = buildConceptKey(parsed.data.term, parsed.data.domain);
    const prompt = buildAlternativeLevel1Prompt(conceptKey, parsed.data.previousAnalogies ?? []);
    const gateway = createGeminiGateway();
    const result = await gateway.generateAlternativeLevel1(prompt);

    return Response.json(
      {
        analogy: result.data.level1,
        telemetry: result.metrics,
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    if (error instanceof ConceptValidationError) {
      return errorResponse(error.code, error.message, 400);
    }

    if (error instanceof LlmGatewayError) {
      return errorResponse(error.code, error.message, LLM_ERROR_STATUS[error.code]);
    }

    return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", 500);
  }
};
