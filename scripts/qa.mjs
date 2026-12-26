// Browser check: `npm run dev` in one terminal, `node scripts/qa.mjs` in another.
// Walks the main screens on a phone and a desktop, saves screenshots to
// .local/qa, and fails on page errors, sideways scrolling or axe violations.
import chromium from '@sparticuz/chromium';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { chromium as pw } from 'playwright-core';
const base = process.env.QA_URL ?? 'http://127.0.0.1:5173', out = '.local/qa'; mkdirSync(out, { recursive: true });
const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
// Bare Linux machines lack a few libraries; the package carries them.
const libs = 'node_modules/@sparticuz/chromium/bin/al2023.tar.br';
if (process.platform === 'linux' && !process.env.CHROME) { mkdirSync('/tmp/qa-libs', { recursive: true }); writeFileSync('/tmp/qa-libs/l.tar', brotliDecompressSync(readFileSync(libs))); execSync('tar xf l.tar', { cwd: '/tmp/qa-libs' }); process.env.LD_LIBRARY_PATH = '/tmp/qa-libs/lib:/tmp/qa-libs/al2023/lib'; }
const browser = await pw.launch({ executablePath: process.env.CHROME ?? await chromium.executablePath(), args: chromium.args, headless: true });
let bad = 0; const say = (...a) => { bad++; console.log('✗', ...a); };
for (const [name, viewport] of [['m', { width: 375, height: 740 }], ['d', { width: 1280, height: 850 }]]) {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', isMobile: name === 'm', hasTouch: name === 'm', bypassCSP: true }); const page = await ctx.newPage();
  page.on('pageerror', (e) => say(name, 'page error', e.message)); page.on('console', (m) => m.type() === 'error' && say(name, page.url(), m.text())); page.on('response', (r) => r.status() >= 500 && say(name, r.status(), r.url()));
  const look = async (label) => {
    await page.waitForLoadState('networkidle'); await page.getByText('Loading…').waitFor({ state: 'hidden' }).catch(() => {}); await page.waitForLoadState('networkidle'); await page.waitForTimeout(650); await page.screenshot({ path: `${out}/${name}-${label}.png`, fullPage: true });
    if (label === 'progress') { await page.waitForTimeout(400); if (!await page.locator('.recharts-line path').count()) say(name, 'chart is empty'); await page.screenshot({ path: `${out}/${name}-chart.png` }); }
    const w = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) say(name, label, `scrolls sideways by ${w}px`);
    const small = await page.evaluate(() => [...document.querySelectorAll('button,a,input,select,[role=button]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 32 && !e.closest('p') && !e.closest('label') && getComputedStyle(e).position !== 'absolute'; }).map((e) => `${e.textContent.trim().slice(0, 30)} (${Math.round(e.getBoundingClientRect().height)}px)`)); if (small.length) say(name, label, 'small targets', small.join('; '));
    await page.evaluate(axe); const r = await page.evaluate(() => window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })); for (const v of r.violations) say(name, label, v.id, v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | '));
  };
  const go = async (path, label) => { await page.goto(base + path); await look(label); };
  await go('/', 'landing');
  await page.evaluate(async (label) => {
    const r = await fetch('/api/auth/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ who: 'student', email: `qa-${label}-${Date.now()}@example.test`, onboarded: true }) });
    const j = await r.json(); if (!r.ok) throw new Error('Could not open the local student session');
    localStorage.setItem('christa.session', j.token);
  }, name);
  const press = (n, exact = false) => page.getByRole('button', { name: n, exact }).first().click();
  await page.getByRole('link', { name: /Open Christa’s studio/ }).click();
  await page.waitForURL('**/studio'); await look('home-new');
  /** Answers every open question with the first option, or a short text. */
  const quiz = async (label) => {
    await page.waitForURL('**/quiz/**'); await look(`${label}-q`);
    for (let n = 0; n < 20; n++) {
      if (await page.locator('textarea').count()) await page.locator('textarea').fill('The multiplier shows how income grows when investment rises, because spending passes on in rounds.'); else { await page.locator('main label').first().click(); await page.getByText('Not sure', { exact: true }).click(); }
      if (n === 0) await look(`${label}-picked`);
      await page.locator('footer button').last().click(); await page.getByRole('button', { name: /Next question|See how I did/ }).waitFor(); if (n === 0) await look(`${label}-feedback`);
      const end = await page.getByRole('button', { name: 'See how I did' }).count(); await page.getByRole('button', { name: /Next question|See how I did/ }).click(); if (end) break; await page.waitForTimeout(80);
    }
    await page.waitForURL('**/result/**'); await look(`${label}-result`);
  };
  const post = async (path, data) => { const r = await page.evaluate(async ([p, d]) => { const mod = await import('/src/services/api.ts'); return mod.api[p](d); }, [path, data]); return r; };
  const begin = async (d) => { const s = await post('startQuiz', d); await page.goto(`${base}/quiz/${s.id}`); };
  const first = await post('startQuiz', { kind: 'diagnostic', subjectId: 'economics' }); await page.goto(`${base}/quiz/${first.id}`); await quiz('diagnostic');
  await go('/studio', 'home-after');
  await go('/topic/eco-multiplier', 'lesson-0'); await press(/Start lesson/);
  for (let n = 1; n < 15; n++) { await look(`lesson-${n}`); const fin = await page.getByRole('button', { name: 'Finish lesson' }).count(); await press(fin ? 'Finish lesson' : 'Next', true); await page.waitForTimeout(150); if (fin) break; } await look('lesson-done');
  await begin({ kind: 'topic', topicId: 'eco-multiplier' }); await quiz('topic'); await begin({ kind: 'written', topicId: 'eco-multiplier' }); await quiz('written');
  await go('/recall/eco-multiplier', 'recall');
  for (const [id, label] of [['fine-arts-b1-c3-the-mughal-paintings-in-your-course', 'art-mughal'], ['fine-arts-b1-c7-sculptures', 'art-sculpture']]) { await go(`/topic/${id}`, label); await press(/Start lesson/); await look(`${label}-1`); }
  await go('/practice', 'practice'); const m = await post('startExam', 'economics-mini'); await page.goto(`${base}/exam/${m.id}`); await look('exam');
  for (const t of await page.locator('input[type=radio]').all()) if (!(await t.isChecked())) await t.evaluate((e) => e.closest('label').click()).catch(() => {});
  await page.waitForTimeout(500); await look('exam-answered'); await post('submitExam', m.id); await go(`/result/${m.id}`, 'exam-result');
  await go('/tutor?topic=eco-multiplier', 'tutor'); await page.locator('textarea,input[type=text]').last().fill('What is the marginal propensity to save?'); await page.keyboard.press('Enter'); await page.waitForTimeout(1200); await look('tutor-reply');
  for (const [path, label] of [['/studio', 'home-later'], ['/learn', 'learn'], ['/learn/economics', 'subject'], ['/learn/fine-arts', 'subject-art'], ['/rewards', 'rewards'], ['/progress', 'progress'], ['/profile', 'profile'], ['/nowhere', 'missing']]) await go(path, label);
  await page.evaluate(async () => {
    localStorage.clear();
    const r = await fetch('/api/auth/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ who: 'reviewer', email: `qa-reviewer-${name}-${Date.now()}@example.test`, onboarded: true }) });
    const j = await r.json(); if (!r.ok) throw new Error('Could not open the local review session');
    localStorage.setItem('christa.session', j.token);
  });
  await go('/review', 'review');
  await ctx.close();
}
await browser.close(); console.log(bad ? `${bad} problems` : 'No problems found'); process.exit(bad ? 1 : 0);
