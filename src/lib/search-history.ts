import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, SearchHistoryRow } from "./database.types";

export interface SearchHistoryEntry {
  id: string;
  userId: string;
  conceptId: string;
  displayTerm: string;
  domain: string;
  searchedAt: string;
}

export interface RecordSearchHistoryInput {
  userId: string;
  conceptId: string;
  displayTerm: string;
  domain: string;
}

export type SearchHistoryErrorCode = "invalid_input" | "database_error" | "not_found";

export class SearchHistoryError extends Error {
  readonly code: SearchHistoryErrorCode;

  constructor(message: string, code: SearchHistoryErrorCode = "database_error", options?: ErrorOptions) {
    super(message, options);
    this.name = "SearchHistoryError";
    this.code = code;
  }
}

const DEFAULT_HISTORY_LIMIT = 50;
const MAX_HISTORY_LIMIT = 200;

function mapRowToEntry(row: SearchHistoryRow): SearchHistoryEntry {
  return {
    id: row.id,
    userId: row.user_id,
    conceptId: row.concept_id,
    displayTerm: row.display_term,
    domain: row.domain,
    searchedAt: row.searched_at,
  };
}

function assertNonEmpty(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new SearchHistoryError(`${fieldName} is required.`, "invalid_input");
  }
  return trimmed;
}

/**
 * Lists search history entries for the given user, ordered newest-first.
 */
export async function listSearchHistory(
  supabase: SupabaseClient<Database>,
  userId: string,
  limit = DEFAULT_HISTORY_LIMIT,
): Promise<SearchHistoryEntry[]> {
  const validUserId = assertNonEmpty(userId, "userId");
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_HISTORY_LIMIT) {
    throw new SearchHistoryError(`limit must be an integer between 1 and ${MAX_HISTORY_LIMIT}.`, "invalid_input");
  }

  const { data, error } = await supabase
    .from("search_history")
    .select("*")
    .eq("user_id", validUserId)
    .order("searched_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new SearchHistoryError(`Failed to list search history: ${error.message}`, "database_error", { cause: error });
  }

  return data.map(mapRowToEntry);
}

/**
 * Records a new search history entry for the given user.
 */
export async function recordSearchHistory(
  supabase: SupabaseClient<Database>,
  input: RecordSearchHistoryInput,
): Promise<SearchHistoryEntry> {
  const userId = assertNonEmpty(input.userId, "userId");
  const conceptId = assertNonEmpty(input.conceptId, "conceptId");
  const displayTerm = assertNonEmpty(input.displayTerm, "displayTerm");
  const domain = assertNonEmpty(input.domain, "domain");

  const { data, error } = await supabase
    .from("search_history")
    .insert({
      user_id: userId,
      concept_id: conceptId,
      display_term: displayTerm,
      domain,
    })
    .select()
    .single();

  if (error) {
    throw new SearchHistoryError(`Failed to record search history: ${error.message}`, "database_error", {
      cause: error,
    });
  }

  return mapRowToEntry(data);
}

/**
 * Deletes a single search history entry owned by the given user.
 */
export async function deleteSearchHistoryEntry(
  supabase: SupabaseClient<Database>,
  userId: string,
  entryId: string,
): Promise<void> {
  const validUserId = assertNonEmpty(userId, "userId");
  const validEntryId = assertNonEmpty(entryId, "entryId");

  const { error, count } = await supabase
    .from("search_history")
    .delete({ count: "exact" })
    .eq("id", validEntryId)
    .eq("user_id", validUserId);

  if (error) {
    throw new SearchHistoryError(`Failed to delete search history entry: ${error.message}`, "database_error", {
      cause: error,
    });
  }

  if (count === 0) {
    throw new SearchHistoryError("Search history entry not found.", "not_found");
  }
}

/**
 * Deletes all search history entries owned by the given user.
 */
export async function clearSearchHistory(supabase: SupabaseClient<Database>, userId: string): Promise<void> {
  const validUserId = assertNonEmpty(userId, "userId");

  const { error } = await supabase.from("search_history").delete().eq("user_id", validUserId);

  if (error) {
    throw new SearchHistoryError(`Failed to clear search history: ${error.message}`, "database_error", {
      cause: error,
    });
  }
}
