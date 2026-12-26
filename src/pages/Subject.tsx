import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, ExternalLink, Minus, Plus } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { InternalItem, TopicRow } from '../../shared/types';
import { Painting } from '../components/Painting';
import { Button, ErrorState, InlineError, Loading } from '../components/ui';
import { useStart } from '../hooks/data';
import { cn, day, LEVEL_LABEL, plural } from '../lib/utils';
import { api } from '../services/api';

const DOT = { new: 'bg-line', learning: 'bg-peach', secure: 'bg-lavender', mastered: 'bg-sage' };
export function Dot({ level }: { level: keyof typeof DOT }) { return <span className={cn('size-3 shrink-0 rounded-full', DOT[level])} aria-hidden />; }

function Topic({ t }: { t: TopicRow }) {
  if (!t.ready) return <li className="flex min-h-11 items-center gap-3 py-1.5 text-muted"><Dot level="new" /><span className="flex-1">{t.title}</span></li>;
  return <li><Link to={`/topic/${t.id}`} className="flex min-h-14 items-center gap-3 rounded-xl py-1.5"><Dot level={t.level} /><span className="flex-1"><span className="block font-semibold">{t.title}</span><span className="block text-[0.95rem] text-muted">{t.level === 'new' && t.learned ? 'Lesson read, not tested yet' : LEVEL_LABEL[t.level]}</span></span><ChevronRight className="size-5 text-muted" aria-hidden /></Link></li>;
}
function Internal({ item, subjectId }: { item: InternalItem; subjectId: string }) {
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: (n: number) => api.internal(item.id, n), onSuccess: () => { void qc.invalidateQueries({ queryKey: ['subject', subjectId] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); } });
  const n = m.isPending ? m.variables : item.done;
  return <li className="flex items-center gap-3 py-3"><span className="min-w-0 flex-1"><span className={cn('block font-semibold', n >= item.target && 'text-sage')}>{item.title}</span><span className="block text-[0.95rem] text-muted">{item.detail}</span></span>
    {item.target === 1 ? <label className="grid size-12 cursor-pointer place-items-center"><span className="sr-only">{item.title} finished</span><input type="checkbox" className="size-6 accent-sage" checked={n >= 1} disabled={m.isPending} onChange={(e) => m.mutate(e.target.checked ? 1 : 0)} /></label>
      : <span className="flex items-center"><button type="button" aria-label={`One fewer: ${item.title}`} disabled={n <= 0 || m.isPending} onClick={() => m.mutate(n - 1)} className="grid size-11 place-items-center rounded-lg text-purple-deep disabled:opacity-30"><Minus className="size-5" /></button>
        <span className="w-14 whitespace-nowrap text-center font-semibold tabular-nums" aria-live="polite">{n} / {item.target}</span>
        <button type="button" aria-label={`One more: ${item.title}`} disabled={n >= item.target || m.isPending} onClick={() => m.mutate(n + 1)} className="grid size-11 place-items-center rounded-lg text-purple-deep disabled:opacity-30"><Plus className="size-5" /></button></span>}</li>;
}
export default function Subject() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['subject', id], queryFn: () => api.subject(id) });
  const start = useStart();
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  const { subject: s, books, internal, source } = q.data;
  return <div className="space-y-12">
    <header><Link to="/learn" className="mb-2 inline-flex min-h-11 items-center gap-2 text-muted"><ArrowLeft className="size-4" aria-hidden />All subjects</Link>
      <Painting id={s.id} mastery={s.mastery} eager className="h-48 rounded-3xl sm:h-64" />
      <h1 className="mt-5 text-3xl font-bold">{s.name}</h1>
      <p className="mt-2 text-muted">Code {s.code}. {s.theoryMarks} marks in the exam{s.examDate && ` on ${day(s.examDate, { day: 'numeric', month: 'long' })}`}, {s.internalMarks} marks at school. {plural(s.topicsReady, 'topic')} of {s.topicsTotal} {s.topicsReady === 1 ? 'has' : 'have'} a lesson so far.</p>
      {s.identityNote && <p className="mt-3 rounded-xl bg-peach-soft px-4 py-3 text-peach-ink">{s.identityNote}</p>}
      {!s.diagnosed && s.topicsReady > 0 && <Button className="mt-5" busy={start.isPending} onClick={() => start.mutate({ kind: 'diagnostic', subjectId: s.id })}>Take the 5-minute starting check</Button>}
      <div className="mt-3"><InlineError error={start.error} /></div></header>
    {books.map((b) => <section key={b.id}><h2 className="text-2xl font-bold">{b.title}</h2>
      {b.units.map((u) => <div key={u.id} className="mt-6"><div className="flex items-baseline justify-between gap-4 border-b border-line pb-2"><h3 className="text-lg font-semibold">{u.title}</h3>{u.marks !== null && <span className="shrink-0 text-muted">{u.marks} marks</span>}</div>
        {u.chapters.map((c) => { const ready = c.topics.filter((t) => t.ready).length; const rest = c.topics.length - ready; return <details key={c.id} open={ready > 0} className="group border-b border-line/70">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden"><ChevronRight className="size-5 shrink-0 text-muted transition-transform group-open:rotate-90" aria-hidden /><span className="flex-1 font-semibold">{c.title}</span><span className="text-[0.95rem] text-muted">{ready ? plural(ready, 'lesson') : 'Syllabus only'}</span></summary>
          <div className="pb-4 pl-8">{c.note && <p className="mb-2 text-[0.95rem] text-peach-ink">{c.note}</p>}<ul>{c.topics.map((t) => <Topic key={t.id} t={t} />)}</ul>
            {rest > 0 && <p className="mt-2 text-[0.95rem] text-muted">{plural(rest, 'topic')} here {rest === 1 ? 'has' : 'have'} no lesson yet. Use your textbook for {rest === 1 ? 'it' : 'them'}.</p>}
            {c.canTest && <Button variant="outline" className="mt-3" busy={start.isPending} onClick={() => start.mutate({ kind: 'chapter', chapterId: c.id })}>Take the chapter test</Button>}</div></details>; })}</div>)}
    </section>)}
    <section><h2 className="text-2xl font-bold">School work</h2><p className="mt-1 text-muted">{s.internalLabel}</p><ul className="mt-3 divide-y divide-line">{internal.map((i) => <Internal key={i.id} item={i} subjectId={s.id} />)}</ul></section>
    {source && <p className="text-[0.95rem] text-muted">Syllabus from <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-purple-deep underline underline-offset-4">{source.title}<ExternalLink className="size-3.5" aria-hidden /></a>, session {s.academicYear}. Opened {day(source.accessedAt, { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
  </div>;
}
