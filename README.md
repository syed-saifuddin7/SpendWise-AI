<div align="center">

# 💸 SpendWise AI

**Track smarter. Spend better. Decide with confidence.**

A personal finance app with budgets, wallets, goals, imports, analytics, and AI-powered money guidance.

[![Live](https://img.shields.io/badge/live-spendwise.devs.li-0ea5a4)](https://spendwise.devs.li)
[![Release](https://img.shields.io/github/v/release/syed-saifuddin7/SpendWise-AI?label=release&color=0ea5a4)](https://github.com/syed-saifuddin7/SpendWise-AI/releases/tag/v2.0.0)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](frontend/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20Postgres%20%7C%20Storage-3ECF8E)](supabase/)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial-blue)](LICENSE)

</div>

---

## 🌟 Overview

**SpendWise AI** helps you understand where your money goes and what to do next.  
It started as a Python/Streamlit expense tracker (v1.x) and evolved into a full **Next.js + Supabase** product (v2.0) with secure multi-user data, AI actions, offline capture, reports, and native wrappers.

> **Current release:** `v2.0.0`  
> **Legacy v1.1 code:** preserved on the [`v1.1-dev`](https://github.com/syed-saifuddin7/SpendWise-AI/tree/v1.1-dev) branch.

---

## 🚀 What SpendWise can do

### 💰 Money management
- ➕ **Transactions:** add, edit, delete expenses/income/transfer records.
- 👛 **Wallets:** track multiple wallets/accounts and transfer between them.
- 🏷️ **Categories:** organize spending with custom categories (emoji/color/kind).
- 🔁 **Recurring plans:** manage recurring expenses/income and due flows.
- 🎯 **Goals:** set savings goals and track contributions.
- 📅 **Calendar + ledger:** review activity by month/day with filters and search.

### 📊 Budgets, insights & reports
- 📉 **Monthly budget:** set an overall budget and monitor remaining/overage.
- 🧩 **Category budgets:** limit spending by category with progress indicators.
- 📈 **Analytics:** spending trends, category breakdowns, comparisons.
- 🗓️ **Monthly summary:** clear month-in-review with highlights.
- 🧾 **Reports:** CSV transaction export and printable monthly report (Save as PDF via browser).

### 🤖 SpendWise AI
- 💬 **Ask AI:** natural-language questions about your spending, budgets, goals, and cash flow.
- 🧠 **Context-aware answers:** grounded in your real SpendWise data.
- ✅ **Confirmed actions:** AI can propose actions (e.g. add transaction, create goal, set budget) — writes are validated server-side and confirmed.
- 📝 **AI memory:** save useful preferences/context.
- 🕘 **AI activity + undo:** audit AI actions and undo supported changes.
- 📷 **Receipt extraction:** upload a receipt and extract transaction details with AI.
- 📄 **PDF statement import:** parse bank-statement PDFs into reviewable rows.

### 📥 Import / export / portability
- 📄 **CSV import** with validation and duplicate handling.
- 📤 **Exports:** JSON snapshot, transactions CSV, full ZIP archive.
- 🔎 Search and quick navigation across the app.

### 📱 Offline, PWA & native
- 📴 **Offline capture queue (v2.0 capture-only):** capture expenses offline and sync when back online.
- 🔄 **Sync/conflict handling:** dedupe/replay/backoff for queued captures.
- 🌐 **PWA support:** installable web app shell.
- 🤖 **Android APK (TWA):** sideload preview from GitHub Releases.
- 🪟 **Windows installer (Tauri):** desktop wrapper from GitHub Releases.

### 🔐 Security & privacy
- 🔑 Supabase email/password authentication.
- 🧱 Row Level Security (RLS) + FK ownership checks.
- 🛡️ Server-side validation for AI writes (ownership/amount/date/bounds).
- 🚦 Rate limits + request-size caps on AI endpoints.
- 🧾 Receipt upload safety checks (type/size/path/magic bytes).
- 🔒 Security headers (nosniff, frame denial, referrer policy, HSTS).
- 🙊 No service-role key in client/Vercel env; Gemini key is server-only.

---

## 🧭 Version history (features by release)

### 🟢 v1.0.0 — Foundation
- Add/edit/delete expenses
- Monthly budget tracking and alerts
- Spending progress, filtering, and search
- Category analytics and daily spending trends
- Monthly summary + previous-month comparison
- CSV/PDF export
- AI spending insights, saving recommendations, chatbot
- Local SQLite storage (Streamlit app)

### 🔵 v1.1.0 — Cloud + smarter workflows
- Supabase auth (email/password)
- Per-user cloud data isolation with RLS
- Cross-device cloud sync
- Custom expense categories
- Per-category budgets and progress tracking
- Recurring expenses with automatic due-expense processing
- Financial Health Score
- CSV import with validation and duplicate handling
- SpendWiseAI Q&A + spending insights
- AI-assisted CRUD actions with confirmation safeguards
- Persistent per-user AI chat history
- User settings (profile/currency), personal data export, account deletion flow

### 🟣 v2.0.0 — Full product rebuild (current)
- Complete Next.js + Supabase rebuild
- Wallets, transfers, goals, recurring flows, calendar, analytics, monthly summary
- Multi-currency display with stored FX rates
- AI Q&A + confirmed actions + memory + activity + undo
- Receipt/PDF statement AI extraction
- Offline capture queue (capture-only) with replay/dedupe/conflict handling
- Import/export/reporting improvements
- Security hardening (RLS audit, 80/80 cross-user proof, rate limits, upload checks, headers)
- PWA + Android/Windows native wrappers

---

## 🧰 Tech stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend / Data | Supabase (Auth, Postgres, Storage, RLS) |
| AI | Google Gemini (server-side) |
| Native | Android Trusted Web Activity, Tauri (Windows) |
| Legacy (v1.x) | Python, Streamlit, SQLite |

---

## 📁 Project structure

```text
SpendWise-AI/
├── frontend/                 # Next.js v2 app
│   ├── src/app/              # App routes/pages/api
│   ├── src/components/       # UI components
│   ├── src/lib/              # Data, AI, Supabase, utilities
│   └── public/               # PWA/static assets
├── supabase/
│   └── migrations/           # SQL migrations (0001-0010)
├── android/                  # Android TWA wrapper
├── desktop/                  # Tauri/Windows wrapper
├── docs/
│   ├── roadmap.md            # Phase/status roadmap
│   └── release/              # Release checklist/notes/ops
└── .github/workflows/        # CI/native build workflows
```

---

## ⚙️ Local development

### 1) Install and configure

```bash
cd frontend
npm install
cp .env.example .env.local
```

Set these in `frontend/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GEMINI_API_KEY=your_server_only_gemini_key
```

> ⚠️ Never put a Supabase service-role key in frontend env or Vercel public env. `GEMINI_API_KEY` must stay server-only.

### 2) Run the app

```bash
npm run dev
```

Open the local URL shown by Next.js.

### 3) Verify

```bash
npm run verify
```

---

## 🗄️ Supabase / migrations

Migrations live in `supabase/migrations/` (`0001`–`0010`).  
Run migrations in order in your Supabase project (user-managed). Do not expose service-role credentials.

---

## 📦 Releases & downloads

- Latest release: **[v2.0.0](https://github.com/syed-saifuddin7/SpendWise-AI/releases/tag/v2.0.0)**
- Includes:
  - 🤖 Android APK (`app-release.apk`)
  - 🪟 Windows installer (`SpendWise AI_2.0.0_x64-setup.exe`)

> Android is a sideload preview build. Windows installer may trigger SmartScreen because it is unsigned.

---

## 🔒 Security notes

- Keep `.env.local` private (never commit secrets).
- Use only the anon Supabase key in client-exposed env vars.
- Rotate any key immediately if it is accidentally exposed.
- AI and import actions are designed to validate user ownership and input before writes.

---

## 📌 Roadmap / status

See [`docs/roadmap.md`](docs/roadmap.md) for phase-by-phase delivery status and release notes.

---

## 📜 License

SpendWise AI is licensed under the **PolyForm Noncommercial License 1.0.0** (see [`LICENSE`](LICENSE)).

You may view, fork, modify, and use it for noncommercial purposes under the license terms.  
`LICENSE-MIT-v1.0` is retained for the original v1.0.0 MIT-licensed release.

---

<div align="center">

Made with care by **Syed Saifuddin**  
⭐ If SpendWise helped you, consider starring the repo.

</div>
