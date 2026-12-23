// Local development only. These sign-in routes are not part of the deployed API.
import { serve } from '@hono/node-server';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Hono } from 'hono';
import { z } from 'zod';
import { createApp } from './app.js';
import { llmFromEnv } from './engines/llm.js';
import { localDb } from './pglite.js';

try { process.loadEnvFile('.env'); } catch { /* optional */ }
mkdirSync('.local', { recursive: true });
if (!existsSync('.local/secret')) writeFileSync('.local/secret', randomBytes(32).toString('hex'), { mode: 0o600 });
const secret = readFileSync('.local/secret', 'utf8');
const db = await localDb('.local/db');
// The preview shows unreviewed lessons, each labelled. Production does not.
await db.query(`update app_settings set value='true'::jsonb where key='show_unreviewed_content'`);

const sign = (id: string) => createHmac('sha256', secret).update(id).digest('hex');
const token = (id: string) => `${id}.${sign(id)}`;
const verify = async (t: string) => { const [id, mac = ''] = t.split('.'); const want = Buffer.from(sign(id)), got = Buffer.from(mac); return want.length === got.length && timingSafeEqual(want, got) ? { id } : null; };
const hash = (p: string, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(p, salt, 32).toString('hex')}`;
const create = async (email: string, pw: string, name: string) => (await db.query('insert into auth.users(email, encrypted_password, raw_user_meta_data) values ($1,$2,jsonb_build_object(\'display_name\',$3::text)) on conflict (email) do nothing returning id', [email, hash(pw), name]))[0]?.id as string | undefined;
const byEmail = async (email: string) => (await db.query('select id, encrypted_password from auth.users where email=$1', [email]))[0];

const root = new Hono(); const bad = (message: string) => ({ error: { message, code: 'auth' } });
const creds = z.object({ email: z.email().transform((e) => e.toLowerCase()), password: z.string().min(8).max(200), displayName: z.string().trim().min(1).max(60).default('Student') });
root.post('/api/auth/local/signup', async (c) => { const r = creds.safeParse(await c.req.json()); if (!r.success) return c.json(bad('Use a real email and a password of at least 8 characters.'), 400); const id = await create(r.data.email, r.data.password, r.data.displayName); return id ? c.json({ token: token(id) }) : c.json(bad('That email already has an account. Sign in instead.'), 409); });
root.post('/api/auth/local/login', async (c) => { const b = await c.req.json() as { email?: string; password?: string }; const u = await byEmail(String(b.email).toLowerCase()); const [salt] = (u?.encrypted_password ?? 'x:').split(':'); return u && hash(String(b.password), salt) === u.encrypted_password ? c.json({ token: token(u.id) }) : c.json(bad('That email and password don’t match.'), 401); });
root.post('/api/auth/local/demo', async (c) => {
  const { who } = await c.req.json() as { who?: string }; const reviewer = who === 'reviewer', email = reviewer ? 'reviewer@local.test' : 'christa@local.test';
  await create(email, randomBytes(12).toString('hex'), reviewer ? 'Reviewer' : 'Christa'); const u = await byEmail(email);
  if (reviewer) { await db.query(`update profiles set role='admin', onboarded_at=coalesce(onboarded_at, now()) where id=$1`, [u.id]); await db.query('insert into student_exams select $1, id, official_exam_date from subjects on conflict do nothing', [u.id]); }
  return c.json({ token: token(u.id) });
});
root.route('/', createApp({ db, verify, llm: llmFromEnv(process.env), now: () => new Date() }));
serve({ fetch: root.fetch, port: 8787, hostname: '127.0.0.1' }, () => console.log('API ready on 127.0.0.1:8787'));
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => void db.close().finally(() => process.exit(0)));
