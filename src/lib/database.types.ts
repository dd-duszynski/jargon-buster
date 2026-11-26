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
