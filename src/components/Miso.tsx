import type { ReactNode } from 'react';
import { useMe } from '../hooks/data';

/** Miso the studio cat. Optional: turned off in Profile, only the words remain. */
export function Miso({ children }: { children: ReactNode }) {
  const { data } = useMe();
  return <div className="flex items-start gap-3">
    {data?.companion !== false && <img src="/art/miso.webp" alt="" width={48} height={48} className="size-12 shrink-0 rounded-full" />}
    <div className="min-w-0 pt-1 text-muted">{children}</div></div>;
}
