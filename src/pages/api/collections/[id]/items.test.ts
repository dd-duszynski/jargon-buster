import { beforeEach, describe, expect, it, vi } from "vitest";
import { CollectionsError } from "@/lib/collections";

const { requireAuthenticatedSessionMock, addConceptToCollectionMock, removeConceptFromCollectionMock } = vi.hoisted(
  () => ({
    requireAuthenticatedSessionMock: vi.fn(),
    addConceptToCollectionMock: vi.fn(),
    removeConceptFromCollectionMock: vi.fn(),
  }),
);

vi.mock("@/lib/auth-guard", () => ({
  requireAuthenticatedSession: requireAuthenticatedSessionMock,
}));

vi.mock("@/lib/collections", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/collections")>();
  return {
    ...actual,
    addConceptToCollection: addConceptToCollectionMock,
    removeConceptFromCollection: removeConceptFromCollectionMock,
  };
});

import { DELETE, POST } from "./items";

const VALID_COLLECTION_ID = "11111111-1111-4111-8111-111111111111";
const VALID_CONCEPT_ID = "22222222-2222-4222-8222-222222222222";

function makePostContext(id: string | undefined, body: unknown, rawText?: string) {
  return {
    locals: {},
    params: { id },
    request: new Request(`http://localhost/api/collections/${id ?? ""}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: rawText ?? JSON.stringify(body),
    }),
    cookies: {},
  } as unknown as Parameters<typeof POST>[0];
}

function makeDeleteContext(id: string | undefined, conceptId?: string) {
  const query = conceptId !== undefined ? `?conceptId=${encodeURIComponent(conceptId)}` : "";
  return {
    locals: {},
    params: { id },
    request: new Request(`http://localhost/api/collections/${id ?? ""}/items${query}`, {
      method: "DELETE",
    }),
    cookies: {},
  } as unknown as Parameters<typeof DELETE>[0];
}

describe("/api/collections/[id]/items", () => {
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

  describe("POST", () => {
    it("returns the auth guard response when unauthenticated", async () => {
      requireAuthenticatedSessionMock.mockReturnValue({
        ok: false,
        response: Response.json(
          { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
          { status: 401 },
        ),
      });

      const response = await POST(
        makePostContext(VALID_COLLECTION_ID, {
          conceptId: VALID_CONCEPT_ID,
          displayTerm: "Idempotency",
          domain: "Backend",
        }),
      );
      expect(response.status).toBe(401);
      expect(addConceptToCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 400 when collection id is not a valid UUID", async () => {
      const response = await POST(
        makePostContext("bad-id", {
          conceptId: VALID_CONCEPT_ID,
          displayTerm: "Idempotency",
          domain: "Backend",
        }),
      );
      expect(response.status).toBe(400);
      expect(addConceptToCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 400 when body is invalid", async () => {
      const response = await POST(
        makePostContext(VALID_COLLECTION_ID, {
          conceptId: "not-a-uuid",
          displayTerm: "Idempotency",
          domain: "Backend",
        }),
      );
      expect(response.status).toBe(400);
      expect(addConceptToCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 201 with the added item", async () => {
      const item = {
        id: "item-1",
        userId: "user-123",
        collectionId: VALID_COLLECTION_ID,
        conceptId: VALID_CONCEPT_ID,
        displayTerm: "Idempotency",
        domain: "Backend",
        addedAt: "2026-11-28T12:00:00Z",
      };
      addConceptToCollectionMock.mockResolvedValue(item);

      const response = await POST(
        makePostContext(VALID_COLLECTION_ID, {
          conceptId: VALID_CONCEPT_ID,
          displayTerm: "  Idempotency ",
          domain: " Backend ",
        }),
      );
      expect(response.status).toBe(201);
      await expect(response.json()).resolves.toEqual({ item });
      expect(addConceptToCollectionMock).toHaveBeenCalledWith(mockSupabase, {
        userId: "user-123",
        collectionId: VALID_COLLECTION_ID,
        conceptId: VALID_CONCEPT_ID,
        displayTerm: "Idempotency",
        domain: "Backend",
      });
    });

    it("returns 404 when collection is not found", async () => {
      addConceptToCollectionMock.mockRejectedValue(new CollectionsError("Not found", "not_found"));

      const response = await POST(
        makePostContext(VALID_COLLECTION_ID, {
          conceptId: VALID_CONCEPT_ID,
          displayTerm: "Idempotency",
          domain: "Backend",
        }),
      );
      expect(response.status).toBe(404);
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

      const response = await DELETE(makeDeleteContext(VALID_COLLECTION_ID, VALID_CONCEPT_ID));
      expect(response.status).toBe(401);
      expect(removeConceptFromCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 400 when collection id or conceptId is invalid", async () => {
      const badCollection = await DELETE(makeDeleteContext("bad-id", VALID_CONCEPT_ID));
      expect(badCollection.status).toBe(400);

      const missingConcept = await DELETE(makeDeleteContext(VALID_COLLECTION_ID));
      expect(missingConcept.status).toBe(400);

      const badConcept = await DELETE(makeDeleteContext(VALID_COLLECTION_ID, "not-a-uuid"));
      expect(badConcept.status).toBe(400);

      expect(removeConceptFromCollectionMock).not.toHaveBeenCalled();
    });

    it("returns 200 when item is removed", async () => {
      removeConceptFromCollectionMock.mockResolvedValue(undefined);

      const response = await DELETE(makeDeleteContext(VALID_COLLECTION_ID, VALID_CONCEPT_ID));
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ deleted: true });
      expect(removeConceptFromCollectionMock).toHaveBeenCalledWith(
        mockSupabase,
        "user-123",
        VALID_COLLECTION_ID,
        VALID_CONCEPT_ID,
      );
    });

    it("returns 404 when item is not found", async () => {
      removeConceptFromCollectionMock.mockRejectedValue(new CollectionsError("Not found", "not_found"));

      const response = await DELETE(makeDeleteContext(VALID_COLLECTION_ID, VALID_CONCEPT_ID));
      expect(response.status).toBe(404);
    });
  });
});
