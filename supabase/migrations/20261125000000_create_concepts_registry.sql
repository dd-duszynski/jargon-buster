CREATE TABLE public.concepts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  normalized_term text NOT NULL CHECK (char_length(normalized_term) BETWEEN 1 AND 80),
  display_term text NOT NULL CHECK (char_length(btrim(display_term)) BETWEEN 1 AND 80),
  domain text NOT NULL CHECK (char_length(domain) BETWEEN 1 AND 64),
  level_1 text NOT NULL CHECK (char_length(btrim(level_1)) > 0),
  level_2 text NOT NULL CHECK (char_length(btrim(level_2)) > 0),
  level_3 text NULL CHECK (level_3 IS NULL OR char_length(btrim(level_3)) > 0),
  prerequisites jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(prerequisites) = 'array'),
  model text NOT NULL CHECK (char_length(btrim(model)) > 0),
  generation_ms integer NOT NULL CHECK (generation_ms >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT concepts_normalized_term_domain_key UNIQUE (normalized_term, domain)
);

ALTER TABLE public.concepts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read concepts"
  ON public.concepts
  FOR SELECT
  TO authenticated
  USING (true);

REVOKE ALL ON TABLE public.concepts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.concepts TO authenticated;
GRANT ALL ON TABLE public.concepts TO service_role;
