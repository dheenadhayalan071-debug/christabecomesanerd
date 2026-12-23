# Deployment

The site and API run on Vercel. Supabase holds the data and the accounts.

1. **Supabase.** Create a project in the Mumbai region. In the SQL editor run, in this order:
   1. `supabase/migrations/20261223000100_schema.sql`
   2. `supabase/migrations/20261223000200_security.sql`
   3. `supabase/seed/seed.sql` (safe to run again; it keeps teachers' edits)
2. **Vercel.** Import this repository. Set the build command to `npm run build` if it is not detected. Add:

   | Variable | Where to find it |
   | --- | --- |
   | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Supabase, API settings |
   | `DATABASE_URL` | Supabase, Connect, Transaction pooler (port 6543) |
   | `AI_PROVIDER_API_KEY` | Optional. A key from console.groq.com |
   | `AI_MODEL` | `openai/gpt-oss-120b` |
   | `AI_BASE_URL` | `https://api.groq.com/openai/v1` |

   `DATABASE_URL` and the AI key are secrets. Never give them a `VITE_` prefix.

   **Cost.** All three services have a free plan. Supabase allows two active free projects per person, and pauses one after about a week without use; open it in the dashboard to restore it. Groq allows about 100 requests a day for the whole account. When that runs out, the tutor quotes the lesson notes until the next day.
3. **Sign-in links.** In Supabase, Authentication, URL configuration, set the site URL to the Vercel address and add `<address>/reset` as a redirect.
4. **Accounts.** Create the student and the teacher in the app, then turn off new sign-ups in Supabase. Make the teacher a reviewer:

   ```sql
   update profiles set role = 'admin' where id = (select id from auth.users where email = 'teacher@example.com');
   ```
5. **Content.** The teacher opens Profile, Review content, and approves each item. Until then a student sees the syllabus but no lessons. To let the student use unchecked lessons, which stay labelled:

   ```sql
   update app_settings set value = 'true' where key = 'show_unreviewed_content';
   ```

**Undo a release:** promote the previous deployment in Vercel. Back up the database before running a new migration.
