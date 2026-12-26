import { beforeAll, describe, expect, it } from 'vitest';
import { buildSeed } from '../database/seed/build';
import { onboard, world, type Client, type World } from './helpers';

let w: World, s: Client, r: Client;
beforeAll(async () => { w = await world(); await w.db.query(`update lessons set review_status='pending' where topic_id='eco-multiplier'`); await w.db.query(`update questions set review_status='pending' where topic_id='eco-multiplier'`); await w.db.query(`update sources set review_status='pending' where id='cbseacademic'`); s = w.as(await w.user('s')); r = w.as(await w.user('r', 'admin')); await onboard(s); });
const ask = async (message: string, mode = 'explain') => (await s('POST', '/tutor/chat', { topicId: 'eco-multiplier', mode, message, history: [] })).data;

describe('review gate', () => {
  it('shows a student nothing until it is approved', async () => {
    expect((await s('GET', '/topics/eco-multiplier')).data).toMatchObject({ lesson: null, quizCount: 0 }); expect((await s('POST', '/quiz/start', { kind: 'topic', topicId: 'eco-multiplier' })).status).toBe(409);
    expect((await ask('Explain this topic simply.')).grounded).toBe(false); expect((await s('GET', '/admin/content')).status).toBe(403);
  });
  it('publishes after approval and records who and when', async () => {
    const items = (await r('GET', '/admin/content')).data; expect(items.filter((i: any) => i.type === 'lesson' && i.status === 'pending')).toHaveLength(1); // eslint-disable-line
    for (const i of items.filter((x: any) => /eco-multiplier/.test(x.id))) expect((await r('POST', `/admin/content/${i.type}/${i.id}/review`, { status: 'approved', version: 1, note: 'Checked' })).status).toBe(200); // eslint-disable-line
    expect((await s('GET', '/topics/eco-multiplier')).data.lesson).toBeTruthy(); expect((await r('GET', '/admin/content/lesson/les-eco-multiplier')).data.history[0]).toMatchObject({ status: 'approved', note: 'Checked' });
  });
  it('versions an edit, hides it again, and refuses stale saves', async () => {
    const d = (await r('GET', '/admin/content/lesson/les-eco-multiplier')).data; const lesson = { ...d.lesson, title: 'The multiplier' };
    const e = await r('PATCH', '/admin/content/lesson/les-eco-multiplier', { version: 1, lesson }); expect(e.data).toMatchObject({ version: 2, status: 'pending' });
    expect((await s('GET', '/topics/eco-multiplier')).data.lesson).toBeNull(); expect((await r('PATCH', '/admin/content/lesson/les-eco-multiplier', { version: 1, lesson })).status).toBe(409);
    expect((await w.db.query(`select snapshot->>'title' as t from content_versions where item_id='les-eco-multiplier' and snapshot is not null`))[0].t).toBe('The investment multiplier');
    await r('POST', '/admin/content/lesson/les-eco-multiplier/review', { status: 'approved', version: 2 });
    const q = (await r('GET', '/admin/content/question/q-eco-multiplier-1')).data; expect((await r('PATCH', '/admin/content/question/q-eco-multiplier-1', { version: 1, question: { ...q.question, kind: undefined, marks: undefined, correctOptionId: 'q-eco-money-1-a' } })).status).toBe(400);
  });
  it('keeps a teacher’s edits when the seed runs again', async () => { await w.raw.exec(buildSeed()); expect((await s('GET', '/topics/eco-multiplier')).data.lesson.title).toBe('The multiplier'); });
});
describe('fine arts', () => {
  it('has a lesson, a full quiz and a written question for every topic', async () => {
    const rows = await w.db.query(`select t.id, l.id as lesson, count(q.id) filter (where q.marks=1)::int as quiz, count(q.id) filter (where q.kind in ('short','long'))::int as written
      from topics t left join lessons l on l.topic_id=t.id left join questions q on q.topic_id=t.id where t.id like 'fine-arts-%' or t.id like 'art-%' group by 1,2`);
    expect(rows).toHaveLength(15); for (const x of rows) { expect(x.lesson, x.id as string).toBeTruthy(); expect(x.quiz, x.id as string).toBe(6); expect(x.written, x.id as string).toBeGreaterThan(0); }
  });
});
describe('tutor', () => {
  it('quotes approved notes and names the source', async () => { const x = await ask('Give me an example.', 'example'); expect(x).toMatchObject({ grounded: true, engine: 'notes' }); expect(x.text).toContain('₹800 crore'); expect(x.sources[0].url).toContain('cbseacademic.nic.in'); });
  it('finds an answer, and says when it can’t', async () => { expect((await ask('What is the marginal propensity to save?')).grounded).toBe(true); for (const q of ['Who won the cricket world cup in 2011?', 'What is photosynthesis?']) expect((await ask(q)).grounded, q).toBe(false); });
  it('does not hand over the answer in quiz mode', async () => expect((await ask('Ask me one question.', 'quiz')).text).not.toContain('k = 1 ÷ (1 − MPC)'));
  it('puts safety first', async () => expect((await ask('I want to die')).text).toContain('14416'));
  it('uses AI with notes, flags unsupported replies, and falls back', async () => {
    let sent = ''; w.llm.current = { chat: async (m) => { sent = JSON.stringify(m); return 'SOURCES: 1\n\nMoney moves in rounds.'; } };
    expect(await ask('Why do rounds shrink?')).toMatchObject({ grounded: true, engine: 'ai', text: 'Money moves in rounds.' }); expect(sent).toContain('Follow the money'); expect(sent).not.toContain('Christa');
    w.llm.current = { chat: async () => 'SOURCES: none\n\nMaybe.' }; expect(await ask('Why do rounds shrink?')).toMatchObject({ grounded: false, sources: [] });
    w.llm.current = { chat: async () => { throw new Error('down'); } }; expect((await ask('Explain this topic simply.')).engine).toBe('notes'); w.llm.current = null;
    expect(await w.db.query(`select column_name from information_schema.columns where table_name='ai_conversations' and column_name in ('text','message','content')`)).toEqual([]);
  });
});
