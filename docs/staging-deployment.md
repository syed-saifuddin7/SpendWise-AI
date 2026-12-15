# 24.7 — Staging deployment (prep)

The repository is ready. The actual click-in-Vercel step needs the account owner,
because `main` still hosts the stable v1.1 app and must not be touched.

## What is already in the repo

- `frontend/vercel.json` — Next.js build settings and a Git guard that deploys
  **only** `v2.0-dev`. Every other branch is ignored by this Vercel project.
- `frontend/.env.example` — the two public Supabase values required at build and
  runtime. No service-role key, no AI key (those land in Phase 27+).
- `npm run verify` — typecheck, lint, production build.

## Create the staging project (one time)

1. In Vercel, **Add New → Project** and import this GitHub repo.
   **Do not reconfigure the existing v1.1 project** — staging is a separate
   Vercel project pointed at the same repository.
2. Set **Root Directory** to `frontend`. Vercel should detect Next.js; keep the
   build command `npm run build` and install command `npm ci`.
3. Set the **Production Branch** to `v2.0-dev`.
   `main` stays on the v1.1 project and is untouched.
4. Add Environment Variables for Preview and Production:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | from Supabase → Project Settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from Supabase → Project Settings → API |

   The anon key is public by design. **Never** put a service-role key or any
   secret in a `NEXT_PUBLIC_*` variable.
5. In Supabase → Authentication → URL Configuration, add the Vercel staging
   domain to **Redirect URLs**:

   ```text
   https://<your-staging-project>.vercel.app/auth/callback
   ```

6. Deploy. Because of `git.deploymentEnabled`, pushes to `v2.0-dev` build on
   this staging project; pushes to `main` do not.

## Smoke test after deploy

- `/login` loads with no console errors.
- Sign in with a real account; `/dashboard` renders after the auth callback.
- Create one transaction, then delete it through the confirmation dialog.
- Toggle light/dark theme and reload — the choice persists.
- Confirm no service-role key is visible in the browser bundle.

## Verification before handing off

```bash
cd frontend
npm run verify
```

All three steps must pass. The local Playwright suites live outside the repo
and are run separately when the staging URL is available.
