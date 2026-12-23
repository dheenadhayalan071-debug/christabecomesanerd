import type { Profile } from '../../shared/types';
import { cn, day } from '../lib/utils';
import { inputClass } from './ui';

export function MinutesPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const opts = [[30, 'A lighter day'], [45, 'Most of the plan'], [60, 'The full session'], [90, 'Extra exam practice']] as const;
  return <fieldset className="grid gap-2.5"><legend className="sr-only">Minutes per day</legend>{opts.map(([n, note]) =>
    <label key={n} className={cn('flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border bg-paper px-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-purple', value === n ? 'border-purple bg-lavender-soft' : 'border-line')}>
      <span className="flex items-center gap-3"><input type="radio" name="minutes" checked={value === n} onChange={() => onChange(n)} className="size-5 accent-purple" /><span className="whitespace-nowrap font-semibold">{n} minutes</span></span>
      <span className="text-right text-[0.95rem] text-muted">{note}</span></label>)}</fieldset>;
}
const INTERESTS = [['art', 'Art'], ['pets', 'Pets'], ['cooking', 'Cooking'], ['music', 'Music'], ['films', 'Films'], ['travel', 'Travel']];
export function InterestPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return <fieldset className="grid grid-cols-2 gap-2.5"><legend className="sr-only">Interests</legend>{INTERESTS.map(([id, label]) => { const on = value.includes(id);
    return <label key={id} className={cn('flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border bg-paper px-4 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-purple', on ? 'border-purple bg-lavender-soft' : 'border-line')}>
      <input type="checkbox" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== id) : [...value, id])} className="size-5 accent-purple" />{label}</label>; })}</fieldset>;
}
export function ExamDates({ exams, onChange }: { exams: Profile['exams']; onChange: (e: Profile['exams']) => void }) {
  return <div className="space-y-4">{exams.map((x) => <div key={x.subjectId} className="grid grid-cols-[1fr_10.5rem] items-center gap-3">
    <label htmlFor={`d-${x.subjectId}`} className="font-semibold">{x.subjectName}{x.officialDate && x.date !== x.officialDate && <span className="block text-[0.95rem] font-normal text-peach-ink">CBSE: {day(x.officialDate)}</span>}</label>
    <input id={`d-${x.subjectId}`} type="date" value={x.date ?? ''} onChange={(e) => onChange(exams.map((y) => y.subjectId === x.subjectId ? { ...y, date: e.target.value || null } : y))} className={cn(inputClass, 'px-3')} /></div>)}</div>;
}
