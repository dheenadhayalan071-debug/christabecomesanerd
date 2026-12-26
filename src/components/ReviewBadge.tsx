import { CheckCircle2, ExternalLink, Hourglass } from 'lucide-react';
import type { ReviewStatus, SourceInfo } from '../../shared/types';
import { day } from '../lib/utils';

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const ok = status === 'approved';
  return <span className={`inline-flex items-center gap-1.5 text-[0.95rem] ${ok ? 'text-sage' : 'text-peach-ink'}`}>
    {ok ? <CheckCircle2 className="size-4" aria-hidden /> : <Hourglass className="size-4" aria-hidden />}{ok ? 'Teacher approved' : 'Not yet checked by a teacher'}</span>;
}
export function SourceLine({ source, refText }: { source: SourceInfo | null; refText: string }) {
  if (!source) return null;
  return <p className="text-[0.95rem] text-muted">Based on {refText}. <a className="inline-flex items-center gap-1 text-purple-deep underline underline-offset-4" href={source.url} target="_blank" rel="noreferrer">{source.authority} syllabus<ExternalLink className="size-3.5" aria-hidden /></a>, opened {day(source.accessedAt)}.</p>;
}
