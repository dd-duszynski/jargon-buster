import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import {
  SearchHistoryError,
  clearSearchHistory,
  deleteSearchHistoryEntry,
  listSearchHistory,
  recordSearchHistory,
} from "./search-history";

const SAMPLE_ROW = {
  id: "entry-1",
  user_id: "user-1",
  concept_id: "concept-1",
  display_term: "Idempotency",
  domain: "software-engineering",
  searched_at: "2026-11-28T12:00:00.000Z",
};

describe("search-history", () => {
  describe("listSearchHistory", () => {
    it("queries search_history filtered by user_id, ordered newest-first, and maps rows", async () => {
      const limitMock = vi.fn().mockResolvedValue({ data: [SAMPLE_ROW], error: null });
      const orderMock = vi.fn().mockReturnValue({ limit: limitMock });
      const eqMock = vi.fn().mockReturnValue({ order: orderMock });
      const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
      const fromMock = vi.fn().mockReturnValue({ select: selectMock });
      const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

      const entries = await listSearchHistory(supabase, "user-1", 25);

      expect(fromMock).toHaveBeenCalledWith("search_history");
      expect(selectMock).toHaveBeenCalledWith("*");
      expect(eqMock).toHaveBeenCalledWith("user_id", "user-1");
      expect(orderMock).toHaveBeenCalledWith("searched_at", { ascending: false });
      expect(limitMock).toHaveBeenCalledWith(25);
      expect(entries).toEqual([
        {
          id: "entry-1",
          userId: "user-1",
          conceptId: "concept-1",
          displayTerm: "Idempotency",
          domain: "software-engineering",
          searchedAt: "2026-11-28T12:00:00.000Z",
        },
      ]);
    });

    it("rejects empty userId or out-of-range limit", async () => {
      const supabase = {} as SupabaseClient<Database>;

      await expect(listSearchHistory(supabase, "   ")).rejects.toMatchObject({
        name: "SearchHistoryError",
        code: "invalid_input",
      });
      await expect(listSearchHistory(supabase, "user-1", 0)).rejects.toMatchObject({
        name: "SearchHistoryError",
        code: "invalid_input",
      });
      await expect(listSearchHistory(supabase, "user-1", 201)).rejects.toMatchObject({
        name: "SearchHistoryError",
        code: "invalid_input",
      });
    });

    it("throws SearchHistoryError with database_error on query failure", async () => {
      const limitMock = vi.fn().mockResolvedValue({ data: null, error: { message: "db failure" } });
      const orderMock = vi.fn().mockReturnValue({ limit: limitMock });
      const eqMock = vi.fn().mockReturnValue({ order: orderMock });
      const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
      const fromMock = vi.fn().mockReturnValue({ select: selectMock });
      const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

      await expect(listSearchHistory(supabase, "user-1")).rejects.toBeInstanceOf(SearchHistoryError);
    });
  });

  describe("recordSearchHistory", () => {
    it("inserts a row for the user and returns the mapped entry", async () => {
      const singleMock = vi.fn().mockResolvedValue({ data: SAMPLE_ROW, error: null });
      const selectMock = vi.fn().mockReturnValue({ single: singleMock });
      const insertMock = vi.fn().mockReturnValue({ select: selectMock });
      const fromMock = vi.fn().mockReturnValue({ insert: insertMock });
      const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

      const entry = await recordSearchHistory(supabase, {
        userId: "user-1",
        conceptId: "concept-1",
        displayTerm: "Idempotency",
        domain: "software-engineering",
      });

      expect(fromMock).toHaveBeenCalledWith("search_history");
      expect(insertMock).toHaveBeenCalledWith({
        user_id: "user-1",
        concept_id: "concept-1",
        display_term: "Idempotency",
        domain: "software-engineering",
      });
      expect(entry.id).toBe("entry-1");
    });

    it("rejects empty required fields", async () => {
      const supabase = {} as SupabaseClient<Database>;

      await expect(
        recordSearchHistory(supabase, {
          userId: "user-1",
          conceptId: "",
          displayTerm: "Idempotency",
          domain: "software-engineering",
        }),
      ).rejects.toMatchObject({
        code: "invalid_input",
      });
    });
  });

  describe("deleteSearchHistoryEntry", () => {
    it("deletes an entry filtered by id and user_id", async () => {
      const eqUserMock = vi.fn().mockResolvedValue({ error: null, count: 1 });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqUserMock });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqIdMock });
      const fromMock = vi.fn().mockReturnValue({ delete: deleteMock });
      const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

      await expect(deleteSearchHistoryEntry(supabase, "user-1", "entry-1")).resolves.toBeUndefined();

      expect(fromMock).toHaveBeenCalledWith("search_history");
      expect(deleteMock).toHaveBeenCalledWith({ count: "exact" });
      expect(eqIdMock).toHaveBeenCalledWith("id", "entry-1");
      expect(eqUserMock).toHaveBeenCalledWith("user_id", "user-1");
    });

    it("throws not_found when count is 0", async () => {
      const eqUserMock = vi.fn().mockResolvedValue({ error: null, count: 0 });
      const eqIdMock = vi.fn().mockReturnValue({ eq: eqUserMock });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqIdMock });
      const fromMock = vi.fn().mockReturnValue({ delete: deleteMock });
      const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

      await expect(deleteSearchHistoryEntry(supabase, "user-1", "missing-id")).rejects.toMatchObject({
        name: "SearchHistoryError",
        code: "not_found",
      });
    });
  });

  describe("clearSearchHistory", () => {
    it("deletes all entries for the given user_id", async () => {
      const eqMock = vi.fn().mockResolvedValue({ error: null });
      const deleteMock = vi.fn().mockReturnValue({ eq: eqMock });
      const fromMock = vi.fn().mockReturnValue({ delete: deleteMock });
      const supabase = { from: fromMock } as unknown as SupabaseClient<Database>;

      await expect(clearSearchHistory(supabase, "user-1")).resolves.toBeUndefined();

      expect(fromMock).toHaveBeenCalledWith("search_history");
      expect(eqMock).toHaveBeenCalledWith("user_id", "user-1");
    });
  });
});
