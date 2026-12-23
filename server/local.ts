// Local development only. The ready-made accounts are not part of the deployed API.
import { serve } from '@hono/node-server';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { Hono } from 'hono';
import { codesFromEnv, createUser, sessionVerify, startSession } from './accounts.js';
import { createApp } from './app.js';
import { llmFromEnv } from './engines/llm.js';
import { localDb } from './pglite.js';

try { process.loadEnvFile('.env'); } catch { /* optional */ }
mkdirSync('.local', { recursive: true });
const db = await localDb('.local/database'), now = () => new Date();
// The preview shows unreviewed lessons, each labelled. Production does not.
await db.query(`update app_settings set value='true'::jsonb where key='show_unreviewed_content'`);

const root = new Hono();
root.post('/api/auth/demo', async (c) => {
  const { who } = await c.req.json() as { who?: string }; const reviewer = who === 'reviewer', email = reviewer ? 'reviewer@local.test' : 'christa@local.test';
  await db.tx((q) => createUser(q, email, randomBytes(12).toString('hex'), reviewer ? 'Reviewer' : 'Christa', reviewer ? 'admin' : 'student'));
  const [u] = await db.query('select id from users where email=$1', [email]);
  return c.json({ token: await startSession(db, u.id, now()) });
});
root.route('/', createApp({ db, verify: sessionVerify(db, now), codes: { ...codesFromEnv(process.env), open: true }, llm: llmFromEnv(process.env), now }));
serve({ fetch: root.fetch, port: 8787, hostname: '127.0.0.1' }, () => console.log('API ready on 127.0.0.1:8787'));
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => void db.close().finally(() => process.exit(0)));
