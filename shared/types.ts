// The contract between the browser and the API. No answer keys appear in any
// type that is sent before an answer has been submitted.
export type SubjectId = 'economics' | 'history' | 'geography' | 'english' | 'fine-arts';
export type ReviewStatus = 'pending' | 'reviewed' | 'approved' | 'rejected' | 'needs_update';
export type Confidence = 'sure' | 'unsure' | 'guess';
export type SessionKind = 'diagnostic' | 'topic' | 'written' | 'chapter' | 'revision' | 'mock';
export type QuestionKind = 'mcq' | 'assertion_reason' | 'source' | 'short' | 'long' | 'map';
export type MasteryLevel = 'new' | 'learning' | 'secure' | 'mastered';

export interface Profile {
  id: string; displayName: string; role: 'student' | 'admin'; dailyMinutes: number;
  interests: string[]; companion: boolean; reduceMotion: boolean; timezone: string; onboarded: boolean;
  exams: { subjectId: SubjectId; subjectName: string; date: string | null; officialDate: string | null }[];
}
export interface LevelInfo { level: number; title: string; xp: number; floor: number; next: number | null }
export interface SubjectCard {
  id: SubjectId; name: string; code: string; mastery: number; topicsTotal: number; topicsReady: number;
  topicsLearned: number; examDate: string | null; daysLeft: number | null; theoryMarks: number; internalMarks: number;
  diagnosed: boolean;
}
export type StepKey = 'warmup' | 'learn' | 'challenge' | 'exam' | 'memory';
export interface PlanStep { key: StepKey; title: string; detail: string; minutes: number; done: boolean; action: StepAction }
export type StepAction =
  | { type: 'link'; href: string }
  | { type: 'quiz'; kind: SessionKind; subjectId?: SubjectId; topicId?: string; revisionId?: string };
export interface Plan {
  date: string; subjectId: SubjectId; subjectName: string; topicId: string; topicTitle: string;
  phase: string; why: string; steps: PlanStep[];
}
export interface RevisionItem {
  id: string; topicId: string; topicTitle: string; subjectId: SubjectId; subjectName: string;
  reason: string; stage: number; dueAt: string; due: boolean;
}
export interface ResultSummary {
  sessionId: string; title: string; kind: SessionKind; subjectId: SubjectId; score: number; max: number; at: string;
}
export interface AchievementInfo { id: string; title: string; description: string; earnedAt: string | null }
export interface Dashboard {
  profile: Profile; level: LevelInfo; plan: Plan | null; subjects: SubjectCard[];
  nextExam: { subjectId: SubjectId; name: string; date: string; daysLeft: number } | null;
  revision: { due: number; items: RevisionItem[] }; results: ResultSummary[]; achievements: AchievementInfo[];
  weakest: { topicId: string; title: string; subjectName: string; score: number } | null;
  internal: { done: number; total: number; marks: number; window: string };
}
export interface TopicRow {
  id: string; title: string; ready: boolean; learned: boolean; mastery: number; level: MasteryLevel; reviewStatus: ReviewStatus | null;
}
export interface ChapterRow { id: string; number: string; title: string; note: string | null; topics: TopicRow[]; canTest: boolean }
export interface UnitRow { id: string; title: string; marks: number | null; chapters: ChapterRow[] }
export interface InternalItem { id: string; title: string; detail: string; marks: number; target: number; done: number }
export interface SubjectDetail {
  subject: SubjectCard & { academicYear: string; internalLabel: string; paperMinutes: number; identityNote: string | null };
  books: { id: string; title: string; units: UnitRow[] }[];
  internal: InternalItem[];
  source: SourceInfo | null;
}
export interface SourceInfo {
  id: string; authority: string; title: string; url: string; edition: string; section: string; accessedAt: string; reviewStatus: ReviewStatus;
}
export type Block =
  | { type: 'text'; title: string; body: string }
  | { type: 'example'; title: string; body: string }
  | { type: 'terms'; title: string; items: { term: string; meaning: string }[] }
  | { type: 'timeline'; title: string; items: { when: string; what: string }[] }
  | { type: 'compare'; title: string; headers: string[]; rows: string[][] }
  | { type: 'steps'; title: string; items: string[] }
  | { type: 'multiplier'; title: string; body: string }
  | { type: 'exam'; title: string; question: string; marks: number; structure: string[] };
export interface TopicDetail {
  id: string; title: string; subjectId: SubjectId; subjectName: string; chapterTitle: string; objectives: string[]; prerequisites: string[];
  mastery: number; level: MasteryLevel; quizCount: number; writtenCount: number;
  lesson: null | {
    id: string; title: string; minutes: number; blocks: Block[]; cards: { front: string; back: string }[];
    reviewStatus: ReviewStatus; version: number; sourceRef: string; source: SourceInfo | null; step: number; completed: boolean;
  };
}
export interface Question {
  id: string; topicId: string; kind: QuestionKind; prompt: string; stimulus: string | null; marks: number;
  options: { id: string; body: string }[]; hints: number; section: string | null;
}
export interface Feedback {
  questionId: string; objective: boolean; correct: boolean | null; correctOptionId: string | null; explanation: string;
  points: string[]; modelAnswer: string | null; pointsHit: number[]; score: number; max: number; estimated: boolean;
}
export interface AnswerValue { optionId?: string; text?: string; confidence?: Confidence }
export interface Session {
  id: string; kind: SessionKind; title: string; subjectId: SubjectId; topicId: string | null; questions: Question[];
  answers: Record<string, AnswerValue>; feedback: Record<string, Feedback>; startedAt: string; expiresAt: string | null;
  submittedAt: string | null; sections: { id: string; title: string; note: string }[];
}
export interface Reward { xp: number; achievements: string[]; levelUp: string | null }
export interface SessionResult {
  session: Session; score: number; max: number; objectiveScore: number; objectiveMax: number; writtenScore: number; writtenMax: number;
  unmarked: number; passed: boolean; reward: Reward; topics: { id: string; title: string; score: number; level: MasteryLevel }[];
  revisionNote: string | null;
}
export interface MockInfo {
  id: string; subjectId: SubjectId; subjectName: string; title: string; minutes: number; marks: number; full: boolean;
  sections: { id: string; title: string; count: number; marksEach: number; have: number }[];
  available: boolean; source: string; openSessionId: string | null; best: { score: number; max: number } | null;
}
export interface ProgressData {
  trend: { at: string; pct: number; title: string; kind: SessionKind }[];
  accuracy: { subjectId: SubjectId; subject: string; correct: number; total: number }[];
  topics: { id: string; title: string; subjectName: string; score: number; level: MasteryLevel; attempts: number }[];
  gains: { subject: string; before: number; now: number }[];
  studyDays: string[]; lessonsDone: number; lessonsReady: number; revision: { passed: number; total: number }; weakOpen: number; weakClosed: number;
}
export interface RewardsData {
  level: LevelInfo; levels: { level: number; title: string; at: number }[]; achievements: AchievementInfo[];
  ledger: { id: string; label: string; amount: number; at: string }[];
}
export type TutorMode = 'explain' | 'teach' | 'example' | 'quiz' | 'hint' | 'check' | 'revise' | 'exam';
export interface TutorReply {
  text: string; grounded: boolean; engine: 'ai' | 'notes';
  sources: { title: string; ref: string; url: string | null; status: ReviewStatus }[]; conversationId: string;
}
export interface AdminItem { type: 'lesson' | 'question'; id: string; title: string; subject: string; topic: string; status: ReviewStatus; version: number; kind: string }
export interface AdminDetail {
  type: 'lesson' | 'question'; id: string; status: ReviewStatus; version: number; topic: string; sourceRef: string; source: SourceInfo | null;
  lesson?: { title: string; blocks: Block[]; cards: { front: string; back: string }[] };
  question?: { kind: QuestionKind; prompt: string; stimulus: string | null; marks: number; options: { id: string; body: string }[]; correctOptionId: string | null; explanation: string; points: string[]; modelAnswer: string | null };
  history: { version: number; status: ReviewStatus; note: string | null; at: string }[];
}
