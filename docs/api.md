# API and database

Every route except `/api/auth/*` and `/api/health` needs `Authorization: Bearer <session token>`. Errors look like `{ "error": { "message", "code" } }`. Request and response types are in `shared/types.ts`.

| Route | Use |
| --- | --- |
| `POST /api/auth/signup`, `/login`, `/reset`, `/logout` | Accounts. The first three return a session token |
| `GET, PATCH /api/me` | Profile, study time, exam dates |
| `GET /api/dashboard`, `POST /api/plan/regenerate` | Today's plan; swap the topic |
| `GET /api/subjects`, `/api/subjects/:id/chapters`, `/api/topics/:id` | Syllabus and lessons |
| `PATCH /api/lessons/:id/progress`, `POST /api/lessons/:id/complete` | Lesson progress |
| `POST /api/topics/:id/recall` | Memory cards |
| `POST /api/quiz/start`, `/api/quiz/:id/answer`, `/hint`, `/self-mark`, `/api/quiz/submit` | Quizzes, including revision |
| `GET /api/quiz/:id`, `/api/results/:id` | Resume; result |
| `GET /api/exams`, `POST /api/exams/start`, `PUT /api/exams/:id/draft`, `POST /api/exams/submit` | Timed papers |
| `GET /api/revision`, `/api/progress`, `/api/rewards` | Queue, analytics, XP |
| `POST /api/tutor/chat` | Tutor. 20 messages in 10 minutes, 90 a day |
| `/api/admin/content…` | Teacher review, edit, publish |

The blueprint's `POST /api/revision/:id/complete` is not separate: a revision is a quiz with `kind: "revision"`, so it can only be completed by answering.

## Rules worth knowing

- **Mastery** uses the latest answer to each question. "Mastered" needs 85%, five questions, two different days and two question styles.
- **XP** has a unique key per award, so repeats and races pay once. It never goes down.
- **Answers** sit in `question_keys`, which no student can read. The API sends a key only after that question is answered, or after the paper is submitted.
- **Editing** content raises its version, saves the old copy and returns it to "waiting" until approved again.
- **Accounts** use scrypt password hashes. Sessions last 90 days and only a hash of the token is stored. 20 tries in 15 minutes.
- **Row security** is on for every table with no policies. Only the API, which owns the tables, can read or write.
- **Tutor chats** are not stored. Only the mode, topic and outcome are.
