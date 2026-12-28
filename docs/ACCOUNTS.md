# LinuxLab accounts

Guest mode works without any configuration. Open **Account** in the header or the progress dashboard. Signing in enables a display name and sync for lesson and challenge completions, debug cases, command names, study days, time and interview totals.

## Connect a Supabase project

1. Open a dedicated project in the [Supabase dashboard](https://supabase.com/dashboard). In SQL Editor run [001_learning.sql](../supabase/migrations/001_learning.sql) once. It creates one row per user with row-level security. The display name uses Supabase Auth user metadata.
2. Under Authentication enable email sign-in and signups. Set Site URL to https://linux-lab-virid.vercel.app/ and add that exact URL to [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls). For local development also add http://localhost:5173/. Use the standard email confirmation link. Open it in the same browser where you requested it. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before allowing public email signups. The default service restricts recipients.
3. In Vercel open **snab2 → linux-lab → Settings → Environment Variables**. Add these for Production, or use .env.local for development.

| Key | Value |
| --- | --- |
| VITE_SUPABASE_URL | Project URL from Supabase Connect, e.g. https://your-project.supabase.co |
| VITE_SUPABASE_PUBLISHABLE_KEY | Publishable key beginning with sb_publishable_ |
| VITE_LOGIN_PROVIDERS | Optional. Use google,github after enabling both, or just one provider name. |

All VITE_ values are public. Never paste a database password, OAuth client secret, service role or secret key into them. Set OAuth credentials only in Supabase and use the callback URL it displays in the provider settings. See [Google](https://supabase.com/docs/guides/auth/social-login/auth-google) and [GitHub](https://supabase.com/docs/guides/auth/social-login/auth-github).

4. Redeploy LinuxLab after changing variables. Restart npm run dev for local changes.

## Verify before rollout

- Open Account and request a link. Sign in, set a display name and run a command. Wait for Synced. Sign into the same account in another browser and check progress. Use Sync now to refresh.
- Sign in with a different account and verify that the first profile and command history are absent. Check that each authenticated user can select and update only their own row and anonymous requests cannot read it.
- Sign out to return to this browser's guest record. Import guest achievements is optional. It unions commands, completions and study days without adding guest scores or time.
- Reset progress affects the active account across devices. A remote reset supersedes older pending activity. Virtual files, SSH keys, terminal output, raw commands and tutor conversations are outside this sync.
- Pending account changes use tab session storage. Leave the tab open until Synced. Refreshes run on edits, focus, reconnection and once per minute while visible. Sign out on shared machines and close the tab to clear its session cache. Signing out does not close local terminal tabs.

## Local checks

Run npm test and npm run build. Run node tests/account-browser.mjs for a mocked API flow in Chrome, and node tests/browser.mjs for guest mode without Supabase variables. The mocked flow seeds a session. It does not test email delivery, provider redirects or the database policy.