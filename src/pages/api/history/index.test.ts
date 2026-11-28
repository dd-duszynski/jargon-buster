import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchHistoryError } from "@/lib/search-history";

const { requireAuthenticatedSessionMock, listSearchHistoryMock, clearSearchHistoryMock } = vi.hoisted(() => ({
  requireAuthenticatedSessionMock: vi.fn(),
  listSearchHistoryMock: vi.fn(),
  clearSearchHistoryMock: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  requireAuthenticatedSession: requireAuthenticatedSessionMock,
}));

vi.mock("@/lib/search-history", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/search-history")>();
  return {
    ...actual,
    listSearchHistory: listSearchHistoryMock,
    clearSearchHistory: clearSearchHistoryMock,
  };
});

import { DELETE, GET } from "./index";

function makeContext() {
  return {
    locals: {},
    request: new Request("http://localhost/api/history"),
    cookies: {},
  } as unknown as Parameters<typeof GET>[0];
}

describe("/api/history", () => {
  const mockSupabase = {} as never;
  const mockSession = {
    ok: true as const,
    session: {
      user: { id: "user-123" },
      supabase: mockSupabase,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthenticatedSessionMock.mockReturnValue(mockSession);
  });

  describe("GET", () => {
    it("returns the auth guard response when unauthenticated", async () => {
      requireAuthenticatedSessionMock.mockReturnValue({
        ok: false,
        response: Response.json(
          { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
          { status: 401 },
        ),
      });

      const response = await GET(makeContext());
      expect(response.status).toBe(401);
      expect(listSearchHistoryMock).not.toHaveBeenCalled();
    });

    it("returns 200 with entries for the authenticated user", async () => {
      const entries = [
        {
          id: "entry-1",
          userId: "user-123",
          conceptId: "concept-1",
          displayTerm: "Idempotency",
          domain: "Backend",
          searchedAt: "2026-11-28T12:00:00Z",
        },
      ];
      listSearchHistoryMock.mockResolvedValue(entries);

      const response = await GET(makeContext());
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ entries });
      expect(listSearchHistoryMock).toHaveBeenCalledWith(mockSupabase, "user-123");
    });

    it("returns 502 when listSearchHistory throws a database error", async () => {
      listSearchHistoryMock.mockRejectedValue(new SearchHistoryError("DB failed", "database_error"));

      const response = await GET(makeContext());
      expect(response.status).toBe(502);
    });
  });

  describe("DELETE", () => {
    it("returns the auth guard response when unauthenticated", async () => {
      requireAuthenticatedSessionMock.mockReturnValue({
        ok: false,
        response: Response.json(
          { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
          { status: 401 },
        ),
      });

      const response = await DELETE(makeContext());
      expect(response.status).toBe(401);
      expect(clearSearchHistoryMock).not.toHaveBeenCalled();
    });

    it("returns 200 { deleted: true } when clearing succeeds", async () => {
      clearSearchHistoryMock.mockResolvedValue(undefined);

      const response = await DELETE(makeContext());
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ deleted: true });
      expect(clearSearchHistoryMock).toHaveBeenCalledWith(mockSupabase, "user-123");
    });

    it("returns 502 when clearSearchHistory throws a database error", async () => {
      clearSearchHistoryMock.mockRejectedValue(new SearchHistoryError("DB failed", "database_error"));

      const response = await DELETE(makeContext());
      expect(response.status).toBe(502);
    });
  });
});
