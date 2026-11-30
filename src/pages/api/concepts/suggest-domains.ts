import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import { suggestDomainsForTerm } from "@/lib/domain-suggester";
import { PREDEFINED_DOMAINS } from "@/lib/feynman-prompt";

const suggestDomainsBodySchema = z.object({
  term: z.string().trim().min(1).max(80),
});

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

  const parsed = suggestDomainsBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse(
      "INVALID_INPUT",
      "Request body must include a non-empty 'term' string up to 80 characters.",
      400,
    );
  }

  try {
    const domains = await suggestDomainsForTerm(parsed.data.term);
    return Response.json({ domains, source: "llm" }, { status: 200 });
  } catch {
    const fallbackDomains = PREDEFINED_DOMAINS.slice(0, 4).map((domain) => domain.label);
    return Response.json({ domains: fallbackDomains, source: "fallback" }, { status: 200 });
  }
};
