import { useQuery } from '@tanstack/react-query';
import { Award, Lock } from 'lucide-react';
import { Bar, ErrorState, Loading } from '../components/ui';
import { cn, day } from '../lib/utils';
import { api } from '../services/api';

export default function Rewards() {
  const q = useQuery({ queryKey: ['rewards'], queryFn: api.rewards });
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  const { level: l, levels, achievements, ledger } = q.data;
  return <div className="space-y-12"><header><p className="text-muted">Level {l.level}</p><h1 className="text-4xl font-extrabold">{l.title}</h1><Bar tone="peach" className="mt-5 h-3" label={`${l.xp} XP`} value={l.next ? ((l.xp - l.floor) / (l.next - l.floor)) * 100 : 100} /><p className="mt-2 text-muted">{l.xp} XP{l.next && <>. {l.next - l.xp} more to reach {levels[l.level].title}</>}. XP never goes down if you miss a day.</p></header>
    <section><h2 className="text-xl font-bold">Achievements</h2><ul className="mt-3 grid gap-x-8 sm:grid-cols-2">{achievements.map((a) => <li key={a.id} className={cn('flex items-center gap-4 border-b border-line py-4', !a.earnedAt && 'text-muted')}><span className={cn('grid size-12 shrink-0 place-items-center rounded-full', a.earnedAt ? 'bg-peach text-ink' : 'bg-lavender-soft')}>{a.earnedAt ? <Award className="size-6" aria-hidden /> : <Lock className="size-5" aria-label="Not earned yet" />}</span><span><strong className="block">{a.title}</strong><span className="text-[0.95rem]">{a.description}{a.earnedAt && ` Earned ${day(a.earnedAt)}.`}</span></span></li>)}</ul></section>
    <section><h2 className="text-xl font-bold">Levels</h2><ol className="mt-3">{levels.map((x) => <li key={x.level} className={cn('flex justify-between py-2', x.level === l.level ? 'font-bold' : x.level > l.level && 'text-muted')}><span>{x.level}. {x.title}</span><span className="tabular-nums">{x.at} XP</span></li>)}</ol></section>
    <section><h2 className="text-xl font-bold">Where your XP came from</h2>{ledger.length ? <ul className="mt-2 divide-y divide-line">{ledger.map((x) => <li key={x.id} className="flex justify-between gap-4 py-3"><span>{x.label}<span className="block text-[0.95rem] text-muted">{day(x.at)}</span></span><strong className="tabular-nums">+{x.amount}</strong></li>)}</ul> : <p className="mt-2 text-muted">Finish a lesson to earn your first 10 XP.</p>}</section></div>;
}
