import { beforeAll, describe, expect, it } from 'vitest';
import { onboard, play, world, type Client, type World } from './helpers';

let w: World, a: Client, b: Client, ida: string, idb: string;
beforeAll(async () => { w = await world(); ida = await w.user('a'); idb = await w.user('b'); a = w.as(ida); b = w.as(idb); await onboard(a); await onboard(b); });

describe('API', () => {
  it('opens Christa’s student space automatically but protects teacher review', async () => {
    for (const p of ['/me', '/dashboard', '/subjects', '/revision', '/progress']) expect((await w.as('')('GET', p)).status).toBe(200);
    expect((await w.as('')('GET', '/me')).data).toMatchObject({ displayName: 'Christa', role: 'student' });
    const subjects = await w.as('')('GET', '/subjects');
    expect(subjects.data.every((s: { topicsReady: number }) => s.topicsReady > 0)).toBe(true);
    expect((await w.as('')('GET', '/topics/eco-multiplier')).data.lesson).toBeTruthy();
    expect((await w.as('')('GET', '/admin/content')).status).toBe(401);
    for (const p of ['/me', '/dashboard', '/subjects', '/revision', '/progress', '/admin/content']) expect((await w.as('bad')('GET', p)).status).toBe(401);
  });
  it('never sends a key before the answer', async () => {
    const s = await a('POST', '/quiz/start', { kind: 'topic', topicId: 'eco-multiplier' }); expect(s.text).not.toMatch(/correctOption|explanation|modelAnswer|correct_option/); expect(s.data.feedback).toEqual({});
    const m = await a('POST', '/exams/start', { mockId: 'history-mini' }); expect(m.text).not.toMatch(/correctOptionId|correct_option|pointsHit|correctAnswer|modelAnswer/);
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
  it('gives any other role nothing', async () => {
    await w.raw.exec('create role outsider nologin; grant usage on schema public to outsider');
    for (const t of ['users', 'sessions', 'profiles', 'question_keys', 'lessons', 'attempts']) await expect(w.raw.transaction(async (x) => { await x.exec('set local role outsider'); await x.query(`select * from ${t}`); }), t).rejects.toThrow(/permission denied/);
  });
  it('shows a student only approved lessons', async () => { await w.db.query(`update lessons set review_status='pending' where topic_id='art-flag'`); expect((await a('GET', '/topics/art-flag')).data.lesson).toBeNull(); await w.db.query(`update lessons set review_status='approved' where topic_id='art-flag'`); expect((await a('GET', '/topics/art-flag')).data.lesson).toBeTruthy(); });
});
