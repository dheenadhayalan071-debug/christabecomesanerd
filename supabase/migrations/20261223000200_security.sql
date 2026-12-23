-- Row Level Security. Enabled on every table; no policy means no access.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;
create function content_visible(s review_status) returns boolean language sql stable security definer set search_path = public as
$$ select s = 'approved' or is_admin()
     or (s in ('pending','reviewed') and coalesce((select value = 'true'::jsonb from app_settings where key = 'show_unreviewed_content'), false)) $$;
revoke execute on function is_admin(), content_visible(review_status) from public, anon;
grant execute on function is_admin(), content_visible(review_status) to authenticated;

-- Curriculum: any signed-in user.
do $$ declare t text; begin
  foreach t in array array['sources','subjects','books','units','chapters','topics','achievements','mock_exams','internal_items'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy read_all on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;

-- Teaching content: only what has passed the review gate.
grant select on lessons, lesson_chunks, questions, question_options to authenticated;
create policy read_visible on lessons for select to authenticated using (content_visible(review_status));
create policy read_visible on lesson_chunks for select to authenticated using (exists (select 1 from lessons l where l.id = lesson_id));
create policy read_visible on questions for select to authenticated using (content_visible(review_status));
create policy read_visible on question_options for select to authenticated using (exists (select 1 from questions q where q.id = question_id));
-- question_keys, content_versions, app_settings and rate_limits: no grants, no policies.

-- Student-owned records: read your own, never write directly.
do $$ declare t text; begin
  foreach t in array array['student_exams','lesson_progress','quiz_sessions','attempts','mastery','revision_queue','revision_log',
    'xp_transactions','student_achievements','study_sessions','daily_plans','internal_progress','ai_conversations'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy read_own on public.%I for select to authenticated using (profile_id = (select auth.uid()))', t);
  end loop;
end $$;
grant select on mock_attempts, profiles to authenticated;
create policy read_own on profiles for select to authenticated using (id = (select auth.uid()));
