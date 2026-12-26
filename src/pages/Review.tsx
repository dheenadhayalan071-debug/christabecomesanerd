import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import type { AdminDetail, AdminItem, Block, ReviewStatus } from '../../shared/types';
import { BlockView } from '../components/Blocks';
import { SourceLine } from '../components/ReviewBadge';
import { Button, ErrorState, Field, InlineError, inputClass, Loading, Prose } from '../components/ui';
import { useRefresh } from '../hooks/data';
import { cn, day, plural } from '../lib/utils';
import { api } from '../services/api';

const LABEL: Record<ReviewStatus, string> = { pending: 'Waiting', reviewed: 'Reviewed', approved: 'Approved', rejected: 'Rejected', needs_update: 'Needs update' };
export default function Review() {
  const [open, setOpen] = useState<AdminItem | null>(null); const [show, setShow] = useState<'open' | 'approved'>('open');
  const q = useQuery({ queryKey: ['admin'], queryFn: api.adminList });
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  const left = q.data.filter((i) => i.status !== 'approved'), list = show === 'open' ? left : q.data.filter((i) => i.status === 'approved');
  const at = open ? list.findIndex((i) => i.id === open.id) : -1;
  if (open) return <Detail key={open.id} item={open} back={() => setOpen(null)} next={() => setOpen(list[at + 1] ?? null)} />;
  const groups = new Map<string, AdminItem[]>();
  for (const i of list) { const k = `${i.subject}: ${i.topic}`; groups.set(k, [...(groups.get(k) ?? []), i]); }
  return <><h1 className="text-3xl font-bold">Review content</h1><p className="mt-2 max-w-prose text-muted">{left.length ? `${plural(left.length, 'item')} to check. Compare each one with the textbook. Approve it only if the facts and the answer are right.` : 'Everything is approved.'}</p>
    <div className="mt-5 flex gap-2" role="group" aria-label="Filter">{(['open', 'approved'] as const).map((f) => <Button key={f} variant={show === f ? 'quiet' : 'text'} aria-pressed={show === f} onClick={() => setShow(f)}>{f === 'open' ? `To check (${left.length})` : `Approved (${q.data.length - left.length})`}</Button>)}</div>
    {[...groups].map(([g, items]) => <section key={g} className="mt-8"><h2 className="font-bold">{g}</h2><ul className="mt-1 divide-y divide-line">{items.map((i) => <li key={i.id}><button type="button" onClick={() => setOpen(i)} className="flex min-h-14 w-full items-center gap-4 py-2 text-left"><span className="line-clamp-2 flex-1">{i.type === 'lesson' && <strong>Lesson: </strong>}{i.title}</span><span className={cn('shrink-0 text-[0.95rem]', i.status === 'approved' ? 'text-sage' : 'text-peach-ink')}>{LABEL[i.status]}</span></button></li>)}</ul></section>)}</>;
}
function Detail({ item, back, next }: { item: AdminItem; back: () => void; next: () => void }) {
  const qc = useQueryClient(); const refresh = useRefresh(); const key = ['admin-item', item.id];
  const q = useQuery({ queryKey: key, queryFn: () => api.adminItem(item.type, item.id) });
  const [edit, setEdit] = useState(false); const [note, setNote] = useState('');
  const review = useMutation({ mutationFn: (s: ReviewStatus) => api.adminReview(item.type, item.id, s, q.data!.version, note || undefined), onSuccess: () => { void refresh(); next(); window.scrollTo(0, 0); } });
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  const d = q.data;
  return <div className="space-y-7"><Button variant="text" onClick={back}><ArrowLeft className="size-4" aria-hidden />All items</Button>
    <p className="text-muted">{item.subject}, {d.topic}. {LABEL[d.status]}, version {d.version}</p>
    {edit ? <Edit d={d} done={(x) => { if (x) { qc.setQueryData(key, x); void refresh(); } setEdit(false); }} /> : <>
      {d.lesson && <div className="space-y-10"><h1 className="text-3xl font-bold">{d.lesson.title}</h1>{d.lesson.blocks.map((b, i) => <BlockView key={i} block={b} />)}<section><h2 className="text-xl font-bold">Memory cards</h2><dl className="mt-3 space-y-3">{d.lesson.cards.map((c) => <div key={c.front}><dt className="font-bold">{c.front}</dt><dd>{c.back}</dd></div>)}</dl></section></div>}
      {d.question && <div className="space-y-5">{d.question.stimulus && <Prose text={d.question.stimulus} className="text-muted" />}<h1 className="whitespace-pre-line text-2xl font-semibold">{d.question.prompt} <span className="font-normal text-muted">({plural(d.question.marks, 'mark')})</span></h1>
        <ul className="space-y-2">{d.question.options.map((o) => <li key={o.id} className={cn('rounded-xl border px-4 py-3', o.id === d.question!.correctOptionId ? 'border-sage bg-sage-soft font-semibold' : 'border-line bg-paper')}>{o.body}{o.id === d.question!.correctOptionId && ' (answer key)'}</li>)}</ul>
        {d.question.explanation && <p><strong>Explanation: </strong>{d.question.explanation}</p>}
        {d.question.points.length > 0 && <div><strong>Marking points</strong><ol className="mt-2 list-decimal space-y-1.5 pl-6">{d.question.points.map((p) => <li key={p}>{p}</li>)}</ol></div>}
        {d.question.modelAnswer && <div><strong>Sample answer</strong><Prose text={d.question.modelAnswer} className="mt-2" /></div>}</div>}
      <SourceLine source={d.source} refText={d.sourceRef} />
      <div className="space-y-3 border-t border-line pt-6"><Field label="Note (optional)"><input className={inputClass} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field><InlineError error={review.error} />
        <Button full busy={review.isPending} onClick={() => review.mutate('approved')}>Approve and go to next</Button>
        <div className="grid grid-cols-3 gap-2"><Button variant="outline" onClick={() => setEdit(true)}>Edit</Button><Button variant="outline" className="px-2" disabled={review.isPending} onClick={() => review.mutate('needs_update')}>Needs update</Button><Button variant="outline" disabled={review.isPending} onClick={() => review.mutate('rejected')}>Reject</Button></div></div>
      {d.history.length > 0 && <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">History</summary><ul>{d.history.map((h, i) => <li key={i} className="py-1 text-muted">Version {h.version}, {LABEL[h.status]}, {day(h.at)}{h.note && `: ${h.note}`}</li>)}</ul></details>}</>}</div>;
}
/** Plain-text fields for every string in a lesson block, so a teacher never sees JSON. */
function Edit({ d, done }: { d: AdminDetail; done: (d?: AdminDetail) => void }) {
  const [lesson, setLesson] = useState(d.lesson); const [qn, setQn] = useState(d.question);
  const save = useMutation({ mutationFn: () => api.adminSave(d.type, d.id, { version: d.version, ...(lesson ? { lesson } : {}), ...(qn ? { question: { prompt: qn.prompt, stimulus: qn.stimulus, options: qn.options, correctOptionId: qn.correctOptionId, explanation: qn.explanation, points: qn.points, modelAnswer: qn.modelAnswer } } : {}) }), onSuccess: done });
  const area = (label: string, value: string, set: (s: string) => void) => <Field label={label}><textarea className={cn(inputClass, 'min-h-24')} value={value} onChange={(e) => set(e.target.value)} /></Field>;
  const walk = (v: unknown, path: (string | number)[], set: (p: (string | number)[], s: string) => void): React.ReactNode[] => typeof v === 'string' ? (path.at(-1) === 'type' ? [] : [<div key={path.join('.')}>{area(path.map((p) => typeof p === 'number' ? p + 1 : p).join(' '), v, (s) => set(path, s))}</div>]) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => walk(x, [...path, Array.isArray(v) ? Number(k) : k], set)) : [];
  const setAt = <T,>(o: T, p: (string | number)[], s: string): T => { const c = structuredClone(o); let r = c as Record<string | number, unknown>; p.slice(0, -1).forEach((k) => { r = r[k] as typeof r; }); r[p.at(-1)!] = s; return c; };
  return <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
    {lesson && <><Field label="Title"><input className={inputClass} value={lesson.title} onChange={(e) => setLesson({ ...lesson, title: e.target.value })} /></Field>{lesson.blocks.map((b, i) => <fieldset key={i} className="space-y-3 rounded-2xl bg-paper p-5"><legend className="float-left mb-3 w-full font-bold">Part {i + 1}</legend>{walk(b, [], (p, s) => setLesson({ ...lesson, blocks: lesson.blocks.map((x, j) => j === i ? setAt<Block>(x, p, s) : x) }))}</fieldset>)}
      <fieldset className="space-y-3 rounded-2xl bg-paper p-5"><legend className="float-left mb-3 w-full font-bold">Memory cards</legend>{walk(lesson.cards, [], (p, s) => setLesson({ ...lesson, cards: setAt(lesson.cards, p, s) }))}</fieldset></>}
    {qn && <>{area('Question', qn.prompt, (prompt) => setQn({ ...qn, prompt }))}{qn.stimulus !== null && area('Source or passage', qn.stimulus, (stimulus) => setQn({ ...qn, stimulus }))}
      {qn.options.length > 0 && <fieldset className="space-y-2"><legend className="mb-2 font-semibold">Options. Select the correct one.</legend>{qn.options.map((o, i) => <div key={o.id} className="flex items-center gap-3"><input type="radio" name="key" aria-label={`Option ${i + 1} is correct`} className="size-6 accent-sage" checked={qn.correctOptionId === o.id} onChange={() => setQn({ ...qn, correctOptionId: o.id })} /><input aria-label={`Option ${i + 1}`} className={inputClass} value={o.body} onChange={(e) => setQn({ ...qn, options: qn.options.map((x) => x.id === o.id ? { ...x, body: e.target.value } : x) })} /></div>)}</fieldset>}
      {qn.options.length > 0 && area('Explanation', qn.explanation, (explanation) => setQn({ ...qn, explanation }))}{qn.points.length > 0 && area('Marking points, one per line', qn.points.join('\n'), (s) => setQn({ ...qn, points: s.split('\n') }))}{qn.modelAnswer !== null && area('Sample answer', qn.modelAnswer, (modelAnswer) => setQn({ ...qn, modelAnswer }))}</>}
    <p className="text-muted">Saving makes a new version and sends it back to “Waiting” until someone approves it.</p><InlineError error={save.error} />
    <div className="flex gap-3"><Button type="submit" busy={save.isPending}>Save new version</Button><Button variant="text" onClick={() => done()}>Cancel</Button></div></form>;
}
