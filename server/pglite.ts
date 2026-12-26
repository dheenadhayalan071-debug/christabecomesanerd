// A real Postgres inside Node, for local development and tests. It runs the same
// migrations and seed as production.
import { PGlite } from '@electric-sql/pglite';
import { buildSeed } from '../database/seed/build.js';
import { ensureChrista } from './christa.js';
import type { Db, Q } from './db.js';
import { migrations, PUBLISH_MIGRATION } from './migrate.js';

export async function localDb(dir?: string): Promise<Db & { raw: PGlite }> {
  const raw = dir ? new PGlite(dir) : new PGlite(); await raw.waitReady;
  const { rows } = await raw.query<{ x: string | null }>(`select to_regclass('public.profiles')::text as x`);
  if (!rows[0].x) for (const m of migrations()) {
    if (m.name === PUBLISH_MIGRATION) await raw.exec(buildSeed({ transaction: false }));
    await raw.exec(m.sql);
  }
  await raw.exec(buildSeed());
  const wrap = (p: { query: PGlite['query'] }): Q => ({ query: async (sql, params = []) => (await p.query(sql, params)).rows as never });
  const db = wrap(raw);
  await ensureChrista(db);
  return { ...db, tx: (fn) => raw.transaction((t) => fn(wrap(t as never))) as never, close: () => raw.close(), raw };
}
