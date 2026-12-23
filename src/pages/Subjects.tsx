import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Painting } from '../components/Painting';
import { ErrorState, Loading } from '../components/ui';
import { day, plural } from '../lib/utils';
import { api } from '../services/api';

export default function Subjects() {
  const q = useQuery({ queryKey: ['subjects'], queryFn: api.subjects });
  if (q.error) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!q.data) return <Loading />;
  return <><h1 className="text-3xl font-bold">Learn</h1><p className="mt-2 max-w-prose text-muted">Each painting starts grey. Colour fills in as you show you understand the topics.</p>
    <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-6 sm:gap-x-5">{q.data.map((s, i) => <li key={s.id} className={i === 0 ? 'col-span-2 sm:col-span-4' : 'sm:col-span-2'}>
      <Link to={`/learn/${s.id}`} className="group block">
        <Painting id={s.id} mastery={s.mastery} eager={i < 3} className={`rounded-2xl ${i === 0 ? 'aspect-[16/10] sm:aspect-auto sm:h-64' : 'aspect-square sm:aspect-auto sm:h-64'}`} />
        <h2 className="mt-3 text-lg font-bold group-hover:underline">{s.name}</h2>
        <p className="text-[0.95rem] text-muted">{s.mastery}% mastery{s.examDate && <><br />Exam {day(s.examDate)}</>}<br />{plural(s.topicsReady, 'lesson')} ready</p></Link></li>)}</ul></>;
}
