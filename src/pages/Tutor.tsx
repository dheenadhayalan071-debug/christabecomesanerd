import { useMutation, useQuery } from '@tanstack/react-query';
import { SendHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { SubjectDetail, TutorMode, TutorReply } from '../../shared/types';
import { Miso } from '../components/Miso';
import { ReviewBadge } from '../components/ReviewBadge';
import { Button, ErrorState, InlineError, inputClass, Loading, Prose } from '../components/ui';
import { cn } from '../lib/utils';
import { api } from '../services/api';

const MODES: { id: TutorMode; label: string; ask: string }[] = [
  { id: 'explain', label: 'Explain', ask: 'Explain this topic simply.' }, { id: 'teach', label: 'Teach me', ask: 'Teach me this step by step.' },
  { id: 'example', label: 'Example', ask: 'Give me an example.' }, { id: 'quiz', label: 'Quiz me', ask: 'Ask me one question.' },
  { id: 'hint', label: 'Hint', ask: 'Give me a hint for the exam question on this topic.' }, { id: 'check', label: 'Check my answer', ask: '' },
  { id: 'revise', label: 'Revise', ask: 'Help me revise the key points.' }, { id: 'exam', label: 'Exam mode', ask: 'Give me an exam-style question.' }];
interface Msg { role: 'user' | 'assistant'; text: string; reply?: TutorReply }

export default function Tutor() {
  const [params, setParams] = useSearchParams();
  const topicId = params.get('topic') ?? '';
  const status = useQuery({ queryKey: ['tutor-status'], queryFn: api.tutorStatus, staleTime: Infinity });
  const topics = useQuery({ queryKey: ['tutor-topics'], queryFn: async () => (await Promise.all((await api.subjects()).filter((s) => s.topicsReady).map((s) => api.subject(s.id)))).map((d: SubjectDetail) => ({ name: d.subject.name, topics: d.books.flatMap((b) => b.units.flatMap((u) => u.chapters.flatMap((c) => c.topics.filter((t) => t.ready)))) })) });
  const [mode, setMode] = useState<TutorMode>('explain');
  const [msgs, setMsgs] = useState<Msg[]>([]); const [text, setText] = useState('');
  const conv = useRef<string>(undefined); const end = useRef<HTMLDivElement>(null);
  const send = useMutation({
    mutationFn: (v: { message: string; mode: TutorMode }) => api.tutor({ topicId, mode: v.mode, message: v.message, conversationId: conv.current, history: msgs.slice(-8).map(({ role, text }) => ({ role, text: text.slice(0, 2000) })) }),
    onMutate: (v) => setMsgs((m) => [...m, { role: 'user', text: v.message }]),
    onSuccess: (r) => { conv.current = r.conversationId; setMsgs((m) => [...m, { role: 'assistant', text: r.text, reply: r }]); },
    onError: (_e, v) => { setMsgs((m) => m.slice(0, -1)); setText(v.message); },
  });
  useEffect(() => { if (msgs.length) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [msgs.length, send.isPending]);
  useEffect(() => { setMsgs([]); conv.current = undefined; }, [topicId]);
  if (topics.error) return <ErrorState error={topics.error} retry={() => void topics.refetch()} />;
  if (!topics.data) return <Loading />;
  const submit = (m = text, md = mode) => { if (m.trim() && !send.isPending) { setText(''); send.mutate({ message: m.trim(), mode: md }); } };
  return <div className="flex min-h-[calc(100dvh-13rem)] flex-col lg:min-h-[calc(100dvh-7rem)]"><h1 className="text-3xl font-bold">Tutor</h1>
    <label className="mt-4 block"><span className="sr-only">Topic</span><select value={topicId} onChange={(e) => setParams(e.target.value ? { topic: e.target.value } : {}, { replace: true })} className={inputClass}><option value="">Choose a topic</option>{topics.data.map((s) => <optgroup key={s.name} label={s.name}>{s.topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</optgroup>)}</select></label>
    {status.data && !status.data.ai && <p className="mt-3 text-[0.95rem] text-muted">The AI tutor isn’t connected, so answers come word for word from your lesson notes.</p>}
    <div className="flex-1 space-y-5 py-6" role="log" aria-label="Conversation">
      {!msgs.length && <Miso>{topicId ? 'What would you like to do? Pick one below, or type a question.' : topics.data.length ? 'Choose a topic first. I only answer from its lesson notes, so I can show you where things come from.' : 'There are no approved lessons yet, so I have nothing safe to teach from.'}</Miso>}
      {msgs.map((m, i) => m.role === 'user' ? <p key={i} className="ml-10 w-fit justify-self-end rounded-2xl rounded-br-md bg-purple px-4 py-3 text-white" style={{ marginLeft: 'auto' }}>{m.text}</p>
        : <div key={i} className="rise mr-6"><Prose text={m.text} />{m.reply && m.reply.sources.length > 0 && <div className="mt-3 border-l-4 border-lavender pl-3 text-[0.95rem] text-muted">{m.reply.sources.map((s) => <p key={s.title + s.ref}>From “{s.title}”. {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="text-purple-deep underline underline-offset-4">{s.ref}</a> : s.ref}<br /><ReviewBadge status={s.status} /></p>)}</div>}
          {m.reply && !m.reply.grounded && topicId && <Link to={`/topic/${topicId}`} className="mt-2 inline-block font-semibold text-purple-deep underline underline-offset-4">Open the lesson</Link>}</div>)}
      {send.isPending && <p role="status" className="text-muted">Looking through your notes…</p>}<div ref={end} /></div>
    {topicId && <div className="sticky bottom-20 -mx-5 space-y-3 bg-cream px-5 pb-3 pt-2 lg:bottom-0"><InlineError error={send.error} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="What the tutor should do">{MODES.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} disabled={send.isPending} onClick={() => { setMode(m.id); if (m.ask) submit(m.ask, m.id); }} className={cn('min-h-11 rounded-xl border px-3 text-[0.95rem] font-semibold', mode === m.id && msgs.length ? 'border-purple bg-lavender-soft' : 'border-line bg-paper')}>{m.label}</button>)}</div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}><label className="flex-1"><span className="sr-only">Your message</span><textarea rows={mode === 'check' ? 4 : 1} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && mode !== 'check') { e.preventDefault(); submit(); } }} placeholder={mode === 'check' ? 'Paste or type your answer' : 'Type a question'} className={cn(inputClass, 'resize-none')} /></label><Button type="submit" aria-label="Send" className="w-14 px-0" busy={send.isPending} disabled={!text.trim()}>{!send.isPending && <SendHorizontal className="size-5" aria-hidden />}</Button></form>
      {status.data?.ai && <p className="text-sm text-muted">AI can be wrong. Marks it gives are estimates, not CBSE marks.</p>}</div>}</div>;
}
