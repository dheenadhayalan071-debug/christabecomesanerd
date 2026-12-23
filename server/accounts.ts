// Email and password accounts, kept in the app's own database.
// Passwords are hashed with scrypt. Session tokens are stored only as hashes.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { iso, j, type Q } from './db.js';
import { ApiErr, body, type AuthUser, type Deps } from './http.js';

/** `signupCode` lets a student join. `ownerCode` creates a teacher and resets passwords. */
export interface Codes { signupCode: string | null; ownerCode: string | null; open?: boolean }
export const codesFromEnv = (env: Record<string, string | undefined>): Codes => {
  const read = (k: string) => { const v = env[k]?.trim(); if (v && v.length < 10) { console.error(`${k} is too short. Use at least 10 characters.`); return null; } return v || null; };
  return { signupCode: read('SIGNUP_CODE'), ownerCode: read('OWNER_CODE') };
};

const DAYS = 90;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const same = (a: string, b: string | null) => b !== null && timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const derive = (pw: string, salt: string) => new Promise<Buffer>((ok, no) => scrypt(pw, salt, 32, { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? no(e) : ok(k)));
export async function hashPassword(pw: string) { const salt = randomBytes(16).toString('hex'); return `${salt}:${(await derive(pw, salt)).toString('hex')}`; }
/** Does the same work when there is no account, so timing gives nothing away. */
async function matches(pw: string, stored?: string) {
  const [salt, key] = (stored ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':');
  return timingSafeEqual(await derive(pw, salt), Buffer.from(key, 'hex')) && !!stored;
}
export async function createUser(q: Q, email: string, password: string, name: string, role: 'student' | 'admin'): Promise<string | null> {
  const [u] = await q.query('insert into users(email, password_hash) values ($1,$2) on conflict (email) do nothing returning id', [email, await hashPassword(password)]);
  if (!u) return null;
  await q.query('insert into profiles(id, display_name, role) values ($1,$2,$3)', [u.id, name, role]);
  return u.id;
}
export async function startSession(q: Q, userId: string, now: Date): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await q.query('delete from sessions where expires_at < $1', [iso(now)]);
  await q.query('insert into sessions(token_hash, user_id, expires_at) values ($1,$2,$3)', [sha(token), userId, iso(new Date(+now + DAYS * 86_400_000))]);
  return token;
}
export const sessionVerify = (q: Q, now: () => Date) => async (token: string): Promise<AuthUser | null> => {
  const [s] = await q.query('select user_id from sessions where token_hash=$1 and expires_at > $2', [sha(token), iso(now())]);
  return s ? { id: s.user_id } : null;
};

type E = { Variables: { deps: Deps } };
/** Counts tries per address and per email, over 15 minutes. */
async function slowDown(c: Context<E>, email: string) {
  const { db, now } = c.get('deps'), ms = 15 * 60_000, start = iso(new Date(Math.floor(+now() / ms) * ms));
  const ip = c.req.header('x-real-ip') ?? 'local';
  await db.query('delete from sign_in_tries where window_start < $1', [start]);
  const rows = await db.query(`insert into sign_in_tries(bucket, window_start) select unnest(array(select jsonb_array_elements_text($1::text::jsonb))), $2
    on conflict (bucket, window_start) do update set hits = sign_in_tries.hits + 1 returning hits::int`, [j([`ip:${ip}`, `email:${email}`]), start]);
  if (rows.some((r) => r.hits > 20)) throw new ApiErr(429, 'rate_limited', 'Too many tries. Wait 15 minutes, then try again.');
}
const email = z.email().max(200).transform((e) => e.toLowerCase()), password = z.string().min(8).max(200), code = z.string().trim().max(200).default('');

export const accounts = new Hono<E>();
accounts.post('/signup', async (c) => {
  const b = await body(c, z.object({ email, password, code, displayName: z.string().trim().min(1).max(60) })); const { db, now, codes } = c.get('deps');
  await slowDown(c, b.email);
  const teacher = same(b.code, codes.ownerCode);
  if (!teacher && !codes.open && !same(b.code, codes.signupCode)) throw new ApiErr(403, 'bad_code', 'That invite code isn’t right.');
  const token = await db.tx(async (q) => { const id = await createUser(q, b.email, b.password, b.displayName, teacher ? 'admin' : 'student'); return id && startSession(q, id, now()); });
  if (!token) throw new ApiErr(409, 'taken', 'That email already has an account. Sign in instead.');
  return c.json({ token });
});
accounts.post('/login', async (c) => {
  const b = await body(c, z.object({ email, password: z.string().min(1).max(200) })); const { db, now } = c.get('deps');
  await slowDown(c, b.email);
  const [u] = await db.query('select id, password_hash from users where email=$1', [b.email]);
  if (!await matches(b.password, u?.password_hash)) throw new ApiErr(401, 'bad_login', 'That email and password don’t match.');
  return c.json({ token: await startSession(db, u.id, now()) });
});
accounts.post('/reset', async (c) => {
  const b = await body(c, z.object({ email, password, code })); const { db, now, codes } = c.get('deps');
  await slowDown(c, b.email);
  if (!same(b.code, codes.ownerCode)) throw new ApiErr(403, 'bad_code', 'That owner code isn’t right.');
  const hash = await hashPassword(b.password);
  const token = await db.tx(async (q) => {
    const [u] = await q.query('update users set password_hash=$2 where email=$1 returning id', [b.email, hash]); if (!u) return null;
    await q.query('delete from sessions where user_id=$1', [u.id]); return startSession(q, u.id, now());
  });
  if (!token) throw new ApiErr(404, 'no_account', 'No account uses that email.');
  return c.json({ token });
});
accounts.post('/logout', async (c) => {
  const t = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (t) await c.get('deps').db.query('delete from sessions where token_hash=$1', [sha(t)]);
  return c.json({ ok: true });
});
