import { beforeAll, describe, expect, it } from 'vitest';
import { onboard, play, world, type Client, type World } from './helpers';

let w: World, c: Client, id: string;
beforeAll(async () => { w = await world(); id = await w.user('christa'); c = w.as(id); await onboard(c); });
const plan = async () => (await c('GET', '/dashboard')).data.plan;
const start = async (step: any) => (await c('POST', '/quiz/start', { kind: step.action.kind, subjectId: step.action.subjectId, topicId: step.action.topicId, revisionId: step.action.revisionId })).data; // eslint-disable-line
const step = (p: any, key: string) => p.steps.find((s: any) => s.key === key); // eslint-disable-line

describe('a first day', () => {
  it('uses the official exam dates and plans 60 minutes', async () => {
    const d = (await c('GET', '/dashboard')).data;
    expect(d.nextExam).toMatchObject({ subjectId: 'fine-arts', daysLeft: 63 });
    expect(d.plan.steps.map((s: any) => s.key)).toEqual(['warmup', 'learn', 'challenge', 'exam', 'memory']); // eslint-disable-line
    expect(d.plan.steps.reduce((n: number, s: { minutes: number }) => n + s.minutes, 0)).toBe(60);
    expect(d.internal).toMatchObject({ marks: 160, done: 0 });
  });
  it('can swap the topic, and never runs out', async () => {
    const seen = new Set([(await plan()).topicId]);
    for (let i = 0; i < 30; i++) { const r = await c('POST', '/plan/regenerate'); expect(r.status).toBe(200); seen.add(r.data.topicId); }
    expect(seen.size).toBeGreaterThan(23);
  });
  it('completes every step, once', async () => {
    let p = await plan(); const w1 = await start(step(p, 'warmup')); expect(w1.kind).toBe('diagnostic'); expect(new Set(w1.questions.map((q: any) => q.topicId)).size).toBeGreaterThan(1); // eslint-disable-line
    await play(w, c, w1, { wrong: 6 });
    const t = (await c('GET', `/topics/${p.topicId}`)).data; await c('PATCH', `/lessons/${t.lesson.id}/progress`, { step: 2 });
    expect((await c('GET', `/topics/${p.topicId}`)).data.lesson.step).toBe(2);
    const first = await c('POST', `/lessons/${t.lesson.id}/complete`, { seconds: 300 }); expect(first.data).toMatchObject({ xp: 10, achievements: ['First Lesson'] });
    expect((await c('POST', `/lessons/${t.lesson.id}/complete`, { seconds: 300 })).data.xp).toBe(0);
    const quiz = await start(step(p, 'challenge')); expect((await start(step(p, 'challenge'))).id).toBe(quiz.id);
    const r = await play(w, c, quiz, { wrong: 1 }); expect(r.data).toMatchObject({ passed: true, score: 5, max: 6, reward: { xp: 15 } }); expect(r.data.revisionNote).toContain('tomorrow');
    expect((await c('POST', '/quiz/submit', { sessionId: quiz.id })).data.score).toBe(5);
    const wr = await start(step(p, 'exam')); const wrote = await play(w, c, wr); expect(wrote.data.unmarked).toBe(1);
    const m = await c('POST', `/quiz/${wr.id}/self-mark`, { questionId: wr.questions[0].id, points: [0, 1, 1, 9] }); expect(m.data.pointsHit).toEqual([0, 1]); expect(m.data.score).toBe(2);
    expect((await c('GET', `/results/${wr.id}`)).data).toMatchObject({ unmarked: 0, score: 2 });
    expect((await c('POST', `/topics/${p.topicId}/recall`, { remembered: 4, total: 4 })).data.queued).toBe(false);
    p = await plan(); expect(p.steps.every((s: any) => s.done)).toBe(true); // eslint-disable-line
    expect((await c('GET', '/rewards')).data.level.xp).toBe(25);
  });
});
describe('coming back', () => {
  it('brings a missed topic back next day, pays XP once, and explains why', async () => {
    expect((await c('GET', '/revision')).data[0].due).toBe(false); w.advance(1.01);
    const [r] = (await c('GET', '/revision')).data; expect(r).toMatchObject({ due: true, stage: 0 }); expect(r.reason).toContain('missed 1 of 6');
    const p = await plan(); expect(step(p, 'warmup').action.kind).toBe('revision');
    const s = await start(step(p, 'warmup')); expect(s.questions).toHaveLength(4);
    const done = await play(w, c, s); expect(done.data.reward.xp).toBe(10); expect(done.data.reward.achievements).toContain('Comeback Award'); expect(done.data.revisionNote).toContain('3 days');
    expect((await c('POST', '/quiz/start', { kind: 'revision', revisionId: r.id })).status).toBe(404);
  });
  it('gives each subject a turn in the first week', async () => {
    const subjects = new Set<string>(); for (let i = 0; i < 7; i++) { subjects.add((await plan()).subjectId); w.advance(1); }
    expect(subjects.size).toBe(5);
  });
  it('drops a subject after its exam', async () => { const me = (await c('GET', '/me')).data; await c('PATCH', '/me', { exams: me.exams.map((e: any) => ({ subjectId: e.subjectId, date: e.subjectId === 'history' ? '2027-03-27' : '2026-12-20' })) }); expect((await plan()).subjectId).toBe('history'); await onboard(c); }); // eslint-disable-line
  it('fills the progress page', async () => { const p = (await c('GET', '/progress')).data; expect(p.trend.length).toBeGreaterThan(2); expect(p.accuracy[0].total).toBeGreaterThan(5); expect(p.weakClosed).toBe(1); expect(p.lessonsReady).toBe(192); });
});
describe('timed papers', () => {
  const mini = async () => (await c('GET', '/exams')).data.find((m: any) => m.id === 'economics-mini'); // eslint-disable-line
  it('has a short paper for each subject and an honest full one', async () => { const all = (await c('GET', '/exams')).data; expect(all.filter((m: any) => m.available && !m.full)).toHaveLength(5); expect(all.filter((m: any) => m.available && m.full).map((m: any) => m.id)).toEqual(['fine-arts-full']); }); // eslint-disable-line
  it('builds the full Painting paper to the CBSE pattern', async () => {
    const s = (await c('POST', '/exams/start', { mockId: 'fine-arts-full' })).data; const marks = s.questions.map((q: any) => q.marks); // eslint-disable-line
    expect([1, 2, 6].map((m) => marks.filter((x: number) => x === m).length)).toEqual([8, 5, 2]); expect(marks.reduce((a: number, b: number) => a + b, 0)).toBe(30);
    expect((await c('POST', '/exams/submit', { sessionId: s.id, answers: {} })).status).toBe(200);
  });
  it('autosaves, hides answers, marks, and pays once', async () => {
    const s = (await c('POST', '/exams/start', { mockId: 'economics-mini' })).data; expect(s.questions).toHaveLength(10);
    expect((await c('POST', `/quiz/${s.id}/answer`, { questionId: s.questions[0].id, optionId: s.questions[0].options[0].id })).status).toBe(409);
    expect((await c('POST', `/quiz/${s.id}/hint`, { questionId: s.questions[0].id, n: 0 })).status).toBe(409);
    expect((await c('POST', '/tutor/chat', { topicId: 'eco-money', mode: 'explain', message: 'Explain this topic simply.' })).status).toBe(409);
    const answers = Object.fromEntries(s.questions.map((q: any) => [q.id, q.options.length ? { optionId: q.options[0].id } : { text: 'My answer.' }])); // eslint-disable-line
    expect((await c('PUT', `/exams/${s.id}/draft`, { answers })).status).toBe(200);
    expect((await mini()).openSessionId).toBe(s.id); expect((await c('GET', `/quiz/${s.id}`)).data.answers).toEqual(answers);
    const r = (await c('POST', '/exams/submit', { sessionId: s.id, answers })).data; expect(r).toMatchObject({ max: 15, unmarked: 2, reward: { xp: 50 } });
    expect((await c('POST', '/exams/submit', { sessionId: s.id })).data.score).toBe(r.score); expect((await mini()).best.max).toBe(15);
  });
  it('uses the autosave, not late answers, after time is up', async () => {
    const s = (await c('POST', '/exams/start', { mockId: 'economics-mini' })).data; const q = s.questions[0]; const [k] = await w.db.query('select correct_option_id as k from question_keys where question_id=$1', [q.id]);
    await c('PUT', `/exams/${s.id}/draft`, { answers: { [q.id]: { optionId: k.k } } }); w.advance(0.1);
    expect((await c('PUT', `/exams/${s.id}/draft`, { answers: {} })).status).toBe(409);
    const late = Object.fromEntries(await Promise.all(s.questions.slice(1, 8).map(async (x: any) => [x.id, { optionId: (await w.db.query('select correct_option_id as k from question_keys where question_id=$1', [x.id]))[0].k }]))); // eslint-disable-line
    const r = (await c('POST', '/exams/submit', { sessionId: s.id, answers: late })).data; expect(r.score).toBe(1); expect(r.reward.xp).toBe(0);
  });
});
