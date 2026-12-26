# Test report and known issues

Checked 23 December 2026 on a local copy and in phone/desktop browser QA. Live Neon/Vercel validation is recorded separately below.

## What was checked

| Area | Result |
| --- | --- |
| Automated tests | 61 passed. Learning rules, internal account sessions, a full student journey, security, teacher review, source mappings, library publication, and the production database driver |
| Browser, 375 px and 1280 px | No problems found on the screens walked, including the expanded library, quizzes, tutor, and review screen |
| Production build | `npm run build` passed typecheck, Vite, and the Vercel output packaging step |

### Live release check, 23 December 2026

- Commit `2c78a9e` built and promoted as Vercel deployment `dpl_6RZypWu4vhsQ8ozQVqVdpkhdSkwd`; `/api/health` returned `{"ok":true}`.
- The live subject API reported all **192 topics ready**: Economics 48/48, History 46/46, Geography 56/56, English Core 27/27, Fine Arts 15/15. The progress API reported 192 lessons ready.
- The live economics, lesson, memory-card and practice pages, plus the dashboard, exam catalogue, tutor-status, progress and rewards APIs, were read successfully. All five short papers and the full Painting paper were available; the other full papers retained their missing-question guards. Interactive quiz submission and a real tutor response were not exercised during this read-only release check.
- A sampled economics lesson returned its approved NCERT citation, `Indian Economic Development, Chapter 2, Section 2.3: Agriculture`.
- The live tutor status reported `{"ai":true}`. This confirms provider configuration, **not a successful model response**; no paid tutor request was made during release verification.
- The production-safe browser script could not run because direct Node HTTPS connections to Vercel were reset in this sandbox (`ERR_CONNECTION_CLOSED`). The page-fetch checks above succeeded. This run is not counted as a fresh browser accessibility pass; use the earlier phone/desktop results for the local app and test the production URL in a normal browser before relying on a new visual/a11y claim.

The release rehearsal also ran the migration through the `postgres.js` driver against an older local schema. It preserved an edited pending lesson, unrelated pending questions/sources, and a reviewed source decision; a second migration made no changes and retained pending content.

## Security

- Christa’s student space opens automatically. Teacher review still requires an admin session; one student cannot open another student's quiz, result, draft or revision.
- Answers are not sent early; any other database role has no access; internal passwords and session tokens are stored only as hashes; a wrong invite or owner code is refused, and guessing is slowed down.
- XP pays once under parallel requests; the tutor is rate limited and is closed during a timed paper.
- Student messages go to the chosen AI provider if one is connected. Her name is not sent. Interests are.
- Local demo sessions are not part of the production API.

## Known issues

1. **The library now covers 192 topics:** 23 authored sets and 169 generated sets. The one-time migration approves only those built-in IDs; later edits and unrelated pending teacher content remain gated. Generated summaries should still be checked by a teacher before being relied on for examinations.
2. **Four full mocks remain locked** until there are enough approved questions. The full Painting paper is available; short papers work.
3. **The AI tutor has only been tested with a stand-in,** not a real provider. The live deployment reports AI connected, but a real provider response remains unverified. Without a provider, it uses lesson notes and says so.
4. **Written answers are self-marked** and labelled as estimates.
5. **Fine Arts is set up for Painting (049).** The other papers have different syllabuses.
6. **Model answers in Fine Arts are short.** CBSE suggests about 100 words for 2 marks and 200 for 6. The models cover every marking point in fewer words.
7. **Offline** opens the app, but lessons and quizzes need a connection.

See [the official source audit](sources.md) for the verified book/class mappings and chapter-file corrections.

## Fine Arts: where the sources disagree

A teacher should check these. The lessons use the first version, or leave the detail out.

| Point | Sources |
| --- | --- |
| *Krishna on Swing* | NCERT: Krishna is with a gopi, and Radha is alone below. Other descriptions place Radha above |
| *Haripura posters* | Made for the 1938 Congress session. NCERT gives 1937 |
| *Journey's End* | NCERT gives 1913, a CBSE scheme gives 1937. The lesson gives no date |
| *Krishna with Gopis* | The number of gopis differs. The lesson gives no number |
| *Chand Bibi* | CBSE lists the work under Golconda; the queen herself ruled at Bijapur |
