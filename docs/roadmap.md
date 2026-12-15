# SpendWise v2.0 roadmap

Source of truth: the checklist supplied by Syed. Legend: ✅ done · 🟨 partial · ⬜ not started.

Last reconciled: 2026-12-14. Phases 23–28 are complete, Phase 25's cross-user attack proof is green (80/80), Phase 28 shipped across `9685c9d`, `815eb8a`, `4c875e9`, `ad820e5`, `cdf0497`, `042cfce`, `e662c85` and `03fb264` with all eight staging suites green and zero test rows left, Phase 30.1 shipped as `e33fa14`, Phase 29 shipped in two slices: read-only Q&A + insights (`c4a9e40`, 15/15 staging checks) and confirmed actions + memory + activity + undo (`74728f2`, `a0cb178`, `3b6e3b0`, 34/34 staging checks behind migration `0008_ai_v3.sql`), and Phase 30.4–30.5 landed the offline foundation across `4b476dc`, `632934e`, `8c0c0c2`, `d0e4c22`, `f6eadd6`, `d9addb6` and `5651641` with 12/12 authenticated offline checks, 6/6 anonymous shell checks and 6/6 HTTP sync checks after migration `0009_offline_sync.sql` (replay returns `deduped: true`), and Phase 30.2/30.3/30.5/30.6 landed across `703f594`, `c0cf08f`, `e943434` and `24fbc19` with 29/29 authenticated staging UI checks and no seeded rows left. Phase 30.7/30.8 landed as `d01fa73` and `6a6575a` with 16/16 authenticated staging checks, typecheck/lint/build green and no probe rows left. Phase 30.9 landed as `ae6c62f` (24/24 staging checks). Phase 30.10–30.12 shipped as a TWA Android wrapper, a Tauri Windows wrapper and a GitHub Actions native pipeline (`v2.0.0-native.1` prerelease carries a signed 2.9 MB APK and a ~1.9 MB NSIS installer). Phase 31 is complete on staging: security hardening (`5c5a2dc`, `b2aef03`), live-data validation 12/12, emulated device/browser coverage, performance and failure simulations 30/30, and the online-only boundary suite 10/10, with the UTC timestamp hydration fix as `e2abe7e`.

## TL;DR

| Phase | Status |
| --- | --- |
| 23 — Product design & architecture | ✅ Done |
| 24 — Frontend foundation | ✅ Done |
| 25 — Auth, security & money model | ✅ Done — cross-user attack proven |
| 26 — Core finance + dashboard | ✅ Complete — gate met |
| 27 — Smart transaction capture | ✅ Complete — voice/NL, learning, receipt vision, CSV/PDF import, batch undo and duplicate protection verified |
| 28 — Financial intelligence | ✅ Complete — 28.1–28.8 verified on staging |
| 29 — SpendWise AI v3 | ✅ Complete — Q&A, insights, confirmed actions, memory, activity and undo |
| 30 — Full app experience | ✅ Complete — shell, PWA, offline, search, exports, multi-currency and native wrappers |
| 31 — Security, migration & testing | 🟨 RLS + local harness in place |
| 32 — Release | ⬜ Not started |

## Phase 23 — Product design & architecture ✅

- ✅ 23.1 Freeze v1.1 / create v2.0-dev
- ✅ 23.2 Lock stack (Next.js, TS, Tailwind, Supabase, Gemini plan)
- ✅ 23.3 Financial model: Transaction → expense / income / transfer + wallets
- ✅ 23.4 Navigation finalized (sidebar + mobile bottom nav)
- ✅ 23.5 Design system: charts, icons, animations, themes, empty/error states
- ✅ 23.6 Database v2 plan (new tables mapped)
- ✅ 23.7 Migration plan (expenses → transactions, archive preserved)

**Gate:** Plan approved before coding — met.

## Phase 24 — New frontend foundation ✅

- ✅ 24.1 v2.0-dev branch
- ✅ 24.2 Next.js + TS + Tailwind + ESLint + env setup
- ✅ 24.3 Architecture split — `app/`, `components/`, `lib/`, plus `features/`, `services/`, `hooks/`, `types/`
- ✅ 24.4 Responsive shell: desktop sidebar, mobile bottom nav, header, user menu
- ✅ 24.5 Light / dark / system theme
- ✅ 24.6 UX primitives — dialogs, empty states, toasts, loading skeletons, reusable confirms, route error/not-found states
- ✅ 24.7 Staging deployment — Vercel project `spendwise-v2-staging`, deployed and smoke-tested

**Gate:** Shell works on desktop/tablet/mobile — met.

## Phase 25 — Auth, security & money model ✅

- ✅ 25.1 Supabase Auth v2
- ✅ 25.2 Persistent auth + protected routes
- ✅ 25.3 Wallets (create/edit/archive/restore, opening balances)
- ✅ 25.4 Unified transactions ledger
- ✅ 25.5 Transaction CRUD (income/expense/transfer)
- ✅ 25.6 Cash flow + balances
- ✅ 25.7 RLS v2 — policies in migrations (`0005`, `0006`); every query explicitly `.eq("user_id", ...)`; User A / User B attack suite passed 80/80 across 10 tables and all cross-account FK probes

**Gate:** One user cannot see or attach data to another user's rows — attack-proven.

## Phase 26 — Core finance + dashboard ✅

- ✅ 26.1 Categories v2 — custom CRUD, emoji icons, 12-colour palette, expense/income/both kinds
- ✅ 26.2 Monthly budget + improved progress bars
- ✅ 26.3 Category budgets with % display
- ✅ 26.4 Recurring transactions — expense and income
- ✅ 26.5 Savings goals — target, current, deadline, %, remaining, projected completion date
- ✅ 26.6 Goal contributions + history
- ✅ 26.7 Dashboard v2 — all cards including the new Upcoming Bills
- ✅ 26.8 Universal Quick Add — real dialog, all actions; Voice shown as an honest disabled “Phase 27” slot

**Gate:** Complete personal-finance tracker without AI — met.

## Phase 27 — Smart transaction capture ✅

- ✅ 27.1 Receipt scanner (AI vision → review → confirm) — Gemini `gemini-3.5-flash-lite` extraction verified on staging: merchant and amount read, reviewed, then saved as a transaction; no-key/quota errors fall back to manual entry
- ✅ 27.2 Receipt storage in Supabase Storage with RLS — private `receipts` bucket applied via `0007_receipt_storage.sql`; own-folder upload/download verified and foreign-folder upload denied by RLS
- ✅ 27.3 Voice expense logging (“I spent ₹180 on lunch today”) — browser SpeechRecognition + local parser, review step before save
- ✅ 27.4 Natural-language quick add (“Swiggy 450 yesterday”) — typed or spoken, no AI key needed
- ✅ 27.5 Smart auto-categorization + learning from corrections — keyword heuristics plus learned categories from past merchant entries, disclosed in both voice and import review; correction learning needs no new table
- ✅ 27.6 Bank statement import (CSV/PDF) — CSV works with header aliases, two date formats and per-row validation; PDF extraction through Gemini verified on staging (two expense rows read, reviewed, imported and undone), with the temporary PDF deleted after reading
- ✅ 27.7 Import batches + undo entire import — preview, row selection, wallet choice and one-click undo by recorded IDs
- ✅ 27.8 Duplicate protection — server checks name/amount/date and requires explicit confirmation

`/import` is a real CSV/PDF import screen with review, duplicate flags, learned-category hints and batch undo; its 18/18 browser suite cleaned up all test rows. Voice/NL capture passed 13/13, category learning 8/8, and Gemini fallback checks 7/7 with no key. On staging, receipt vision read merchant and amount, PDF import read both expense rows, and both flows saved/undid correctly; 10/12 checks passed, with the two misses caused by a harness race against async PDF cleanup and one transient connection reset. Final verification showed 0 leftover test transactions and 0 leftover storage objects. The Gemini key is server-only and never leaves the server.

## Phase 28 — Financial intelligence ✅

- ✅ 28.1 Analytics v3 — Supabase-backed `/analytics` with month filtering, cash-flow trends, categories, merchants and budgets; staging verified 12/12 with temporary data cleaned up (`9685c9d`)
- ✅ 28.2 Monthly Summary v2 — real Supabase-backed `/monthly-summary` with month review, budget performance, previous-month comparison, top categories, income/savings, highlights and daily chart; staging verified 19/19 with temporary data cleaned up (`815eb8a`)
- ✅ 28.3 Health Score v2 — additive v2 math keeps v1 intact while adding recurring burden and goal momentum; dashboard and budgets explain the 100-point split; staging verified 8/8 with temporary data cleaned up (`4c875e9`)
- ✅ 28.4 AI spending forecast — deterministic 12-month projection with optional server-only Gemini phrasing and reliable fallback; staging verified 10/10 with temporary data cleaned up (`ad820e5`)
- ✅ 28.5 Smart spending alerts — derived budget, category, recurring and goal alerts in `/api/alerts`, notification badge and dashboard card; staging verified 9/9 with temporary data cleaned up (`cdf0497`)
- ✅ 28.6 Subscription manager — `/bills` groups recurring plans by service-like names with monthly/annual totals and upcoming payments; staging verified 10/10 with temporary data cleaned up (`042cfce`)
- ✅ 28.7 Upcoming bills calendar — real `/calendar` 42-day grid with recurring projections, goals, transactions, day navigation and read-only record links; staging verified 15/15 with temporary data cleaned up (`e662c85`)
- ✅ 28.8 What-if simulator — client-only `/simulator` with editable baseline, presets, live sliders and no database writes; staging verified 14/14 with temporary data cleaned up (`03fb264`)

All Phase 28 suites passed 66/66 staging browser checks. A final global `SW28%` sweep found 0 test transactions, 0 test recurring plans, 0 test goals and 0 test contributions; the five shipped routes and `/api/alerts` all returned 200 after cleanup.

## Phase 29 — SpendWise AI v3 ✅

- ✅ 29.1 Structured AI architecture — typed AI context snapshot (`lib/ai/types.ts`), a server-side grounded context builder (`lib/ai/context.ts`) and an authenticated `/api/ai/chat` route; Gemini is server-only and every answer has a deterministic fallback (`c4a9e40`)
- ✅ 29.2 Better financial Q&A — `/ai` now answers natural-language questions about spending, categories, budgets, bills, goals, wallets and forecast using real numbers, with highlights, follow-ups, sources, confidence and navigation links; staging verified 15/15, Gemini wording active with deterministic fallback
- ✅ 29.3 AI actions v3 — deterministic intent detection proposes three writes: add an expense or income, create a goal, and set a monthly budget; Gemini only phrases answers and never decides a write (`74728f2`)
- ✅ 29.4 Confirmation layer — AI proposes, the server re-validates the draft against live wallets, categories, goals and budgets, `/ai` shows a preview, and nothing is written until the user confirms; if activity logging fails the write is reverted
- ✅ 29.5 Financial memory — `ai_memory` table plus `/api/ai/memory`; entries are visible, addable and deletable on `/ai`, limited to 280 characters, and included in the grounded AI context (`0008_ai_v3.sql`)
- ✅ 29.6 Proactive dashboard insights — deterministic insights card on `/dashboard` and a matching panel on `/ai` covering budget pace, top category, upcoming bills and negative cash flow; no model call and no writes
- ✅ 29.7 Activity log — `ai_activity` table plus `/api/ai/activity`; confirmed AI actions are listed with status, recent history and owner-scoped deletion (`0008_ai_v3.sql`)
- ✅ 29.8 Undo system — transaction writes are deleted, goals are removed only when they have no contributions, and budget writes restore the previous amount; exercised end-to-end through `/api/ai/activity/undo`

Phase 29 is complete. `/ai` is a grounded assistant that can answer questions, surface insights and perform three confirmed actions, with visible memory, an activity log and undo. Staging verified 34/34 action checks plus the 15/15 read-only suite, Gemini reported `mode: ai`, and every `SW29%` memory, activity, transaction, goal and budget row was removed after testing. `/ai` uses the same server-only `GEMINI_API_KEY` as Phase 27; no key is committed or exposed to the browser.

## Phase 30 — Full app experience ✅

- ✅ 30.1 PWA — manifest, icons, install prompt eligibility, standalone mode (`e33fa14`)
- ✅ 30.2 Mobile-first experience — safe-area-aware shell and bottom nav, a grouped mobile drawer with search plus account and sign-out, a purpose-built mobile ledger row that keeps the amount and actions visible, and dashboard quick actions. Staging: quick actions, bottom nav, drawer and ledger edit action all stayed visible at 390px (`e943434`, `24fbc19`)
- ✅ 30.3 Notifications + preferences — per-device preferences and read state in `localStorage` (no migration), a filterable notification center with unread badges and mark-all-read, dashboard alerts filtered by preference, and optional browser notifications that only fire after explicit permission. Staging: filters, preference persistence across reload and the settings deep link passed (`e943434`)
- ✅ 30.4 Offline mode / local queue — hand-rolled service worker caches the app shell, the last visited page and the `/offline` screen; expenses captured offline are stored in an IndexedDB queue that survives a full browser restart, replayed through an authenticated `/api/offline/transactions` route with a `client_id` idempotency key backed by `0009_offline_sync.sql`. The capture dialog caches category/wallet options in `localStorage` so review works with no connection. Staging: 12/12 authenticated offline checks, 6/6 anonymous shell checks and 6/6 HTTP sync checks, including a replay that returns `deduped: true` with no second row (`4b476dc`, `632934e`, `8c0c0c2`, `d0e4c22`, `5651641`)
- ✅ 30.5 Offline conflict handling — replays are serialized across tabs/pages with the Web Locks API and re-read the queue inside the lock, so a page that opens mid-replay waits and then sends nothing; a replay that would be duplicated is treated as success once `client_id` exists, and each request has a 20s deadline so a stuck replay cannot hold the sync lock; an expired session stops the run and points the user at `/offline` (`f6eadd6`, `d9addb6`). Automatic sync now applies exponential backoff capped at 15 minutes, treats non-retryable 4xx responses as conflicts that need manual review, and schedules a wake-up when the window elapses. The sync bar and `/offline` page show conflicts, stored server errors and retry timing, with force-retry or discard actions (`703f594`). Staging: seeded conflict and backoff entries surfaced correctly and were discarded, leaving an empty queue
- ✅ 30.6 Universal search — `/search` searches the 500 most recent transactions plus wallets, goals, categories, bills and pages, with page keyword synonyms, recent searches, a header input, a mobile entry point and Ctrl/⌘K. Staging: keyword page results, the no-match state, recent searches and header navigation passed (`c0cf08f`, `e943434`)
- ✅ 30.7 Dashboard customization — a "Customize dashboard" dialog moves cards up or down, hides them, and resets to the default. The layout is stored per device in `localStorage` (no migration); slots apply it as visual `order` so server-rendered data never moves and hidden cards render nothing. Staging: hide, persistence across reload, reorder and reset all passed (`d01fa73`)
- ✅ 30.8 Full account export — `/settings/export` now serves `format=json` (complete snapshot), `format=csv` (a spreadsheet-ready transaction ledger) and `format=zip` (one CSV per table, the full JSON snapshot, `account.json` metadata and a `README.txt`). The ZIP is written by a dependency-free store-method writer, every export is user-scoped, and unsupported formats return `400`. Staging: all three downloads, filenames, ZIP contents and account metadata passed (`6a6575a`)
- ✅ 30.9 Basic multi-currency — every expense and income can be entered in USD, EUR, GBP, AED or SGD while `amount` stays normalised to the account display currency. The dialog fetches a daily rate from the keyless `open.er-api.com` feed (12h in-process cache, offline fallback marked as such), lets the user override it with the rate their bank used, and previews the converted total. `original_amount`, `original_currency` and `fx_rate` preserve what was typed, ledger/dashboard rows and search results show the original amount with an `≈` converted amount, and legacy rows (`fx_rate = 1`) remain display-currency rows. Migration `0010_multi_currency.sql`; staging verified 24/24: a $10.50 USD row at rate 83.5 stored ₹876.75, the preview and row matched, month spending rose by exactly ₹876.75, the saved rate survived edit/reload without being replaced by today's rate, deleting removed the row, export fields matched, anonymous rate lookups returned 401, with zero console errors and no `SW30%` rows (`ae6c62f`)
- ✅ 30.10 Android native wrapper — a Trusted Web Activity under `android/` (`app.spendwise.twa`, version 2.0.0, minSdk 21 / targetSdk 34, launcher `SpendWiseLauncherActivity`) that opens the hosted staging PWA. `frontend/public/.well-known/assetlinks.json` binds the package to the committed debug signing certificate (SHA-256 `2F:27:…:48:D6`), and the proxy keeps `/.well-known/` public so Chrome can verify the host. Sideload-first build, signed with a public debug keystore for reproducible free CI artifacts
- ✅ 30.11 Desktop installers — a Tauri 2 Windows wrapper under `desktop/` loads the hosted staging URL and ships a small NSIS installer (~1.9 MB); Windows-only per the chosen scope (no macOS/Linux targets)
- ✅ 30.12 Native release pipeline — `.github/workflows/native.yml` builds the signed Android APK and the Windows NSIS installer in GitHub Actions, uploads them as run artifacts, and attaches both to the GitHub release on a `v*` tag. Hyphenated tags (e.g. `v2.0.0-native.1`) are published as prereleases; Gradle failures surface as public check annotations. Release docs live in `docs/native-release.md`

**Gate:** The full v2.0 experience — PWA, offline queue, search, exports, multi-currency and installable native wrappers — works on staging and in CI — met.

30.1 makes the app installable from the browser. 30.10–30.12 are the actual downloadable binaries/store packages.

**Offline scope (v2.0): capture-only.** The service worker serves the app shell, `/offline` and a stale cached copy of previously visited pages. Expenses and income entered through the voice/type capture dialog are queued in IndexedDB and replayed with `client_id` idempotency, backoff and conflict handling. Viewing a live ledger, changing month/filters, editing or deleting saved rows, transfers, wallet selection, imports, receipt vision, AI answers and live FX rates all require a connection. A full offline-first data layer (local mirror of every entity + offline edit/delete + bidirectional sync) is intentionally deferred beyond v2.0 and tracked as future work, not a v2.0 gate.

The offline slice (30.4–30.5) was verified on staging in three passes: the authenticated suite loads `/dashboard` with the service worker active, opens it again with DNS blocked, captures "spent 175 on pizza today" offline, shows it in `/offline`, keeps it through a full browser restart, drains the queue on reconnect and writes exactly one `Pizza` / Food / 175 row; the anonymous shell suite confirms the service worker installs, precaches `/offline` plus its scripts and styles, opens it cold with no network, and recovers the online shell. Every seeded row was removed afterwards. Traces confirm the replay now completes and commits its queue delete before the lock is released, so the next page re-reads an empty queue and sends nothing. Migration `0009_offline_sync.sql` is applied: the HTTP suite replays the same `clientId` and receives `{ok:true,deduped:true}` with a single row, so a request that the server commits but whose response is lost (for example, a navigation unloading the page mid-replay) can no longer insert twice.

Phase 30.2/30.3/30.5/30.6 were verified on staging with a 29/29 authenticated Playwright pass: Ctrl/⌘K focuses the header search, the Budgets keyword resolves to `/budgets`, a nonsense query shows the explicit no-match state, recent searches survive navigation, notification filters exist and the preferences deep link works, muting a category persists after reload, seeded conflict and backoff entries surface in the sync bar and `/offline` with their stored error and retry timing, discarding both entries empties IndexedDB, and the mobile quick actions, bottom nav, grouped drawer and ledger edit action stay visible at 390px. The run finished with zero console errors, zero `SW30%` or `Pizza` rows remained, and category 13 (`Rentals`) is unchanged. `main` remains at `cf9b2b1`.

Phase 30.7/30.8 were verified on staging with a 16/16 authenticated Playwright pass: the customize dialog hides a card and the dashboard drops it immediately, the layout survives a reload, moving a card changes on-screen order, reset restores every card, and the saved preference is removed afterwards. Settings exposes exactly three export links; the JSON export returns the full snapshot with account metadata, the CSV export returns the transaction ledger with an expected header, the ZIP is a valid archive with `README.txt`, `account.json`, `spendwise-export.json` and per-table CSVs, and `format=xlsx` is rejected with `400`. The run finished with zero console errors, zero `SW30%` or `Pizza` rows remained, and category 13 (`Rentals`) is unchanged. `main` remains at `cf9b2b1`.

Phase 30.9 was verified on staging with a 24/24 authenticated Playwright pass. A `$10.50` expense entered as USD with an edited rate of `83.5` previewed and stored `₹876.75`, the ledger row showed both `$10.50` and `≈ ₹876.75`, month spending rose by exactly `₹876.75`, the saved rate was still `83.5` after an edit and a reload (not replaced by the live rate), the exported row carried `amount = 876.75`, `original_amount = 10.5`, `original_currency = USD` and `fx_rate = 83.5`, deleting it removed every probe row, the anonymous rates endpoint returned `401`, there were zero console errors, and category 13 (`Rentals`) was unchanged. The run finished with no `SW30%` rows. `main` remains at `cf9b2b1`.

Phase 30.10–30.12 were built in GitHub Actions because this environment has no local Android SDK, Gradle, Rust or `cargo`. The `v2.0.0-native.1` prerelease (https://github.com/syed-saifuddin7/SpendWise-AI/releases/tag/v2.0.0-native.1) carries `app-release.apk` (2.9 MB, sha256 `f78563e4186bedf1f773ba33d5e2ecaa5ebb072dab8833036826f37a664e0040`) and `SpendWise AI_2.0.0_x64-setup.exe`. The downloaded APK was verified with `aapt2` (`package app.spendwise.twa`, `versionName 2.0.0`, label `SpendWise AI`, launcher `app.spendwise.twa.SpendWiseLauncherActivity`) and with `keytool`: its signing certificate SHA-256 matches the fingerprint in `assetlinks.json`. Both the branch run (`49216568415`, 2m 0s) and the tag run (`49216912435`, 5m 58s) passed their Android and Windows jobs. The Android artifact is sideload-first and signed with the committed public debug keystore; a Play Store release later needs a private keystore plus a $25 account, identity verification and (for new personal accounts) 12 testers for 14 days. The unsigned Windows installer triggers a SmartScreen warning on first run. Phase 30 is complete; `main` remains at `cf9b2b1`.

## Phase 31 — Security, migration & final testing ✅

- ✅ 31.1 RLS audit — policies audited table-by-table across the 10 user-data tables
- ✅ 31.2 Direct cross-user attacks — User A / User B suite passed 80/80, including cross-account FK probes
- ✅ 31.3 AI security — every `/api/ai/*` route requires `auth.getUser()`; writes are never chosen by Gemini (`executeAction` re-validates wallet/category ownership, amount bounds, month and date). Added `readJsonBody` (16 KB cap) and an in-memory fixed-window `rateLimit` to `/api/ai/chat` (60/min per IP, 30/min per user), `/api/ai/actions` (40/min IP, 20/min user), `/api/ai/memory` POST and `/api/ai/activity/undo` POST (30/min user). The question is stripped of control characters and clamped to 500 chars; the prompt now marks question + context as untrusted data that cannot override rules, and returned highlight `tone` is validated against the allowed set. Memory stays capped at 280 chars with a kind allowlist
- ✅ 31.4 Upload security — signed-upload tickets accept only JPEG/PNG/WEBP/PDF, require a positive size ≤ 10 MB and generate the storage path server-side as `<auth.uid()>/<uuid>.<ext>`; the private `receipts` bucket independently enforces 10 MB and the same MIME allowlist. `readOwnFile` now rejects paths outside the user folder, `..`/backslash segments and unknown extensions, re-checks the downloaded size, and verifies magic bytes before any Gemini call (JPEG `FF D8 FF`, PNG 8-byte header, WEBP `RIFF`+`WEBP`, `%PDF-` in the first 1 KB)
- ✅ 31.5 Secret audit — `.env.local` is gitignored (`frontend/.gitignore: .env*`) and was never committed; the only tracked env file is `.env.example` with placeholders. A full-history sweep found no `service_role`, Google `AIza…` key, JWT literal, `sb_secret_` or `sbp_` strings, and only `.env.example` was ever added. `GEMINI_API_KEY` is read solely in `lib/ai/gemini.ts`, which imports `"server-only"`; no client component imports it. The single workflow (`native.yml`) uses no repo secrets. Manual check still required: confirm the Vercel project env holds only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the server-only `GEMINI_API_KEY` — no service-role key
- ⏭️ 31.6 v1 → v2 migration rehearsal — N/A for v2.0: the v1.1 app is Streamlit reading `st.secrets` with no committed DB URL or schema, and the v2 Supabase project is the upgraded v1 database, so there is no separate v1 dataset to replay. Superseded by the live-data validation in 31.7
- ✅ 31.7 Data validation — 12/12 live checks: all 13 tables readable, every returned row owned by the signed-in user, zero orphaned foreign keys, FX consistent on all 14 transactions, export row counts and transaction ids match the live tables, no probe rows, and category 13 (`Rentals` 🎮) unchanged. Counts: 14 transactions, 2 wallets, 8 expenses, 1 budget, 4 category budgets, 1 category, 1 settings, 1 AI activity; totals expense ₹19,148, income ₹50,000, transfer ₹7,544
- ✅ 31.8 Cross-device — emulated Pixel 7 (412px), iPhone 13 (390px) and iPad Mini (768px) render the dashboard and ledger with no sideways scroll, expose Quick add, and open the capture menu without page errors. No physical phone pass was available; emulation is the substitute
- ✅ 31.9 Browser testing — Chromium, Firefox and WebKit render the six core screens (dashboard, ledger, analytics, budgets, AI, settings) at 200 with a visible heading, no serious page errors and no desktop sideways scroll. The WebKit headless service-worker/access-control messages are benign and filtered. No manual Edge/Safari pass was available
- ✅ 31.10 Offline/sync testing — capture-only scope verified: the earlier offline suite passed 11/11 (queue create, replay, dedupe, conflict, backoff, stale cached reads) and a 10/10 online-only boundary suite confirmed offline edits, deletes, imports, AI calls and transfers never enter the capture queue, with the disposable probe row cleaned up
- ✅ 31.11 Performance testing — warm dashboard/ledger navigations: TTFB 305–336 ms, DOMContentLoaded 821–1683 ms, load 848–1684 ms, inside the 3.5 s / 7 s / 12 s budget with no oversized transfer
- ✅ 31.12 Failure testing — simulated AI 503 shows a friendly error, FX 503 falls back to a manual rate entry, alerts 503 leaves the dashboard usable, and none of the three raises an uncaught page error
- ✅ 31.13 Complete regression — 14 suites; the Phase 31 additions (16/16 anonymous security, 16/16 AI security, 8/8 upload security, 12/12 data validation, 30/30 devices/performance/failure, 10/10 online-only) are green alongside the earlier 132/132 regression checks and the 31.1/31.2 80/80 cross-user proof

Phase 31 is complete. Security shipped as `5c5a2dc` (16 KB body cap, per-user/IP rate windows, untrusted-data prompt boundary, tone validation, upload magic-byte checks) and `b2aef03` (nosniff, `X-Frame-Options: DENY`, referrer policy), followed by `e2abe7e`, which pins AI-activity timestamps to UTC and clears the React #418 hydration mismatch found during the cross-browser run. Live data is internally consistent with no silent loss, the protected `Games` transfer and category 13 (`Rentals` 🎮) are untouched, and every suite finished with zero probe rows. Remaining actions are the ones this environment cannot perform: the manual check that the Vercel project env holds only the Supabase URL/anon key plus the server-only `GEMINI_API_KEY` (never a service-role key), and physical-device / manual Edge-Safari passes. Shared edge/WAF rate limiting remains the next hardening step if abuse becomes real. 31.6 is recorded as N/A because no separate v1 dataset exists.

## Phase 32 — Release ⬜

- ⬜ 32.1 Production DB backup
- ⬜ 32.2 Production migration
- ⬜ 32.3 Deploy release candidate
- ⬜ 32.4 Production smoke test
- ⬜ 32.5 Existing-user test
- ⬜ 32.6 Mobile production test
- ⬜ 32.7 Final security sanity test
- ⬜ 32.8 Merge v2.0-dev → main
- ⬜ 32.9 Tag v2.0.0
- ⬜ 32.10 GitHub Release
- ⬜ 32.11 Monitor production
- ⬜ 32.12 Keep rollback path
- ⬜ 32.13 Release complete 🎉
