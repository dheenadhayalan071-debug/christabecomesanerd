// Pure rules for marks, mastery, revision and XP. No database, no clock:
// everything is passed in, so each rule can be tested on its own.
import type { Confidence, LevelInfo, MasteryLevel, QuestionKind } from '../../shared/types.js';

export const XP = { lesson: 10, topicQuiz: 15, chapter: 30, revision: 10, mock: 50 } as const;
export const LEVELS = [
  ['Curious Beginner', 0], ['Little Explorer', 60], ['Knowledge Seeker', 160], ['Chapter Conqueror', 320],
  ['Academic Artist', 560], ['Scholar', 900], ['Exam Champion', 1400],
] as const;
export function levelFor(xp: number): LevelInfo {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][1]) i++;
  return { level: i + 1, title: LEVELS[i][0], xp, floor: LEVELS[i][1], next: LEVELS[i + 1]?.[1] ?? null };
}

const isWritten = (k: QuestionKind) => k === 'short' || k === 'long';
const TRUST: Record<Confidence, number> = { sure: 1, unsure: 0.85, guess: 0.6 };
export interface Evidence { questionId: string; kind: QuestionKind; score: number; max: number; confidence: Confidence | null; day: string; at: number }
export const FULL_EVIDENCE = 6;

/** Mastery uses the latest attempt at each question, so memorising one question
 *  cannot lift it, and holds the score down until there are enough answers. */
export function masteryOf(all: Evidence[]): { score: number; level: MasteryLevel; attempts: number } {
  if (!all.length) return { score: 0, level: 'new', attempts: 0 };
  const latest = new Map<string, Evidence>();
  for (const e of [...all].sort((a, b) => a.at - b.at)) latest.set(e.questionId, e);
  let got = 0, of = 0;
  for (const e of latest.values()) {
    const weight = isWritten(e.kind) ? Math.min(3, e.max) : 1;
    got += weight * (e.score / e.max) * (e.confidence ? TRUST[e.confidence] : 1);
    of += weight;
  }
  const score = Math.round(100 * (got / of) * Math.min(1, latest.size / FULL_EVIDENCE));
  const days = new Set(all.map((e) => e.day)).size;
  const styles = new Set([...latest.values()].map((e) => e.kind)).size;
  const level: MasteryLevel = score >= 85 && latest.size >= 5 && days >= 2 && styles >= 2 ? 'mastered' : score >= 60 ? 'secure' : 'learning';
  return { score, level, attempts: all.length };
}

export const GAPS = [1, 3, 7, 14] as const;
/** Where a topic goes next. `null` means it has passed every stage. */
export function nextReview(o: { stage: number; passed: boolean; sure: boolean; daysToExam: number | null }): { stage: number; days: number } | null {
  const stage = !o.passed ? 0 : o.sure ? o.stage + 1 : o.stage;
  if (stage >= GAPS.length) return null;
  let days: number = GAPS[stage];
  if (o.daysToExam !== null && o.daysToExam >= 0) days = Math.max(1, Math.min(days, Math.floor(o.daysToExam / 2)));
  return { stage, days };
}

export const localDate = (at: Date, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export interface Candidate {
  topicId: string; title: string; subjectId: string; subject: string; importance: number; marks: number;
  mastery: number; learned: boolean; diagnosed: boolean; daysLeft: number | null; lastPlanned: number | null;
}
export function phaseOf(day: number, daysToNext: number | null): string {
  if (daysToNext !== null && daysToNext <= 7) return 'Final revision';
  const d = day % 30;
  return d < 3 ? 'Starting checks' : d < 12 ? 'Priority topics' : d < 21 ? 'Remaining topics' : d < 26 ? 'Revision' : 'Mock practice';
}
/** Higher is more urgent: marks at stake, how much is unknown, how near the
 *  exam is, and how long since the subject last had a turn. */
export function urgency(c: Candidate, phase: string): number {
  if (c.daysLeft !== null && c.daysLeft < 0) return -1;
  const near = 1 + 45 / ((c.daysLeft ?? 90) + 10);
  const gap = (110 - c.mastery) / 100;
  const rest = c.lastPlanned === null ? 2.6 : Math.min(2.6, 0.2 + c.lastPlanned * 0.35);
  const unseen = c.learned ? (phase === 'Revision' || phase === 'Final revision' || phase === 'Mock practice' ? 1.3 : 0.7) : 1.2;
  return near * gap * rest * unseen * (0.7 + c.importance * 0.2) * (0.8 + c.marks / 400) * (phase === 'Starting checks' && !c.diagnosed ? 1.5 : 1);
}
export function whyChosen(c: Candidate, soonest: boolean): string {
  const exam = c.daysLeft === null ? '' : c.daysLeft === 0 ? `Your ${c.subject} exam is today. ` : soonest ? `${c.subject} is your next exam. ` : '';
  if (!c.learned) return `${exam}You haven’t started this topic yet${c.importance === 3 ? ', and it’s a useful one for long answers' : ''}.`;
  if (c.mastery < 60) return `${exam}You’ve read this one, but your answers say it needs another go.`;
  return `${exam}You know this fairly well. A second round will make it last.`;
}

/** Stable shuffle so a refreshed page shows the options in the same order. */
export function shuffled<T>(xs: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1); [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** One mark per point, scaled if a teacher has changed the number of points. */
export const pointsScore = (hit: number, points: number, marks: number) => points ? Math.round((hit / points) * marks * 2) / 2 : 0;
