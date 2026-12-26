import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { codesFromEnv, sessionVerify } from '../server/accounts';
import { createApp } from '../server/app';
import { pgDb, sslFor, type Db } from '../server/db';
import { migrate } from '../server/migrate';

// Set up the way a release does it: empty database, migrate, then the API over a socket.
const url = 'postgres://postgres:x@127.0.0.1:55434/postgres'; let raw: PGlite, server: PGLiteSocketServer, db: Db, clock = new Date('2026-12-23T04:00:00Z'), ran: string[];
const call = async (path: string, body?: unknown, token?: string, ip = '1.1.1.1', codes = { SIGNUP_CODE: 'student-code-1', OWNER_CODE: 'owner-code-123' } as Record<string, string>) => {
  const now = () => clock; const app = createApp({ db, codes: codesFromEnv(codes), verify: sessionVerify(db, now), llm: null, now });
  const r = await app.fetch(new Request(`http://x/api${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-real-ip': ip, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }));
  return { status: r.status, data: await r.json() as any }; // eslint-disable-line
};
const join = { email: 'Christa@T.test', password: 'long-enough-1', displayName: 'Christa', code: 'student-code-1' };
beforeAll(async () => { raw = new PGlite(); await raw.waitReady; server = new PGLiteSocketServer({ db: raw, port: 55434, host: '127.0.0.1', maxConnections: 4 }); await server.start(); ran = await migrate(url); db = pgDb(url, 1); }, 60_000);
afterAll(async () => { await db?.close(); await server?.stop(); await raw?.close(); });

describe('accounts', () => {
  it('needs the invite code to join', async () => {
    for (const code of ['', 'wrong-code-99']) expect((await call('/auth/signup', { ...join, code })).status).toBe(403);
    expect((await call('/auth/signup', { ...join, code: '' }, undefined, '1.1.1.1', {})).status).toBe(403);
    expect(codesFromEnv({ SIGNUP_CODE: 'short', OWNER_CODE: ' ' })).toEqual({ signupCode: null, ownerCode: null });
    const r = await call('/auth/signup', join); expect(r.status).toBe(200); expect((await call('/me', undefined, r.data.token)).data).toMatchObject({ displayName: 'Christa', role: 'student' });
    expect((await call('/auth/signup', join)).status).toBe(409);
  });
  it('signs in with the right password only, and signs out for real', async () => {
    expect((await call('/auth/login', { email: 'christa@t.test', password: 'wrong' })).data.error.message).toBe((await call('/auth/login', { email: 'nobody@t.test', password: 'wrong' })).data.error.message);
    const { token } = (await call('/auth/login', { email: 'christa@t.test', password: join.password })).data; expect((await call('/me', undefined, token)).status).toBe(200);
    await call('/auth/logout', {}, token); expect((await call('/me', undefined, token)).status).toBe(401);
  });
  it('stores no password or token in plain text', async () => { const t = JSON.stringify([await db.query('select * from users'), await db.query('select * from sessions')]); const { token } = (await call('/auth/login', { email: 'christa@t.test', password: join.password })).data; expect(t).not.toContain(join.password); expect(JSON.stringify(await db.query('select * from sessions'))).not.toContain(token); });
  it('makes a teacher and resets a password only with the owner code', async () => {
    const t = await call('/auth/signup', { ...join, email: 'teacher@t.test', code: 'owner-code-123' }, undefined, '2.2.2.2'); expect((await call('/me', undefined, t.data.token)).data.role).toBe('admin');
    const old = (await call('/auth/login', { email: 'christa@t.test', password: join.password }, undefined, '2.2.2.2')).data.token; const b = { email: 'christa@t.test', password: 'brand-new-pass' };
    expect((await call('/auth/reset', { ...b, code: 'student-code-1' }, undefined, '2.2.2.2')).status).toBe(403); expect((await call('/auth/reset', { ...b, code: 'owner-code-123' }, undefined, '2.2.2.2')).status).toBe(200);
    expect((await call('/me', undefined, old)).status).toBe(401); expect((await call('/auth/login', { email: b.email, password: join.password }, undefined, '2.2.2.2')).status).toBe(401); expect((await call('/auth/login', b, undefined, '2.2.2.2')).status).toBe(200);
  });
  it('slows down guessing', async () => { let s = 0; for (let i = 0; i < 21; i++) s = (await call('/auth/reset', { email: `x${i}@t.test`, password: 'long-enough-1', code: `guess-number-${i}` }, undefined, '3.3.3.3')).status; expect(s).toBe(429); });
  it('ends a session after 90 days', async () => { clock = new Date('2026-12-24T04:00:00Z'); const { token } = (await call('/auth/login', { email: 'christa@t.test', password: 'brand-new-pass' })).data; clock = new Date('2027-03-25T04:00:00Z'); expect((await call('/me', undefined, token)).status).toBe(401); });
});
it('can release twice and keeps a teacher’s edit', async () => {
  expect(ran).toEqual(['001_schema.sql', '002_security.sql', '003_publish_library.sql']); await db.query(`update lessons set title='Edited', version=2 where id='les-art-flag'`); await db.close();
  expect(await migrate(url)).toEqual([]); db = pgDb(url, 1); expect((await db.query(`select title from lessons where id='les-art-flag'`))[0].title).toBe('Edited'); expect((await db.query('select count(*)::int as n from lessons'))[0].n).toBe(192);
});
it('checks the certificate of a hosted database', () => { expect(sslFor('postgres://a:b@ep-x-pooler.ap-southeast-1.aws.neon.tech/db?sslmode=require&channel_binding=require')).toBe('verify-full'); });
