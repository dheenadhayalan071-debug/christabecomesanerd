import type { PGlite } from '@electric-sql/pglite';
import { createApp } from '../server/app';
import type { Db } from '../server/db';
import type { Llm } from '../server/engines/llm';
import { localDb } from '../server/pglite';

export interface World { db: Db; raw: PGlite; clock: { now: Date }; llm: { current: Llm | null }; as: (id: string) => Client; user: (name: string, role?: string) => Promise<string>; advance: (days: number) => void }
export type Client = <T = any>(method: string, path: string, body?: unknown) => Promise<{ status: number; data: T; text: string }>; // eslint-disable-line
export async function world(o: { approve?: boolean; wrap?: (raw: PGlite) => Promise<Db> } = {}): Promise<World> {
  const base = await localDb(); const db = o.wrap ? await o.wrap(base.raw) : base;
  if (o.approve !== false) { await base.query(`update lessons set review_status='approved'`); await base.query(`update questions set review_status='approved'`); }
  const clock = { now: new Date('2026-12-23T04:00:00Z') }; const llm: World['llm'] = { current: null };
  const deps = { db, codes: { signupCode: null, ownerCode: null }, verify: async (t: string) => t === 'bad' ? null : { id: t }, get llm() { return llm.current; }, now: () => new Date(clock.now) };
  const app = createApp(deps);
  const as = (id: string): Client => async (method, path, body) => {
    const r = await app.fetch(new Request(`http://x/api${path}`, { method, headers: { ...(id ? { authorization: `Bearer ${id}` } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }));
    const text = await r.text(); return { status: r.status, data: JSON.parse(text), text };
  };
  const user = async (name: string, role = 'student') => { const [u] = await base.query(`insert into users(email, password_hash) values ($1, 'x') returning id`, [`${name}@t.test`]); await base.query('insert into profiles(id, display_name, role) values ($1,$2,$3)', [u.id, name, role]); return u.id as string; };
  return { db: base, raw: base.raw, clock, llm, as, user, advance: (d) => { clock.now = new Date(+clock.now + d * 86_400_000); } };
}
export async function onboard(c: Client) {
  const me = (await c('GET', '/me')).data;
  return c('PATCH', '/me', { displayName: 'Christa', onboarded: true, exams: me.exams.map((e: { subjectId: string; date: string }) => ({ subjectId: e.subjectId, date: e.date })) });
}
/** Plays a quiz using the real key from the database. `wrong` answers are missed on purpose. */
export async function play(w: World, c: Client, session: any, o: { wrong?: number; confidence?: string } = {}) { // eslint-disable-line
  let i = 0;
  for (const q of session.questions) {
    if (!q.options.length) { await c('POST', `/quiz/${session.id}/answer`, { questionId: q.id, text: 'A full written answer for the test.' }); continue; }
    const [k] = await w.db.query('select correct_option_id as k from question_keys where question_id=$1', [q.id]);
    const optionId = i++ < (o.wrong ?? 0) ? q.options.find((x: { id: string }) => x.id !== k.k).id : k.k;
    const r = await c('POST', `/quiz/${session.id}/answer`, { questionId: q.id, optionId, confidence: o.confidence ?? 'sure' }); if (r.status !== 200) throw new Error(r.text);
  }
  return c('POST', '/quiz/submit', { sessionId: session.id });
}
