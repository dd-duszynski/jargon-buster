-- Grant table-level privileges to the authenticated role so RLS policies can evaluate.
grant select on table public.concepts to authenticated;
grant select, insert, delete on table public.search_history to authenticated;
grant select, insert, delete on table public.collections to authenticated;
grant select, insert, delete on table public.collection_items to authenticated;
