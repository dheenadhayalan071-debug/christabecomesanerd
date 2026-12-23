// Production entry. scripts/vercel.mjs bundles this into one Vercel Function.
import { getRequestListener } from '@hono/node-server';
import { createApp } from './app.js';
import { pgDb } from './db.js';
import { llmFromEnv } from './engines/llm.js';
import { supabaseVerify } from './supabase-auth.js';

const env = process.env;
const missing = ['DATABASE_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'].filter((k) => !env[k]);
if (missing.length) console.error(`Missing environment variables: ${missing.join(', ')}`);
const app = missing.length ? null : createApp({ db: pgDb(env.DATABASE_URL!), verify: supabaseVerify(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!), llm: llmFromEnv(env), now: () => new Date() });
export default getRequestListener((req) => app ? app.fetch(req) : Response.json({ error: { message: 'The server isn’t set up yet. Its settings are missing.', code: 'not_configured' } }, { status: 503 }));
