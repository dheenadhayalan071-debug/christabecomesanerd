// On Vercel, packages the built site and the API with the Build Output API.
// Elsewhere it does nothing unless called with --force.
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
if (!process.env.VERCEL && !process.argv.includes('--force')) process.exit(0);
const out = '.vercel/output', fn = `${out}/functions/api.func`;
rmSync(out, { recursive: true, force: true }); mkdirSync(fn, { recursive: true });
cpSync('dist', `${out}/static`, { recursive: true });
await build({ entryPoints: ['server/vercel.ts'], outfile: `${fn}/index.mjs`, bundle: true, platform: 'node', format: 'esm', target: 'node22', minify: true, legalComments: 'none',
  banner: { js: "import{createRequire as __r}from'node:module';const require=__r(import.meta.url);" } });
writeFileSync(`${fn}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30, regions: ['sin1'] }));
const csp = `default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`;
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes: [
  { src: '/(.*)', headers: { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'content-security-policy': csp }, continue: true },
  { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
  { src: '/sw.js', headers: { 'cache-control': 'no-cache' }, continue: true },
  { src: '/api(?:/.*)?', dest: '/api' }, { handle: 'filesystem' }, { src: '/(.*)', dest: '/index.html' }] }, null, 2));
console.log(`Vercel output written to ${out}`);
// A production release also updates the database, so there is no SQL to paste.
if (process.env.VERCEL_ENV === 'production') {
  if (process.env.DATABASE_URL) execSync('npx tsx server/migrate.ts', { stdio: 'inherit' });
  else console.warn('DATABASE_URL is not set, so the database was not updated. Connect Neon, then redeploy.');
}
