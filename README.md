# SpendWise AI

SpendWise AI is a personal finance app for tracking expenses, income, transfers, budgets, goals, recurring plans, and reports — with AI-assisted insights and actions.

**v2.0.0** is the current release (Next.js + Supabase). The legacy v1.1 Streamlit code is preserved on the `v1.1-dev` branch.

## What’s in v2.0

- Supabase authentication and per-user data isolation (RLS)
- Transactions (expense/income/transfer), wallets, categories, budgets, goals, recurring expenses
- Dashboard, analytics, calendar, monthly summary, reports, search
- CSV import and JSON/CSV/ZIP exports; receipt upload with AI extraction
- Multi-currency display with stored FX rates
- SpendWise AI: Q&A, insights, confirmed actions, memory, activity log, undo
- Offline capture queue (capture-only) with replay/conflict handling
- PWA shell + native wrappers (Android TWA / Windows Tauri prerelease artifacts)

## Tech stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS
- **Backend/data:** Supabase (Auth, Postgres, Storage, RLS)
- **AI:** Google Gemini (server-side only)
- **Native:** Android Trusted Web Activity, Tauri (Windows)

## Local development

```bash
cd frontend
npm install
cp .env.example .env.local   # fill in your values
npm run dev
```

Required env vars (see `frontend/.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `GEMINI_API_KEY` (server-only; never expose as `NEXT_PUBLIC_*`)

## Verification

```bash
cd frontend
npm run verify
```

## Docs

- Product roadmap/status: `docs/roadmap.md`
- Release checklist/notes: `docs/release/`
- Supabase migrations: `supabase/migrations/`

## License

See `LICENSE` and `LICENSE-MIT-v1.0`.
