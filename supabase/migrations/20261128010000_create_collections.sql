CREATE TABLE public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE INDEX collections_user_created_at_idx
  ON public.collections (user_id, created_at DESC);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own collections"
  ON public.collections
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own collections"
  ON public.collections
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own collections"
  ON public.collections
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE public.collection_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  concept_id uuid NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  display_term text NOT NULL CHECK (char_length(btrim(display_term)) BETWEEN 1 AND 80),
  domain text NOT NULL CHECK (char_length(btrim(domain)) BETWEEN 1 AND 64),
  added_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (collection_id, concept_id)
);

CREATE INDEX collection_items_user_collection_added_at_idx
  ON public.collection_items (user_id, collection_id, added_at DESC);

ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own collection items"
  ON public.collection_items
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own collection items"
  ON public.collection_items
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own collection items"
  ON public.collection_items
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
