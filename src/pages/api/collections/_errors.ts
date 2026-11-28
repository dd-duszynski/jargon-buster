import { CollectionsError, type CollectionsErrorCode } from "@/lib/collections";

export const COLLECTIONS_ERROR_STATUS: Record<CollectionsErrorCode, number> = {
  invalid_input: 400,
  not_found: 404,
  conflict: 409,
  database_error: 502,
};

export function errorResponse(code: string, message: string, status: number): Response {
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

export function handleCollectionsError(error: unknown): Response {
  if (error instanceof CollectionsError) {
    return errorResponse(error.code.toUpperCase(), error.message, COLLECTIONS_ERROR_STATUS[error.code]);
  }

  return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", 500);
}
