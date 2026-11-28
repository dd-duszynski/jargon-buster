import type { SupabaseClient } from "@supabase/supabase-js";
import type { CollectionItemRow, CollectionRow, Database } from "./database.types";

export interface CollectionItemEntry {
  id: string;
  userId: string;
  collectionId: string;
  conceptId: string;
  displayTerm: string;
  domain: string;
  addedAt: string;
}

export interface CollectionEntry {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  items: CollectionItemEntry[];
}

export interface AddConceptToCollectionInput {
  userId: string;
  collectionId: string;
  conceptId: string;
  displayTerm: string;
  domain: string;
}

export type CollectionsErrorCode = "invalid_input" | "database_error" | "not_found" | "conflict";

export class CollectionsError extends Error {
  readonly code: CollectionsErrorCode;

  constructor(message: string, code: CollectionsErrorCode = "database_error", options?: ErrorOptions) {
    super(message, options);
    this.name = "CollectionsError";
    this.code = code;
  }
}

const MAX_COLLECTION_NAME_LENGTH = 80;

function assertNonEmpty(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new CollectionsError(`${fieldName} is required.`, "invalid_input");
  }
  return trimmed;
}

function mapItemRowToEntry(row: CollectionItemRow): CollectionItemEntry {
  return {
    id: row.id,
    userId: row.user_id,
    collectionId: row.collection_id,
    conceptId: row.concept_id,
    displayTerm: row.display_term,
    domain: row.domain,
    addedAt: row.added_at,
  };
}

function mapCollectionRowToEntry(row: CollectionRow, items: CollectionItemEntry[] = []): CollectionEntry {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    createdAt: row.created_at,
    items,
  };
}

function isUniqueViolation(error: { code?: string }): boolean {
  return error.code === "23505";
}

/**
 * Lists all thematic collections owned by the given user, including their items.
 */
export async function listCollections(supabase: SupabaseClient<Database>, userId: string): Promise<CollectionEntry[]> {
  const validUserId = assertNonEmpty(userId, "userId");

  const { data: collections, error: collectionsError } = await supabase
    .from("collections")
    .select("*")
    .eq("user_id", validUserId)
    .order("created_at", { ascending: false });

  if (collectionsError) {
    throw new CollectionsError(`Failed to list collections: ${collectionsError.message}`, "database_error", {
      cause: collectionsError,
    });
  }

  if (collections.length === 0) {
    return [];
  }

  const { data: items, error: itemsError } = await supabase
    .from("collection_items")
    .select("*")
    .eq("user_id", validUserId)
    .order("added_at", { ascending: false });

  if (itemsError) {
    throw new CollectionsError(`Failed to list collection items: ${itemsError.message}`, "database_error", {
      cause: itemsError,
    });
  }

  const itemsByCollectionId = new Map<string, CollectionItemEntry[]>();
  for (const row of items) {
    const entry = mapItemRowToEntry(row);
    const list = itemsByCollectionId.get(entry.collectionId);
    if (list) {
      list.push(entry);
    } else {
      itemsByCollectionId.set(entry.collectionId, [entry]);
    }
  }

  return collections.map((row) => mapCollectionRowToEntry(row, itemsByCollectionId.get(row.id) ?? []));
}

/**
 * Creates a new thematic collection owned by the given user.
 */
export async function createCollection(
  supabase: SupabaseClient<Database>,
  userId: string,
  name: string,
): Promise<CollectionEntry> {
  const validUserId = assertNonEmpty(userId, "userId");
  const validName = assertNonEmpty(name, "name");

  if (validName.length > MAX_COLLECTION_NAME_LENGTH) {
    throw new CollectionsError(`name must be at most ${MAX_COLLECTION_NAME_LENGTH} characters.`, "invalid_input");
  }

  const { data, error } = await supabase
    .from("collections")
    .insert({
      user_id: validUserId,
      name: validName,
    })
    .select()
    .single();

  if (error) {
    if (isUniqueViolation(error)) {
      throw new CollectionsError("A collection with this name already exists.", "conflict", { cause: error });
    }
    throw new CollectionsError(`Failed to create collection: ${error.message}`, "database_error", { cause: error });
  }

  return mapCollectionRowToEntry(data, []);
}

/**
 * Deletes a thematic collection owned by the given user.
 */
export async function deleteCollection(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string,
): Promise<void> {
  const validUserId = assertNonEmpty(userId, "userId");
  const validCollectionId = assertNonEmpty(collectionId, "collectionId");

  const { error, count } = await supabase
    .from("collections")
    .delete({ count: "exact" })
    .eq("id", validCollectionId)
    .eq("user_id", validUserId);

  if (error) {
    throw new CollectionsError(`Failed to delete collection: ${error.message}`, "database_error", { cause: error });
  }

  if (count === 0) {
    throw new CollectionsError("Collection not found.", "not_found");
  }
}

/**
 * Adds a concept to a thematic collection owned by the given user.
 */
export async function addConceptToCollection(
  supabase: SupabaseClient<Database>,
  input: AddConceptToCollectionInput,
): Promise<CollectionItemEntry> {
  const userId = assertNonEmpty(input.userId, "userId");
  const collectionId = assertNonEmpty(input.collectionId, "collectionId");
  const conceptId = assertNonEmpty(input.conceptId, "conceptId");
  const displayTerm = assertNonEmpty(input.displayTerm, "displayTerm");
  const domain = assertNonEmpty(input.domain, "domain");

  const { data: collection, error: collectionError } = await supabase
    .from("collections")
    .select("id")
    .eq("id", collectionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (collectionError) {
    throw new CollectionsError(`Failed to verify collection: ${collectionError.message}`, "database_error", {
      cause: collectionError,
    });
  }

  if (!collection) {
    throw new CollectionsError("Collection not found.", "not_found");
  }

  const { data, error } = await supabase
    .from("collection_items")
    .insert({
      user_id: userId,
      collection_id: collectionId,
      concept_id: conceptId,
      display_term: displayTerm,
      domain,
    })
    .select()
    .single();

  if (error) {
    if (isUniqueViolation(error)) {
      throw new CollectionsError("Concept is already in this collection.", "conflict", { cause: error });
    }
    throw new CollectionsError(`Failed to add concept to collection: ${error.message}`, "database_error", {
      cause: error,
    });
  }

  return mapItemRowToEntry(data);
}

/**
 * Removes a concept from a thematic collection owned by the given user.
 */
export async function removeConceptFromCollection(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string,
  conceptId: string,
): Promise<void> {
  const validUserId = assertNonEmpty(userId, "userId");
  const validCollectionId = assertNonEmpty(collectionId, "collectionId");
  const validConceptId = assertNonEmpty(conceptId, "conceptId");

  const { error, count } = await supabase
    .from("collection_items")
    .delete({ count: "exact" })
    .eq("collection_id", validCollectionId)
    .eq("concept_id", validConceptId)
    .eq("user_id", validUserId);

  if (error) {
    throw new CollectionsError(`Failed to remove concept from collection: ${error.message}`, "database_error", {
      cause: error,
    });
  }

  if (count === 0) {
    throw new CollectionsError("Collection item not found.", "not_found");
  }
}
