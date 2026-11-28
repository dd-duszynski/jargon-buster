import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import { deleteCollection } from "@/lib/collections";
import { errorResponse, handleCollectionsError } from "./_errors";

const collectionIdSchema = z.uuid();

export const DELETE: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  const parsedId = collectionIdSchema.safeParse(context.params.id);
  if (!parsedId.success) {
    return errorResponse("INVALID_INPUT", "Collection id must be a valid UUID.", 400);
  }

  try {
    await deleteCollection(guard.session.supabase, guard.session.user.id, parsedId.data);
    return Response.json({ deleted: true }, { status: 200 });
  } catch (error: unknown) {
    return handleCollectionsError(error);
  }
};
