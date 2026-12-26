# Test report and known issues

Checked 23 December 2026 on a local copy and in phone/desktop browser QA. Live Neon/Vercel validation is tracked separately.

## What was checked

| Area | Result |
| --- | --- |
| Automated tests | 60 passed. Learning rules, internal account sessions, a full student journey, security, teacher review, source mappings, library publication, and the production database driver |
| Browser, 375 px and 1280 px | No problems found on the screens walked, including the expanded library, quizzes, tutor, and review screen |
| Production build | `npm run build` passed typecheck, Vite, and the Vercel output packaging step |

## Security

- Christa’s student space opens automatically. Teacher review still requires an admin session; one student cannot open another student's quiz, result, draft or revision.
- Answers are not sent early; any other database role has no access; internal passwords and session tokens are stored only as hashes; a wrong invite or owner code is refused, and guessing is slowed down.
- XP pays once under parallel requests; the tutor is rate limited and is closed during a timed paper.
- Student messages go to the chosen AI provider if one is connected. Her name is not sent. Interests are.
- Local demo sessions are not part of the production API.

## Known issues

1. **The library now covers 192 topics:** 23 authored sets and 169 generated sets. The one-time migration approves only those built-in IDs; later edits and unrelated pending teacher content remain gated. Generated summaries should still be checked by a teacher before being relied on for examinations.
2. **Four full mocks remain locked** until there are enough approved questions. The full Painting paper is available; short papers work.
3. **The AI tutor has only been tested with a stand-in,** not a real provider. Without a provider, it uses lesson notes and says so.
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
