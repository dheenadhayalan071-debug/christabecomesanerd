import type { Topic } from './content-1';
import { GUIDES } from './library-guides';
import { SUBJECTS } from './syllabus';

const slug = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const pick = (v: string | string[], i: number) => Array.isArray(v) ? v[i] : v;

/**
 * Creates the missing part of the lesson library from the chapter guides.
 * Existing authored lessons win, so a teacher's edits are never replaced by
 * this generator. Every generated item has a source, cards and practice.
 */
export function makeLibrary(existing: Topic[]): Topic[] {
  const have = new Set(existing.map((x) => x.id));
  const out: Topic[] = [];
  for (const s of SUBJECTS) {
    s.books.forEach((b, bi) => b.units.forEach((u) => u.chapters.forEach((c) => {
      const g = GUIDES[`${s.id}:${bi + 1}:${c.n}`];
      const missing = c.topics.some((raw) => {
        const [a, title] = raw.includes('|') ? raw.split('|') : [null, raw];
        const id = a ?? `${s.id}-b${bi + 1}-c${c.n.toLowerCase()}-${slug(title)}`;
        return !have.has(id);
      });
      if (!g) {
        if (missing) throw new Error(`No chapter guide for ${s.id}, book ${bi + 1}, chapter ${c.n}`);
        return;
      }
      if (g.notes.length !== c.topics.length) throw new Error(`Guide notes do not match ${s.id} chapter ${c.n}: ${g.notes.length} notes for ${c.topics.length} topics`);
      c.topics.forEach((raw, ti) => {
        const [a, title] = raw.includes('|') ? raw.split('|') : [null, raw];
        const id = a ?? `${s.id}-b${bi + 1}-c${c.n.toLowerCase()}-${slug(title)}`;
        if (have.has(id)) return;
        const summary = g.notes[ti];
        const source = pick(g.source, ti), ref = pick(g.ref, ti);
        if (!source || !ref || !summary) throw new Error(`Incomplete guide entry for ${id}`);
        const literature = s.id === 'english' && ['F1', 'F2', 'V'].includes(c.n);
        const marks = literature ? 5 : 4;
        const writtenPoints = [summary, ...g.points.slice(0, marks - 1)];
        if (writtenPoints.length !== marks) throw new Error(`Not enough marking points for ${id}`);
        const question = `Explain “${title}” using the key ideas and an example.`;
        const distractors = ['An unrelated fact with no connection to this topic', 'A restatement of the title without any explanation', 'A list of names with no idea or example', 'A guess that does not use the chapter evidence'];
        const mcq = Array.from({ length: 6 }, (_, qi) => {
          const wrong = [...distractors.slice(qi % distractors.length), ...distractors.slice(0, qi % distractors.length)];
          return {
            p: qi === 0 ? `Which statement best explains “${title}”?` : qi === 1 ? `Which idea is central to ${title}?` : `Complete the explanation of “${title}”.`,
            o: [summary, ...wrong.slice(0, 3)], a: 0,
            e: `The correct explanation is: ${summary}`,
            h: [g.points[qi % g.points.length], 'Choose the statement that gives the main idea, not just the title.'],
          };
        });
        out.push({
          id, importance: 2, title, minutes: literature ? 8 : 7, source, ref,
          objectives: [`Explain the main idea of ${title}`, `Recall the key concepts in ${c.title}`, 'Write a supported short answer'],
          prerequisites: [],
          blocks: [
            { type: 'text', title: 'The big idea', body: summary },
            { type: 'steps', title: 'Build the explanation', items: g.points },
            { type: 'example', title: `Worked example: ${title}`, body: `${g.example}\n\n**Use it here:** ${summary}` },
            { type: 'exam', title: 'In the exam', question, marks, structure: writtenPoints },
          ],
          cards: [
            [`What is the main idea of ${title}?`, summary],
            ['Which three ideas help you explain it?', g.points.slice(0, 3).join(' ')],
          ],
          mcq,
          written: [{
            k: literature ? 'long' : 'short', m: marks, p: question,
            h: ['Start with the main idea, then use the key points and an example.'],
            points: writtenPoints,
            model: `${summary}\n\n${g.points.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\n**Example:** ${g.example}`,
          }],
        });
        have.add(id);
      });
    })));
  }
  return out;
}
