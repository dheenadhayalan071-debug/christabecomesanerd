import { Check, X } from 'lucide-react';
import type { Feedback, Question } from '../../shared/types';
import { cn } from '../lib/utils';
import { Prose } from './ui';

export function Options({ q, value, onChange, feedback }: { q: Question; value?: string; onChange?: (id: string) => void; feedback?: Feedback }) {
  return <fieldset className="grid gap-2.5" disabled={!onChange}><legend className="sr-only">Choose one answer</legend>{q.options.map((o, i) => {
    const right = feedback?.correctOptionId === o.id, wrong = !!feedback && value === o.id && !right;
    return <label key={o.id} className={cn('flex min-h-14 items-center gap-3 rounded-xl border bg-paper px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-purple', onChange && 'cursor-pointer', !feedback && (value === o.id ? 'border-purple bg-lavender-soft' : 'border-line hover:border-lavender'), feedback && 'border-line', right && 'border-sage bg-sage-soft', wrong && 'border-peach bg-peach-soft')}>
      <input type="radio" name={q.id} checked={value === o.id} onChange={() => onChange?.(o.id)} className="sr-only" />
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-full border text-[0.95rem] font-semibold', value === o.id && !feedback ? 'border-purple bg-purple text-white' : 'border-[#b9a9cf]', right && 'border-sage bg-sage text-white', wrong && 'border-peach-ink bg-peach-ink text-white')}>{right ? <Check className="size-4" aria-label="Correct answer" /> : wrong ? <X className="size-4" aria-label="Your answer" /> : 'ABCD'[i]}</span><span>{o.body}</span></label>; })}</fieldset>;
}
export function Prompt({ q }: { q: Question }) {
  return <>{q.stimulus && <Prose text={q.stimulus} className="mb-5 border-l-4 border-lavender pl-4 text-muted" />}<h1 className="mb-5 whitespace-pre-line text-xl font-semibold leading-snug sm:text-2xl">{q.prompt}{q.marks > 1 && <span className="font-normal text-muted"> ({q.marks} marks)</span>}</h1></>;
}
export function MarkPoints({ fb, onToggle }: { fb: Feedback; onToggle?: (i: number) => void }) {
  return <div className="space-y-5"><fieldset><legend className="font-semibold">Tick the points your answer really made</legend><div className="mt-2 grid gap-1">{fb.points.map((p, i) => <label key={i} className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-sage" checked={fb.pointsHit.includes(i)} disabled={!onToggle} onChange={() => onToggle?.(i)} /><span>{p}</span></label>)}</div></fieldset>
    {fb.modelAnswer && <details><summary className="min-h-11 cursor-pointer py-2 font-semibold text-purple-deep">Show a sample answer</summary><Prose text={fb.modelAnswer} className="mt-1 border-l-4 border-lavender pl-4" /></details>}
    <p className="text-[0.95rem] text-muted">Your estimate: {fb.score} out of {fb.max}. This is self-marked, not an official CBSE mark.</p></div>;
}
