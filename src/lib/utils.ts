import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export const cn = (...c: ClassValue[]) => twMerge(clsx(c));

export const day = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-IN', opts).format(new Date(iso.length === 10 ? `${iso}T00:00:00` : iso));

export function when(iso: string) {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const n = Math.round((startOf(new Date(iso)) - startOf(new Date())) / 864e5);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 && n < 7 ? `in ${n} days` : day(iso);
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const pct = (score: number, max: number) => (max ? Math.round((score / max) * 100) : 0);
export const KIND_LABEL = { diagnostic: 'Starting check', topic: 'Topic quiz', written: 'Written practice', chapter: 'Chapter test', revision: 'Revision', mock: 'Mock exam' } as const;
export const LEVEL_LABEL = { new: 'Not started', learning: 'Learning', secure: 'Getting secure', mastered: 'Mastered' } as const;
