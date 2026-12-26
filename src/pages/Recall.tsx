import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Miso } from '../components/Miso';
import { Bar, Button, ErrorState, InlineError, LinkButton, Loading } from '../components/ui';
import { useRefresh } from '../hooks/data';
import { api } from '../services/api';

export default function Recall() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['topic', id], queryFn: () => api.topic(id) });
  const [i, setI] = useState(0); const [open, setOpen] = useState(false); const [got, setGot] = useState(0);
  const refresh = useRefresh();
  const cards = q.data?.lesson?.cards ?? [];
  const done = useMutation({ mutationFn: (n: number) => api.recall(id, n, cards.length), onSuccess: () => void refresh() });
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  if (!cards.length) return <p className="py-10 text-muted">There are no memory cards for this topic yet.</p>;
  const next = (ok: boolean) => { const n = got + (ok ? 1 : 0); setGot(n); setOpen(false); if (i + 1 < cards.length) setI(i + 1); else { setI(cards.length); done.mutate(n); } };
  if (i >= cards.length) return <div className="mx-auto max-w-lg space-y-6 py-10"><h1 className="text-3xl font-bold">You remembered {got} of {cards.length}</h1>
    <Miso>{done.isPending ? 'Saving…' : done.data?.queued ? 'The ones that slipped are normal. This topic will come back tomorrow.' : 'Good recall. This topic will come back in a few days to keep it fresh.'}</Miso>
    <InlineError error={done.error} />{done.error ? <Button full onClick={() => done.mutate(got)}>Save again</Button> : <LinkButton to="/studio" full>Back to today’s plan</LinkButton>}</div>;
  const c = cards[i];
  return <div className="mx-auto flex min-h-[calc(100dvh-13rem)] max-w-lg flex-col"><h1 className="font-semibold">Memory cards: {q.data.title}</h1><Bar value={(i / cards.length) * 100} label={`Card ${i + 1} of ${cards.length}`} className="mt-3" />
    <div key={i} className="rise my-6 flex flex-1 flex-col justify-center rounded-3xl bg-paper p-7 text-center shadow-[0_1px_2px_rgb(45_33_64/.08),0_12px_32px_-16px_rgb(45_33_64/.25)]"><p className="font-display text-2xl font-bold">{c.front}</p>{open && <p className="rise mt-6 border-t border-line pt-6 text-lg" aria-live="polite">{c.back}</p>}</div>
    {open ? <div className="grid grid-cols-2 gap-3"><Button variant="quiet" onClick={() => next(false)}>Not yet</Button><Button onClick={() => next(true)}>I knew it</Button></div> : <Button full onClick={() => setOpen(true)}>Say it, then check</Button>}</div>;
}
