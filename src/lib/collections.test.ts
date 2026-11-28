import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  addConceptToCollection,
  CollectionsError,
  createCollection,
  deleteCollection,
  listCollections,
  removeConceptFromCollection,
} from "./collections";
import type { Database } from "./database.types";

describe("collections library", () => {
  it("lists collections with their grouped items filtered by user_id", async () => {
    const collectionsOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: "col-1",
          user_id: "user-1",
          name: "Backend",
          created_at: "2026-11-28T10:00:00Z",
        },
        {
          id: "col-2",
          user_id: "user-1",
          name: "Frontend",
          created_at: "2026-11-28T09:00:00Z",
        },
      ],
      error: null,
    });
    const collectionsEq = vi.fn().mockReturnValue({ order: collectionsOrder });
    const collectionsSelect = vi.fn().mockReturnValue({ eq: collectionsEq });

    const itemsOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: "item-1",
          user_id: "user-1",
          collection_id: "col-1",
          concept_id: "concept-1",
          display_term: "Idempotency",
          domain: "Backend",
          added_at: "2026-11-28T10:05:00Z",
        },
      ],
      error: null,
    });
    const itemsEq = vi.fn().mockReturnValue({ order: itemsOrder });
    const itemsSelect = vi.fn().mockReturnValue({ eq: itemsEq });

    const from = vi.fn((table: string) => {
      if (table === "collections") {
        return { select: collectionsSelect };
      }
      return { select: itemsSelect };
    });

    const supabase = { from } as unknown as SupabaseClient<Database>;
    const result = await listCollections(supabase, "user-1");

    expect(collectionsEq).toHaveBeenCalledWith("user_id", "user-1");
    expect(itemsEq).toHaveBeenCalledWith("user_id", "user-1");
    expect(result).toEqual([
      {
        id: "col-1",
        userId: "user-1",
        name: "Backend",
        createdAt: "2026-11-28T10:00:00Z",
        items: [
          {
            id: "item-1",
            userId: "user-1",
            collectionId: "col-1",
            conceptId: "concept-1",
            displayTerm: "Idempotency",
            domain: "Backend",
            addedAt: "2026-11-28T10:05:00Z",
          },
        ],
      },
      {
        id: "col-2",
        userId: "user-1",
        name: "Frontend",
        createdAt: "2026-11-28T09:00:00Z",
        items: [],
      },
    ]);
  });

  it("returns empty array without querying items when user has no collections", async () => {
    const collectionsOrder = vi.fn().mockResolvedValue({ data: [], error: null });
    const collectionsEq = vi.fn().mockReturnValue({ order: collectionsOrder });
    const collectionsSelect = vi.fn().mockReturnValue({ eq: collectionsEq });
    const from = vi.fn().mockReturnValue({ select: collectionsSelect });

    const supabase = { from } as unknown as SupabaseClient<Database>;
    const result = await listCollections(supabase, "user-1");

    expect(result).toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledWith("collections");
  });

  it("creates a collection and maps conflict on duplicate name", async () => {
    const single = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          id: "col-1",
          user_id: "user-1",
          name: "Architecture",
          created_at: "2026-11-28T10:00:00Z",
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: { code: "23505", message: "duplicate key value violates unique constraint" },
      });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const from = vi.fn().mockReturnValue({ insert });
    const supabase = { from } as unknown as SupabaseClient<Database>;

    const created = await createCollection(supabase, "user-1", "  Architecture  ");
    expect(insert).toHaveBeenCalledWith({ user_id: "user-1", name: "Architecture" });
    expect(created).toEqual({
      id: "col-1",
      userId: "user-1",
      name: "Architecture",
      createdAt: "2026-11-28T10:00:00Z",
      items: [],
    });

    await expect(createCollection(supabase, "user-1", "Architecture")).rejects.toMatchObject({
      name: "CollectionsError",
      code: "conflict",
    });
  });

  it("rejects empty or overly long collection names", async () => {
    const supabase = { from: vi.fn() } as unknown as SupabaseClient<Database>;

    await expect(createCollection(supabase, "user-1", "   ")).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(createCollection(supabase, "user-1", "a".repeat(81))).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("deletes a collection scoped by user_id and throws not_found when count is 0", async () => {
    const eqUser = vi
      .fn()
      .mockResolvedValueOnce({ error: null, count: 1 })
      .mockResolvedValueOnce({ error: null, count: 0 });
    const eqId = vi.fn().mockReturnValue({ eq: eqUser });
    const del = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ delete: del });
    const supabase = { from } as unknown as SupabaseClient<Database>;

    await expect(deleteCollection(supabase, "user-1", "col-1")).resolves.toBeUndefined();
    expect(eqId).toHaveBeenCalledWith("id", "col-1");
    expect(eqUser).toHaveBeenCalledWith("user_id", "user-1");

    await expect(deleteCollection(supabase, "user-1", "col-missing")).rejects.toMatchObject({
      name: "CollectionsError",
      code: "not_found",
    });
  });

  it("adds a concept to an owned collection and handles not_found and conflict", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValueOnce({ data: { id: "col-1" }, error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { id: "col-1" }, error: null });
    const colEqUser = vi.fn().mockReturnValue({ maybeSingle });
    const colEqId = vi.fn().mockReturnValue({ eq: colEqUser });
    const colSelect = vi.fn().mockReturnValue({ eq: colEqId });

    const itemSingle = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          id: "item-1",
          user_id: "user-1",
          collection_id: "col-1",
          concept_id: "concept-1",
          display_term: "CAP Theorem",
          domain: "Distributed Systems",
          added_at: "2026-11-28T11:00:00Z",
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: { code: "23505", message: "duplicate key" },
      });
    const itemSelect = vi.fn().mockReturnValue({ single: itemSingle });
    const itemInsert = vi.fn().mockReturnValue({ select: itemSelect });

    const from = vi.fn((table: string) => {
      if (table === "collections") {
        return { select: colSelect };
      }
      return { insert: itemInsert };
    });
    const supabase = { from } as unknown as SupabaseClient<Database>;

    const added = await addConceptToCollection(supabase, {
      userId: "user-1",
      collectionId: "col-1",
      conceptId: "concept-1",
      displayTerm: "CAP Theorem",
      domain: "Distributed Systems",
    });

    expect(added).toEqual({
      id: "item-1",
      userId: "user-1",
      collectionId: "col-1",
      conceptId: "concept-1",
      displayTerm: "CAP Theorem",
      domain: "Distributed Systems",
      addedAt: "2026-11-28T11:00:00Z",
    });

    await expect(
      addConceptToCollection(supabase, {
        userId: "user-1",
        collectionId: "col-other",
        conceptId: "concept-1",
        displayTerm: "CAP Theorem",
        domain: "Distributed Systems",
      }),
    ).rejects.toMatchObject({ code: "not_found" });

    await expect(
      addConceptToCollection(supabase, {
        userId: "user-1",
        collectionId: "col-1",
        conceptId: "concept-1",
        displayTerm: "CAP Theorem",
        domain: "Distributed Systems",
      }),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("removes a concept from a collection scoped by user_id", async () => {
    const eqUser = vi
      .fn()
      .mockResolvedValueOnce({ error: null, count: 1 })
      .mockResolvedValueOnce({ error: null, count: 0 });
    const eqConcept = vi.fn().mockReturnValue({ eq: eqUser });
    const eqCollection = vi.fn().mockReturnValue({ eq: eqConcept });
    const del = vi.fn().mockReturnValue({ eq: eqCollection });
    const from = vi.fn().mockReturnValue({ delete: del });
    const supabase = { from } as unknown as SupabaseClient<Database>;

    await expect(removeConceptFromCollection(supabase, "user-1", "col-1", "concept-1")).resolves.toBeUndefined();
    expect(eqCollection).toHaveBeenCalledWith("collection_id", "col-1");
    expect(eqConcept).toHaveBeenCalledWith("concept_id", "concept-1");
    expect(eqUser).toHaveBeenCalledWith("user_id", "user-1");

    await expect(removeConceptFromCollection(supabase, "user-1", "col-1", "concept-missing")).rejects.toBeInstanceOf(
      CollectionsError,
    );
  });
});
