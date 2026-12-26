import { Hono } from 'hono';
import { z } from 'zod';
import type { AdminDetail, AdminItem } from '../../shared/types.js';
import { iso, j, textArray, type Q } from '../db.js';
import { ApiErr, body, notFound, type C, type Env } from '../http.js';
import { source, SRC } from './student.js';

export const admin = new Hono<Env>();
admin.use('*', async (c, next) => { if (c.var.me.role !== 'admin') throw new ApiErr(403, 'forbidden', 'Only a reviewer can open this.'); await next(); });
const PATH = `join topics t on t.id=x.topic_id join chapters c on c.id=t.chapter_id join units u on u.id=c.unit_id join books b on b.id=u.book_id join subjects s on s.id=b.subject_id`;
const table = (type: string) => { if (type === 'lesson') return 'lessons'; if (type === 'question') return 'questions'; throw notFound('That item'); };

admin.get('/content', async (c) => {
  const q = c.var.deps.db;
  const rows = await q.query(`select * from (select 'lesson' as type, x.id, x.title, 'lesson' as kind, -1 as qs, x.review_status, x.version, t.title as topic, t.id as tid, s.name as subject, s.sort as ss from lessons x ${PATH}
    union all select 'question', x.id, x.prompt, x.kind::text, x.sort, x.review_status, x.version, t.title, t.id, s.name, s.sort from questions x ${PATH}) z order by ss, tid, qs`);
  return c.json(rows.map((r): AdminItem => ({ type: r.type, id: r.id, title: r.title, subject: r.subject, topic: r.topic, status: r.review_status, version: r.version, kind: r.kind })));
});
async function detail(q: Q, type: 'lesson' | 'question', id: string): Promise<AdminDetail> {
  const [r] = await q.query(`select y.*, t.title as topic, ${SRC} from ${table(type)} y join topics t on t.id=y.topic_id left join sources x on x.id=y.source_id where y.id=$1`, [id]); if (!r) throw notFound('That item');
  const history = (await q.query('select version::int, status, note, created_at from content_versions where item_type=$1 and item_id=$2 order by created_at desc, id desc limit 50', [type, id])).map((h) => ({ version: h.version, status: h.status, note: h.note, at: iso(h.created_at) }));
  const base = { type, id, status: r.review_status, version: r.version, topic: r.topic, sourceRef: r.source_ref, source: source(r), history };
  if (type === 'lesson') return { ...base, lesson: { title: r.title, blocks: r.blocks, cards: r.cards } };
  const [k] = await q.query('select * from question_keys where question_id=$1', [id]); const options = await q.query('select id, body from question_options where question_id=$1 order by sort', [id]);
  return { ...base, question: { kind: r.kind, prompt: r.prompt, stimulus: r.stimulus, marks: r.marks, options: options as never, correctOptionId: k.correct_option_id, explanation: k.explanation, points: k.points, modelAnswer: k.model_answer } };
}
const typeOf = (c: C) => { const t = c.req.param('type')!; table(t); return t as 'lesson' | 'question'; };
admin.get('/content/:type/:id', async (c) => c.json(await detail(c.var.deps.db, typeOf(c), c.req.param('id'))));

const s = z.string().trim().min(1).max(4000), cell = z.string().max(500), title = z.string().trim().min(1).max(200);
const block = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), title, body: s }), z.object({ type: z.literal('example'), title, body: s }), z.object({ type: z.literal('multiplier'), title, body: s }),
  z.object({ type: z.literal('terms'), title, items: z.array(z.object({ term: s, meaning: s })).min(1).max(20) }), z.object({ type: z.literal('timeline'), title, items: z.array(z.object({ when: s, what: s })).min(1).max(30) }),
  z.object({ type: z.literal('compare'), title, headers: z.array(cell).min(2).max(5), rows: z.array(z.array(cell)).min(1).max(20) }).refine((b) => b.rows.every((r) => r.length === b.headers.length), 'every row needs the same number of cells'),
  z.object({ type: z.literal('steps'), title, items: z.array(s).min(1).max(20) }), z.object({ type: z.literal('exam'), title, question: s, marks: z.number().int().min(1).max(10), structure: z.array(s).min(1).max(12) })]);
const edit = z.object({ version: z.number().int(), lesson: z.object({ title, blocks: z.array(block).min(1).max(30), cards: z.array(z.object({ front: s, back: s })).max(30) }).optional(),
  question: z.object({ prompt: s, stimulus: z.string().max(4000).nullable(), options: z.array(z.object({ id: z.string(), body: s })).max(6), correctOptionId: z.string().nullable(), explanation: z.string().max(4000), points: z.array(z.string()).max(12), modelAnswer: z.string().max(8000).nullable() }).optional() });
const stale = () => new ApiErr(409, 'stale', 'Someone changed this while you had it open. Go back and open it again.');
const lockRow = async (q: Q, type: 'lesson' | 'question', id: string, version: number) => { const [r] = await q.query(`select version::int from ${table(type)} where id=$1 for update`, [id]); if (!r) throw notFound('That item'); if (r.version !== version) throw stale(); };

admin.patch('/content/:type/:id', async (c) => {
  const type = typeOf(c), id = c.req.param('id'), b = await body(c, edit), { db, now } = c.var.deps, at = iso(now());
  return c.json(await db.tx(async (q) => {
    await lockRow(q, type, id, b.version); const old = await detail(q, type, id);
    await q.query(`insert into content_versions(item_type, item_id, version, status, snapshot, note, actor, created_at) values ($1,$2,$3::int,$4::review_status,$5::text::jsonb,'Replaced by an edit',$6,$7)`, [type, id, old.version, old.status, j(old.lesson ?? old.question), c.var.me.id, at]);
    if (type === 'lesson') {
      if (!b.lesson) throw new ApiErr(400, 'invalid', 'The lesson is missing.');
      await q.query(`update lessons set title=$2, blocks=$3::text::jsonb, cards=$4::text::jsonb, version=version+1, review_status='pending', updated_at=$5 where id=$1`, [id, b.lesson.title, j(b.lesson.blocks), j(b.lesson.cards), at]);
    } else {
      const n = b.question; if (!n) throw new ApiErr(400, 'invalid', 'The question is missing.');
      const ids = old.question!.options.map((o) => o.id).sort(), points = n.points.map((p) => p.trim()).filter(Boolean);
      if (j(n.options.map((o) => o.id).sort()) !== j(ids)) throw new ApiErr(400, 'invalid', 'Options can be reworded, not added or removed.');
      if (ids.length ? !ids.includes(n.correctOptionId ?? '') : n.correctOptionId !== null || !points.length) throw new ApiErr(400, 'invalid', ids.length ? 'Choose the correct option.' : 'Add at least one marking point.');
      if (new Set(n.options.map((o) => o.body.toLowerCase())).size !== n.options.length) throw new ApiErr(400, 'invalid', 'Two options are the same.');
      await q.query(`update questions set prompt=$2, stimulus=$3, version=version+1, review_status='pending', updated_at=$4 where id=$1`, [id, n.prompt, n.stimulus, at]);
      for (const o of n.options) await q.query('update question_options set body=$3 where id=$1 and question_id=$2', [o.id, id, o.body]);
      await q.query(`update question_keys set correct_option_id=$2, explanation=$3, points=${textArray(4)}, model_answer=$5 where question_id=$1`, [id, n.correctOptionId, n.explanation, j(points), n.modelAnswer]);
    }
    return detail(q, type, id);
  }));
});
admin.post('/content/:type/:id/review', async (c) => {
  const type = typeOf(c), id = c.req.param('id'), { db, now } = c.var.deps;
  const b = await body(c, z.object({ status: z.enum(['pending', 'reviewed', 'approved', 'rejected', 'needs_update']), version: z.number().int(), note: z.string().max(500).optional() }));
  return c.json(await db.tx(async (q) => {
    await lockRow(q, type, id, b.version); await q.query(`update ${table(type)} set review_status=$2::review_status, updated_at=$3 where id=$1`, [id, b.status, iso(now())]);
    await q.query('insert into content_versions(item_type, item_id, version, status, note, actor, created_at) values ($1,$2,$3::int,$4::review_status,$5,$6,$7)', [type, id, b.version, b.status, b.note ?? null, c.var.me.id, iso(now())]);
    return detail(q, type, id);
  }));
});
