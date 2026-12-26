import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, LayoutGrid } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { AnswerValue, Session } from '../../shared/types';
import { Options, Prompt } from '../components/QuestionParts';
import { Button, ErrorState, InlineError, inputClass, Loading } from '../components/ui';
import { useRefresh } from '../hooks/data';
import { cn } from '../lib/utils';
import { api } from '../services/api';

export default function ExamPage() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['quiz', id], queryFn: () => api.quiz(id), staleTime: 0, refetchOnMount: 'always' });
  if (q.error) return <main className="px-5"><ErrorState error={q.error} retry={() => void q.refetch()} /></main>;
  if (!q.data || (q.isFetching && !q.isFetchedAfterMount)) return <Loading />;
  if (q.data.submittedAt) return <Navigate to={`/result/${id}`} replace />;
  return <Exam key={id} s={q.data} />;
}
const answered = (a?: AnswerValue) => !!(a?.optionId || a?.text?.trim());

function Exam({ s }: { s: Session }) {
  const nav = useNavigate(); const qc = useQueryClient(); const refresh = useRefresh();
  const backupKey = `exam-draft-${s.id}`;
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(() => { try { return { ...s.answers, ...JSON.parse(localStorage.getItem(backupKey) ?? '{}') }; } catch { return s.answers; } });
  const [i, setI] = useState(0); const [now, setNow] = useState(Date.now()); const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const left = Math.max(0, Math.floor((new Date(s.expiresAt!).getTime() - now) / 1000));
  const save = useMutation({ mutationFn: (a: Record<string, AnswerValue>) => api.saveDraft(s.id, a) });
  const submit = useMutation({ mutationFn: () => api.submitExam(s.id, answers), onSuccess: (r) => { localStorage.removeItem(backupKey); qc.setQueryData(['result', s.id], r); qc.removeQueries({ queryKey: ['quiz', s.id] }); void refresh(); nav(`/result/${s.id}`, { replace: true }); } });
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!dirty) return; localStorage.setItem(backupKey, JSON.stringify(answers)); const t = setTimeout(() => { save.mutate(answers); setDirty(false); }, 1200); return () => clearTimeout(t); }, [answers, dirty]); // eslint-disable-line
  const fired = useRef(false);
  const send = useCallback(() => submit.mutate(), [submit]);
  useEffect(() => { if (left === 0 && !fired.current) { fired.current = true; send(); } }, [left, send]);
  const q = s.questions[i], a = answers[q.id], count = s.questions.filter((x) => answered(answers[x.id])).length;
  const set = (v: AnswerValue) => { setAnswers((x) => ({ ...x, [q.id]: v })); setDirty(true); };
  const go = (n: number) => { setI(n); setOpen(false); window.scrollTo(0, 0); };
  const sec = s.sections.find((x) => x.id === q.section);
  const low = left < 300;
  return <main className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pb-6">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-cream py-3">
      <span className={cn('flex items-center gap-2 text-lg font-bold tabular-nums', low && 'text-peach-ink')}><Clock className="size-5" aria-hidden /><span role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></span>
      <span className="text-[0.95rem] text-muted" aria-live="polite">{save.isError ? 'Kept on this phone' : dirty || save.isPending ? 'Saving…' : save.isSuccess ? 'Saved' : ''}</span>
      <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger asChild><Button variant="quiet" className="min-h-11 px-4"><LayoutGrid className="size-5" aria-hidden />{count} of {s.questions.length}</Button></Dialog.Trigger>
        <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-30 bg-ink/45" /><Dialog.Content className="fixed inset-x-0 bottom-0 z-40 mx-auto max-h-[85dvh] max-w-2xl overflow-auto rounded-t-3xl bg-paper p-6 pb-8">
          <Dialog.Title className="text-2xl font-bold">Your paper</Dialog.Title><Dialog.Description className="mt-1 text-muted">{count === s.questions.length ? 'Every question has an answer.' : `${s.questions.length - count} still blank. There is no negative marking, so try each one.`}</Dialog.Description>
          <ul className="mt-5 grid grid-cols-6 gap-2.5 sm:grid-cols-8">{s.questions.map((x, n) => <li key={x.id}><button type="button" onClick={() => go(n)} aria-label={`Question ${n + 1}, ${answered(answers[x.id]) ? 'answered' : 'blank'}`} className={cn('grid aspect-square w-full place-items-center rounded-xl border font-semibold', answered(answers[x.id]) ? 'border-purple bg-purple text-white' : 'border-[#b9a9cf]', n === i && 'ring-3 ring-peach')}>{n + 1}</button></li>)}</ul>
          <div className="mt-7 space-y-2"><InlineError error={submit.error} /><Button full busy={submit.isPending} onClick={() => submit.mutate()}>Submit paper</Button><Dialog.Close asChild><Button full variant="text">Keep working</Button></Dialog.Close></div>
        </Dialog.Content></Dialog.Portal></Dialog.Root></header>
    <div className="flex-1 pt-5" key={q.id}><p className="mb-4 text-[0.95rem] text-muted">{sec && <><strong className="text-ink">{sec.title}</strong> {sec.note}<br /></>}Question {i + 1}</p><Prompt q={q} />
      {q.options.length ? <Options q={q} value={a?.optionId} onChange={(optionId) => set({ optionId })} /> : <label><span className="sr-only">Your answer</span><textarea className={cn(inputClass, 'min-h-64 leading-relaxed')} value={a?.text ?? ''} onChange={(e) => set({ text: e.target.value })} /><span className="mt-1 block text-right text-[0.95rem] text-muted">{a?.text?.trim() ? a.text.trim().split(/\s+/).length : 0} words</span></label>}</div>
    {submit.error && <InlineError error={submit.error} />}
    <footer className="sticky bottom-0 -mx-5 grid grid-cols-2 gap-3 bg-cream px-5 pb-2 pt-3"><Button variant="outline" disabled={i === 0} onClick={() => go(i - 1)}>Previous</Button>{i + 1 < s.questions.length ? <Button onClick={() => go(i + 1)}>Next</Button> : <Button onClick={() => setOpen(true)}>Review and submit</Button>}</footer></main>;
}
