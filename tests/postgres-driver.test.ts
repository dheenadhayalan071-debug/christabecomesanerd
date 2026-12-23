// The deployed API talks to Supabase through postgres.js. This runs the main
// writes through that driver, over a real socket, to catch encoding mistakes.
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { afterAll, expect, it } from 'vitest';
import { pgDb, type Db } from '../server/db';
import { onboard, play, world } from './helpers';
let server: PGLiteSocketServer | undefined, db: Db | undefined;
afterAll(async () => { await db?.close(); await server?.stop(); });
it('runs a journey through postgres.js', async () => {
  const w = await world({ wrap: async (raw) => { server = new PGLiteSocketServer({ db: raw, port: 55433, host: '127.0.0.1', maxConnections: 4 }); await server.start(); return (db = pgDb('postgres://postgres:x@127.0.0.1:55433/postgres', 1)); } });
  const c = w.as(await w.user('pg')); expect((await onboard(c)).status).toBe(200); const p = (await c('PATCH', '/me', { interests: ['cats', 'art'], companion: false })).data; expect(p).toMatchObject({ interests: ['cats', 'art'], companion: false });
  const plan = (await c('GET', '/dashboard')).data.plan; expect(plan.steps).toHaveLength(5); expect((await c('POST', '/plan/regenerate')).data.topicId).not.toBe(plan.topicId);
  const s = (await c('POST', '/quiz/start', { kind: 'topic', topicId: 'eco-money' })).data; const r = await play(w, c, s, { wrong: 1 }); expect(r.data).toMatchObject({ score: 5, reward: { xp: 15 } });
  const m = (await c('POST', '/exams/start', { mockId: 'geography-mini' })).data; const answers = { [m.questions[9].id]: { text: 'Written “answer”.' } }; await c('PUT', `/exams/${m.id}/draft`, { answers }); expect((await c('GET', `/quiz/${m.id}`)).data.answers).toEqual(answers);
  expect((await c('POST', '/exams/submit', { sessionId: m.id })).data.unmarked).toBe(1); await c('POST', `/quiz/${m.id}/self-mark`, { questionId: m.questions[9].id, points: [0, 2] }); expect((await c('GET', `/results/${m.id}`)).data.score).toBe(2);
  for (const path of ['/progress', '/rewards', '/subjects/economics/chapters', '/topics/eco-money', '/revision', '/exams']) expect((await c('GET', path)).status, path).toBe(200);
}, 60_000);
