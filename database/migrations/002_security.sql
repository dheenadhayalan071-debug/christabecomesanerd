-- Only the API connects to this database, as the owner. Row security is on with
-- no policies, so any other role that is ever added starts with no access.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
revoke all on all tables in schema public from public;
revoke execute on all functions in schema public from public;
