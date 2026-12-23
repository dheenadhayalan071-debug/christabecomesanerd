# Deployment

The site and API run on Vercel. Neon holds the data and the accounts. Both have a free plan.

1. **Vercel project.** Import this repository. No build settings are needed.
2. **Database.** In the project, open Storage and add **Neon**. Choose the free plan and the **Singapore** region, and turn **Auth off** (this app has its own). Connect it to the project for Production, with no custom prefix. This adds `DATABASE_URL`.
3. **Settings.** In Settings, Environment Variables, add these for Production. They are all secrets, so never give them a `VITE_` prefix.

   | Variable | Value |
   | --- | --- |
   | `SIGNUP_CODE` | An invite code you make up, at least 10 characters. Needed to create the student account |
   | `OWNER_CODE` | A different code, kept private. It creates the teacher account and resets passwords |
   | `AI_PROVIDER_API_KEY` | Optional. A key from console.groq.com |
   | `AI_MODEL` | `openai/gpt-oss-120b` |
   | `AI_BASE_URL` | `https://api.groq.com/openai/v1` |

4. **Deploy to production.** The build creates the tables and loads the lessons. Every later release updates them and keeps teachers' edits.
5. **Accounts.** Choose "Create an account". Use the invite code for the student and the owner code for the teacher. Then delete `SIGNUP_CODE` and redeploy to stop new sign-ups.
6. **Content.** The teacher opens Profile, Review lessons and questions, and approves each item. Until then a student sees the syllabus but no lessons. To let the student use unchecked lessons, which stay labelled, run this in Neon's SQL editor:

   ```sql
   update app_settings set value = 'true' where key = 'show_unreviewed_content';
   ```

**Forgotten password.** On the sign-in page choose "Forgot password" and type the owner code. No email is sent.

**Limits.** Neon sleeps after 5 minutes without use and wakes by itself, so the first page can take a little longer. Groq allows about 100 requests a day for the whole account. After that the tutor quotes the lesson notes until the next day.

**Undo a release.** Promote the previous deployment in Vercel. This does not undo database changes, so make a Neon branch before a release with a new migration.
