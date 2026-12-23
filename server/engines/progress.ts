// Turns finished work into mastery, revision, XP, achievements and plan ticks.
import type { Reward, StepKey } from '../../shared/types.js';
import { iso, type Q } from '../db.js';
import type { Me } from '../http.js';
import { daysBetween, levelFor, localDate, masteryOf, nextReview } from './learning.js';

export const today = (me: Me, now: Date) => localDate(now, me.timezone);
export async function xpTotal(q: Q, id: string) { return (await q.query('select coalesce(sum(amount),0)::int as n from xp_transactions where profile_id=$1', [id]))[0].n as number; }

/** Awards XP at most once per key, and checks achievements. */
export async function reward(q: Q, me: Me, now: Date, awards: { action: string; label: string; amount: number; key: string }[]): Promise<Reward> {
  const before = await xpTotal(q, me.id); let xp = 0;
  for (const a of awards) {
    const r = await q.query(`insert into xp_transactions(profile_id, action, label, amount, idempotency_key, created_at) values ($1,$2,$3,$4::int,$5,$6)
      on conflict (profile_id, idempotency_key) do nothing returning id`, [me.id, a.action, a.label, a.amount, a.key, iso(now)]);
    if (r.length) xp += a.amount;
  }
  const achievements = await earn(q, me, now);
  const was = levelFor(before), is = levelFor(before + xp);
  return { xp, achievements, levelUp: is.level > was.level ? is.title : null };
}
async function earn(q: Q, me: Me, now: Date): Promise<string[]> {
  const d = today(me, now);
  const [s] = await q.query(`select
    exists(select 1 from lesson_progress where profile_id=$1 and completed_at is not null) as "first-lesson",
    (select count(distinct local_date) from study_sessions where profile_id=$1 and local_date > $2::date - 7) >= 5 as "five-day",
    exists(select 1 from quiz_sessions s where profile_id=$1 and submitted_at is not null and kind in ('topic','chapter','revision')
      and cardinality(question_ids) >= 4 and not exists(select 1 from attempts a where a.session_id=s.id and a.correct is not true)) as "perfect-quiz",
    exists(select 1 from xp_transactions where profile_id=$1 and action='chapter') as "chapter-completed",
    exists(select 1 from revision_log l where profile_id=$1 and passed and exists(select 1 from attempts a where a.profile_id=$1 and a.topic_id=l.topic_id and a.correct = false and a.created_at < l.created_at)) as "comeback",
    (select count(*) from revision_log where profile_id=$1 and passed) >= 5 as "revision-master",
    exists(select 1 from quiz_sessions where profile_id=$1 and kind='mock' and submitted_at is not null and score >= 0.6*max_score) as "mock-champion"`, [me.id, d]);
  const got: string[] = [];
  for (const [id, ok] of Object.entries(s)) if (ok) {
    const r = await q.query('insert into student_achievements(profile_id, achievement_id, earned_at) values ($1,$2,$3) on conflict do nothing returning achievement_id', [me.id, id, iso(now)]);
    if (r.length) got.push((await q.query('select title from achievements where id=$1', [id]))[0].title);
  }
  return got;
}

/** Written answers only count once they have been marked. */
export async function refreshMastery(q: Q, me: Me, now: Date, topicId: string) {
  const rows = await q.query(`select question_id, kind, score::float8 as score, max_score::float8 as max, confidence, created_at from attempts
    where profile_id=$1 and topic_id=$2 and not (estimated and cardinality(points_hit)=0) and max_score > 0`, [me.id, topicId]);
  const m = masteryOf(rows.map((r) => ({ questionId: r.question_id, kind: r.kind, score: r.score, max: r.max, confidence: r.confidence, day: localDate(new Date(r.created_at), me.timezone), at: +new Date(r.created_at) })));
  if (m.attempts) await q.query(`insert into mastery(profile_id, topic_id, score, level, attempts, updated_at) values ($1,$2,$3::int,$4,$5::int,$6)
    on conflict (profile_id, topic_id) do update set score=excluded.score, level=excluded.level, attempts=excluded.attempts, updated_at=excluded.updated_at`, [me.id, topicId, m.score, m.level, m.attempts, iso(now)]);
  return m;
}

/** Schedules the next look at a topic. Keeps one open item per topic. */
export async function schedule(q: Q, me: Me, now: Date, topicId: string, o: { passed: boolean; sure: boolean; reason: string; stage?: number }) {
  const [open] = await q.query(`select id, stage from revision_queue where profile_id=$1 and topic_id=$2 and status='open'`, [me.id, topicId]);
  const [ex] = await q.query(`select e.exam_date::text as d from topics t join chapters c on c.id=t.chapter_id join units u on u.id=c.unit_id join books b on b.id=u.book_id
    left join student_exams e on e.subject_id=b.subject_id and e.profile_id=$1 where t.id=$2`, [me.id, topicId]);
  const next = nextReview({ stage: o.stage ?? 0, passed: o.passed, sure: o.sure, daysToExam: ex?.d ? daysBetween(today(me, now), ex.d) : null });
  if (!next) return null;
  const due = iso(new Date(now.getTime() + next.days * 86_400_000));
  if (open) {
    // A good quiz never pushes back something already waiting; a miss resets it.
    if (!o.passed) await q.query(`update revision_queue set stage=0, weak=true, reason=$2, due_at=least(due_at,$3::timestamptz) where id=$1`, [open.id, o.reason, due]);
  } else await q.query(`insert into revision_queue(profile_id, topic_id, reason, weak, stage, due_at, created_at) values ($1,$2,$3,$4::boolean,$5::int,$6,$7)`, [me.id, topicId, o.reason, !o.passed, next.stage, due, iso(now)]);
  return next.days;
}

export async function logStudy(q: Q, me: Me, now: Date, activity: string, topicId: string | null, seconds: number) {
  await q.query('insert into study_sessions(profile_id, local_date, activity, topic_id, seconds, created_at) values ($1,$2::date,$3,$4,$5::int,$6)', [me.id, today(me, now), activity, topicId, Math.max(0, Math.min(7200, Math.round(seconds))), iso(now)]);
}
/** Ticks a step in today's plan. `topicId` null ticks it whatever the topic. */
export async function tick(q: Q, me: Me, now: Date, step: StepKey, topicId: string | null) {
  await q.query(`update daily_plans set done = array_append(done, $3::text) where profile_id=$1 and local_date=$2::date and not ($3::text = any(done)) and ($4::text is null or topic_id = $4::text)`, [me.id, today(me, now), step, topicId]);
}
