import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import { createCollection, listCollections } from "@/lib/collections";
import { errorResponse, handleCollectionsError } from "./_errors";

const createCollectionBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Collection name is required.")
    .max(80, "Collection name must be at most 80 characters."),
});

export const GET: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const collections = await listCollections(guard.session.supabase, guard.session.user.id);
    return Response.json({ collections }, { status: 200 });
  } catch (error: unknown) {
    return handleCollectionsError(error);
  }
};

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

  const parsed = createCollectionBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid collection payload.";
    return errorResponse("INVALID_INPUT", message, 400);
  }

  try {
    const collection = await createCollection(guard.session.supabase, guard.session.user.id, parsed.data.name);
    return Response.json({ collection }, { status: 201 });
  } catch (error: unknown) {
    return handleCollectionsError(error);
  }
};
