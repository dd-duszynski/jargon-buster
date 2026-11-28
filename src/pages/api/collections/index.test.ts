import { beforeEach, describe, expect, it, vi } from "vitest";
import { CollectionsError } from "@/lib/collections";

const { requireAuthenticatedSessionMock, listCollectionsMock, createCollectionMock } = vi.hoisted(() => ({
  requireAuthenticatedSessionMock: vi.fn(),
  listCollectionsMock: vi.fn(),
  createCollectionMock: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  requireAuthenticatedSession: requireAuthenticatedSessionMock,
}));

vi.mock("@/lib/collections", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/collections")>();
  return {
    ...actual,
    listCollections: listCollectionsMock,
    createCollection: createCollectionMock,
  };
});

import { GET, POST } from "./index";

function makeGetContext() {
  return {
    locals: {},
    request: new Request("http://localhost/api/collections"),
    cookies: {},
  } as unknown as Parameters<typeof GET>[0];
}

function makePostContext(body: unknown, rawText?: string) {
  return {
    locals: {},
    request: new Request("http://localhost/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: rawText ?? JSON.stringify(body),
    }),
    cookies: {},
  } as unknown as Parameters<typeof POST>[0];
}

describe("/api/collections", () => {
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

      const response = await GET(makeGetContext());
      expect(response.status).toBe(401);
      expect(listCollectionsMock).not.toHaveBeenCalled();
    });

    it("returns 200 with collections for the authenticated user", async () => {
      const collections = [
        {
          id: "col-1",
          userId: "user-123",
          name: "Backend",
          createdAt: "2026-11-28T12:00:00Z",
          items: [],
        },
      ];
      listCollectionsMock.mockResolvedValue(collections);

      const response = await GET(makeGetContext());
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ collections });
      expect(listCollectionsMock).toHaveBeenCalledWith(mockSupabase, "user-123");
    });

    it("returns 502 when listCollections throws a database error", async () => {
      listCollectionsMock.mockRejectedValue(new CollectionsError("DB failed", "database_error"));

      const response = await GET(makeGetContext());
      expect(response.status).toBe(502);
    });
  });

  describe("POST", () => {
    it("returns the auth guard response when unauthenticated", async () => {
      requireAuthenticatedSessionMock.mockReturnValue({
        ok: false,
        response: Response.json(
          { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
          { status: 401 },
        ),
      });

      const response = await POST(makePostContext({ name: "Backend" }));
      expect(response.status).toBe(401);
      expect(createCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 400 when request body is invalid JSON", async () => {
      const response = await POST(makePostContext(undefined, "{not-json"));
      expect(response.status).toBe(400);
      expect(createCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 400 when name is blank or exceeds 80 characters", async () => {
      const blankResponse = await POST(makePostContext({ name: "   " }));
      expect(blankResponse.status).toBe(400);

      const longResponse = await POST(makePostContext({ name: "a".repeat(81) }));
      expect(longResponse.status).toBe(400);
      expect(createCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 201 with the created collection", async () => {
      const collection = {
        id: "col-1",
        userId: "user-123",
        name: "Backend",
        createdAt: "2026-11-28T12:00:00Z",
        items: [],
      };
      createCollectionMock.mockResolvedValue(collection);

      const response = await POST(makePostContext({ name: "  Backend  " }));
      expect(response.status).toBe(201);
      await expect(response.json()).resolves.toEqual({ collection });
      expect(createCollectionMock).toHaveBeenCalledWith(mockSupabase, "user-123", "Backend");
    });

    it("returns 409 when collection name conflicts", async () => {
      createCollectionMock.mockRejectedValue(new CollectionsError("Duplicate name", "conflict"));

      const response = await POST(makePostContext({ name: "Backend" }));
      expect(response.status).toBe(409);
    });
  });
});
