import { beforeEach, describe, expect, it, vi } from "vitest";
import { CollectionsError } from "@/lib/collections";

const { requireAuthenticatedSessionMock, deleteCollectionMock } = vi.hoisted(() => ({
  requireAuthenticatedSessionMock: vi.fn(),
  deleteCollectionMock: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  requireAuthenticatedSession: requireAuthenticatedSessionMock,
}));

vi.mock("@/lib/collections", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/collections")>();
  return {
    ...actual,
    deleteCollection: deleteCollectionMock,
  };
});

import { DELETE } from "./[id]";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

function makeContext(id: string | undefined) {
  return {
    locals: {},
    params: { id },
    request: new Request(`http://localhost/api/collections/${id ?? ""}`, { method: "DELETE" }),
    cookies: {},
  } as unknown as Parameters<typeof DELETE>[0];
}

describe("/api/collections/[id]", () => {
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

  it("returns the auth guard response when unauthenticated", async () => {
    requireAuthenticatedSessionMock.mockReturnValue({
      ok: false,
      response: Response.json(
        { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
        { status: 401 },
      ),
    });

    const response = await DELETE(makeContext(VALID_ID));
    expect(response.status).toBe(401);
    expect(deleteCollectionMock).not.toHaveBeenCalled();
  });

  it("returns 400 when id is not a valid UUID", async () => {
    const response = await DELETE(makeContext("not-a-uuid"));
    expect(response.status).toBe(400);
    expect(deleteCollectionMock).not.toHaveBeenCalled();
  });

  it("returns 200 when collection is deleted", async () => {
    deleteCollectionMock.mockResolvedValue(undefined);

    const response = await DELETE(makeContext(VALID_ID));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ deleted: true });
    expect(deleteCollectionMock).toHaveBeenCalledWith(mockSupabase, "user-123", VALID_ID);
  });

  it("returns 404 when collection is not found", async () => {
    deleteCollectionMock.mockRejectedValue(new CollectionsError("Not found", "not_found"));

    const response = await DELETE(makeContext(VALID_ID));
    expect(response.status).toBe(404);
  });
});
