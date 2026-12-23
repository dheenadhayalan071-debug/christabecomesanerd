// On Vercel, packages the built site and the API with the Build Output API.
// Elsewhere it does nothing unless called with --force.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
if (!process.env.VERCEL && !process.argv.includes('--force')) process.exit(0);
const out = '.vercel/output', fn = `${out}/functions/api.func`;
rmSync(out, { recursive: true, force: true }); mkdirSync(fn, { recursive: true });
cpSync('dist', `${out}/static`, { recursive: true });
await build({ entryPoints: ['server/vercel.ts'], outfile: `${fn}/index.mjs`, bundle: true, platform: 'node', format: 'esm', target: 'node22', minify: true, legalComments: 'none',
  banner: { js: "import{createRequire as __r}from'node:module';const require=__r(import.meta.url);" } });
writeFileSync(`${fn}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30 }));
const supabase = process.env.VITE_SUPABASE_URL ? new URL(process.env.VITE_SUPABASE_URL).origin : '';
const csp = `default-src 'self'; connect-src 'self' ${supabase}; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`;
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes: [
  { src: '/(.*)', headers: { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'content-security-policy': csp }, continue: true },
  { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
  { src: '/sw.js', headers: { 'cache-control': 'no-cache' }, continue: true },
  { src: '/api(?:/.*)?', dest: '/api' }, { handle: 'filesystem' }, { src: '/(.*)', dest: '/index.html' }] }, null, 2));
console.log(`Vercel output written to ${out}`);
