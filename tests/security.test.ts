import { beforeAll, describe, expect, it } from 'vitest';
import { onboard, play, world, type Client, type World } from './helpers';

let w: World, a: Client, b: Client, ida: string, idb: string;
beforeAll(async () => { w = await world(); ida = await w.user('a'); idb = await w.user('b'); a = w.as(ida); b = w.as(idb); await onboard(a); await onboard(b); });
const sql = (id: string | null, q: string) => w.raw.transaction(async (t) => { await t.query(`select set_config('request.jwt.claims', $1, true)`, [id ? JSON.stringify({ sub: id }) : '']); await t.exec(`set local role ${id ? 'authenticated' : 'anon'}`); return (await t.query(q)).rows; });

describe('API', () => {
  it('needs a sign-in everywhere', async () => { for (const p of ['/me', '/dashboard', '/subjects', '/revision', '/progress', '/admin/content']) { expect((await w.as('')('GET', p)).status).toBe(401); expect((await w.as('bad')('GET', p)).status).toBe(401); } });
  it('never sends a key before the answer', async () => {
    const s = await a('POST', '/quiz/start', { kind: 'topic', topicId: 'eco-multiplier' }); expect(s.text).not.toMatch(/correctOption|explanation|modelAnswer|correct_option/); expect(s.data.feedback).toEqual({});
    const m = await a('POST', '/exams/start', { mockId: 'history-mini' }); expect(m.text).not.toMatch(/correctOption|explanation|modelAnswer/);
    const wr = await a('POST', '/quiz/start', { kind: 'written', topicId: 'eco-multiplier' }); expect(wr.text).not.toContain('Defines the multiplier');
    const one = (await a('POST', `/quiz/${s.data.id}/answer`, { questionId: s.data.questions[0].id, optionId: s.data.questions[0].options[0].id })).data; expect(one.correctOptionId).toBeTruthy();
    expect(Object.keys((await a('GET', `/quiz/${s.data.id}`)).data.feedback)).toEqual([s.data.questions[0].id]);
    expect((await a('POST', `/quiz/${s.data.id}/answer`, { questionId: s.data.questions[0].id, optionId: one.correctOptionId })).data.correct).toBe(one.correct);
    expect((await a('POST', '/quiz/submit', { sessionId: s.data.id })).status).toBe(409);
  });
  it('keeps students apart', async () => {
    const s = (await a('POST', '/quiz/start', { kind: 'topic', topicId: 'eco-money' })).data; const q = s.questions[0];
    for (const [m, p, x] of [['GET', `/quiz/${s.id}`], ['GET', `/results/${s.id}`], ['POST', `/quiz/${s.id}/answer`, { questionId: q.id, optionId: q.options[0].id }], ['POST', `/quiz/${s.id}/hint`, { questionId: q.id, n: 0 }], ['POST', '/quiz/submit', { sessionId: s.id }], ['PUT', `/exams/${s.id}/draft`, { answers: {} }]] as const) expect((await b(m, p, x)).status, p).toBe(404);
    await play(w, a, s, { wrong: 2 }); expect((await b('GET', '/revision')).data).toEqual([]); const [r] = (await a('GET', '/revision')).data; expect((await b('POST', '/quiz/start', { kind: 'revision', revisionId: r.id })).status).toBe(404);
  });
  it('rejects bad input without a server error', async () => {
    expect((await a('GET', '/quiz/not-a-uuid')).status).toBe(404); expect((await a('GET', '/topics/nope')).status).toBe(404); expect((await a('PATCH', '/me', { role: 'admin' })).status).toBe(400);
    expect((await a('PATCH', '/me', { exams: [{ subjectId: 'economics', date: '2027-02-31' }] })).status).toBe(400); expect((await a('POST', '/quiz/start', { kind: 'mock' })).status).toBe(400);
    expect((await a('POST', '/topics/eco-money/recall', { remembered: 9, total: 2 })).status).toBe(400); expect((await a('POST', '/quiz/start', { kind: 'topic', topicId: "x' or 1=1 --" })).status).toBe(404); expect((await a('GET', '/nope')).status).toBe(404);
  });
  it('pays XP once when requests race', async () => { const rs = await Promise.all([1, 2, 3, 4].map(() => b('POST', '/lessons/les-eco-money/complete', { seconds: 9 }))); expect(rs.map((r) => r.data.xp).sort()).toEqual([0, 0, 0, 10]); });
  it('limits the tutor', async () => { let last = 0; for (let i = 0; i < 21; i++) last = (await b('POST', '/tutor/chat', { topicId: 'eco-money', mode: 'revise', message: 'Help me revise the key points.' })).status; expect(last).toBe(429); });
});
describe('database rules', () => {
  it('has row security on every table', async () => { expect(await w.db.query(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and not relrowsecurity`)).toEqual([]); });
  it('lets a student see only their own rows', async () => {
    for (const t of ['attempts', 'mastery', 'quiz_sessions', 'xp_transactions', 'revision_queue', 'mock_attempts']) for (const r of await sql(idb, `select profile_id from ${t}`) as { profile_id: string }[]) expect(r.profile_id).toBe(idb);
    expect(await sql(idb, 'select id from profiles')).toEqual([{ id: idb }]); expect((await sql(ida, 'select id from attempts')).length).toBeGreaterThan(0);
  });
  it('hides keys and settings, and blocks every write', async () => {
    for (const q of ['select * from question_keys', 'select * from app_settings', 'select * from content_versions', `update profiles set role='admin'`, `insert into xp_transactions(profile_id,action,label,amount,idempotency_key) values ('${idb}','x','x',999,'x')`, 'delete from attempts', 'update mastery set score=100', 'select handle_new_user()']) await expect(sql(idb, q), q).rejects.toThrow();
    for (const t of ['subjects', 'lessons', 'profiles', 'questions']) await expect(sql(null, `select * from ${t}`)).rejects.toThrow(/permission denied/);
  });
  it('shows only approved lessons', async () => { await w.db.query(`update lessons set review_status='pending' where id='les-art-flag'`); const rows = await sql(ida, 'select id from lessons') as { id: string }[]; expect(rows).toHaveLength(22); expect(await sql(ida, `select * from lesson_chunks where lesson_id='les-art-flag'`)).toEqual([]); await w.db.query(`update lessons set review_status='approved' where id='les-art-flag'`); });
});
