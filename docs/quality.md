# Test report and known issues

Checked 23 December 2026 on a local copy. Not yet run on a live Neon or Vercel project, or on a real phone.

## What was checked

| Area | Result |
| --- | --- |
| Automated tests | 54 passed. Learning rules, internal account sessions, a full student journey, security, teacher review, and the production database driver |
| Browser, 375 px and 1280 px | No page errors, sideways scrolling, small buttons or WCAG A/AA violations found by axe on the screens walked |
| Production build | Loads under its security headers, without a sign-in or sign-up screen. Opens offline after one visit |
| Dependencies | `npm audit`: none known |

## Security

- Christa’s student space opens automatically. Teacher review still requires an admin session; one student cannot open another student's quiz, result, draft or revision.
- Answers are not sent early; any other database role has no access; internal passwords and session tokens are stored only as hashes; a wrong invite or owner code is refused, and guessing is slowed down.
- XP pays once under parallel requests; the tutor is rate limited and is closed during a timed paper.
- Student messages go to the chosen AI provider if one is connected. Her name is not sent. Interests are.
- Local demo sessions are not part of the production API.

## Known issues

1. **Fine Arts is complete; the rest is not.** All 15 Fine Arts topics have lessons. The other four subjects have two each. Their other topics show the syllabus only.
2. **No teacher has checked the content.** All lessons and questions are waiting.
3. **Four full mocks are locked** until there are enough approved questions. The full Painting paper opens once the Fine Arts questions are approved. Short papers work.
4. **The AI tutor has only been tested with a stand-in,** not a real provider.
5. **Written answers are self-marked** and labelled as estimates.
6. **Fine Arts is set up for Painting (049).** The other papers have different syllabuses.
7. **Model answers in Fine Arts are short.** CBSE suggests about 100 words for 2 marks and 200 for 6. The models cover every marking point in fewer words.
8. **Offline** opens the app, but lessons and quizzes need a connection.

## Fine Arts: where the sources disagree

A teacher should check these. The lessons use the first version, or leave the detail out.

| Point | Sources |
| --- | --- |
| *Krishna on Swing* | NCERT: Krishna is with a gopi, and Radha is alone below. Other descriptions place Radha above |
| *Haripura posters* | Made for the 1938 Congress session. NCERT gives 1937 |
| *Journey's End* | NCERT gives 1913, a CBSE scheme gives 1937. The lesson gives no date |
| *Krishna with Gopis* | The number of gopis differs. The lesson gives no number |
| *Chand Bibi* | CBSE lists the work under Golconda; the queen herself ruled at Bijapur |
