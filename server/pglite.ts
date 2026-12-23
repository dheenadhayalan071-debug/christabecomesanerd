// A real Postgres inside Node, for local development and tests. It runs the same
// migrations and seed as Supabase, on top of a small stand-in for its auth schema.
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { buildSeed } from '../supabase/seed/build.js';
import type { Db, Q } from './db.js';

const AUTH = `create role anon nologin; create role authenticated nologin; create schema auth;
  create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, encrypted_password text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub','')::uuid $$;
  grant usage on schema public, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`;
export async function localDb(dir?: string): Promise<Db & { raw: PGlite }> {
  const raw = dir ? new PGlite(dir) : new PGlite(); await raw.waitReady;
  const { rows } = await raw.query<{ x: string | null }>(`select to_regclass('public.profiles')::text as x`);
  if (!rows[0].x) {
    await raw.exec(AUTH); const base = new URL('../supabase/migrations/', import.meta.url);
    for (const f of readdirSync(base).sort()) await raw.exec(readFileSync(new URL(f, base), 'utf8'));
  }
  await raw.exec(buildSeed());
  const wrap = (p: { query: PGlite['query'] }): Q => ({ query: async (sql, params = []) => (await p.query(sql, params)).rows as never });
  return { ...wrap(raw), tx: (fn) => raw.transaction((t) => fn(wrap(t as never))) as never, close: () => raw.close(), raw };
}
