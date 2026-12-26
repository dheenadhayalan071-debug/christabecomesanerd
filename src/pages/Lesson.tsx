import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { TopicDetail } from '../../shared/types';
import { BlockView } from '../components/Blocks';
import { ReviewBadge, SourceLine } from '../components/ReviewBadge';
import { RewardNote } from '../components/RewardNote';
import { Bar, Button, ErrorState, InlineError, LinkButton, Loading } from '../components/ui';
import { useRefresh, useStart } from '../hooks/data';
import { LEVEL_LABEL, plural } from '../lib/utils';
import { api } from '../services/api';

export default function LessonPage() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['topic', id], queryFn: () => api.topic(id) });
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  return <Lesson key={id} t={q.data} />;
}
function Lesson({ t }: { t: TopicDetail }) {
  const l = t.lesson;
  // -1 is the overview; a half-finished lesson reopens where she stopped.
  const [step, setStep] = useState(l && !l.completed && l.step > 0 ? Math.min(l.step, l.blocks.length - 1) : -1);
  const began = useRef(Date.now()); const top = useRef<HTMLDivElement>(null);
  const refresh = useRefresh(); const start = useStart();
  const save = useMutation({ mutationFn: (n: number) => api.lessonStep(l!.id, n) });
  const finish = useMutation({ mutationFn: () => api.completeLesson(l!.id, Math.round((Date.now() - began.current) / 1000)), onSuccess: () => void refresh() });
  useEffect(() => { if (step >= 0) top.current?.scrollIntoView({ block: 'start' }); }, [step]);
  const go = (n: number) => { setStep(n); if (n >= 0 && !l!.completed) save.mutate(n); };

  if (!l) return <div className="py-6"><Back t={t} /><h1 className="text-3xl font-bold">{t.title}</h1><p className="mt-3 text-muted">This topic is in your syllabus, but its lesson isn’t ready yet. Use the chapter “{t.chapterTitle}” in your textbook for now.</p></div>;

  if (finish.data) return <div className="mx-auto max-w-lg space-y-6 py-8"><h1 className="text-3xl font-bold">Lesson finished</h1>
    <p className="text-lg text-muted">Reading makes it familiar. Answering questions makes it stick, so try a few now while it’s fresh.</p><RewardNote reward={finish.data} />
    <Button full busy={start.isPending} onClick={() => start.mutate({ kind: 'topic', topicId: t.id })}>Take the quiz: {plural(t.quizCount, 'question')}</Button>
    <LinkButton to="/studio" variant="text" full>Back to today’s plan</LinkButton><InlineError error={start.error} /></div>;

  if (step === -1) return <div className="space-y-7"><header><Back t={t} /><h1 className="text-3xl font-bold sm:text-4xl">{t.title}</h1><p className="mt-2 text-muted">{t.subjectName}, {t.chapterTitle}</p></header>
    <div><h2 className="font-semibold">By the end you can</h2><ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-purple">{t.objectives.map((o) => <li key={o}>{o}</li>)}</ul></div>
    {t.prerequisites.length > 0 && <p className="text-muted">It helps to know: {t.prerequisites.join(', ')}.</p>}
    <div className="space-y-2.5"><Button full className="min-h-14 text-lg" onClick={() => go(0)}>{l.completed ? 'Read it again' : 'Start lesson'}, {l.minutes} min</Button>
      {t.quizCount > 0 && <Button full variant="quiet" busy={start.isPending && start.variables?.kind === 'topic'} onClick={() => start.mutate({ kind: 'topic', topicId: t.id })}>Quiz: {plural(t.quizCount, 'question')}</Button>}
      <div className="grid grid-cols-2 gap-2.5">{t.writtenCount > 0 && <Button variant="outline" busy={start.isPending && start.variables?.kind === 'written'} onClick={() => start.mutate({ kind: 'written', topicId: t.id })}>Written answer</Button>}<LinkButton variant="outline" to={`/recall/${t.id}`}>Memory cards</LinkButton></div>
      <InlineError error={start.error} /></div>
    <p>Your level: <strong>{LEVEL_LABEL[t.level]}</strong>{t.mastery > 0 && ` (${t.mastery}%)`}</p>
    <div className="space-y-2 border-t border-line pt-5"><ReviewBadge status={l.reviewStatus} /><SourceLine source={l.source} refText={l.sourceRef} /><p className="text-[0.95rem] text-muted">The explanation is original supplementary material, not textbook text.</p></div></div>;

  const last = step === l.blocks.length - 1;
  return <div ref={top} className="flex min-h-[calc(100dvh-13rem)] scroll-mt-4 flex-col">
    <div className="flex items-center gap-3"><button type="button" aria-label="Previous" onClick={() => go(step - 1)} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-lavender-soft"><ArrowLeft className="size-5" /></button>
      <Bar value={((step + 1) / l.blocks.length) * 100} label={`Part ${step + 1} of ${l.blocks.length}`} className="flex-1" />
      <Link to={`/tutor?topic=${t.id}`} className="flex min-h-11 items-center gap-1.5 px-2 font-semibold text-purple-deep"><MessageCircle className="size-5" aria-hidden />Ask</Link></div>
    <div className="flex-1 py-7" key={step}><BlockView block={l.blocks[step]} /></div>
    <InlineError error={save.error ?? finish.error} />
    <Button full className="mt-2 min-h-14 text-lg" busy={finish.isPending} onClick={() => last ? finish.mutate() : go(step + 1)}>{last ? 'Finish lesson' : 'Next'}</Button></div>;
}
const Back = ({ t }: { t: TopicDetail }) => <Link to={`/learn/${t.subjectId}`} className="mb-2 inline-flex min-h-11 items-center gap-2 text-muted"><ArrowLeft className="size-4" aria-hidden />{t.subjectName}</Link>;
