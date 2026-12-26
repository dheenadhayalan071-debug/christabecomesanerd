import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import type { Question, SessionResult } from '../../shared/types';
import { Miso } from '../components/Miso';
import { MarkPoints, Options } from '../components/QuestionParts';
import { RewardNote } from '../components/RewardNote';
import { Button, ErrorState, InlineError, LinkButton, Loading, Prose } from '../components/ui';
import { useStart } from '../hooks/data';
import { LEVEL_LABEL, pct } from '../lib/utils';
import { api } from '../services/api';
import { Dot } from './Subject';

export default function Result() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['result', id], queryFn: () => api.result(id), staleTime: Infinity });
  const start = useStart();
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading label="Marking" />;
  const r = q.data, s = r.session, score = pct(r.score, r.max);
  const line = r.unmarked > 0 ? 'You’ve written it. Now mark it, and you’ll see where the marks come from.' : s.kind === 'diagnostic' ? 'This is a starting point, not a judgement. It tells us where to begin.' : score >= 80 ? 'Strong work. You can explain this.' : score >= 50 ? 'You have the shape of it. The gaps below are worth ten minutes.' : 'This one needs another look, and that’s useful to know before the exam.';
  return <div className="space-y-10"><header><p className="text-muted">{s.title}</p>
    <h1 className="mt-1 font-display text-6xl font-extrabold tabular-nums">{r.score}<span className="text-3xl font-bold text-muted"> / {r.max}</span></h1>
    {r.writtenMax > 0 && r.objectiveMax > 0 && <p className="mt-2 text-muted">Objective {r.objectiveScore} of {r.objectiveMax}, written {r.writtenScore} of {r.writtenMax} (self-marked estimate)</p>}
    <div className="mt-5"><Miso><p className="text-ink">{line}</p>{r.unmarked > 0 && <p className="mt-1">This score isn’t final: {r.unmarked} written {r.unmarked === 1 ? 'answer needs' : 'answers need'} marking below.</p>}{r.revisionNote && <p className="mt-1">{r.revisionNote}</p>}</Miso></div>
    <div className="mt-5"><RewardNote reward={r.reward} /></div>
    <div className="mt-6 flex flex-wrap gap-3"><LinkButton to="/studio">Back to today’s plan</LinkButton>{s.topicId && s.kind !== 'revision' && <Button variant="outline" busy={start.isPending} onClick={() => start.mutate({ kind: s.kind, topicId: s.topicId! })}>Try again</Button>}</div><div className="mt-3"><InlineError error={start.error} /></div></header>
    <section><h2 className="text-xl font-bold">Topics</h2><ul className="mt-2 divide-y divide-line">{r.topics.map((t) => <li key={t.id} className="flex min-h-12 items-center gap-3 py-2"><Dot level={t.level} /><span className="flex-1 font-semibold">{t.title}</span><span className="text-muted">{LEVEL_LABEL[t.level]}</span></li>)}</ul></section>
    <section><h2 className="text-xl font-bold">Your answers</h2><ol className="mt-3 divide-y divide-line">{s.questions.map((q, i) => <Row key={q.id} q={q} n={i + 1} r={r} />)}</ol></section></div>;
}
function Row({ q, n, r }: { q: Question; n: number; r: SessionResult }) {
  const qc = useQueryClient(); const f = r.session.feedback[q.id], a = r.session.answers[q.id];
  const mark = useMutation({ mutationFn: (p: number[]) => api.selfMark(r.session.id, q.id, p), onSuccess: () => { void qc.invalidateQueries({ queryKey: ['result', r.session.id] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); } });
  if (!f) return null;
  const shown = mark.isPending ? { ...f, pointsHit: mark.variables } : f;
  const needs = !f.objective && !!a?.text && f.pointsHit.length === 0;
  return <li><details open={needs}><summary className="flex min-h-14 cursor-pointer items-start gap-3 py-3"><span className="w-6 shrink-0 text-muted">{n}</span><span className="flex-1">{q.prompt}</span><span className={`shrink-0 font-semibold ${f.score === f.max ? 'text-sage' : 'text-peach-ink'}`}>{needs ? 'Mark it' : `${f.score} / ${f.max}`}</span></summary>
    <div className="space-y-4 pb-6 pl-9">{q.stimulus && <Prose text={q.stimulus} className="text-muted" />}{f.objective ? <><Options q={q} value={a?.optionId} feedback={f} /><p>{f.explanation}</p></> : <>{a?.text ? <Prose text={a.text} className="rounded-xl bg-paper p-4" /> : <p className="text-muted">You left this blank. Read the points it needed.</p>}<MarkPoints fb={shown} onToggle={a?.text && !mark.isPending ? (i) => mark.mutate(f.pointsHit.includes(i) ? f.pointsHit.filter((x) => x !== i) : [...f.pointsHit, i]) : undefined} /></>}<InlineError error={mark.error} /></div></details></li>;
}
