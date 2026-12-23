import type { Plan, PlanStep, StepAction, StepKey, SubjectId } from '../../shared/types.js';
import { iso, j, textArray, type Q } from '../db.js';
import { visible, type Me } from '../http.js';
import { type Candidate, daysBetween, phaseOf, urgency, whyChosen } from './learning.js';
import { today } from './progress.js';

export async function candidates(q: Q, me: Me, date: string): Promise<Candidate[]> {
  const rows = await q.query(`select t.id, t.title, t.importance::int, s.id as sid, s.name, s.theory_marks::int as marks, coalesce(m.score,0)::int as mastery,
      p.completed_at is not null as learned, e.exam_date::text as exam,
      exists(select 1 from quiz_sessions d where d.profile_id=$1 and d.subject_id=s.id and d.kind='diagnostic' and d.submitted_at is not null) as diagnosed,
      (select max(dp.local_date)::text from daily_plans dp join topics t2 on t2.id=dp.topic_id join chapters c2 on c2.id=t2.chapter_id join units u2 on u2.id=c2.unit_id join books b2 on b2.id=u2.book_id
        where dp.profile_id=$1 and b2.subject_id=s.id and dp.local_date < $2::date) as last
    from topics t join lessons l on l.topic_id=t.id and ${visible(me, 'l.review_status')}
    join chapters c on c.id=t.chapter_id join units u on u.id=c.unit_id join books b on b.id=u.book_id join subjects s on s.id=b.subject_id
    left join mastery m on m.topic_id=t.id and m.profile_id=$1 left join lesson_progress p on p.lesson_id=l.id and p.profile_id=$1
    left join student_exams e on e.subject_id=s.id and e.profile_id=$1
    where exists(select 1 from questions x where x.topic_id=t.id and x.kind in ('mcq','assertion_reason','source') and ${visible(me, 'x.review_status')})
    order by s.sort, b.sort, u.sort, c.sort, t.sort`, [me.id, date]);
  return rows.map((r) => ({ topicId: r.id, title: r.title, subjectId: r.sid, subject: r.name, importance: r.importance, marks: r.marks, mastery: r.mastery, learned: r.learned, diagnosed: r.diagnosed,
    daysLeft: r.exam ? daysBetween(date, r.exam) : null, lastPlanned: r.last ? daysBetween(r.last, date) : null }));
}

export async function getPlan(q: Q, me: Me, now: Date, skip = false): Promise<Plan | null> {
  const date = today(me, now);
  const all = await candidates(q, me, date);
  const live = all.filter((c) => c.daysLeft === null || c.daysLeft >= 0);
  let [row] = await q.query('select topic_id, phase, why, skipped, done from daily_plans where profile_id=$1 and local_date=$2::date', [me.id, date]);
  if (row && skip && row.done.length) skip = false;
  if (!row || skip || !all.some((c) => c.topicId === row.topic_id)) {
    if (!live.length) return null;
    const skipped: string[] = row ? [...row.skipped, row.topic_id] : [];
    const near = Math.min(...live.map((c) => c.daysLeft ?? 999));
    const phase = phaseOf(me.onboardedAt ? Math.max(0, daysBetween(today(me, new Date(me.onboardedAt)), date)) : 0, near === 999 ? null : near);
    const pool = live.filter((c) => !skipped.includes(c.topicId));
    const from = pool.length ? pool : live.filter((c) => c.topicId !== row?.topic_id).concat(live).slice(0, Math.max(1, live.length - 1));
    // Ties keep syllabus order, so an introduction comes before its details.
    const best = [...from].sort((a, b) => urgency(b, phase) - urgency(a, phase))[0];
    [row] = await q.query(`insert into daily_plans(profile_id, local_date, topic_id, phase, why, skipped) values ($1,$2::date,$3,$4,$5,${textArray(6)})
      on conflict (profile_id, local_date) do update set topic_id=excluded.topic_id, phase=excluded.phase, why=excluded.why, skipped=excluded.skipped, done='{}' returning topic_id, phase, why, skipped, done`,
      [me.id, date, best.topicId, phase, whyChosen(best, best.daysLeft !== null && best.daysLeft === near), j(pool.length ? skipped : [])]);
  }
  const c = all.find((x) => x.topicId === row.topic_id)!;
  const [n] = await q.query(`select (select count(*) from questions where topic_id=$1 and kind in ('mcq','assertion_reason','source') and ${visible(me, 'review_status')})::int as quiz,
    (select count(*) from questions where topic_id=$1 and kind in ('short','long') and ${visible(me, 'review_status')})::int as written`, [c.topicId]);
  const mins = share(me.dailyMinutes);
  const step = (key: StepKey, title: string, detail: string, action: StepAction): PlanStep => ({ key, title, detail, minutes: mins[key], done: row.done.includes(key), action });
  // Once done, the warm-up must not turn into tomorrow's.
  const steps = [row.done.includes('warmup') ? step('warmup', 'Warm-up', 'Finished for today', { type: 'link', href: '/practice' }) : await warmup(q, me, now, c, all, step),
    step('learn', 'Lesson', 'Read it in small parts', { type: 'link', href: `/topic/${c.topicId}` }),
    step('challenge', 'Quiz', `${Math.min(6, n.quiz)} questions, checked as you go`, { type: 'quiz', kind: 'topic', topicId: c.topicId })];
  if (n.written) steps.push(step('exam', 'Written answer', 'One exam question with marking points', { type: 'quiz', kind: 'written', topicId: c.topicId }));
  steps.push(step('memory', 'Memory cards', 'Say each answer before you look', { type: 'link', href: `/recall/${c.topicId}` }));
  return { date, subjectId: c.subjectId as SubjectId, subjectName: c.subject, topicId: c.topicId, topicTitle: c.title, phase: row.phase, why: row.why, steps };
}
async function warmup(q: Q, me: Me, now: Date, c: Candidate, all: Candidate[], step: (k: StepKey, t: string, d: string, a: StepAction) => PlanStep) {
  const [due] = await q.query(`select r.id, t.title from revision_queue r join topics t on t.id=r.topic_id join lessons l on l.topic_id=t.id and ${visible(me, 'l.review_status')}
    where r.profile_id=$1 and r.status='open' and r.due_at <= $2::timestamptz order by r.weak desc, r.due_at limit 1`, [me.id, iso(now)]);
  if (due) return step('warmup', 'Revise', due.title, { type: 'quiz', kind: 'revision', revisionId: due.id });
  const fresh = !c.diagnosed ? c : all.find((x) => !x.diagnosed && (x.daysLeft ?? 0) >= 0);
  if (fresh) return step('warmup', 'Starting check', `See what you already know in ${fresh.subject}`, { type: 'quiz', kind: 'diagnostic', subjectId: fresh.subjectId as SubjectId });
  const old = all.filter((x) => x.learned && x.topicId !== c.topicId).sort((a, b) => a.mastery - b.mastery)[0];
  return step('warmup', 'Warm-up cards', old?.title ?? c.title, { type: 'link', href: `/recall/${(old ?? c).topicId}` });
}
/** The 5/15/15/15/10 template, scaled to the minutes she has. */
export function share(total: number): Record<StepKey, number> {
  const at = (n: number) => Math.max(3, Math.round((n / 60) * total));
  const warmup = at(5), learn = at(15), challenge = at(15), exam = at(15);
  return { warmup, learn, challenge, exam, memory: Math.max(3, total - warmup - learn - challenge - exam) };
}
