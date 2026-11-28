import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchHistoryError } from "@/lib/search-history";

const { requireAuthenticatedSessionMock, deleteSearchHistoryEntryMock } = vi.hoisted(() => ({
  requireAuthenticatedSessionMock: vi.fn(),
  deleteSearchHistoryEntryMock: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  requireAuthenticatedSession: requireAuthenticatedSessionMock,
}));

vi.mock("@/lib/search-history", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/search-history")>();
  return {
    ...actual,
    deleteSearchHistoryEntry: deleteSearchHistoryEntryMock,
  };
});

import { DELETE } from "./[id]";

function makeContext(id?: string) {
  return {
    locals: {},
    params: id === undefined ? {} : { id },
    request: new Request(`http://localhost/api/history/${id ?? ""}`, { method: "DELETE" }),
    cookies: {},
  } as unknown as Parameters<typeof DELETE>[0];
}

describe("DELETE /api/history/[id]", () => {
  const mockSupabase = {} as never;
  const validUuid = "11111111-1111-4111-8111-111111111111";

  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthenticatedSessionMock.mockReturnValue({
      ok: true,
      session: {
        user: { id: "user-123" },
        supabase: mockSupabase,
      },
    });
  });

  it("returns the auth guard response when unauthenticated", async () => {
    requireAuthenticatedSessionMock.mockReturnValue({
      ok: false,
      response: Response.json(
        { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
        { status: 401 },
      ),
    });

    const response = await DELETE(makeContext(validUuid));
    expect(response.status).toBe(401);
    expect(deleteSearchHistoryEntryMock).not.toHaveBeenCalled();
  });

  it("returns 400 when id param is missing or not a valid UUID", async () => {
    const missingResponse = await DELETE(makeContext(undefined));
    expect(missingResponse.status).toBe(400);

    const invalidResponse = await DELETE(makeContext("not-a-uuid"));
    expect(invalidResponse.status).toBe(400);
    expect(deleteSearchHistoryEntryMock).not.toHaveBeenCalled();
  });

  it("returns 200 { deleted: true } when deletion succeeds", async () => {
    deleteSearchHistoryEntryMock.mockResolvedValue(undefined);

    const response = await DELETE(makeContext(validUuid));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ deleted: true });
    expect(deleteSearchHistoryEntryMock).toHaveBeenCalledWith(mockSupabase, "user-123", validUuid);
  });

  it("returns 404 when the entry is not found", async () => {
    deleteSearchHistoryEntryMock.mockRejectedValue(
      new SearchHistoryError("Search history entry not found.", "not_found"),
    );

    const response = await DELETE(makeContext(validUuid));
    expect(response.status).toBe(404);
  });
});
