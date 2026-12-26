import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { accounts } from './accounts.js';
import { CHRISTA_EMAIL } from './christa.js';
import { iso } from './db.js';
import { ApiErr, type Deps, type Env } from './http.js';
import { admin } from './routes/admin.js';
import { student } from './routes/student.js';

export function createApp(deps: Deps) {
  const app = new Hono<Env>().basePath('/api');
  app.use('*', async (c, next) => { await next(); c.header('cache-control', 'no-store'); c.header('x-content-type-options', 'nosniff'); });
  app.get('/health', async (c) => { await deps.db.query('select 1'); return c.json({ ok: true }); });
  app.use('*', bodyLimit({ maxSize: 512 * 1024, onError: () => { throw new ApiErr(400, 'too_large', 'That’s too much to send at once.'); } }));
  app.use('*', async (c, next) => { c.set('deps', deps); await next(); });
  app.route('/auth', accounts);
  app.use('*', async (c, next) => {
    const token = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1];
    const path = c.req.path;
    const adminPath = path === '/api/admin' || path.startsWith('/api/admin/') || path === '/admin' || path.startsWith('/admin/');
    let user = token ? await deps.verify(token) : null;
    // Christa's student space is automatic. Teacher review never uses this fallback.
    if (!user && !token && !adminPath) {
      const [christa] = await deps.db.query(`select u.id from users u join profiles p on p.id=u.id where u.email=$1 and p.role='student'`, [CHRISTA_EMAIL]);
      if (christa) user = { id: christa.id };
    }
    if (!user) throw new ApiErr(401, 'signed_out', 'That session isn’t available. Please try again.');
    const [p] = await deps.db.query(`select p.*, coalesce((select value='true'::jsonb from app_settings where key='show_unreviewed_content'), false) as show from profiles p where id=$1`, [user.id]);
    if (!p) throw new ApiErr(401, 'signed_out', 'That session isn’t available. Please try again.');
    c.set('me', { id: p.id, displayName: p.display_name, role: p.role, dailyMinutes: p.daily_minutes, interests: p.interests, companion: p.companion, reduceMotion: p.reduce_motion, timezone: p.timezone, onboardedAt: p.onboarded_at ? iso(p.onboarded_at) : null, showUnreviewed: p.show });
    await next();
  });
  app.route('/admin', admin);
  app.route('/', student);
  app.notFound((c) => c.json({ error: { message: 'That page isn’t available.', code: 'not_found' } }, 404));
  app.onError((e, c) => {
    if (e instanceof ApiErr) return c.json({ error: { message: e.message, code: e.code } }, e.status);
    if ((e as { code?: string }).code === '22P02') return c.json({ error: { message: 'That page isn’t available.', code: 'not_found' } }, 404);
    // Log the shape of the failure, never the request body or the answers.
    console.error(`${c.req.method} ${c.req.path}:`, e.message);
    return c.json({ error: { message: 'The server had a problem. Please try again.', code: 'server' } }, 500);
  });
  return app;
}
