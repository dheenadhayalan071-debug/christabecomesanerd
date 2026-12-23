import type { Context } from 'hono';
import type { z } from 'zod';
import type { Codes } from './accounts.js';
import type { Db } from './db.js';
import type { Llm } from './engines/llm.js';

export class ApiErr extends Error { constructor(public status: 400 | 401 | 403 | 404 | 409 | 429 | 503, public code: string, message: string) { super(message); } }
export const notFound = (what = 'That page') => new ApiErr(404, 'not_found', `${what} isn’t available.`);
export interface Me {
  id: string; displayName: string; role: 'student' | 'admin'; dailyMinutes: number; interests: string[]; companion: boolean;
  reduceMotion: boolean; timezone: string; onboardedAt: string | null; showUnreviewed: boolean;
}
export interface AuthUser { id: string }
export interface Deps { db: Db; codes: Codes; verify: (token: string) => Promise<AuthUser | null>; llm: Llm | null; now: () => Date }
export type Env = { Variables: { me: Me; deps: Deps } };
export type C = Context<Env>;

export async function body<S extends z.ZodType>(c: Pick<Context, 'req'>, schema: S): Promise<z.infer<S>> {
  const raw = await c.req.json().catch(() => { throw new ApiErr(400, 'bad_json', 'That request wasn’t readable.'); });
  const r = schema.safeParse(raw);
  if (!r.success) { const i = r.error.issues[0]; throw new ApiErr(400, 'invalid', `Check ${i.path.join('.') || 'the request'}: ${i.message}`); }
  return r.data;
}
/** SQL that is true when content may be shown to this person. */
export const visible = (me: Me, col: string) => me.showUnreviewed || me.role === 'admin' ? `${col} in ('approved','reviewed','pending')` : `${col} = 'approved'`;

export async function rateLimit(c: C, bucket: string, max: number, minutes: number, message: string) {
  const { db, now } = c.var.deps; const ms = minutes * 60_000;
  const start = new Date(Math.floor(now().getTime() / ms) * ms).toISOString();
  const [r] = await db.query(`insert into rate_limits(profile_id, bucket, window_start) values ($1, $2, $3)
    on conflict (profile_id, bucket, window_start) do update set hits = rate_limits.hits + 1 returning hits::int`, [c.var.me.id, bucket, start]);
  if (r.hits > max) throw new ApiErr(429, 'rate_limited', message);
}
