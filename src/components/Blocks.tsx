import { useState } from 'react';
import type { Block } from '../../shared/types';
import { Prose } from './ui';

function Multiplier({ body }: { body: string }) {
  const [mpc, setMpc] = useState(0.5);
  const k = 1 / (1 - mpc); const start = 100;
  const rounds = Array.from({ length: 7 }, (_, i) => start * mpc ** i);
  return <div><Prose text={body} />
    <label className="mt-6 block font-semibold" htmlFor="mpc">MPC: people spend <span className="tabular-nums text-purple-deep">₹{Math.round(mpc * 100)}</span> of every extra ₹100</label>
    <input id="mpc" type="range" min={0.1} max={0.9} step={0.1} value={mpc} onChange={(e) => setMpc(Number(e.target.value))} className="mt-3 h-11 w-full accent-purple" />
    <div className="mt-2 flex h-40 items-end gap-2" aria-hidden>{rounds.map((r, i) => <div key={i} className="flex flex-1 flex-col items-center gap-1"><span className="text-sm tabular-nums text-muted">{Math.round(r)}</span><div className={i ? 'w-full rounded-t-md bg-lavender' : 'w-full rounded-t-md bg-peach'} style={{ height: `${r * 1.1}px` }} /></div>)}</div>
    <p className="mt-1 border-t border-line pt-2 text-[0.95rem] text-muted">New income in each round, after ₹100 crore of investment</p>
    <p className="mt-4 rounded-2xl bg-lavender-soft p-4 text-lg" aria-live="polite">k = 1 ÷ (1 − {mpc.toFixed(1)}) = <strong>{k.toFixed(2)}</strong><br />Total income rises by <strong>₹{Math.round(start * k)} crore</strong></p></div>;
}
export function BlockView({ block: b }: { block: Block }) {
  return <section className="rise"><h2 className="mb-4 text-2xl font-bold">{b.title}</h2>
    {b.type === 'text' && <Prose text={b.body} className="text-lg" />}
    {b.type === 'example' && <Prose text={b.body} className="rounded-2xl bg-peach-soft p-5 text-lg" />}
    {b.type === 'multiplier' && <Multiplier body={b.body} />}
    {b.type === 'terms' && <dl className="space-y-4">{b.items.map((t) => <div key={t.term}><dt className="font-bold">{t.term}</dt><dd className="text-muted">{t.meaning}</dd></div>)}</dl>}
    {b.type === 'steps' && <ol className="space-y-4">{b.items.map((t, i) => <li key={i} className="flex gap-4"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-lavender-soft font-semibold text-purple-deep">{i + 1}</span><Prose text={t} className="pt-0.5" /></li>)}</ol>}
    {b.type === 'timeline' && <ol className="relative space-y-5 border-l-2 border-lavender pl-6">{b.items.map((t, i) => <li key={i} className="relative"><span className="absolute -left-[31px] top-2 size-3 rounded-full bg-purple" aria-hidden /><strong className="block font-display text-lg">{t.when}</strong><Prose text={t.what} /></li>)}</ol>}
    {b.type === 'compare' && <div className="-mx-5 overflow-x-auto px-5" tabIndex={0} role="region" aria-label={b.title}><table className="w-full min-w-[20rem] text-left text-[1rem]"><thead><tr>{b.headers.map((h) => <th key={h} scope="col" className="border-b-2 border-lavender py-2 pr-4 align-bottom font-bold">{h}</th>)}</tr></thead>
      <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => j === 0 ? <th key={j} scope="row" className="border-b border-line py-3 pr-4 align-top font-semibold">{c}</th> : <td key={j} className="border-b border-line py-3 pr-4 align-top">{c}</td>)}</tr>)}</tbody></table></div>}
    {b.type === 'exam' && <div><p className="rounded-2xl bg-lavender-soft p-5 text-lg">{b.question} <strong>({b.marks} marks)</strong></p><h3 className="mb-3 mt-6 font-semibold">How to build the answer</h3><ol className="space-y-3">{b.structure.map((t, i) => <li key={i} className="flex gap-3"><span className="font-bold text-purple-deep">{i + 1}.</span><Prose text={t} /></li>)}</ol></div>}
  </section>;
}
