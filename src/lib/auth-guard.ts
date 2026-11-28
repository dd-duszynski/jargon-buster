import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { APIContext } from "astro";
import type { Database } from "@/lib/database.types";
import { createClient } from "@/lib/supabase";

export type AuthGuardErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "UNCONFIGURED";

export type AuthGuardErrorStatus = 401 | 403 | 503;

const AUTH_ERROR_STATUS: Record<AuthGuardErrorCode, AuthGuardErrorStatus> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  UNCONFIGURED: 503,
};

/**
 * Structured authorization/authentication error raised by auth-guard helpers.
 */
export class AuthGuardError extends Error {
  readonly code: AuthGuardErrorCode;
  readonly status: AuthGuardErrorStatus;

  constructor(code: AuthGuardErrorCode, message: string) {
    super(message);
    this.name = "AuthGuardError";
    this.code = code;
    this.status = AUTH_ERROR_STATUS[code];
  }
}

export interface AuthenticatedSession {
  user: User;
  supabase: SupabaseClient<Database>;
}

export type SessionGuardResult = { ok: true; session: AuthenticatedSession } | { ok: false; response: Response };

/**
 * Serializes an {@link AuthGuardError} into a JSON {@link Response}.
 */
export function authErrorResponse(error: AuthGuardError): Response {
  return Response.json(
    {
      error: {
        code: error.code,
        message: error.message,
      },
    },
    { status: error.status },
  );
}

/**
 * Verifies that the request has an active authenticated user and a configured
 * Supabase client, returning either the typed session or an error response.
 */
export function requireAuthenticatedSession(
  context: Pick<APIContext, "locals" | "request" | "cookies">,
): SessionGuardResult {
  const user = context.locals.user;
  if (!user || user.id.trim().length === 0) {
    return {
      ok: false,
      response: authErrorResponse(new AuthGuardError("UNAUTHENTICATED", "Authentication required.")),
    };
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return {
      ok: false,
      response: authErrorResponse(new AuthGuardError("UNCONFIGURED", "Authentication service is not configured.")),
    };
  }

  return {
    ok: true,
    session: { user, supabase },
  };
}

/**
 * Asserts that the authenticated user owns the target resource.
 * Throws {@link AuthGuardError} with `FORBIDDEN` (403) on mismatch or blank IDs.
 */
export function assertResourceOwner(authenticatedUserId: string, resourceOwnerId: string): void {
  if (
    authenticatedUserId.trim().length === 0 ||
    resourceOwnerId.trim().length === 0 ||
    authenticatedUserId !== resourceOwnerId
  ) {
    throw new AuthGuardError("FORBIDDEN", "You do not have permission to access this resource.");
  }
}
