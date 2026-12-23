import { Hono } from 'hono';
import { z } from 'zod';
import type { ChapterRow, Dashboard, InternalItem, MockInfo, Profile, ProgressData, RevisionItem, RewardsData, SourceInfo, SubjectCard, SubjectDetail, TopicDetail, TopicRow } from '../../shared/types.js';
import { iso, j, textArray, type Q, type Row } from '../db.js';
import { ApiErr, body, notFound, rateLimit, visible, type Env, type Me } from '../http.js';
import { daysBetween, LEVELS, levelFor } from '../engines/learning.js';
import { getPlan } from '../engines/plan.js';
import { logStudy, reward, schedule, tick, today, xpTotal } from '../engines/progress.js';
import { answer, hint, loadSession, result, selfMark, startMock, startQuiz, submit, toSession, GRACE_MS } from '../engines/sessions.js';
import { tutor } from '../engines/tutor.js';

export const student = new Hono<Env>();
const uuid = z.uuid(), id = z.string().min(1).max(120), day = z.iso.date();
const answerValue = z.object({ optionId: id.optional(), text: z.string().max(12_000).optional(), confidence: z.enum(['sure', 'unsure', 'guess']).optional() });
const answers = z.record(id, answerValue).refine((r) => Object.keys(r).length <= 60, 'too many answers');
const PATH = `join chapters c on c.id=t.chapter_id join units u on u.id=c.unit_id join books b on b.id=u.book_id join subjects s on s.id=b.subject_id`;
export const source = (r: Row | undefined): SourceInfo | null => r?.src_id ? { id: r.src_id, authority: r.authority, title: r.src_title, url: r.url, edition: r.edition, section: r.section, accessedAt: iso(r.accessed_at), reviewStatus: r.src_status } : null;
export const SRC = `x.id as src_id, x.authority, x.title as src_title, x.url, x.edition, x.section, x.accessed_at, x.review_status as src_status`;

async function profile(q: Q, me: Me): Promise<Profile> {
  const ex = await q.query(`select s.id, s.name, s.official_exam_date::text as official, case when e.subject_id is null then s.official_exam_date else e.exam_date end::text as d from subjects s
    left join student_exams e on e.subject_id=s.id and e.profile_id=$1 order by s.sort`, [me.id]);
  return { id: me.id, displayName: me.displayName, role: me.role, dailyMinutes: me.dailyMinutes, interests: me.interests, companion: me.companion, reduceMotion: me.reduceMotion, timezone: me.timezone, onboarded: !!me.onboardedAt,
    exams: ex.map((e) => ({ subjectId: e.id, subjectName: e.name, date: e.d, officialDate: e.official })) };
}
student.get('/me', async (c) => c.json(await profile(c.var.deps.db, c.var.me)));
student.patch('/me', async (c) => {
  const { db, now } = c.var.deps, me = c.var.me;
  const b = await body(c, z.object({ displayName: z.string().trim().min(1).max(60), dailyMinutes: z.number().int().min(15).max(180), interests: z.array(z.string().max(40)).max(12), companion: z.boolean(), reduceMotion: z.boolean(), onboarded: z.literal(true),
    exams: z.array(z.object({ subjectId: id, date: day.nullable() })).max(10) }).partial().strict());
  await db.tx(async (q) => {
    await q.query(`update profiles set display_name=coalesce($2,display_name), daily_minutes=coalesce($3::int,daily_minutes), interests=case when $4::text is null then interests else ${textArray(4)} end,
      companion=coalesce($5::boolean,companion), reduce_motion=coalesce($6::boolean,reduce_motion), onboarded_at=case when $7::boolean then coalesce(onboarded_at,$8::timestamptz) else onboarded_at end where id=$1`,
      [me.id, b.displayName ?? null, b.dailyMinutes ?? null, b.interests ? j(b.interests) : null, b.companion ?? null, b.reduceMotion ?? null, b.onboarded ?? false, iso(now())]);
    for (const e of b.exams ?? []) {
      const r = await q.query(`insert into student_exams(profile_id, subject_id, exam_date) select $1, id, $3::date from subjects where id=$2 on conflict (profile_id, subject_id) do update set exam_date=excluded.exam_date returning subject_id`, [me.id, e.subjectId, e.date]);
      if (!r.length) throw notFound('That subject');
    }
    // New dates change priorities: rebuild today's plan unless she has begun it.
    if (b.exams) await q.query(`delete from daily_plans where profile_id=$1 and local_date=$2::date and done='{}'`, [me.id, today(me, now())]);
  });
  const next: Me = { ...me, displayName: b.displayName ?? me.displayName, dailyMinutes: b.dailyMinutes ?? me.dailyMinutes, interests: b.interests ?? me.interests, companion: b.companion ?? me.companion, reduceMotion: b.reduceMotion ?? me.reduceMotion, onboardedAt: me.onboardedAt ?? (b.onboarded ? iso(now()) : null) };
  return c.json(await profile(db, next));
});

async function cards(q: Q, me: Me, now: Date): Promise<SubjectCard[]> {
  const rows = await q.query(`select s.id, s.name, s.code, s.theory_marks::int, s.internal_marks::int, e.exam_date::text as exam, count(t.id)::int as total, count(l.id)::int as ready, count(p.completed_at)::int as learned, coalesce(sum(m.score),0)::int as pts,
      exists(select 1 from quiz_sessions d where d.profile_id=$1 and d.subject_id=s.id and d.kind='diagnostic' and d.submitted_at is not null) as diagnosed
    from subjects s join books b on b.subject_id=s.id join units u on u.book_id=b.id join chapters c on c.unit_id=u.id join topics t on t.chapter_id=c.id
    left join lessons l on l.topic_id=t.id and ${visible(me, 'l.review_status')} left join lesson_progress p on p.lesson_id=l.id and p.profile_id=$1
    left join mastery m on m.topic_id=t.id and m.profile_id=$1 left join student_exams e on e.subject_id=s.id and e.profile_id=$1 group by s.id, e.exam_date order by s.sort`, [me.id]);
  return rows.map((r) => ({ id: r.id, name: r.name, code: r.code, theoryMarks: r.theory_marks, internalMarks: r.internal_marks, topicsTotal: r.total, topicsReady: r.ready, topicsLearned: r.learned, diagnosed: r.diagnosed,
    // Measured against the whole syllabus, not just the topics that have lessons.
    mastery: r.pts ? Math.max(1, Math.round(r.pts / r.total)) : 0, examDate: r.exam, daysLeft: r.exam ? daysBetween(today(me, now), r.exam) : null }));
}
async function revisions(q: Q, me: Me, now: Date): Promise<RevisionItem[]> {
  const rows = await q.query(`select r.*, t.title, s.id as sid, s.name from revision_queue r join topics t on t.id=r.topic_id ${PATH} join lessons l on l.topic_id=t.id and ${visible(me, 'l.review_status')}
    where r.profile_id=$1 and r.status='open' order by r.due_at, r.weak desc`, [me.id]);
  return rows.map((r) => ({ id: r.id, topicId: r.topic_id, topicTitle: r.title, subjectId: r.sid, subjectName: r.name, reason: r.reason, stage: r.stage, dueAt: iso(r.due_at), due: +new Date(r.due_at) <= +now }));
}
const achievements = async (q: Q, me: Me) => (await q.query('select a.*, s.earned_at from achievements a left join student_achievements s on s.achievement_id=a.id and s.profile_id=$1 order by a.sort', [me.id]))
  .map((a) => ({ id: a.id, title: a.title, description: a.description, earnedAt: a.earned_at ? iso(a.earned_at) : null }));

student.get('/dashboard', async (c) => {
  const { db, now } = c.var.deps, me = c.var.me, t = now();
  const plan = await db.tx((q) => getPlan(q, me, t));
  const [prof, xp, subjects, items, ach] = [await profile(db, me), await xpTotal(db, me.id), await cards(db, me, t), await revisions(db, me, t), await achievements(db, me)];
  const next = subjects.filter((s) => s.daysLeft !== null && s.daysLeft >= 0).sort((a, b) => a.daysLeft! - b.daysLeft!)[0];
  const results = await db.query(`select id, title, kind, subject_id, score::float8, max_score::float8, submitted_at from quiz_sessions where profile_id=$1 and submitted_at is not null and max_score > 0 order by submitted_at desc limit 5`, [me.id]);
  const [weak] = await db.query(`select t.id, t.title, s.name, m.score::int from mastery m join topics t on t.id=m.topic_id ${PATH} where m.profile_id=$1 and m.score < 60 order by m.score, t.id limit 1`, [me.id]);
  const [int] = await db.query(`select count(*)::int as total, count(*) filter (where p.done >= i.target)::int as done, (select sum(internal_marks) from subjects)::int as marks,
    (select value#>>'{}' from app_settings where key='internal_window') as win from internal_items i left join internal_progress p on p.item_id=i.id and p.profile_id=$1`, [me.id]);
  const out: Dashboard = { profile: prof, level: levelFor(xp), plan, subjects, nextExam: next ? { subjectId: next.id, name: next.name, date: next.examDate!, daysLeft: next.daysLeft! } : null,
    revision: { due: items.filter((i) => i.due).length, items }, achievements: ach.filter((a) => a.earnedAt).sort((a, b) => b.earnedAt!.localeCompare(a.earnedAt!)),
    results: results.map((r) => ({ sessionId: r.id, title: r.title, kind: r.kind, subjectId: r.subject_id, score: r.score, max: r.max_score, at: iso(r.submitted_at) })),
    weakest: weak ? { topicId: weak.id, title: weak.title, subjectName: weak.name, score: weak.score } : null, internal: { done: int.done, total: int.total, marks: int.marks, window: int.win ?? '' } };
  return c.json(out);
});
student.post('/plan/regenerate', async (c) => { const { db, now } = c.var.deps; return c.json(await db.tx((q) => getPlan(q, c.var.me, now(), true))); });

student.get('/subjects', async (c) => c.json(await cards(c.var.deps.db, c.var.me, c.var.deps.now())));
student.get('/subjects/:id/chapters', async (c) => {
  const { db, now } = c.var.deps, me = c.var.me, sid = c.req.param('id');
  const card = (await cards(db, me, now())).find((s) => s.id === sid); if (!card) throw notFound('That subject');
  const [s] = await db.query(`select s.academic_year, s.internal_label, s.paper_minutes::int, s.identity_note, ${SRC} from subjects s left join sources x on x.id=s.source_id where s.id=$1`, [sid]);
  const rows = await db.query(`select b.id as bid, b.title as btitle, u.id as uid, u.title as utitle, u.marks::int as umarks, c.id as cid, c.number, c.title as ctitle, c.note, t.id, t.title, l.review_status, p.completed_at is not null as learned, coalesce(m.score,0)::int as score, coalesce(m.level,'new') as level
    from topics t ${PATH} left join lessons l on l.topic_id=t.id and ${visible(me, 'l.review_status')} left join lesson_progress p on p.lesson_id=l.id and p.profile_id=$2 left join mastery m on m.topic_id=t.id and m.profile_id=$2
    where s.id=$1 order by b.sort, u.sort, c.sort, t.sort`, [sid, me.id]);
  const books: SubjectDetail['books'] = [];
  for (const r of rows) {
    let b = books.find((x) => x.id === r.bid); if (!b) books.push(b = { id: r.bid, title: r.btitle, units: [] });
    let u = b.units.find((x) => x.id === r.uid); if (!u) b.units.push(u = { id: r.uid, title: r.utitle, marks: r.umarks, chapters: [] });
    let ch: ChapterRow | undefined = u.chapters.find((x) => x.id === r.cid); if (!ch) u.chapters.push(ch = { id: r.cid, number: r.number, title: r.ctitle, note: r.note, topics: [], canTest: false });
    ch.topics.push({ id: r.id, title: r.title, ready: !!r.review_status, learned: r.learned, mastery: r.score, level: r.level, reviewStatus: r.review_status } satisfies TopicRow);
  }
  for (const b of books) for (const u of b.units) for (const ch of u.chapters) ch.canTest = ch.topics.every((t) => t.ready);
  const internal = await db.query('select i.*, coalesce(p.done,0)::int as done from internal_items i left join internal_progress p on p.item_id=i.id and p.profile_id=$2 where i.subject_id=$1 order by i.sort', [sid, me.id]);
  const out: SubjectDetail = { subject: { ...card, academicYear: s.academic_year, internalLabel: s.internal_label, paperMinutes: s.paper_minutes, identityNote: s.identity_note }, books, internal: internal.map(item), source: source(s) };
  return c.json(out);
});
const item = (r: Row): InternalItem => ({ id: r.id, title: r.title, detail: r.detail, marks: r.marks, target: r.target, done: r.done });
student.patch('/internal/:id', async (c) => {
  const { db, now } = c.var.deps, me = c.var.me; const { done } = await body(c, z.object({ done: z.number().int().min(0).max(99) }));
  const [i] = await db.query('select * from internal_items where id=$1', [c.req.param('id')]); if (!i) throw notFound('That item');
  const n = Math.min(done, i.target);
  await db.query('insert into internal_progress(profile_id, item_id, done, updated_at) values ($1,$2,$3::int,$4) on conflict (profile_id, item_id) do update set done=excluded.done, updated_at=excluded.updated_at', [me.id, i.id, n, iso(now())]);
  return c.json(item({ ...i, done: n }));
});
student.get('/topics/:id', async (c) => {
  const { db } = c.var.deps, me = c.var.me, tid = c.req.param('id');
  const [t] = await db.query(`select t.*, c.title as ctitle, s.id as sid, s.name, coalesce(m.score,0)::int as score, coalesce(m.level,'new') as level,
    (select least(6,count(*)) from questions q where q.topic_id=t.id and q.kind in ('mcq','assertion_reason','source') and ${visible(me, 'q.review_status')})::int as quiz,
    (select count(*) from questions q where q.topic_id=t.id and q.kind in ('short','long') and ${visible(me, 'q.review_status')})::int as written from topics t ${PATH} left join mastery m on m.topic_id=t.id and m.profile_id=$2 where t.id=$1`, [tid, me.id]);
  if (!t) throw notFound('That topic');
  const [l] = await db.query(`select l.*, coalesce(p.step,0)::int as step, p.completed_at, ${SRC} from lessons l left join sources x on x.id=l.source_id left join lesson_progress p on p.lesson_id=l.id and p.profile_id=$2 where l.topic_id=$1 and ${visible(me, 'l.review_status')}`, [tid, me.id]);
  const out: TopicDetail = { id: t.id, title: t.title, subjectId: t.sid, subjectName: t.name, chapterTitle: t.ctitle, objectives: t.objectives, prerequisites: t.prerequisites, mastery: t.score, level: t.level, quizCount: t.quiz, writtenCount: t.written,
    lesson: l ? { id: l.id, title: l.title, minutes: l.minutes, blocks: l.blocks, cards: l.cards, reviewStatus: l.review_status, version: l.version, sourceRef: l.source_ref, source: source(l), step: l.step, completed: !!l.completed_at } : null };
  return c.json(out);
});
const lessonOf = async (q: Q, me: Me, lid: string) => { const [l] = await q.query(`select id, topic_id, title from lessons where id=$1 and ${visible(me, 'review_status')}`, [lid]); if (!l) throw notFound('That lesson'); return l; };
student.patch('/lessons/:id/progress', async (c) => {
  const { db, now } = c.var.deps, me = c.var.me; const { step } = await body(c, z.object({ step: z.number().int().min(0).max(50) })); const l = await lessonOf(db, me, c.req.param('id'));
  await db.query('insert into lesson_progress(profile_id, lesson_id, step, updated_at) values ($1,$2,$3::int,$4) on conflict (profile_id, lesson_id) do update set step=excluded.step, updated_at=excluded.updated_at', [me.id, l.id, step, iso(now())]);
  return c.json({ ok: true });
});
student.post('/lessons/:id/complete', async (c) => {
  const { db, now } = c.var.deps, me = c.var.me, t = now(); const { seconds } = await body(c, z.object({ seconds: z.number().min(0).max(86_400) }));
  return c.json(await db.tx(async (q) => {
    const l = await lessonOf(q, me, c.req.param('id'));
    await q.query('insert into lesson_progress(profile_id, lesson_id, completed_at, updated_at) values ($1,$2,$3,$3) on conflict (profile_id, lesson_id) do update set completed_at=coalesce(lesson_progress.completed_at,excluded.completed_at), updated_at=excluded.updated_at', [me.id, l.id, iso(t)]);
    await logStudy(q, me, t, 'lesson', l.topic_id, seconds); await tick(q, me, t, 'learn', l.topic_id);
    return reward(q, me, t, [{ action: 'lesson', label: `Lesson finished: ${l.title}`, amount: 10, key: `lesson:${l.id}` }]);
  }));
});
student.post('/topics/:id/recall', async (c) => {
  const { db, now } = c.var.deps, me = c.var.me, t = now(), tid = c.req.param('id'); const b = await body(c, z.object({ remembered: z.number().int().min(0).max(50), total: z.number().int().min(1).max(50) }).refine((x) => x.remembered <= x.total, 'remembered is more than total'));
  return c.json(await db.tx(async (q) => {
    const [l] = await q.query(`select id from lessons where topic_id=$1 and ${visible(me, 'review_status')}`, [tid]); if (!l) throw notFound('That topic');
    const queued = b.remembered / b.total < 0.7;
    await schedule(q, me, t, tid, { passed: !queued, sure: true, reason: queued ? `You remembered ${b.remembered} of ${b.total} cards.` : 'A quick check that it stayed with you.' });
    await logStudy(q, me, t, 'recall', tid, 0);
    const [p] = await q.query('select topic_id from daily_plans where profile_id=$1 and local_date=$2::date', [me.id, today(me, t)]);
    await tick(q, me, t, p?.topic_id === tid ? 'memory' : 'warmup', null); await reward(q, me, t, []);
    return { queued };
  }));
});

student.post('/quiz/start', async (c) => {
  const { db, now } = c.var.deps; const b = await body(c, z.object({ kind: z.enum(['diagnostic', 'topic', 'written', 'chapter', 'revision']), subjectId: id.optional(), topicId: id.optional(), chapterId: id.optional(), revisionId: uuid.optional() }));
  return c.json(await db.tx(async (q) => toSession(q, await startQuiz(q, c.var.me, now(), b))));
});
student.post('/quiz/submit', async (c) => { const { db, now } = c.var.deps; const b = await body(c, z.object({ sessionId: uuid })); return c.json(await db.tx(async (q) => { if ((await loadSession(q, c.var.me, b.sessionId)).kind === 'mock') throw new ApiErr(409, 'wrong_route', 'Submit this as an exam.'); return submit(q, c.var.me, now(), b.sessionId); })); });
student.get('/quiz/:id', async (c) => c.json(await toSession(c.var.deps.db, await loadSession(c.var.deps.db, c.var.me, c.req.param('id')))));
student.post('/quiz/:id/answer', async (c) => { const { db, now } = c.var.deps; const b = await body(c, answerValue.extend({ questionId: id })); return c.json(await db.tx((q) => answer(q, c.var.me, now(), c.req.param('id'), b))); });
student.post('/quiz/:id/hint', async (c) => { const b = await body(c, z.object({ questionId: id, n: z.number().int().min(0).max(5) })); return c.json(await hint(c.var.deps.db, c.var.me, c.req.param('id'), b.questionId, b.n)); });
student.post('/quiz/:id/self-mark', async (c) => { const { db, now } = c.var.deps; const b = await body(c, z.object({ questionId: id, points: z.array(z.number().int().min(0).max(20)).max(20) })); return c.json(await db.tx((q) => selfMark(q, c.var.me, now(), c.req.param('id'), b.questionId, b.points))); });
student.get('/results/:id', async (c) => c.json(await result(c.var.deps.db, c.var.me, c.req.param('id'))));

student.get('/revision', async (c) => c.json(await revisions(c.var.deps.db, c.var.me, c.var.deps.now())));
student.post('/revision/:id/complete', async (c) => {
  const { db, now } = c.var.deps; const b = await body(c, z.object({ sessionId: uuid }));
  return c.json(await db.tx(async (q) => { if ((await loadSession(q, c.var.me, b.sessionId)).revision_id !== c.req.param('id')) throw notFound('That revision'); return submit(q, c.var.me, now(), b.sessionId); }));
});

student.get('/exams', async (c) => {
  const { db } = c.var.deps, me = c.var.me;
  const ms = await db.query('select m.*, s.name, x.url from mock_exams m join subjects s on s.id=m.subject_id left join sources x on x.id=m.source_id order by m.is_full, s.sort');
  const bank = await db.query(`select b.subject_id, q.kind, q.marks::int, count(*)::int as n from questions q join topics t on t.id=q.topic_id join chapters c on c.id=t.chapter_id join units u on u.id=c.unit_id join books b on b.id=u.book_id where ${visible(me, 'q.review_status')} group by 1,2,3`);
  const mine = await db.query(`select id, mock_exam_id, submitted_at, score::float8, max_score::float8 from quiz_sessions where profile_id=$1 and kind='mock'`, [me.id]);
  return c.json(ms.map((m): MockInfo => {
    const sections = (m.sections as Row[]).map((x) => ({ id: x.id, title: x.title, count: x.count, marksEach: x.marks, have: bank.filter((b) => b.subject_id === m.subject_id && b.marks === x.marks && x.kinds.includes(b.kind)).reduce((n, b) => n + b.n, 0) }));
    const my = mine.filter((s) => s.mock_exam_id === m.id), best = my.filter((s) => s.submitted_at).sort((a, b) => b.score / b.max_score - a.score / a.max_score)[0];
    return { id: m.id, subjectId: m.subject_id, subjectName: m.name, title: m.title, minutes: m.minutes, marks: m.total_marks, full: m.is_full, sections, available: sections.every((s) => s.have >= s.count), source: m.url, openSessionId: my.find((s) => !s.submitted_at)?.id ?? null, best: best ? { score: best.score, max: best.max_score } : null };
  }));
});
student.post('/exams/start', async (c) => { const { db, now } = c.var.deps; const b = await body(c, z.object({ mockId: id })); return c.json(await db.tx(async (q) => toSession(q, await startMock(q, c.var.me, now(), b.mockId)))); });
student.put('/exams/:id/draft', async (c) => {
  const { db, now } = c.var.deps; const b = await body(c, z.object({ answers })); const t = now();
  return c.json(await db.tx(async (q) => {
    const s = await loadSession(q, c.var.me, c.req.param('id'), true);
    if (s.kind !== 'mock' || s.submitted_at || +t > +new Date(s.expires_at) + GRACE_MS) throw new ApiErr(409, 'closed', 'Time is up, so this paper no longer saves.');
    const keep = Object.fromEntries(Object.entries(b.answers).filter(([k]) => s.question_ids.includes(k)));
    await q.query('update quiz_sessions set draft=$2::text::jsonb where id=$1', [s.id, j(keep)]); return { savedAt: iso(t) };
  }));
});
student.post('/exams/submit', async (c) => { const { db, now } = c.var.deps; const b = await body(c, z.object({ sessionId: uuid, answers: answers.optional() })); return c.json(await db.tx(async (q) => { if ((await loadSession(q, c.var.me, b.sessionId)).kind !== 'mock') throw new ApiErr(409, 'wrong_route', 'This isn’t an exam.'); return submit(q, c.var.me, now(), b.sessionId, b.answers); })); });

student.get('/progress', async (c) => {
  const { db } = c.var.deps, me = c.var.me;
  const trend = await db.query(`select title, kind, score::float8, max_score::float8, submitted_at from quiz_sessions where profile_id=$1 and submitted_at is not null and max_score > 0 and kind <> 'written' order by submitted_at desc limit 30`, [me.id]);
  const acc = await db.query(`select s.id, s.name, count(*) filter (where a.correct)::int as correct, count(*)::int as total from attempts a join quiz_sessions z on z.id=a.session_id and z.submitted_at is not null join subjects s on s.id=z.subject_id where a.profile_id=$1 and a.correct is not null group by s.id order by s.sort`, [me.id]);
  const topics = await db.query(`select t.id, t.title, s.name, m.score::int, m.level, m.attempts::int from mastery m join topics t on t.id=m.topic_id ${PATH} where m.profile_id=$1 order by m.score, t.title`, [me.id]);
  // Like for like: objective answers in the starting check against the latest ten since.
  const gains = await db.query(`with a as (select z.subject_id, z.kind, a.correct, row_number() over (partition by z.subject_id, z.kind='diagnostic' order by a.created_at desc) as rn from attempts a join quiz_sessions z on z.id=a.session_id and z.submitted_at is not null where a.profile_id=$1 and a.correct is not null)
    select s.name, round(100*avg(a.correct::int) filter (where kind='diagnostic'))::int as before, round(100*avg(a.correct::int) filter (where kind<>'diagnostic'))::int as now from a join subjects s on s.id=a.subject_id where rn <= 10 group by s.id
    having count(*) filter (where kind='diagnostic') >= 3 and count(*) filter (where kind<>'diagnostic') >= 4 order by s.sort`, [me.id]);
  const days = await db.query('select distinct local_date::text as d from study_sessions where profile_id=$1 order by 1', [me.id]);
  const [n] = await db.query(`select (select count(*) from lesson_progress where profile_id=$1 and completed_at is not null)::int as done, (select count(*) from lessons where ${visible(me, 'review_status')})::int as ready,
    (select count(*) from revision_log where profile_id=$1 and passed)::int as passed, (select count(*) from revision_log where profile_id=$1)::int as total,
    (select count(*) from revision_queue where profile_id=$1 and weak and status='open')::int as wo, (select count(distinct topic_id) from revision_log l where profile_id=$1 and passed and exists(select 1 from revision_queue r where r.profile_id=$1 and r.topic_id=l.topic_id and r.weak and r.status='done'))::int as wc`, [me.id]);
  const out: ProgressData = { trend: trend.reverse().map((t) => ({ at: iso(t.submitted_at), pct: Math.round(100 * t.score / t.max_score), title: t.title, kind: t.kind })), accuracy: acc.map((a) => ({ subjectId: a.id, subject: a.name, correct: a.correct, total: a.total })),
    topics: topics.map((t) => ({ id: t.id, title: t.title, subjectName: t.name, score: t.score, level: t.level, attempts: t.attempts })), gains: gains.map((g) => ({ subject: g.name, before: g.before, now: g.now })), studyDays: days.map((d) => d.d), lessonsDone: n.done, lessonsReady: n.ready, revision: { passed: n.passed, total: n.total }, weakOpen: n.wo, weakClosed: n.wc };
  return c.json(out);
});
student.get('/rewards', async (c) => {
  const { db } = c.var.deps, me = c.var.me; const xp = await db.query('select id, label, amount::int, created_at from xp_transactions where profile_id=$1 order by created_at desc limit 50', [me.id]);
  const out: RewardsData = { level: levelFor(await xpTotal(db, me.id)), levels: LEVELS.map(([title, at], i) => ({ level: i + 1, title, at })), achievements: await achievements(db, me), ledger: xp.map((x) => ({ id: x.id, label: x.label, amount: x.amount, at: iso(x.created_at) })) };
  return c.json(out);
});

student.get('/tutor/status', (c) => c.json({ ai: !!c.var.deps.llm }));
student.post('/tutor/chat', async (c) => {
  const { db, now, llm } = c.var.deps, me = c.var.me;
  const b = await body(c, z.object({ topicId: id, mode: z.enum(['explain', 'teach', 'example', 'quiz', 'hint', 'check', 'revise', 'exam']), message: z.string().trim().min(1).max(2000), history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(2000) })).max(8).default([]), conversationId: uuid.optional() }));
  const [open] = await db.query(`select 1 from quiz_sessions where profile_id=$1 and kind='mock' and submitted_at is null and expires_at > $2::timestamptz limit 1`, [me.id, iso(now())]);
  if (open) throw new ApiErr(409, 'exam_open', 'You have a paper in progress. The tutor is back as soon as you submit it.');
  await rateLimit(c, 'tutor', 20, 10, 'That’s a lot of questions at once. Take a short break and try again in a few minutes.');
  await rateLimit(c, 'tutor-day', 90, 1440, 'You’ve reached today’s tutor limit. Your lessons and quizzes still work.');
  const [t] = await db.query('select id from topics where id=$1', [b.topicId]); if (!t) throw notFound('That topic');
  const r = await tutor(db, me, llm, b); let conv = b.conversationId;
  if (conv) { const u = await db.query('update ai_conversations set turns=turns+1, last_mode=$3, engine=$4, last_at=$5 where id=$1 and profile_id=$2 returning id', [conv, me.id, b.mode, r.engine, iso(now())]); if (!u.length) conv = undefined; }
  conv ??= (await db.query('insert into ai_conversations(profile_id, topic_id, last_mode, turns, engine, created_at, last_at) values ($1,$2,$3,1,$4,$5,$5) returning id', [me.id, b.topicId, b.mode, r.engine, iso(now())]))[0].id as string;
  return c.json({ ...r, conversationId: conv });
});
