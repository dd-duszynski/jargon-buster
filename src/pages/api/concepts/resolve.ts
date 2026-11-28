import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import { ConceptValidationError } from "@/lib/concept-key";
import { buildFeynmanCorePrompt } from "@/lib/feynman-prompt";
import {
  createKnowledgeRegistry,
  KnowledgeRegistryError,
  type KnowledgeRegistryErrorCode,
} from "@/lib/knowledge-registry";
import { createGeminiGateway, LlmGatewayError, type LlmGatewayErrorCode } from "@/lib/llm-gateway";
import { recordSearchHistory } from "@/lib/search-history";
import { createAdminClient } from "@/lib/supabase";

const resolveConceptBodySchema = z.object({
  term: z.string(),
  domain: z.string(),
});

const LLM_ERROR_STATUS: Record<LlmGatewayErrorCode, number> = {
  TIMEOUT: 504,
  RATE_LIMITED: 429,
  UNCONFIGURED: 503,
  UPSTREAM_ERROR: 502,
  INVALID_RESPONSE: 502,
  ABORTED: 502,
};

const REGISTRY_ERROR_STATUS: Record<KnowledgeRegistryErrorCode, number> = {
  UNAUTHENTICATED: 401,
  UNCONFIGURED: 503,
  NOT_FOUND: 404,
  DATABASE_ERROR: 502,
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

  const parsed = resolveConceptBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse("INVALID_INPUT", "Request body must include string 'term' and 'domain' fields.", 400);
  }

  try {
    const registry = createKnowledgeRegistry({
      readerClient: guard.session.supabase,
      adminClient: createAdminClient(),
      llmGateway: createGeminiGateway(),
    });

    const result = await registry.resolveConcept({
      userId: guard.session.user.id,
      term: parsed.data.term,
      domain: parsed.data.domain,
      buildPrompt: buildFeynmanCorePrompt,
    });

    try {
      await recordSearchHistory(guard.session.supabase, {
        userId: guard.session.user.id,
        conceptId: result.entry.id,
        displayTerm: result.entry.displayTerm,
        domain: result.entry.domain,
      });
    } catch {
      // Search history recording is best-effort and must not block concept resolution.
    }

    return Response.json(
      {
        entry: result.entry,
        telemetry: result.telemetry,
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

    if (error instanceof KnowledgeRegistryError) {
      return errorResponse(error.code, error.message, REGISTRY_ERROR_STATUS[error.code]);
    }

    return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", 500);
  }
};
