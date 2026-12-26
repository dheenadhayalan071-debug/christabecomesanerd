import { cn } from '../lib/utils';

/** A subject's painting. It starts as a grey study; colour spreads up the canvas as mastery is demonstrated. */
export function Painting({ id, mastery, className, eager }: { id: string; mastery: number; className?: string; eager?: boolean }) {
  const src = `/art/${id}.webp`;
  const m = Math.max(0, Math.min(100, mastery));
  const edge = `linear-gradient(to top, #000 ${Math.max(0, m - 8)}%, transparent ${Math.min(100, m + (m >= 100 ? 0 : 6))}%)`;
  return <div className={cn('relative overflow-hidden bg-lavender-soft', className)} aria-hidden>
    <img src={src} alt="" width={640} height={640} loading={eager ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover opacity-55 grayscale contrast-[.85]" />
    {m > 0 && <img src={src} alt="" width={640} height={640} className="absolute inset-0 size-full object-cover" style={m >= 100 ? undefined : { maskImage: edge, WebkitMaskImage: edge }} />}
  </div>;
}
