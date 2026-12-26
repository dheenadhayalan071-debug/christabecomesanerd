import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { StepAction } from '../../shared/types';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: 5 * 60_000 });

/** Anything that changes learning state makes every derived view stale. */
export function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ predicate: (q) => !['quiz', 'result'].includes(String(q.queryKey[0])) });
}
export function useStart() {
  const nav = useNavigate();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.startQuiz,
    onSuccess: (s) => { qc.setQueryData(['quiz', s.id], s); nav(`/quiz/${s.id}`); },
  });
}
export function useStep() {
  const nav = useNavigate();
  const start = useStart();
  return { go: (a: StepAction) => a.type === 'link' ? nav(a.href) : start.mutate({ kind: a.kind, subjectId: a.subjectId, topicId: a.topicId, revisionId: a.revisionId }), busy: start.isPending, error: start.error };
}
