import { describe, expect, it } from 'vitest';
import { levelFor, masteryOf, nextReview, pointsScore, shuffled, urgency, whyChosen, type Candidate, type Evidence } from '../server/engines/learning';
import { share } from '../server/engines/plan';
const ev = (n: number, o: Partial<Evidence> = {}): Evidence => ({ questionId: `q${n}`, kind: 'mcq', score: 1, max: 1, confidence: 'sure', day: '2026-12-23', at: n, ...o });
const six = [1, 2, 3, 4, 5, 6];

describe('mastery', () => {
  it('is new with no answers', () => expect(masteryOf([]).level).toBe('new'));
  it('stays low on thin evidence', () => expect(masteryOf([ev(1)])).toMatchObject({ score: 17, level: 'learning' }));
  it('counts only the latest try at a question', () => expect(masteryOf([ev(1, { at: 1 }), ev(1, { at: 2 }), ev(1, { at: 3, score: 0 })]).score).toBe(0));
  it('trusts a guess less than a sure answer', () => expect(masteryOf(six.map((n) => ev(n, { confidence: 'guess' }))).score).toBe(60));
  it('needs two days and two styles to be mastered', () => {
    expect(masteryOf(six.map((n) => ev(n))).level).toBe('secure');
    expect(masteryOf(six.map((n) => ev(n, { day: n > 3 ? 'b' : 'a' }))).level).toBe('secure');
    expect(masteryOf(six.map((n) => ev(n, { day: n > 3 ? 'b' : 'a', kind: n > 5 ? 'source' : 'mcq' }))).level).toBe('mastered');
  });
});
describe('revision gaps', () => {
  const at = (o: object) => nextReview({ stage: 0, passed: true, sure: true, daysToExam: null, ...o });
  it('walks 1, 3, 7, 14 then stops', () => { expect(at({ passed: false })).toEqual({ stage: 0, days: 1 }); expect(at({})?.days).toBe(3); expect(at({ stage: 1 })?.days).toBe(7); expect(at({ stage: 2 })?.days).toBe(14); expect(at({ stage: 3 })).toBeNull(); });
  it('holds the stage when she was unsure', () => expect(at({ stage: 1, sure: false })).toEqual({ stage: 1, days: 3 }));
  it('starts again after a miss', () => expect(at({ stage: 3, passed: false })).toEqual({ stage: 0, days: 1 }));
  it('shortens near the exam', () => { expect(at({ stage: 2, daysToExam: 10 })?.days).toBe(5); expect(at({ stage: 2, daysToExam: 1 })?.days).toBe(1); });
});
describe('levels, plan and marks', () => {
  it('finds levels at the edges', () => { expect(levelFor(0).title).toBe('Curious Beginner'); expect(levelFor(59).level).toBe(1); expect(levelFor(60).level).toBe(2); expect(levelFor(9999)).toMatchObject({ level: 7, next: null }); });
  const c = (o: Partial<Candidate>): Candidate => ({ topicId: 't', title: 'T', subjectId: 's', subject: 'S', importance: 2, marks: 80, mastery: 0, learned: false, diagnosed: true, daysLeft: 60, lastPlanned: null, ...o });
  it('prefers near exams, weak topics and rested subjects', () => {
    expect(urgency(c({ daysLeft: 10 }), 'x')).toBeGreaterThan(urgency(c({}), 'x')); expect(urgency(c({}), 'x')).toBeGreaterThan(urgency(c({ mastery: 90 }), 'x'));
    expect(urgency(c({ lastPlanned: 1 }), 'x')).toBeLessThan(urgency(c({ lastPlanned: 6 }), 'x')); expect(urgency(c({ daysLeft: -1 }), 'x')).toBe(-1);
  });
  it('explains itself', () => expect(whyChosen(c({}), true)).toBe('S is your next exam. You haven’t started this topic yet.'));
  it('keeps the 5/15/15/15/10 day and scales it', () => { expect(share(60)).toEqual({ warmup: 5, learn: 15, challenge: 15, exam: 15, memory: 10 }); for (const t of [30, 45, 90]) expect(Object.values(share(t)).reduce((a, b) => a + b)).toBe(t); });
  it('shuffles the same way each time', () => { expect(shuffled([1, 2, 3, 4], 'a')).toEqual(shuffled([1, 2, 3, 4], 'a')); expect(new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((s) => shuffled([1, 2, 3, 4], s).join())).size).toBeGreaterThan(2); });
  it('marks points', () => { expect(pointsScore(3, 4, 4)).toBe(3); expect(pointsScore(1, 3, 4)).toBe(1.5); });
});
