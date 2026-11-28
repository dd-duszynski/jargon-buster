CREATE TABLE public.search_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_id uuid NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  display_term text NOT NULL CHECK (char_length(btrim(display_term)) BETWEEN 1 AND 80),
  domain text NOT NULL CHECK (char_length(btrim(domain)) BETWEEN 1 AND 64),
  searched_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX search_history_user_searched_at_idx
  ON public.search_history (user_id, searched_at DESC);

ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own search history"
  ON public.search_history
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own search history"
  ON public.search_history
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own search history"
  ON public.search_history
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
