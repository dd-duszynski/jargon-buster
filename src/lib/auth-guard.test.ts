import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { APIContext } from "astro";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthGuardError, assertResourceOwner, authErrorResponse, requireAuthenticatedSession } from "@/lib/auth-guard";
import type { Database } from "@/lib/database.types";
import { createClient } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => ({
  createClient: vi.fn(),
}));

const mockedCreateClient = vi.mocked(createClient);

function makeContext(user: User | null): Pick<APIContext, "locals" | "request" | "cookies"> {
  return {
    locals: { user } as unknown as APIContext["locals"],
    request: new Request("https://example.com/api/private"),
    cookies: {} as APIContext["cookies"],
  };
}

function makeUser(id = "user-123"): User {
  return { id } as User;
}

describe("requireAuthenticatedSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns ok: true with user and supabase client when authenticated and configured", () => {
    const user = makeUser("user-123");
    const fakeSupabase = {} as SupabaseClient<Database>;
    mockedCreateClient.mockReturnValue(fakeSupabase);

    const result = requireAuthenticatedSession(makeContext(user));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.user).toBe(user);
      expect(result.session.supabase).toBe(fakeSupabase);
    }
    expect(mockedCreateClient).toHaveBeenCalledTimes(1);
  });

  it("returns 401 UNAUTHENTICATED JSON without creating a client when locals.user is null", async () => {
    const result = requireAuthenticatedSession(makeContext(null));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
      await expect(result.response.json()).resolves.toEqual({
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication required.",
        },
      });
    }
    expect(mockedCreateClient).not.toHaveBeenCalled();
  });

  it("returns 401 UNAUTHENTICATED JSON without creating a client when user.id is blank", async () => {
    const result = requireAuthenticatedSession(makeContext(makeUser("   ")));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
      await expect(result.response.json()).resolves.toEqual({
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication required.",
        },
      });
    }
    expect(mockedCreateClient).not.toHaveBeenCalled();
  });

  it("returns 503 UNCONFIGURED JSON when Supabase client is null", async () => {
    mockedCreateClient.mockReturnValue(null);

    const result = requireAuthenticatedSession(makeContext(makeUser("user-123")));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(503);
      await expect(result.response.json()).resolves.toEqual({
        error: {
          code: "UNCONFIGURED",
          message: "Authentication service is not configured.",
        },
      });
    }
    expect(mockedCreateClient).toHaveBeenCalledTimes(1);
  });
});

describe("assertResourceOwner", () => {
  it("passes when authenticatedUserId matches resourceOwnerId", () => {
    expect(() => {
      assertResourceOwner("user-123", "user-123");
    }).not.toThrow();
  });

  it("throws FORBIDDEN (403) on cross-user IDs", () => {
    expect(() => {
      assertResourceOwner("user-123", "user-456");
    }).toThrow(AuthGuardError);

    try {
      assertResourceOwner("user-123", "user-456");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthGuardError);
      expect((error as AuthGuardError).code).toBe("FORBIDDEN");
      expect((error as AuthGuardError).status).toBe(403);
    }
  });

  it("throws FORBIDDEN (403) when either ID is empty or blank", () => {
    for (const [authId, ownerId] of [
      ["", "user-123"],
      ["user-123", ""],
      ["   ", "user-123"],
      ["user-123", "   "],
    ]) {
      expect(() => {
        assertResourceOwner(authId, ownerId);
      }).toThrow(AuthGuardError);
    }
  });
});

describe("authErrorResponse", () => {
  it("emits matching status and JSON body for each AuthGuardError code", async () => {
    const cases: [AuthGuardError["code"], AuthGuardError["status"], string][] = [
      ["UNAUTHENTICATED", 401, "Missing session"],
      ["FORBIDDEN", 403, "Access denied"],
      ["UNCONFIGURED", 503, "Service unavailable"],
    ];

    for (const [code, status, message] of cases) {
      const response = authErrorResponse(new AuthGuardError(code, message));
      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toEqual({
        error: { code, message },
      });
    }
  });
});
