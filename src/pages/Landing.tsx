import { ArrowRight, BookOpen, Brain, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LinkButton } from '../components/ui';

const subjects = [
  { id: 'fine-arts', name: 'Fine Arts', note: 'Painting (049)', color: 'bg-peach-soft' },
  { id: 'economics', name: 'Economics', note: '030', color: 'bg-lavender-soft' },
  { id: 'history', name: 'History', note: '027', color: 'bg-sage-soft' },
  { id: 'geography', name: 'Geography', note: '029', color: 'bg-peach-soft' },
  { id: 'english', name: 'English Core', note: '301', color: 'bg-lavender-soft' },
];

export default function Landing() {
  return <main className="min-h-dvh overflow-hidden">
    <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8">
      <header className="flex items-center justify-between gap-4">
        <span className="font-display text-lg font-extrabold sm:text-xl">Christa Becomes a Nerd</span>
        <span className="rounded-full bg-lavender-soft px-3 py-1 text-sm font-semibold text-purple-deep">CBSE Class XII</span>
      </header>

      <section className="grid items-center gap-10 py-10 lg:grid-cols-[1.05fr_.95fr] lg:py-16">
        <div className="rise">
          <p className="font-semibold text-purple-deep">Hello, Christa!</p>
          <h1 className="mt-3 text-4xl font-extrabold sm:text-6xl">Small steps.<br /><span className="text-purple-deep">Big discoveries.</span></h1>
          <p className="mt-5 max-w-prose text-lg text-muted">Your own study studio for Economics, History, Geography, English Core and Painting. Learn a little, practise a little, and bring tricky topics back at just the right time.</p>
          <div className="mt-7"><LinkButton to="/studio" className="min-h-14 px-6 text-lg">Open Christa’s studio <ArrowRight className="size-5" aria-hidden /></LinkButton></div>
          <p className="mt-4 text-sm text-muted">Your study space is ready when you are.</p>
        </div>
        <div className="relative mx-auto w-full max-w-md">
          <div className="overflow-hidden rounded-[2rem] border border-line bg-paper shadow-[0_18px_50px_-24px_rgb(45_33_64/.45)]">
            <img src="/art/hero.webp" alt="A grey cat in a peach beret painting at a desk by a window at dusk" width={640} height={640} className="aspect-square size-full object-cover" />
          </div>
          <div className="absolute -bottom-5 left-4 flex max-w-[16rem] items-center gap-3 rounded-2xl border border-line bg-paper p-3 shadow-lg sm:left-8">
            <img src="/art/miso.webp" alt="" width={48} height={48} className="size-12 shrink-0 rounded-full" />
            <span className="text-sm font-semibold leading-tight">Miso is ready to learn with you.</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="subjects" className="pt-8">
        <div className="flex items-end justify-between gap-4"><div><p className="font-semibold text-purple-deep">Your syllabus</p><h2 id="subjects" className="mt-1 text-2xl font-bold sm:text-3xl">Five subjects, one clear plan</h2></div><BookOpen className="hidden size-8 text-purple sm:block" aria-hidden /></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {subjects.map((s) => <Link key={s.id} to={`/learn/${s.id}`} className={`group flex min-h-32 flex-col justify-between rounded-2xl p-4 transition-colors hover:bg-lavender-soft ${s.color}`}>
            <span className="text-sm font-semibold text-muted">{s.note}</span><span className="mt-5 flex items-center justify-between gap-2 text-lg font-bold">{s.name}<ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden /></span>
          </Link>)}
        </div>
      </section>

      <section aria-label="What Christa can do" className="mt-12 grid gap-4 pb-10 sm:grid-cols-3">
        {[
          { icon: BookOpen, title: 'Learn in small parts', body: 'Short lessons and memory cards make each topic easier to hold onto.' },
          { icon: Brain, title: 'Practise with purpose', body: 'Quizzes and timed papers show what to revisit next.' },
          { icon: Sparkles, title: 'Keep your own pace', body: 'A daily plan, progress and rewards that celebrate every step.' },
        ].map(({ icon: Icon, title, body }) => <article key={title} className="rounded-2xl border border-line bg-paper p-5"><Icon className="size-6 text-purple" aria-hidden /><h3 className="mt-3 text-lg font-bold">{title}</h3><p className="mt-1 text-[0.95rem] text-muted">{body}</p></article>)}
      </section>
      <footer className="border-t border-line py-5 text-sm text-muted">CBSE Class XII · 2026–27 · Made for Christa</footer>
    </div>
  </main>;
}
