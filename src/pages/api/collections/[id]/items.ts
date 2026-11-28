import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import { addConceptToCollection, removeConceptFromCollection } from "@/lib/collections";
import { errorResponse, handleCollectionsError } from "../_errors";

const uuidSchema = z.uuid();

const addItemBodySchema = z.object({
  conceptId: z.uuid(),
  displayTerm: z
    .string()
    .trim()
    .min(1, "displayTerm is required.")
    .max(80, "displayTerm must be at most 80 characters."),
  domain: z.string().trim().min(1, "domain is required.").max(64, "domain must be at most 64 characters."),
});

export const POST: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  const parsedCollectionId = uuidSchema.safeParse(context.params.id);
  if (!parsedCollectionId.success) {
    return errorResponse("INVALID_INPUT", "Collection id must be a valid UUID.", 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return errorResponse("INVALID_INPUT", "Request body must be valid JSON.", 400);
  }

  const parsedBody = addItemBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    const message = parsedBody.error.issues[0]?.message ?? "Invalid collection item payload.";
    return errorResponse("INVALID_INPUT", message, 400);
  }

  try {
    const item = await addConceptToCollection(guard.session.supabase, {
      userId: guard.session.user.id,
      collectionId: parsedCollectionId.data,
      conceptId: parsedBody.data.conceptId,
      displayTerm: parsedBody.data.displayTerm,
      domain: parsedBody.data.domain,
    });
    return Response.json({ item }, { status: 201 });
  } catch (error: unknown) {
    return handleCollectionsError(error);
  }
};

export const DELETE: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  const parsedCollectionId = uuidSchema.safeParse(context.params.id);
  if (!parsedCollectionId.success) {
    return errorResponse("INVALID_INPUT", "Collection id must be a valid UUID.", 400);
  }

  const url = new URL(context.request.url);
  const parsedConceptId = uuidSchema.safeParse(url.searchParams.get("conceptId"));
  if (!parsedConceptId.success) {
    return errorResponse("INVALID_INPUT", "conceptId query parameter must be a valid UUID.", 400);
  }

  try {
    await removeConceptFromCollection(
      guard.session.supabase,
      guard.session.user.id,
      parsedCollectionId.data,
      parsedConceptId.data,
    );
    return Response.json({ deleted: true }, { status: 200 });
  } catch (error: unknown) {
    return handleCollectionsError(error);
  }
};
