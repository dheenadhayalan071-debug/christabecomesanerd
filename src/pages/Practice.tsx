import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { MockInfo } from '../../shared/types';
import { Button, ErrorState, InlineError, Loading } from '../components/ui';
import { useStart } from '../hooks/data';
import { pct, plural, when } from '../lib/utils';
import { api } from '../services/api';

export default function Practice() {
  const rev = useQuery({ queryKey: ['revision'], queryFn: api.revision });
  const ex = useQuery({ queryKey: ['exams'], queryFn: api.exams });
  const nav = useNavigate(); const qc = useQueryClient(); const start = useStart();
  const exam = useMutation({ mutationFn: api.startExam, onSuccess: (s) => { qc.setQueryData(['quiz', s.id], s); void qc.invalidateQueries({ queryKey: ['exams'] }); nav(`/exam/${s.id}`); } });
  const err = rev.error ?? ex.error;
  if (err) return <ErrorState error={err} retry={() => { void rev.refetch(); void ex.refetch(); }} />;
  if (!rev.data || !ex.data) return <Loading />;
  const due = rev.data.filter((r) => r.due), later = rev.data.filter((r) => !r.due);
  const full = ex.data.filter((m) => m.full);
  return <div className="space-y-12"><h1 className="text-3xl font-bold">Practice</h1>
    <section><h2 className="text-xl font-bold">Revise</h2><InlineError error={start.error} />
      {due.length === 0 && <p className="mt-2 text-muted">{later.length ? `Nothing is due today. The next topic comes back ${when(later[0].dueAt)}.` : 'Nothing here yet. When a quiz answer is wrong or unsure, that topic comes back on the right day.'}</p>}
      <ul className="mt-3 space-y-3">{due.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-paper p-5"><div className="min-w-48 flex-1"><p className="text-lg font-semibold">{r.topicTitle}</p><p className="text-[0.95rem] text-muted">{r.subjectName}. {r.reason}</p></div><Button busy={start.isPending && start.variables?.revisionId === r.id} onClick={() => start.mutate({ kind: 'revision', revisionId: r.id })}>Revise now</Button></li>)}</ul>
      {later.length > 0 && <details className="mt-4"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-purple-deep">{plural(later.length, 'topic')} scheduled</summary><ul className="divide-y divide-line">{later.map((r) => <li key={r.id} className="py-3"><span className="flex justify-between gap-4"><strong>{r.topicTitle}</strong><span className="shrink-0 text-muted">{when(r.dueAt)}</span></span><span className="text-[0.95rem] text-muted">{r.reason}</span></li>)}</ul></details>}</section>
    <section><h2 className="text-xl font-bold">Timed practice</h2><p className="mt-1 text-muted">Short papers in the style of each real one. Answers save as you go.</p><div className="mt-2"><InlineError error={exam.error} /></div>
      <ul className="mt-3 divide-y divide-line">{ex.data.filter((m) => !m.full).map((m) => <li key={m.id} className="flex items-center gap-4 py-4"><div className="flex-1"><p className="text-lg font-semibold">{m.subjectName}</p><p className="text-[0.95rem] text-muted">{m.available ? <>{m.sections.reduce((n, x) => n + x.count, 0)} questions, {m.marks} marks, {m.minutes} minutes{m.best && <>. Best: {pct(m.best.score, m.best.max)}%</>}</> : 'Waiting for approved questions'}</p></div>
        <Button variant={m.openSessionId ? 'primary' : 'outline'} disabled={!m.available} busy={exam.isPending && exam.variables === m.id} onClick={() => m.openSessionId ? nav(`/exam/${m.openSessionId}`) : exam.mutate(m.id)}>{m.openSessionId ? 'Resume' : 'Start'}</Button></li>)}</ul></section>
    <section><h2 className="text-xl font-bold">What the real papers look like</h2><p className="mt-1 text-muted">From the CBSE sample papers for 2026–27. A full mock opens here once there are enough approved questions to fill it.</p>
      <ul className="mt-3 divide-y divide-line">{full.map((m) => <Full key={m.id} m={m} start={() => m.openSessionId ? nav(`/exam/${m.openSessionId}`) : exam.mutate(m.id)} busy={exam.isPending} />)}</ul></section></div>;
}
function Full({ m, start, busy }: { m: MockInfo; start: () => void; busy: boolean }) {
  return <li><details><summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-2"><strong>{m.subjectName}</strong><span className="text-muted">{m.marks} marks, {m.minutes / 60} hours</span></summary>
    <table className="mb-3 w-full text-left text-[0.95rem]"><thead className="text-muted"><tr><th className="py-1.5 pr-2 font-normal">Section</th><th className="pr-2 text-right font-normal">Questions</th><th className="pr-2 text-right font-normal">Marks</th><th className="text-right font-normal">Ready</th></tr></thead><tbody>{m.sections.map((x) => <tr key={x.id} className="border-t border-line"><td className="py-2 pr-2">{x.title}</td><td className="pr-2 text-right tabular-nums">{x.count}</td><td className="pr-2 text-right tabular-nums">{x.count * x.marksEach}</td><td className="text-right tabular-nums">{Math.min(x.have, x.count)}</td></tr>)}</tbody></table>
    <div className="flex flex-wrap items-center gap-4 pb-4">{m.available && <Button busy={busy} onClick={start}>{m.openSessionId ? 'Resume' : 'Start full mock'}</Button>}<a href={m.source} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-purple-deep underline underline-offset-4">Official sample paper<ExternalLink className="size-4" aria-hidden /></a></div></details></li>;
}
