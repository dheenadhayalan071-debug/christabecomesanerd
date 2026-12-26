# Christa Becomes a Nerd

A phone-first study app for one CBSE Class 12 Humanities student: Economics, History, Geography, English Core and Painting. Each day it picks one topic, teaches it in small parts, tests it, and brings weak topics back after 1, 3, 7 and 14 days.

## Run it

Needs Node 20.19 or newer. Christa’s landing page and study space need no account or password.

```bash
npm install
npm run dev      # http://localhost:5173
```

The landing page is at `/`; Christa’s study dashboard is at `/studio`. Data lives in `.local/database`; delete that folder to start again.

| Command | What it does |
| --- | --- |
| `npm test` | Learning rules, a full student journey, security and content review, on a real Postgres engine |
| `node scripts/qa.mjs` | Walks the app in a browser at phone and desktop size. Needs `npm run dev` running |
| `npm run build` | Type check and production build |
| `npm run migrate` | Updates the database in `DATABASE_URL`. Vercel does this on each production release |
| `npm run seed:sql` | Rebuilds `database/seed/seed.sql` after a content change |

## Where things are

- `src/` – React app
- `server/` – API. `engines/` holds the learning rules
- `shared/types.ts` – the contract between the two
- `database/migrations`, `database/seed` – database, syllabus and lessons

More: [deployment](docs/deployment.md), [API and database](docs/api.md), [test report and known issues](docs/quality.md).
