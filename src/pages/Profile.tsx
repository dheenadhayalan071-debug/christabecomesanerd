import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Profile as P } from '../../shared/types';
import { ExamDates, InterestPicker, MinutesPicker } from '../components/Preferences';
import { Button, Field, InlineError, inputClass, Loading } from '../components/ui';
import { useMe, useRefresh } from '../hooks/data';
import { api } from '../services/api';
import { signOut } from '../services/auth';

export default function Profile() { const { data } = useMe(); return data ? <Form me={data} /> : <Loading />; }
function Form({ me }: { me: P }) {
  const [v, setV] = useState(me); const qc = useQueryClient(); const refresh = useRefresh();
  const set = (p: Partial<P>) => { setV((x) => ({ ...x, ...p })); save.reset(); };
  const save = useMutation({ mutationFn: () => api.updateMe({ displayName: v.displayName.trim(), dailyMinutes: v.dailyMinutes, interests: v.interests, companion: v.companion, reduceMotion: v.reduceMotion, exams: v.exams.map((e) => ({ subjectId: e.subjectId, date: e.date })) }), onSuccess: (p) => { qc.setQueryData(['me'], p); void refresh(); } });
  const dirty = JSON.stringify(v) !== JSON.stringify(me);
  return <div className="space-y-10"><h1 className="text-3xl font-bold">Profile</h1>
    {me.role === 'admin' && <Link to="/review" className="flex items-center justify-between rounded-2xl bg-lavender-soft p-5"><span><strong className="block text-lg">Review lessons and questions</strong><span className="text-muted">Check facts and answer keys, then approve</span></span><ChevronRight className="size-5" aria-hidden /></Link>}
    <form className="space-y-10" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Field label="Your name"><input className={inputClass} value={v.displayName} maxLength={60} required onChange={(e) => set({ displayName: e.target.value })} /></Field>
      <section><h2 className="mb-4 text-xl font-bold">Exam dates</h2><ExamDates exams={v.exams} onChange={(exams) => set({ exams })} /></section>
      <section><h2 className="mb-4 text-xl font-bold">Daily study time</h2><MinutesPicker value={v.dailyMinutes} onChange={(dailyMinutes) => set({ dailyMinutes })} /></section>
      <section><h2 className="mb-1 text-xl font-bold">Interests</h2><p className="mb-4 text-muted">The tutor uses these for examples.</p><InterestPicker value={v.interests} onChange={(interests) => set({ interests })} /></section>
      <section><h2 className="mb-2 text-xl font-bold">Comfort</h2>{([['companion', 'Show Miso the cat'], ['reduceMotion', 'Turn off animation']] as const).map(([k, l]) => <label key={k} className="flex min-h-14 cursor-pointer items-center justify-between border-b border-line"><span>{l}</span><input type="checkbox" className="size-6 accent-purple" checked={v[k]} onChange={(e) => set({ [k]: e.target.checked })} /></label>)}</section>
      <div className="space-y-3"><InlineError error={save.error} /><Button type="submit" full disabled={!dirty} busy={save.isPending}>{save.isSuccess && !dirty ? 'Saved' : 'Save changes'}</Button></div></form>
    <Button variant="outline" full onClick={() => void signOut()}>Sign out</Button></div>;
}
