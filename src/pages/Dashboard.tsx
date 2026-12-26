import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, ChevronRight, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Miso } from '../components/Miso';
import { Painting } from '../components/Painting';
import { Bar, Button, ErrorState, InlineError, Loading } from '../components/ui';
import { useStep } from '../hooks/data';
import { cn, day, pct, plural, when } from '../lib/utils';
import { api } from '../services/api';

export default function Dashboard() {
  const q = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });
  const qc = useQueryClient();
  const step = useStep();
  const replan = useMutation({ mutationFn: api.replan, onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }) });
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  const d = q.data, p = d.plan;
  const next = p?.steps.find((s) => !s.done);
  const doneCount = p?.steps.filter((s) => s.done).length ?? 0;
  const subj = d.subjects.find((s) => s.id === p?.subjectId);
  const hour = new Date().getHours();
  return <div className="space-y-12">
    <section>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 className="text-2xl font-bold sm:text-3xl">Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {d.profile.displayName}</h1>
        {d.nextExam && <p className="text-muted">{d.nextExam.name} exam in <strong className="text-ink">{plural(d.nextExam.daysLeft, 'day')}</strong></p>}
      </div>
      <Link to="/rewards" className="mt-3 flex min-h-11 items-center gap-3 text-[0.95rem] text-muted">
        <span className="shrink-0"><strong className="text-ink">{d.level.title}</strong>, {d.level.xp} XP</span>
        <Bar tone="peach" value={d.level.next ? ((d.level.xp - d.level.floor) / (d.level.next - d.level.floor)) * 100 : 100} label={`${d.level.xp} XP`} className="max-w-52 flex-1" />
      </Link>

      {p ? <article className="mt-3 overflow-hidden rounded-3xl bg-paper shadow-[0_1px_2px_rgb(45_33_64/.08),0_12px_32px_-16px_rgb(45_33_64/.25)]">
        <Painting id={p.subjectId} mastery={subj?.mastery ?? 0} eager className="h-44 sm:h-60" />
        <div className="p-5 sm:p-7">
          <p className="font-semibold text-purple-deep">{p.subjectName}</p>
          <h2 className="mt-1 text-[1.65rem] font-bold sm:text-3xl">{p.topicTitle}</h2>
          <p className="mt-2 text-muted">{p.why}</p>
          {next ? <Button full className="mt-5 min-h-14 justify-between text-lg" busy={step.busy} onClick={() => step.go(next.action)}>
            <span>{doneCount ? 'Continue' : 'Start'}: {next.title}</span><span className="flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-normal">{next.minutes} min<ArrowRight className="size-5" aria-hidden /></span></Button>
            : <div className="mt-5"><Miso>That’s today’s plan finished. Rest is part of learning. Tomorrow’s plan will be ready when you are.</Miso></div>}
          <div className="mt-3"><InlineError error={step.error} /></div>
          <ol className="mt-4 divide-y divide-line">
            {p.steps.map((s, i) => <li key={s.key}><button type="button" disabled={step.busy} onClick={() => step.go(s.action)} className="group flex min-h-14 w-full items-center gap-4 py-2.5 text-left">
              <span className={cn('grid size-8 shrink-0 place-items-center rounded-full font-semibold', s.done ? 'bg-sage text-white' : s === next ? 'bg-peach text-ink' : 'bg-lavender-soft text-muted')}>{s.done ? <Check className="size-4.5" aria-label="Done" /> : i + 1}</span>
              <span className="min-w-0 flex-1"><span className={cn('block font-semibold', s.done && 'text-muted')}>{s.title}</span><span className="block text-[0.95rem] text-muted">{s.detail}</span></span>
              <span className="shrink-0 text-[0.95rem] tabular-nums text-muted">{s.minutes} min</span></button></li>)}
          </ol>
          {doneCount === 0 && <Button variant="text" className="mt-2 text-[0.95rem]" busy={replan.isPending} onClick={() => replan.mutate()}><RefreshCw className="size-4" aria-hidden />Choose a different topic</Button>}
        </div></article>
        : <div className="mt-6 rounded-3xl bg-paper p-6"><h2 className="text-xl font-bold">No lessons are published yet</h2><p className="mt-2 text-muted">A teacher must approve the first lessons before they appear here. You can still look through your syllabus and track your school work.</p></div>}
    </section>

    {d.internal.done < d.internal.total && <Link to="/learn" className="flex items-center gap-4 rounded-2xl bg-peach-soft p-5 hover:bg-peach/40">
      <span className="flex-1"><strong className="block text-lg">{d.internal.marks} of your 500 marks are school-assessed</strong><span className="text-peach-ink">{d.internal.window} You have finished {d.internal.done} of {d.internal.total} pieces.</span></span><ChevronRight className="size-5 shrink-0" aria-hidden /></Link>}

    <section aria-labelledby="subs"><div className="flex items-baseline justify-between"><h2 id="subs" className="text-xl font-bold">Your subjects</h2><Link to="/progress" className="flex min-h-11 items-center font-semibold text-purple-deep">See progress</Link></div>
      <ul className="mt-2 divide-y divide-line">{d.subjects.map((s) => <li key={s.id}><Link to={`/learn/${s.id}`} className="flex items-center gap-4 py-3">
        <Painting id={s.id} mastery={s.mastery} className="size-16 shrink-0 rounded-xl" />
        <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{s.name}</span><span className="block text-[0.95rem] text-muted">{s.examDate ? `${day(s.examDate)}, ${plural(s.daysLeft ?? 0, 'day')} left` : 'No exam date set'}</span></span>
        <span className="text-right"><span className="block font-display text-xl font-bold tabular-nums">{s.mastery}%</span><span className="block text-sm text-muted">mastery</span></span></Link></li>)}</ul>
      {d.weakest && <p className="mt-3 text-muted">Weakest so far: <Link to={`/topic/${d.weakest.topicId}`} className="font-semibold text-purple-deep underline underline-offset-4">{d.weakest.title}</Link> at {d.weakest.score}%.</p>}
    </section>

    {(d.revision.items.length > 0 || d.results.length > 0) && <div className="grid gap-10 sm:grid-cols-2">
      {d.revision.items.length > 0 && <section><h2 className="text-xl font-bold">Coming up for revision</h2><ul className="mt-3 space-y-3">{d.revision.items.slice(0, 3).map((r) => <li key={r.id}><span className="block font-semibold">{r.topicTitle}</span><span className="text-[0.95rem] text-muted">{r.due ? 'Ready now' : `Back ${when(r.dueAt)}`}. {r.reason}</span></li>)}</ul></section>}
      {d.results.length > 0 && <section><h2 className="text-xl font-bold">Recent results</h2><ul className="mt-3 space-y-1">{d.results.slice(0, 3).map((r) => <li key={r.sessionId}><Link to={`/result/${r.sessionId}`} className="flex min-h-12 items-center justify-between gap-4"><span><span className="block font-semibold">{r.title}</span><span className="text-[0.95rem] text-muted">{when(r.at)}</span></span><span className="font-display text-xl font-bold tabular-nums">{pct(r.score, r.max)}%</span></Link></li>)}</ul></section>}
    </div>}
    {d.achievements.length > 0 && <p className="text-muted">Latest achievement: <Link to="/rewards" className="font-semibold text-ink">{d.achievements[0].title}</Link></p>}
  </div>;
}
