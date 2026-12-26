// Quizzes and mock exams share one table and one marking path.
import type { AnswerValue, Feedback, Question, Session, SessionKind, SessionResult, SubjectId } from '../../shared/types.js';
import { inList, iso, j, textArray, type Q, type Row } from '../db.js';
import { ApiErr, notFound, visible, type Me } from '../http.js';
import { pointsScore, shuffled, XP } from './learning.js';
import { logStudy, refreshMastery, reward, schedule, tick } from './progress.js';

const OBJ = `('mcq','assertion_reason','source')`;
const TOPIC_PATH = `join topics t on t.id=q.topic_id join chapters c on c.id=t.chapter_id join units u on u.id=c.unit_id join books b on b.id=u.book_id`;
export const GRACE_MS = 20_000;
interface Sec { id: string; title: string; note: string; count: number; marks: number; kinds: string[]; ids: string[] }

export async function loadSession(q: Q, me: Me, id: string, lock = false): Promise<Row> {
  const [s] = await q.query(`select *, score::float8 as score, max_score::float8 as max_score from quiz_sessions where id=$1 and profile_id=$2${lock ? ' for update' : ''}`, [id, me.id]);
  if (!s) throw notFound('That quiz');
  return s;
}
const loadQuestions = async (q: Q, ids: string[]) => {
  const qs = await q.query(`select q.*, k.correct_option_id, k.explanation, k.hints, k.points, k.model_answer from questions q join question_keys k on k.question_id=q.id where q.id ${inList(1)}`, [j(ids)]);
  const os = await q.query(`select id, question_id, body from question_options where question_id ${inList(1)} order by sort`, [j(ids)]);
  return ids.map((id) => ({ ...qs.find((x) => x.id === id)!, options: os.filter((o) => o.question_id === id) }) as Row);
};
const answersOf = (a: Row): AnswerValue => ({ ...(a.option_id ? { optionId: a.option_id } : {}), ...(a.response ? { text: a.response } : {}), ...(a.confidence ? { confidence: a.confidence } : {}) });
const feedback = (qn: Row, a: Row): Feedback => {
  const objective = !!qn.correct_option_id;
  return { questionId: qn.id, objective, correct: objective ? a.correct === true : null, correctOptionId: qn.correct_option_id, explanation: qn.explanation, points: qn.points, modelAnswer: qn.model_answer,
    pointsHit: a.points_hit, score: Number(a.score), max: Number(a.max_score), estimated: !objective };
};
const attemptsOf = (q: Q, id: string) => q.query('select * from attempts where session_id=$1', [id]);

/** The answer key is attached only to questions that already have an attempt,
 *  and never to a mock that is still open. */
export async function toSession(q: Q, s: Row): Promise<Session> {
  const qs = await loadQuestions(q, s.question_ids), at = await attemptsOf(q, s.id);
  const secs = s.sections as Sec[]; const open = s.kind === 'mock' && !s.submitted_at;
  const questions: Question[] = qs.map((x) => ({ id: x.id, topicId: x.topic_id, kind: x.kind, prompt: x.prompt, stimulus: x.stimulus, marks: x.marks, hints: s.kind === 'mock' || s.kind === 'diagnostic' ? 0 : x.hints.length,
    options: (x.kind === 'assertion_reason' ? x.options : shuffled(x.options as Row[], s.id + x.id)).map((o: Row) => ({ id: o.id, body: o.body })), section: secs.find((z) => z.ids?.includes(x.id))?.id ?? null }));
  const answers: Session['answers'] = open ? s.draft : {}; const fb: Session['feedback'] = {};
  if (!open) for (const a of at) { answers[a.question_id] = answersOf(a); fb[a.question_id] = feedback(qs.find((x) => x.id === a.question_id)!, a); }
  return { id: s.id, kind: s.kind, title: s.title, subjectId: s.subject_id as SubjectId, topicId: s.topic_id, questions, answers, feedback: fb, startedAt: iso(s.started_at), expiresAt: s.expires_at ? iso(s.expires_at) : null,
    submittedAt: s.submitted_at ? iso(s.submitted_at) : null, sections: secs.map(({ id, title, note }) => ({ id, title, note })) };
}

export interface StartInput { kind: SessionKind; subjectId?: string; topicId?: string; chapterId?: string; revisionId?: string }
export async function startQuiz(q: Q, me: Me, now: Date, b: StartInput): Promise<Row> {
  const vis = visible(me, 'q.review_status'); const need = (v: string | undefined, name: string) => { if (!v) throw new ApiErr(400, 'invalid', `${name} is required.`); return v; };
  let topicId: string | null = null, chapterId: string | null = null, revisionId: string | null = null, subjectId = '', title = '', where = '', key = '', kinds = OBJ, limit = 6;
  if (b.kind === 'diagnostic') {
    subjectId = need(b.subjectId, 'subjectId'); const [s] = await q.query('select name from subjects where id=$1', [subjectId]); if (!s) throw notFound('That subject');
    title = `${s.name}: starting check`; where = 'b.subject_id=$2'; key = subjectId; limit = 10;
  } else if (b.kind === 'chapter') {
    chapterId = need(b.chapterId, 'chapterId'); const [c] = await q.query('select c.title, b.subject_id from chapters c join units u on u.id=c.unit_id join books b on b.id=u.book_id where c.id=$1', [chapterId]); if (!c) throw notFound('That chapter');
    if (!(await chapterReady(q, me, chapterId))) throw new ApiErr(409, 'not_ready', 'The chapter test opens when every topic in the chapter has a lesson.');
    subjectId = c.subject_id; title = `${c.title}: chapter test`; where = 't.chapter_id=$2'; key = chapterId; limit = 12;
  } else {
    if (b.kind === 'revision') {
      const [r] = await q.query(`select id, topic_id from revision_queue where id=$1 and profile_id=$2 and status='open'`, [need(b.revisionId, 'revisionId'), me.id]); if (!r) throw notFound('That revision');
      revisionId = r.id; topicId = r.topic_id; limit = 4;
    } else topicId = need(b.topicId, 'topicId');
    const [t] = await q.query('select t.title, b.subject_id from topics t join chapters c on c.id=t.chapter_id join units u on u.id=c.unit_id join books b on b.id=u.book_id where t.id=$1', [topicId]); if (!t) throw notFound('That topic');
    subjectId = t.subject_id; title = b.kind === 'revision' ? `Revise: ${t.title}` : b.kind === 'written' ? `Written answer: ${t.title}` : t.title; where = 'q.topic_id=$2'; key = topicId!;
    if (b.kind === 'written') { kinds = `('short','long')`; limit = 1; }
  }
  // Serialise starts for one person, then resume an unfinished quiz if there is one.
  await q.query('select 1 from profiles where id=$1 for update', [me.id]);
  const [open] = await q.query(`select * from quiz_sessions where profile_id=$1 and kind=$2::session_kind and submitted_at is null and started_at > $3::timestamptz
    and topic_id is not distinct from $4::text and chapter_id is not distinct from $5::text and subject_id=$6 and revision_id is not distinct from $7::uuid order by started_at desc limit 1`,
    [me.id, b.kind, iso(new Date(now.getTime() - 86_400_000)), topicId, chapterId, subjectId, revisionId]);
  if (open) return open;
  const rows = await q.query(`select q.id, q.topic_id, q.sort, (select max(created_at) from attempts a where a.question_id=q.id and a.profile_id=$1) as last,
      coalesce((select a.correct from attempts a where a.question_id=q.id and a.profile_id=$1 order by a.created_at desc limit 1), true) as ok
    from questions q ${TOPIC_PATH} where ${where} and q.kind in ${kinds} and ${vis}`, [me.id, key]);
  if (!rows.length) throw new ApiErr(409, 'no_questions', 'There are no approved questions here yet.');
  const when = (r: Row) => r.last ? +new Date(r.last) : 0;
  if (b.kind === 'revision') rows.sort((x, y) => Number(x.ok) - Number(y.ok) || when(x) - when(y) || x.sort - y.sort);
  else if (b.kind === 'written') rows.sort((x, y) => when(x) - when(y) || x.sort - y.sort);
  // Take turns between topics so a short check covers all of them.
  const by = new Map<string, Row[]>(); for (const r of rows.sort((x, y) => b.kind === 'revision' || b.kind === 'written' ? 0 : x.sort - y.sort)) by.set(r.topic_id, [...(by.get(r.topic_id) ?? []), r]);
  const ids: string[] = []; for (let i = 0; ids.length < Math.min(limit, rows.length); i++) for (const g of by.values()) if (g[i] && ids.length < limit) ids.push(g[i].id);
  const [s] = await q.query(`insert into quiz_sessions(profile_id, kind, title, subject_id, topic_id, chapter_id, revision_id, question_ids, started_at) values ($1,$2::session_kind,$3,$4,$5,$6,$7::uuid,${textArray(8)},$9) returning *`,
    [me.id, b.kind, title, subjectId, topicId, chapterId, revisionId, j(ids), iso(now)]);
  return s;
}
export async function chapterReady(q: Q, me: Me, chapterId: string) {
  const [r] = await q.query(`select count(*)::int as n, count(l.id)::int as have from topics t left join lessons l on l.topic_id=t.id and ${visible(me, 'l.review_status')} where t.chapter_id=$1`, [chapterId]);
  return r.n > 0 && r.n === r.have;
}

async function insertAttempt(q: Q, me: Me, now: Date, s: Row, qn: Row, a: AnswerValue): Promise<Row> {
  const objective = !!qn.correct_option_id;
  if (a.optionId && !qn.options.some((o: Row) => o.id === a.optionId)) throw new ApiErr(400, 'invalid', 'That option isn’t part of this question.');
  const correct = objective ? a.optionId === qn.correct_option_id : null;
  const r = await q.query(`insert into attempts(profile_id, session_id, question_id, topic_id, kind, option_id, response, confidence, correct, score, max_score, estimated, question_version, created_at)
    values ($1,$2,$3,$4,$5::question_kind,$6,$7,$8::confidence,$9::boolean,$10::numeric,$11::numeric,$12::boolean,$13::int,$14) on conflict (session_id, question_id) do nothing returning *`,
    [me.id, s.id, qn.id, qn.topic_id, qn.kind, objective ? a.optionId ?? null : null, objective ? null : a.text?.trim() || null, a.confidence ?? null, correct, correct ? qn.marks : 0, qn.marks, !objective, qn.version, iso(now)]);
  return r[0] ?? (await q.query('select * from attempts where session_id=$1 and question_id=$2', [s.id, qn.id]))[0];
}
export async function answer(q: Q, me: Me, now: Date, id: string, b: AnswerValue & { questionId: string }): Promise<Feedback> {
  const s = await loadSession(q, me, id);
  if (s.kind === 'mock') throw new ApiErr(409, 'exam_open', 'Exam answers are checked after you submit.');
  if (!s.question_ids.includes(b.questionId)) throw notFound('That question');
  const [qn] = await loadQuestions(q, [b.questionId]);
  if (!s.submitted_at) {
    if (qn.correct_option_id && !b.optionId) throw new ApiErr(400, 'invalid', 'Choose an answer first.');
    if (!qn.correct_option_id && !b.text?.trim()) throw new ApiErr(400, 'invalid', 'Write an answer first.');
    return feedback(qn, await insertAttempt(q, me, now, s, qn, b));
  }
  const [a] = await q.query('select * from attempts where session_id=$1 and question_id=$2', [id, b.questionId]);
  return feedback(qn, a);
}
export async function hint(q: Q, me: Me, id: string, questionId: string, n: number) {
  const s = await loadSession(q, me, id);
  if (s.kind === 'mock' || s.kind === 'diagnostic') throw new ApiErr(409, 'no_hints', 'Hints are off for this one.');
  if (!s.question_ids.includes(questionId)) throw notFound('That question');
  const [k] = await q.query('select hints from question_keys where question_id=$1', [questionId]);
  if (!k.hints[n]) throw notFound('Another hint');
  return { hint: k.hints[n] as string };
}
export async function selfMark(q: Q, me: Me, now: Date, id: string, questionId: string, points: number[]): Promise<Feedback> {
  const s = await loadSession(q, me, id, true);
  if (s.kind === 'mock' && !s.submitted_at) throw new ApiErr(409, 'exam_open', 'Mark your answers after you submit.');
  const [a] = await q.query('select * from attempts where session_id=$1 and question_id=$2', [id, questionId]);
  if (!a?.estimated || !a.response) throw new ApiErr(409, 'not_markable', 'There’s no written answer to mark here.');
  const [qn] = await loadQuestions(q, [questionId]);
  const hit = [...new Set(points)].filter((n) => n < qn.points.length).sort((x, y) => x - y);
  const [u] = await q.query(`update attempts set points_hit=array(select jsonb_array_elements_text($3::text::jsonb)::int), score=$4::numeric where session_id=$1 and question_id=$2 returning *`, [id, questionId, j(hit), pointsScore(hit.length, qn.points.length, Number(a.max_score))]);
  if (s.submitted_at) {
    await q.query('update quiz_sessions set score=(select coalesce(sum(score),0) from attempts where session_id=$1) where id=$1', [id]);
    await refreshMastery(q, me, now, a.topic_id); await reward(q, me, now, []);
  }
  return feedback(qn, u);
}

export async function submit(q: Q, me: Me, now: Date, id: string, sent?: Record<string, AnswerValue>): Promise<SessionResult> {
  const s = await loadSession(q, me, id, true);
  if (s.submitted_at) return result(q, me, id);
  const qs = await loadQuestions(q, s.question_ids);
  if (s.kind === 'mock') {
    // Late answers are ignored; whatever was autosaved in time still counts.
    const intime = now.getTime() <= +new Date(s.expires_at) + GRACE_MS; const use = intime && sent ? { ...s.draft, ...sent } : s.draft;
    for (const qn of qs) await insertAttempt(q, me, now, s, qn, use[qn.id] ?? {});
  }
  const at = await attemptsOf(q, id);
  if (at.length < qs.length) throw new ApiErr(409, 'unfinished', 'Answer every question first.');
  const topics = [...new Set(qs.map((x) => x.topic_id as string))]; let note: string | null = null;
  const objective = at.filter((a) => a.correct !== null), right = objective.filter((a) => a.correct).length;
  const passed = isPass(s, right, objective.length);
  const awards: Parameters<typeof reward>[3] = [];
  if (s.kind === 'topic' && passed) awards.push({ action: 'topic_quiz', label: `Quiz passed: ${s.title}`, amount: XP.topicQuiz, key: `topic:${s.topic_id}` });
  if (s.kind === 'chapter' && passed) awards.push({ action: 'chapter', label: s.title, amount: XP.chapter, key: `chapter:${s.chapter_id}` });
  if (s.kind === 'mock' && at.filter((a) => a.option_id || a.response).length * 2 >= qs.length) awards.push({ action: 'mock', label: `Mock finished: ${s.title}`, amount: XP.mock, key: `mock:${id}` });
  if (s.kind === 'revision' && s.revision_id) {
    const [r] = await q.query(`select * from revision_queue where id=$1 and status='open' for update`, [s.revision_id]);
    if (r) {
      const sure = objective.every((a) => a.confidence === 'sure' || a.confidence === null);
      await q.query(`update revision_queue set status='done', closed_at=$2 where id=$1`, [r.id, iso(now)]);
      await q.query('insert into revision_log(profile_id, topic_id, passed, stage, created_at) values ($1,$2,$3::boolean,$4::int,$5)', [me.id, r.topic_id, passed, r.stage, iso(now)]);
      if (passed && r.weak) awards.push({ action: 'revision', label: s.title, amount: XP.revision, key: `revision:${r.id}` });
      const days = await schedule(q, me, now, r.topic_id, { passed, sure, stage: r.stage, reason: passed ? (sure ? 'You got it right last time. This checks that it stayed.' : 'You were right but not sure.') : 'It slipped last time.' });
      note = days === null ? 'You’ve passed every check for this topic, so it leaves your revision list.' : days === 1 ? 'This topic comes back tomorrow.' : `This topic comes back in ${days} days.`;
    }
  } else if (s.kind !== 'diagnostic' && s.kind !== 'written') {
    const missed: string[] = [];
    for (const t of topics) {
      const mine = objective.filter((a) => a.topic_id === t); if (!mine.length) continue;
      const wrong = mine.filter((a) => a.correct === false).length, shaky = mine.filter((a) => a.confidence && a.confidence !== 'sure').length;
      if (wrong) missed.push(t);
      await schedule(q, me, now, t, { passed: !wrong, sure: !shaky, reason: wrong ? `You missed ${wrong} of ${mine.length} here.` : shaky ? 'You were right but not sure.' : 'A quick check that it stayed with you.' });
    }
    if (missed.length) { const [t] = await q.query('select title from topics where id=$1', [missed[0]]); note = missed.length === 1 ? `“${t.title}” comes back tomorrow for a short check.` : `${missed.length} topics come back tomorrow for a short check.`; }
  }
  await q.query(`update quiz_sessions set submitted_at=$2, score=(select coalesce(sum(score),0) from attempts where session_id=$1), max_score=(select coalesce(sum(max_score),0) from attempts where session_id=$1), revision_note=$3 where id=$1`, [id, iso(now), note]);
  for (const t of topics) await refreshMastery(q, me, now, t);
  await logStudy(q, me, now, s.kind, s.topic_id, (now.getTime() - +new Date(s.started_at)) / 1000);
  if (s.kind === 'revision' || s.kind === 'diagnostic') await tick(q, me, now, 'warmup', null);
  if (s.kind === 'topic') await tick(q, me, now, 'challenge', s.topic_id);
  if (s.kind === 'written') await tick(q, me, now, 'exam', s.topic_id);
  await q.query('update quiz_sessions set reward=$2::text::jsonb where id=$1', [id, j(await reward(q, me, now, awards))]);
  return result(q, me, id);
}
const isPass = (s: Row, right: number, of: number) => of > 0 && right / of >= (s.kind === 'revision' ? 0.75 : 0.6);

export async function result(q: Q, me: Me, id: string): Promise<SessionResult> {
  const s = await loadSession(q, me, id); if (!s.submitted_at) throw new ApiErr(409, 'not_submitted', 'This isn’t finished yet.');
  const session = await toSession(q, s), fb = Object.values(session.feedback); const sum = (xs: Feedback[], k: 'score' | 'max') => xs.reduce((n, f) => n + f[k], 0);
  const obj = fb.filter((f) => f.objective), wr = fb.filter((f) => !f.objective);
  const topics = await q.query(`select t.id, t.title, coalesce(m.score,0)::int as score, coalesce(m.level,'new') as level from topics t left join mastery m on m.topic_id=t.id and m.profile_id=$1
    where t.id in (select topic_id from questions where id ${inList(2)}) order by t.title`, [me.id, j(s.question_ids)]);
  return { session, score: s.score, max: s.max_score, objectiveScore: sum(obj, 'score'), objectiveMax: sum(obj, 'max'), writtenScore: sum(wr, 'score'), writtenMax: sum(wr, 'max'),
    unmarked: wr.filter((f) => session.answers[f.questionId]?.text && !f.pointsHit.length).length, passed: isPass(s, obj.filter((f) => f.correct).length, obj.length), reward: s.reward ?? { xp: 0, achievements: [], levelUp: null }, topics: topics as never, revisionNote: s.revision_note };
}

export async function startMock(q: Q, me: Me, now: Date, mockId: string): Promise<Row> {
  const [m] = await q.query('select * from mock_exams where id=$1', [mockId]); if (!m) throw notFound('That paper');
  await q.query('select 1 from profiles where id=$1 for update', [me.id]);
  const [open] = await q.query('select * from quiz_sessions where profile_id=$1 and mock_exam_id=$2 and submitted_at is null', [me.id, mockId]); if (open) return open;
  const bank = await q.query(`select q.id, q.kind, q.marks::int, (select count(*) from attempts a join quiz_sessions s on s.id=a.session_id where a.question_id=q.id and a.profile_id=$1 and s.kind='mock')::int as used
    from questions q ${TOPIC_PATH} where b.subject_id=$2 and ${visible(me, 'q.review_status')}`, [me.id, m.subject_id]);
  const taken = new Set<string>(); const seed = `${me.id}${mockId}${iso(now)}`;
  const secs = (m.sections as Sec[]).map((x) => {
    const pick = shuffled(bank.filter((r) => !taken.has(r.id) && r.marks === x.marks && x.kinds.includes(r.kind)), seed).sort((a, b) => a.used - b.used).slice(0, x.count);
    if (pick.length < x.count) throw new ApiErr(409, 'not_ready', 'This paper opens when it has enough approved questions.');
    pick.forEach((p) => taken.add(p.id)); return { ...x, ids: pick.map((p) => p.id) };
  });
  const [s] = await q.query(`insert into quiz_sessions(profile_id, kind, title, subject_id, mock_exam_id, question_ids, sections, started_at, expires_at) values ($1,'mock',$2,$3,$4,${textArray(5)},$6::text::jsonb,$7,$8) returning *`,
    [me.id, m.title, m.subject_id, mockId, j([...taken]), j(secs), iso(now), iso(new Date(now.getTime() + m.minutes * 60_000))]);
  return s;
}
