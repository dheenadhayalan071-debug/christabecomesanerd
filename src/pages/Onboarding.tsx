import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExamDates, InterestPicker, MinutesPicker } from '../components/Preferences';
import { Bar, Button, Field, InlineError, inputClass } from '../components/ui';
import { useMe } from '../hooks/data';
import { api } from '../services/api';

export default function Onboarding() {
  const { data: me } = useMe();
  const nav = useNavigate(); const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(me!.displayName);
  const [minutes, setMinutes] = useState(me!.dailyMinutes);
  const [interests, setInterests] = useState(me!.interests);
  const [exams, setExams] = useState(me!.exams);
  const save = useMutation({
    mutationFn: () => api.updateMe({ displayName: name.trim(), dailyMinutes: minutes, interests, exams: exams.map((e) => ({ subjectId: e.subjectId, date: e.date })), onboarded: true }),
    onSuccess: (p) => { qc.setQueryData(['me'], p); nav('/studio', { replace: true }); },
  });
  const steps = [
    { title: 'What should we call you?', body: <Field label="Your name"><input className={inputClass} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoFocus /></Field>, ok: !!name.trim() },
    { title: 'Check your exam dates', body: <><p className="mb-5 text-muted">These are the dates CBSE published on 6 November 2026. Change one only if your school tells you to.</p><ExamDates exams={exams} onChange={setExams} /></>, ok: true },
    { title: 'How long can you study each day?', body: <MinutesPicker value={minutes} onChange={setMinutes} />, ok: true },
    { title: 'What do you like?', body: <><p className="mb-5 text-muted">Optional. The tutor uses this to pick examples. Your lessons stay the same.</p><InterestPicker value={interests} onChange={setInterests} /></>, ok: true },
  ];
  const s = steps[step], last = step === steps.length - 1;
  return <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 py-6">
    <div className="flex items-center gap-3">{step > 0 && <button type="button" aria-label="Back" onClick={() => setStep(step - 1)} className="grid size-11 place-items-center rounded-xl hover:bg-lavender-soft"><ArrowLeft className="size-5" /></button>}
      <Bar value={((step + 1) / steps.length) * 100} label={`Step ${step + 1} of ${steps.length}`} className="flex-1" /></div>
    <form className="flex flex-1 flex-col" onSubmit={(e) => { e.preventDefault(); if (!s.ok) return; if (last) save.mutate(); else setStep(step + 1); }}>
      <div key={step} className="rise flex-1 pt-9"><h1 className="mb-6 text-3xl font-bold">{s.title}</h1>{s.body}</div>
      <div className="space-y-3 pt-8"><InlineError error={save.error} /><Button type="submit" full busy={save.isPending} disabled={!s.ok}>{last ? 'Open my studio' : 'Continue'}</Button></div>
    </form></main>;
}
