import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import { deleteSearchHistoryEntry, SearchHistoryError, type SearchHistoryErrorCode } from "@/lib/search-history";

const entryIdSchema = z.uuid();

const HISTORY_ERROR_STATUS: Record<SearchHistoryErrorCode, number> = {
  invalid_input: 400,
  not_found: 404,
  database_error: 502,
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

export const DELETE: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  const parsedId = entryIdSchema.safeParse(context.params.id);
  if (!parsedId.success) {
    return errorResponse("INVALID_INPUT", "History entry id must be a valid UUID.", 400);
  }

  try {
    await deleteSearchHistoryEntry(guard.session.supabase, guard.session.user.id, parsedId.data);
    return Response.json({ deleted: true }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof SearchHistoryError) {
      return errorResponse(error.code.toUpperCase(), error.message, HISTORY_ERROR_STATUS[error.code]);
    }

    return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", 500);
  }
};
