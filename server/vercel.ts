// Production entry. scripts/vercel.mjs bundles this into one Vercel Function.
import { getRequestListener } from '@hono/node-server';
import { codesFromEnv, sessionVerify } from './accounts.js';
import { createApp } from './app.js';
import { pgDb } from './db.js';
import { llmFromEnv } from './engines/llm.js';

const env = process.env, now = () => new Date();
if (!env.DATABASE_URL) console.error('Missing environment variable: DATABASE_URL');
const db = env.DATABASE_URL ? pgDb(env.DATABASE_URL) : null;
const app = db && createApp({ db, verify: sessionVerify(db, now), codes: codesFromEnv(env), llm: llmFromEnv(env), now });
export default getRequestListener((req) => app ? app.fetch(req) : Response.json({ error: { message: 'The server isn’t set up yet. Its settings are missing.', code: 'not_configured' } }, { status: 503 }));
