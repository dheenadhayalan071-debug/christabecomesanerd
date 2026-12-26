-- Christa Becomes a Nerd: core schema.
-- The API is the only client. It decides who may read or change each row.

create type review_status as enum ('pending','reviewed','approved','rejected','needs_update');
create type question_kind as enum ('mcq','assertion_reason','source','short','long','map');
create type session_kind as enum ('diagnostic','topic','written','chapter','revision','mock');
create type confidence as enum ('sure','unsure','guess');

create table app_settings (key text primary key, value jsonb not null);
insert into app_settings values ('show_unreviewed_content', 'false'),
  ('internal_window', '"Most schools finish these between January and mid-February."');

create table users (
  id uuid primary key default gen_random_uuid(), email text not null unique check (email = lower(email)),
  password_hash text not null, created_at timestamptz not null default now()
);
create table sessions (token_hash text primary key, user_id uuid not null references users(id) on delete cascade, expires_at timestamptz not null);
create index on sessions(user_id);
create table sign_in_tries (bucket text not null, window_start timestamptz not null, hits int not null default 1, primary key (bucket, window_start));

create table profiles (
  id uuid primary key references users(id) on delete cascade,
  display_name text not null default 'Student' check (length(display_name) between 1 and 60),
  role text not null default 'student' check (role in ('student','admin')),
  daily_minutes int not null default 60 check (daily_minutes between 15 and 180),
  interests text[] not null default '{}',
  companion boolean not null default true,
  reduce_motion boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

create table sources (
  id text primary key, authority text not null, title text not null, url text not null, edition text not null,
  section text not null, academic_year text not null, accessed_at timestamptz not null,
  content_version text not null default '1.0', review_status review_status not null default 'pending'
);

create table subjects (
  id text primary key, name text not null, code text not null, academic_year text not null,
  theory_marks int not null, internal_marks int not null, paper_minutes int not null,
  internal_label text not null, identity_note text, official_exam_date date, sort int not null,
  source_id text references sources(id)
);
create table student_exams (
  profile_id uuid not null references profiles(id) on delete cascade,
  subject_id text not null references subjects(id), exam_date date,
  primary key (profile_id, subject_id)
);
create table books (id text primary key, subject_id text not null references subjects(id), title text not null, sort int not null);
create table units (id text primary key, book_id text not null references books(id), title text not null, marks int, sort int not null);
create table chapters (
  id text primary key, unit_id text not null references units(id), number text not null, title text not null, note text, sort int not null
);
create table topics (
  id text primary key, chapter_id text not null references chapters(id), title text not null,
  objectives text[] not null default '{}', prerequisites text[] not null default '{}',
  importance int not null default 2 check (importance between 1 and 3), sort int not null
);
create index on books(subject_id);
create index on units(book_id);
create index on chapters(unit_id);
create index on topics(chapter_id);

create table lessons (
  id text primary key, topic_id text not null unique references topics(id), title text not null, minutes int not null,
  blocks jsonb not null, cards jsonb not null default '[]',
  source_id text references sources(id), source_ref text not null,
  review_status review_status not null default 'pending', version int not null default 1, updated_at timestamptz not null default now()
);
create table lesson_chunks (
  lesson_id text not null references lessons(id) on delete cascade, idx int not null, heading text not null, body text not null,
  tsv tsvector generated always as (setweight(to_tsvector('english', heading), 'A') || to_tsvector('english', body)) stored,
  primary key (lesson_id, idx)
);
create index on lesson_chunks using gin(tsv);

create table questions (
  id text primary key, topic_id text not null references topics(id), kind question_kind not null, prompt text not null,
  stimulus text, marks int not null default 1 check (marks between 1 and 10), sort int not null default 0,
  source_id text references sources(id), source_ref text not null default '',
  review_status review_status not null default 'pending', version int not null default 1, updated_at timestamptz not null default now()
);
create index on questions(topic_id);
create table question_options (
  id text primary key, question_id text not null references questions(id) on delete cascade, body text not null, sort int not null
);
create index on question_options(question_id);
-- Answers live apart from questions so that no student-readable table contains them.
create table question_keys (
  question_id text primary key references questions(id) on delete cascade,
  correct_option_id text references question_options(id), explanation text not null default '', hints text[] not null default '{}',
  points text[] not null default '{}', model_answer text
);
create table content_versions (
  id bigint generated always as identity primary key, item_type text not null check (item_type in ('lesson','question')),
  item_id text not null, version int not null, status review_status not null, snapshot jsonb, note text,
  actor uuid references profiles(id) on delete set null, created_at timestamptz not null default now()
);
create index on content_versions(item_type, item_id);

create table lesson_progress (
  profile_id uuid not null references profiles(id) on delete cascade, lesson_id text not null references lessons(id) on delete cascade,
  step int not null default 0, completed_at timestamptz, updated_at timestamptz not null default now(),
  primary key (profile_id, lesson_id)
);
create table mock_exams (
  id text primary key, subject_id text not null references subjects(id), title text not null, minutes int not null, total_marks int not null,
  is_full boolean not null, sections jsonb not null, source_id text references sources(id)
);
create table revision_queue (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references profiles(id) on delete cascade,
  topic_id text not null references topics(id), reason text not null, weak boolean not null,
  stage int not null default 0 check (stage between 0 and 4), due_at timestamptz not null,
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now(), closed_at timestamptz
);
create unique index revision_one_open on revision_queue(profile_id, topic_id) where status = 'open';

create table quiz_sessions (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references profiles(id) on delete cascade,
  kind session_kind not null, title text not null, subject_id text not null references subjects(id),
  topic_id text references topics(id), chapter_id text references chapters(id),
  revision_id uuid references revision_queue(id) on delete set null, mock_exam_id text references mock_exams(id),
  question_ids text[] not null, sections jsonb not null default '[]', draft jsonb not null default '{}',
  started_at timestamptz not null default now(), expires_at timestamptz, submitted_at timestamptz,
  score numeric, max_score numeric, reward jsonb, revision_note text
);
create index on quiz_sessions(profile_id, started_at desc);

create table attempts (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references profiles(id) on delete cascade,
  session_id uuid not null references quiz_sessions(id) on delete cascade, question_id text not null references questions(id),
  topic_id text not null references topics(id), kind question_kind not null, option_id text, response text, confidence confidence,
  correct boolean, score numeric not null default 0, max_score numeric not null, points_hit int[] not null default '{}',
  estimated boolean not null default false, question_version int not null, created_at timestamptz not null default now(),
  unique (session_id, question_id)
);
create index on attempts(profile_id, topic_id, created_at desc);

create table mastery (
  profile_id uuid not null references profiles(id) on delete cascade, topic_id text not null references topics(id),
  score int not null default 0 check (score between 0 and 100),
  level text not null check (level in ('new','learning','secure','mastered')),
  attempts int not null default 0, updated_at timestamptz not null default now(), primary key (profile_id, topic_id)
);
create table revision_log (
  id bigint generated always as identity primary key, profile_id uuid not null references profiles(id) on delete cascade,
  topic_id text not null references topics(id), passed boolean not null, stage int not null, created_at timestamptz not null default now()
);
create table xp_transactions (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references profiles(id) on delete cascade,
  action text not null, label text not null, amount int not null check (amount > 0), idempotency_key text not null,
  created_at timestamptz not null default now(), unique (profile_id, idempotency_key)
);
create table achievements (id text primary key, title text not null, description text not null, sort int not null);
create table student_achievements (
  profile_id uuid not null references profiles(id) on delete cascade, achievement_id text not null references achievements(id),
  earned_at timestamptz not null default now(), primary key (profile_id, achievement_id)
);
create table study_sessions (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references profiles(id) on delete cascade,
  local_date date not null, activity text not null, topic_id text references topics(id), seconds int not null default 0,
  created_at timestamptz not null default now()
);
create index on study_sessions(profile_id, local_date);
create table daily_plans (
  profile_id uuid not null references profiles(id) on delete cascade, local_date date not null, topic_id text not null references topics(id),
  phase text not null, why text not null, skipped text[] not null default '{}', done text[] not null default '{}',
  primary key (profile_id, local_date)
);
create table internal_items (
  id text primary key, subject_id text not null references subjects(id), title text not null, detail text not null,
  marks int not null default 0, target int not null default 1, sort int not null
);
create table internal_progress (
  profile_id uuid not null references profiles(id) on delete cascade, item_id text not null references internal_items(id),
  done int not null default 0 check (done >= 0), updated_at timestamptz not null default now(), primary key (profile_id, item_id)
);
-- Metadata only. The words of a tutor conversation are never stored.
create table ai_conversations (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references profiles(id) on delete cascade,
  topic_id text not null references topics(id), last_mode text not null, turns int not null default 0, engine text not null,
  created_at timestamptz not null default now(), last_at timestamptz not null default now()
);
create table rate_limits (
  profile_id uuid not null references profiles(id) on delete cascade, bucket text not null, window_start timestamptz not null,
  hits int not null default 1, primary key (profile_id, bucket, window_start)
);
-- The blueprint's mock_attempts, as a view: one source of truth with quizzes.
create view mock_attempts with (security_invoker = true) as
  select id, profile_id, mock_exam_id, started_at, expires_at, submitted_at, score, max_score from quiz_sessions where kind = 'mock';

-- Tutor retrieval chunks are rebuilt whenever a lesson changes.
create function rebuild_lesson_chunks() returns trigger language plpgsql set search_path = public as $$
begin
  delete from lesson_chunks where lesson_id = new.id;
  insert into lesson_chunks(lesson_id, idx, heading, body)
  select new.id, b.ord::int, coalesce(b.v->>'title', ''),
    (select coalesce(string_agg(t.val #>> '{}', E'\n'), '')
       from jsonb_path_query(b.v - 'title' - 'type', 'strict $.** ? (@.type() == "string")') t(val))
  from jsonb_array_elements(new.blocks) with ordinality b(v, ord);
  return new;
end $$;
create trigger lesson_chunks_sync after insert or update of blocks on lessons for each row execute function rebuild_lesson_chunks();
