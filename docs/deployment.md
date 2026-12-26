# Deployment

The site and API run on Vercel. Neon holds the data, including Christa’s built-in profile. Both have a free plan.

1. **Vercel project.** Import this repository. No build settings are needed.
2. **Database.** In the project, open Storage and add **Neon**. Choose the free plan and the **Singapore** region, and turn **Auth** off. Connect it to the project for Production, with no custom prefix. This adds `DATABASE_URL`.
3. **Settings.** In Settings, Environment Variables, add these for Production. Keep secrets out of `VITE_` variables.

   | Variable | Value |
   | --- | --- |
   | `AI_PROVIDER_API_KEY` | Optional. A key from console.groq.com |
   | `AI_MODEL` | `openai/gpt-oss-120b` |
   | `AI_BASE_URL` | `https://api.groq.com/openai/v1` |

   Christa’s page needs no invite code or password. The internal teacher-session API remains separate from her landing page.
4. **Deploy to production.** The build creates the tables, loads the lessons and ensures Christa’s profile exists. The one-time library migration approves only the explicit built-in IDs; later releases keep teachers’ edits and review decisions.
5. **Content.** Christa opens the landing page and chooses **Open Christa’s studio**. Production shows students only approved lessons. To let her use unchecked lessons, which stay labelled, run this in Neon’s SQL editor:

   ```sql
   update app_settings set value = 'true' where key = 'show_unreviewed_content';
   ```

**Limits.** Neon sleeps after 5 minutes without use and wakes by itself, so the first page can take a little longer. Groq allows about 100 requests a day for the whole account. After that the tutor quotes the lesson notes until the next day.

**Undo a release.** Promote the previous deployment in Vercel. This does not undo database changes, so make a Neon branch before a release with a new migration.
