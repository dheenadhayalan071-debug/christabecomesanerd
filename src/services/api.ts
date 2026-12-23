import type * as T from '../../shared/types';
import { getToken, signOut } from './auth';

export class ApiError extends Error { constructor(message: string, public status: number, public code: string) { super(message); } }

async function call<R>(method: string, path: string, body?: unknown): Promise<R> {
  const token = await getToken();
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new ApiError('You seem to be offline. Your saved progress is safe.', 0, 'offline'); }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) await signOut();
    throw new ApiError(json?.error?.message ?? 'The server had a problem. Please try again.', res.status, json?.error?.code ?? 'unknown');
  }
  return json as R;
}
const get = <R>(p: string) => call<R>('GET', p);
const post = <R>(p: string, b: unknown = {}) => call<R>('POST', p, b);

export const api = {
  me: () => get<T.Profile>('/me'),
  updateMe: (b: Partial<Pick<T.Profile, 'displayName' | 'dailyMinutes' | 'interests' | 'companion' | 'reduceMotion' | 'onboarded'>> & { exams?: { subjectId: string; date: string | null }[] }) => call<T.Profile>('PATCH', '/me', b),
  dashboard: () => get<T.Dashboard>('/dashboard'),
  replan: () => post<T.Plan | null>('/plan/regenerate'),
  subjects: () => get<T.SubjectCard[]>('/subjects'),
  subject: (id: string) => get<T.SubjectDetail>(`/subjects/${id}/chapters`),
  internal: (id: string, done: number) => call<T.InternalItem>('PATCH', `/internal/${id}`, { done }),
  topic: (id: string) => get<T.TopicDetail>(`/topics/${id}`),
  lessonStep: (id: string, step: number) => call<{ ok: true }>('PATCH', `/lessons/${id}/progress`, { step }),
  completeLesson: (id: string, seconds: number) => post<T.Reward>(`/lessons/${id}/complete`, { seconds }),
  recall: (topicId: string, remembered: number, total: number) => post<{ queued: boolean }>(`/topics/${topicId}/recall`, { remembered, total }),
  startQuiz: (b: { kind: T.SessionKind; subjectId?: string; topicId?: string; chapterId?: string; revisionId?: string }) => post<T.Session>('/quiz/start', b),
  quiz: (id: string) => get<T.Session>(`/quiz/${id}`),
  answer: (id: string, b: { questionId: string } & T.AnswerValue) => post<T.Feedback>(`/quiz/${id}/answer`, b),
  hint: (id: string, questionId: string, n: number) => post<{ hint: string }>(`/quiz/${id}/hint`, { questionId, n }),
  selfMark: (id: string, questionId: string, points: number[]) => post<T.Feedback>(`/quiz/${id}/self-mark`, { questionId, points }),
  submitQuiz: (sessionId: string) => post<T.SessionResult>('/quiz/submit', { sessionId }),
  result: (id: string) => get<T.SessionResult>(`/results/${id}`),
  revision: () => get<T.RevisionItem[]>('/revision'),
  exams: () => get<T.MockInfo[]>('/exams'),
  startExam: (mockId: string) => post<T.Session>('/exams/start', { mockId }),
  saveDraft: (id: string, answers: Record<string, T.AnswerValue>) => call<{ savedAt: string }>('PUT', `/exams/${id}/draft`, { answers }),
  submitExam: (sessionId: string, answers: Record<string, T.AnswerValue>) => post<T.SessionResult>('/exams/submit', { sessionId, answers }),
  progress: () => get<T.ProgressData>('/progress'),
  rewards: () => get<T.RewardsData>('/rewards'),
  tutorStatus: () => get<{ ai: boolean }>('/tutor/status'),
  tutor: (b: { topicId: string; mode: T.TutorMode; message: string; history: { role: 'user' | 'assistant'; text: string }[]; conversationId?: string }) => post<T.TutorReply>('/tutor/chat', b),
  adminList: () => get<T.AdminItem[]>('/admin/content'),
  adminItem: (type: string, id: string) => get<T.AdminDetail>(`/admin/content/${type}/${id}`),
  adminSave: (type: string, id: string, b: unknown) => call<T.AdminDetail>('PATCH', `/admin/content/${type}/${id}`, b),
  adminReview: (type: string, id: string, status: T.ReviewStatus, version: number, note?: string) => post<T.AdminDetail>(`/admin/content/${type}/${id}/review`, { status, version, note }),
};
