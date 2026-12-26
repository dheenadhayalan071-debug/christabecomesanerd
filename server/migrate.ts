// Brings a Postgres database up to date: new migrations once each, then the
// syllabus and lessons. Safe to repeat; teachers' edits are kept.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { buildSeed } from '../database/seed/build.js';
import { ensureChrista } from './christa.js';
import { sslFor, type Q } from './db.js';

const folder = new URL('../database/migrations/', import.meta.url);
export const PUBLISH_MIGRATION = '003_publish_library.sql';
export const migrations = () => readdirSync(folder).filter((f) => f.endsWith('.sql')).sort().map((name) => ({ name, sql: readFileSync(new URL(name, folder), 'utf8') }));

export async function migrate(url: string): Promise<string[]> {
  const sql = postgres(url, { max: 1, prepare: false, fetch_types: false, connect_timeout: 30, ssl: sslFor(url), onnotice: () => {} });
  try {
    const ran = await sql.begin(async (t) => {
      await t`select pg_advisory_xact_lock(727049)`;
      await t`create table if not exists schema_migrations (name text primary key, ran_at timestamptz not null default now())`;
      await t`alter table schema_migrations enable row level security`;
      const done = new Set((await t`select name from schema_migrations`).map((r) => r.name as string)); const names: string[] = [];
      for (const m of migrations()) if (!done.has(m.name)) {
        // Seed before the one-time publication migration. New rows start pending;
        // this migration approves only the explicit built-in IDs. On later runs
        // the final seed below preserves every existing review state.
        if (m.name === PUBLISH_MIGRATION) await t.unsafe(buildSeed({ transaction: false }));
        await t.unsafe(m.sql); await t`insert into schema_migrations(name) values (${m.name})`; names.push(m.name);
      }
      return names;
    });
    await sql.unsafe(buildSeed());
    const q: Q = { query: async (text, params = []) => [...await sql.unsafe(text, params as never[])] as never };
    await ensureChrista(q);
    return ran;
  } finally { await sql.end(); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.loadEnvFile('.env'); } catch { /* optional */ }
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) { console.error('DATABASE_URL is not set.'); process.exit(1); }
  const ran = await migrate(url); console.log(ran.length ? `Ran ${ran.join(', ')}. Lessons loaded.` : 'Database already up to date. Lessons refreshed.');
}
