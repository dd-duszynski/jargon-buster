// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type Database = {
  public: {
    Tables: {
      concepts: {
        Row: {
          id: string;
          normalized_term: string;
          display_term: string;
          domain: string;
          level_1: string;
          level_2: string;
          level_3: string | null;
          prerequisites: string[];
          model: string;
          generation_ms: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          normalized_term: string;
          display_term: string;
          domain: string;
          level_1: string;
          level_2: string;
          level_3?: string | null;
          prerequisites?: string[];
          model: string;
          generation_ms: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          normalized_term?: string;
          display_term?: string;
          domain?: string;
          level_1?: string;
          level_2?: string;
          level_3?: string | null;
          prerequisites?: string[];
          model?: string;
          generation_ms?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      search_history: {
        Row: {
          id: string;
          user_id: string;
          concept_id: string;
          display_term: string;
          domain: string;
          searched_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          concept_id: string;
          display_term: string;
          domain: string;
          searched_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          concept_id?: string;
          display_term?: string;
          domain?: string;
          searched_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "search_history_concept_id_fkey";
            columns: ["concept_id"];
            isOneToOne: false;
            referencedRelation: "concepts";
            referencedColumns: ["id"];
          },
        ];
      };
      collections: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      collection_items: {
        Row: {
          id: string;
          user_id: string;
          collection_id: string;
          concept_id: string;
          display_term: string;
          domain: string;
          added_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          collection_id: string;
          concept_id: string;
          display_term: string;
          domain: string;
          added_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          collection_id?: string;
          concept_id?: string;
          display_term?: string;
          domain?: string;
          added_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collection_items_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collection_items_concept_id_fkey";
            columns: ["concept_id"];
            isOneToOne: false;
            referencedRelation: "concepts";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type ConceptRow = Database["public"]["Tables"]["concepts"]["Row"];
export type ConceptInsert = Database["public"]["Tables"]["concepts"]["Insert"];
export type ConceptUpdate = Database["public"]["Tables"]["concepts"]["Update"];

export type SearchHistoryRow = Database["public"]["Tables"]["search_history"]["Row"];
export type SearchHistoryInsert = Database["public"]["Tables"]["search_history"]["Insert"];
export type SearchHistoryUpdate = Database["public"]["Tables"]["search_history"]["Update"];

export type CollectionRow = Database["public"]["Tables"]["collections"]["Row"];
export type CollectionInsert = Database["public"]["Tables"]["collections"]["Insert"];
export type CollectionUpdate = Database["public"]["Tables"]["collections"]["Update"];

export type CollectionItemRow = Database["public"]["Tables"]["collection_items"]["Row"];
export type CollectionItemInsert = Database["public"]["Tables"]["collection_items"]["Insert"];
export type CollectionItemUpdate = Database["public"]["Tables"]["collection_items"]["Update"];
