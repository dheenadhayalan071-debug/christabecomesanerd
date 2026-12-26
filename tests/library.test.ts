import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildSeed } from '../database/seed/build';
import { LIBRARY_SOURCES } from '../database/seed/library-sources';
import { localDb } from '../server/pglite';

const source = (id: string) => LIBRARY_SOURCES.find((x) => x.id === id);

describe('official library sources', () => {
  it('keeps the Class XI economics textbook relationship explicit', () => {
    expect(source('ncert-eco-i1')).toMatchObject({
      url: 'https://ncert.nic.in/textbook/pdf/keec101.pdf',
      edition: 'Reprint 2026-27',
    });
    expect(source('ncert-eco-i1')?.title).toContain('Class XI');
    expect(source('ncert-eco-i1')?.title).toContain('Class XII CBSE Economics');
    expect(source('ncert-eco-m2')?.url).toBe('https://ncert.nic.in/textbook/pdf/leec102.pdf');
  });
  it('uses the actual Flamingo poetry chapter files', () => {
    expect(source('ncert-eng-p1')?.url).toBe('https://ncert.nic.in/textbook/pdf/lefl111.pdf');
    expect(source('ncert-eng-p5')?.url).toBe('https://ncert.nic.in/textbook/pdf/lefl115.pdf');
    expect(LIBRARY_SOURCES.some((x) => /lefl20[1-5]/.test(x.url))).toBe(false);
  });
  it('distinguishes the three history parts and the two geography books', () => {
    expect(source('ncert-his-5')).toMatchObject({ title: 'Themes in Indian History, Part II', url: 'https://ncert.nic.in/textbook/pdf/lehs201.pdf' });
    expect(source('ncert-his-9')).toMatchObject({ title: 'Themes in Indian History, Part III', url: 'https://ncert.nic.in/textbook/pdf/lehs301.pdf' });
    expect(LIBRARY_SOURCES.filter((x) => x.id.startsWith('ncert-geo-w'))).toHaveLength(8);
    expect(LIBRARY_SOURCES.filter((x) => x.id.startsWith('ncert-geo-i'))).toHaveLength(9);
  });
});

let db: Awaited<ReturnType<typeof localDb>>;
beforeAll(async () => { db = await localDb(); }, 60_000);
afterAll(async () => { await db?.close(); });

describe('library publication boundary', () => {
  it('uses precise section refs when topics share the economics Chapter 2 PDF', async () => {
    const rows = await db.query(`select topic_id, source_id, source_ref from lessons
      where topic_id like 'economics-b2-c6a-%' order by topic_id`);
    const byTopic = Object.fromEntries(rows.map((x) => [x.topic_id, x]));
    expect(byTopic['economics-b2-c6a-economic-system-and-goals-of-five-year-plans']).toMatchObject({
      source_id: 'ncert-eco-i2', source_ref: 'Indian Economic Development, Chapter 2, Section 2.2: The Goals of Five Year Plans',
    });
    expect(byTopic['economics-b2-c6a-agriculture-reforms-and-the-new-strategy']).toMatchObject({
      source_id: 'ncert-eco-i2', source_ref: 'Indian Economic Development, Chapter 2, Section 2.3: Agriculture',
    });
    expect(byTopic['economics-b2-c6a-industry-ipr-1956-and-small-scale-industry']).toMatchObject({
      source_id: 'ncert-eco-i2', source_ref: 'Indian Economic Development, Chapter 2, Section 2.4: Industry and Trade',
    });
    expect(byTopic['economics-b2-c6a-foreign-trade-policy']).toMatchObject({
      source_id: 'ncert-eco-i2', source_ref: 'Indian Economic Development, Chapter 2, Section 2.5: Trade Policy—Import Substitution',
    });
    expect(source('ncert-eco-i2')?.url).toBe('https://ncert.nic.in/textbook/pdf/keec102.pdf');
  });

  it('has a complete built-in library and valid source references', async () => {
    const [counts] = await db.query(`select
      (select count(*)::int from topics) as topics,
      (select count(*)::int from lessons) as lessons,
      (select count(*)::int from questions) as questions,
      (select count(*)::int from topics t left join lessons l on l.topic_id=t.id where l.id is null) as missing`);
    expect(counts).toMatchObject({ topics: 192, lessons: 192, missing: 0 });
    const [practice] = await db.query(`select count(*)::int as bad from (
      select t.id from topics t left join questions q on q.topic_id=t.id
      group by t.id having count(q.id) filter (where q.marks=1) <> 6
         or count(q.id) filter (where q.kind in ('short','long')) = 0
    ) x`);
    expect(practice.bad).toBe(0);
    const [badSources] = await db.query(`select count(*)::int as n from lessons l left join sources s on s.id=l.source_id where s.id is null`);
    expect(badSources.n).toBe(0);
    const [review] = await db.query(`select
      (select count(*)::int from lessons where review_status='approved') as lessons,
      (select count(*)::int from questions where review_status='approved') as questions`);
    expect(review).toEqual({ lessons: 192, questions: 1361 });
  });

  it('does not approve unrelated pending lessons, questions, or sources', async () => {
    await db.query(`insert into topics(id, chapter_id, title, sort) values ('teacher-topic', 'economics-b1-c1', 'Teacher topic', 999)`);
    await db.query(`insert into lessons(id, topic_id, title, minutes, blocks, cards, source_ref, review_status)
      values ('les-teacher-topic', 'teacher-topic', 'Teacher lesson', 1, '[]'::jsonb, '[]'::jsonb, 'teacher', 'pending')`);
    await db.query(`insert into questions(id, topic_id, kind, prompt, marks, source_ref, review_status)
      values ('q-teacher-extra', 'eco-multiplier', 'short', 'Unrelated teacher question', 1, 'teacher', 'pending')`);
    await db.query(`insert into sources(id, authority, title, url, edition, section, academic_year, accessed_at, review_status)
      values ('teacher-source', 'Teacher', 'Teacher source', 'https://example.com', 'draft', 'draft', '2026-27', now(), 'pending')`);
    await db.query(`update lessons set review_status='pending', version=1 where id in ('les-eco-multiplier', 'les-eco-money')`);
    await db.query(`update lessons set review_status='pending', version=2 where id='les-art-flag'`);
    await db.query(`update questions set review_status='pending', version=1 where id='q-eco-multiplier-1'`);
    await db.query(`update sources set review_status='pending' where id='ncert-eco-i1'`);

    const migration = readFileSync(new URL('../database/migrations/003_publish_library.sql', import.meta.url), 'utf8');
    await db.raw.exec(migration);
    const rows = await db.query(`select id, review_status from (
      select id, review_status from lessons where id in ('les-eco-multiplier', 'les-eco-money', 'les-art-flag', 'les-teacher-topic')
      union all select id, review_status from questions where id in ('q-eco-multiplier-1', 'q-teacher-extra')
      union all select id, review_status from sources where id in ('ncert-eco-i1', 'teacher-source')
    ) x order by id`);
    expect(Object.fromEntries(rows.map((x) => [x.id, x.review_status]))).toEqual({
      'les-art-flag': 'pending', 'les-eco-money': 'approved', 'les-eco-multiplier': 'approved',
      'les-teacher-topic': 'pending', 'ncert-eco-i1': 'approved', 'q-eco-multiplier-1': 'approved',
      'q-teacher-extra': 'pending', 'teacher-source': 'pending',
    });
  });

  it('leaves pending content and source decisions intact when the seed runs again', async () => {
    await db.query(`update lessons set review_status='pending' where id='les-eco-money'`);
    await db.query(`update sources set review_status='pending', title='Teacher title' where id='ncert-eco-i1'`);
    await db.raw.exec(buildSeed());
    const [lesson] = await db.query(`select review_status from lessons where id='les-eco-money'`);
    const [src] = await db.query(`select review_status, title from sources where id='ncert-eco-i1'`);
    expect(lesson.review_status).toBe('pending');
    expect(src).toMatchObject({ review_status: 'pending', title: source('ncert-eco-i1')?.title });
  });
});
