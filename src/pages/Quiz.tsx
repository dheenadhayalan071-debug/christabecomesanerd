import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lightbulb, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { Confidence, Feedback, Session } from '../../shared/types';
import { MarkPoints, Options, Prompt } from '../components/QuestionParts';
import { Bar, Button, ErrorState, InlineError, inputClass, Loading } from '../components/ui';
import { useRefresh } from '../hooks/data';
import { cn } from '../lib/utils';
import { api } from '../services/api';

export default function QuizPage() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['quiz', id], queryFn: () => api.quiz(id), staleTime: Infinity });
  if (q.error) return <main className="px-5"><ErrorState error={q.error} retry={() => void q.refetch()} /></main>;
  if (!q.data) return <Loading />;
  if (q.data.submittedAt) return <Navigate to={`/result/${id}`} replace />;
  if (q.data.kind === 'mock') return <Navigate to={`/exam/${id}`} replace />;
  return <Quiz key={id} s={q.data} />;
}
const SURE: [Confidence, string][] = [['sure', 'I’m sure'], ['unsure', 'Not sure'], ['guess', 'Guessing']];

function Quiz({ s }: { s: Session }) {
  const nav = useNavigate(); const qc = useQueryClient(); const refresh = useRefresh();
  const [fb, setFb] = useState<Record<string, Feedback>>(s.feedback);
  const firstOpen = s.questions.findIndex((q) => !s.feedback[q.id]);
  const [i, setI] = useState(firstOpen < 0 ? s.questions.length - 1 : firstOpen);
  const q = s.questions[i], f = fb[q.id], last = i === s.questions.length - 1;
  const [choice, setChoice] = useState<string | undefined>(s.answers[q.id]?.optionId);
  const [text, setText] = useState(s.answers[q.id]?.text ?? '');
  const [conf, setConf] = useState<Confidence | undefined>();
  const [hints, setHints] = useState<string[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const written = q.options.length === 0;
  const answer = useMutation({ mutationFn: () => api.answer(s.id, { questionId: q.id, ...(written ? { text } : { optionId: choice }), confidence: conf ?? 'unsure' }), onSuccess: (r) => setFb((x) => ({ ...x, [q.id]: r })) });
  const hint = useMutation({ mutationFn: () => api.hint(s.id, q.id, hints.length), onSuccess: (r) => setHints((h) => [...h, r.hint]) });
  const mark = useMutation({ mutationFn: (pts: number[]) => api.selfMark(s.id, q.id, pts), onSuccess: (r) => setFb((x) => ({ ...x, [q.id]: r })) });
  const finish = useMutation({ mutationFn: () => api.submitQuiz(s.id), onSuccess: (r) => { qc.setQueryData(['result', s.id], r); qc.removeQueries({ queryKey: ['quiz', s.id] }); void refresh(); nav(`/result/${s.id}`, { replace: true }); } });
  useEffect(() => { if (answer.isSuccess) { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, [answer.isSuccess]);
  const next = () => { if (last) return finish.mutate(); const n = s.questions[i + 1]; setI(i + 1); setChoice(s.answers[n.id]?.optionId); setText(s.answers[n.id]?.text ?? ''); setConf(undefined); setHints([]); answer.reset(); window.scrollTo(0, 0); };
  const toggle = (n: number) => { if (f) mark.mutate(f.pointsHit.includes(n) ? f.pointsHit.filter((x) => x !== n) : [...f.pointsHit, n]); };
  const shown = f && mark.isPending ? { ...f, pointsHit: mark.variables } : f;

  return <main className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pb-6">
    <header className="sticky top-0 z-10 flex items-center gap-3 bg-cream py-3"><button type="button" aria-label="Leave quiz. Your answers are saved" onClick={() => nav(-1)} className="grid size-11 place-items-center rounded-xl hover:bg-lavender-soft"><X className="size-5" /></button><Bar value={((i + (f ? 1 : 0)) / s.questions.length) * 100} label={`Question ${i + 1} of ${s.questions.length}`} className="flex-1" /><span className="tabular-nums text-muted">{i + 1} of {s.questions.length}</span></header>
    <div className="flex-1 pt-4" key={q.id}><p className="mb-3 text-[0.95rem] text-muted">{s.title}</p><Prompt q={q} />
      {written ? <label className="block"><span className="sr-only">Your answer</span><textarea className={cn(inputClass, 'min-h-52 leading-relaxed')} value={text} disabled={!!f} onChange={(e) => setText(e.target.value)} placeholder="Write it the way you would in the exam" /><span className="mt-1 block text-right text-[0.95rem] text-muted">{text.trim() ? text.trim().split(/\s+/).length : 0} words</span></label>
        : <Options q={q} value={choice} onChange={f ? undefined : setChoice} feedback={f} />}
      {!f && q.hints > 0 && <div className="mt-4 space-y-3">{hints.map((h, n) => <p key={n} className="rise rounded-xl bg-peach-soft px-4 py-3 text-peach-ink">{h}</p>)}{hints.length < q.hints && <Button variant="text" busy={hint.isPending} onClick={() => hint.mutate()}><Lightbulb className="size-5" aria-hidden />{hints.length ? 'Another hint' : 'Give me a hint'}</Button>}<InlineError error={hint.error} /></div>}
      {shown && <div ref={panel} tabIndex={-1} role="status" className="rise mt-5 outline-none">
        {shown.objective ? <div className={cn('rounded-2xl p-5', shown.correct ? 'bg-sage-soft' : 'bg-peach-soft')}><h2 className="text-lg font-bold">{shown.correct ? 'Correct' : 'Not quite'}</h2><p className="mt-1.5">{shown.explanation}</p>{!shown.correct && s.kind !== 'diagnostic' && <p className="mt-2 text-peach-ink">We’ll bring this topic back tomorrow.</p>}</div>
          : <MarkPoints fb={shown} onToggle={mark.isPending ? undefined : toggle} />}</div>}
    </div>
    <footer className="sticky bottom-0 -mx-5 mt-6 space-y-3 bg-cream px-5 pb-2 pt-3">
      <InlineError error={answer.error ?? finish.error ?? mark.error} />
      {!f && !written && choice && <fieldset className="rise"><legend className="mb-2 text-[0.95rem] text-muted">How sure are you?</legend><div className="grid grid-cols-3 gap-2">{SURE.map(([v, l]) => <label key={v} className={cn('grid min-h-11 cursor-pointer place-items-center rounded-xl border px-1 text-center text-[0.95rem] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-purple', conf === v ? 'border-purple bg-lavender-soft font-semibold' : 'border-line bg-paper')}><input type="radio" name="conf" className="sr-only" checked={conf === v} required onChange={() => setConf(v)} />{l}</label>)}</div></fieldset>}
      {f ? <Button full className="min-h-14 text-lg" busy={finish.isPending || mark.isPending} onClick={next}>{last ? 'See how I did' : 'Next question'}</Button>
        : <Button full className="min-h-14 text-lg" busy={answer.isPending} disabled={written ? text.trim().length < 10 : !choice || !conf} onClick={() => answer.mutate()}>{written ? 'Compare with marking points' : choice && !conf ? 'Say how sure you are' : 'Check'}</Button>}
    </footer></main>;
}
