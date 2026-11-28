import type { APIRoute } from "astro";
import { requireAuthenticatedSession } from "@/lib/auth-guard";
import {
  clearSearchHistory,
  listSearchHistory,
  SearchHistoryError,
  type SearchHistoryErrorCode,
} from "@/lib/search-history";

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

export const GET: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const entries = await listSearchHistory(guard.session.supabase, guard.session.user.id);
    return Response.json({ entries }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof SearchHistoryError) {
      return errorResponse(error.code.toUpperCase(), error.message, HISTORY_ERROR_STATUS[error.code]);
    }

    return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", 500);
  }
};

export const DELETE: APIRoute = async (context) => {
  const guard = requireAuthenticatedSession(context);
  if (!guard.ok) {
    return guard.response;
  }

  try {
    await clearSearchHistory(guard.session.supabase, guard.session.user.id);
    return Response.json({ deleted: true }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof SearchHistoryError) {
      return errorResponse(error.code.toUpperCase(), error.message, HISTORY_ERROR_STATUS[error.code]);
    }

    return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", 500);
  }
};
