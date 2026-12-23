import { Award } from 'lucide-react';
import type { Reward } from '../../shared/types';
export function RewardNote({ reward: r }: { reward: Reward }) {
  if (!r.xp && !r.achievements.length) return null;
  return <div className="flex items-start gap-3 rounded-2xl bg-peach-soft p-4 text-peach-ink"><Award className="mt-0.5 size-6 shrink-0" aria-hidden /><div>
    {r.xp > 0 && <strong className="block">+{r.xp} XP</strong>}{r.levelUp && <span className="block">New level: {r.levelUp}</span>}{r.achievements.map((a) => <span key={a} className="block">Achievement: {a}</span>)}</div></div>;
}
