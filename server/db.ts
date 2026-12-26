import postgres from 'postgres';

export type Row = Record<string, any>; // eslint-disable-line
export interface Q { query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]> }
export interface Db extends Q { tx<T>(fn: (q: Q) => Promise<T>): Promise<T>; close(): Promise<void> }

/** Neon's certificate is checked. A local database has none. */
export const sslFor = (url: string) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname) ? false : 'verify-full' as const;
/** Neon, through its connection pooler. The API is the only writer.
 * The driver already knows text[] and int[], so it need not look types up on every cold start. */
export function pgDb(url: string, max = 3): Db {
  const sql = postgres(url, { max, prepare: false, fetch_types: false, idle_timeout: 20, connect_timeout: 15, ssl: sslFor(url), onnotice: () => {} });
  const wrap = (s: { unsafe: typeof sql.unsafe }): Q => ({ query: async (text, params = []) => [...await s.unsafe(text, params as never[])] as never });
  return { ...wrap(sql), tx: (fn) => sql.begin((t) => fn(wrap(t as never))) as never, close: () => sql.end() };
}
/** Binds a list or an object as JSON text, which every driver sends the same way. */
export const j = (v: unknown) => JSON.stringify(v ?? null);
export const inList = (n: number) => `= any(array(select jsonb_array_elements_text($${n}::text::jsonb)))`;
export const textArray = (n: number) => `array(select jsonb_array_elements_text($${n}::text::jsonb))`;
export const iso = (d: Date | string) => new Date(d).toISOString();
