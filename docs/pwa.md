# 30.1 — Installable PWA foundation

SpendWise v2 ships a web app manifest and install metadata. This makes the app
eligible for home-screen installation on HTTPS deployments such as the Vercel
staging project.

## What is in the repo

- `frontend/src/app/manifest.ts` — generated at `/manifest.webmanifest` with the
  app name, standalone display mode, scoped `start_url`, theme colours, and the
  existing 192px/512px PNG icons in `frontend/public/`.
- `frontend/src/app/layout.tsx` — `applicationName`, Apple home-screen metadata,
  and a separate `viewport` export with light/dark `theme-color` values.
  `themeColor` in `metadata` is deprecated in this Next.js version.

## Manual install check

1. Open the staging URL in Chrome or Edge.
2. Use the browser's **Install app** / **Add to Home Screen** action.
3. Launch the installed window; it should open standalone at `/`.
4. On iOS Safari, use **Share → Add to Home Screen**; the title should be
   `SpendWise`.

## Offline behaviour (v2.0 scope)

30.4–30.5 added a service worker and an offline capture queue, but offline is
deliberately **capture-only** for v2.0:

- The service worker (`frontend/public/sw.js`) caches the app shell, `/offline`
  and the last visited page using a network-first strategy. Pages you already
  opened while online can reopen from a stale cached snapshot with no connection.
- Expenses and income entered through the **“Voice or type it”** capture dialog
  are queued in IndexedDB when offline (or when the network drops mid-save) and
  replay automatically once online, with `client_id` idempotency, exponential
  backoff and conflict handling.
- **Not supported offline:** viewing a live/complete ledger, changing month or
  filters, editing or deleting saved transactions, transfers, wallet selection,
  imports, receipt vision, AI answers and live FX rates. Those need a
  connection; the app falls back to the cached page or `/offline`.
- Offline captures are stored with `walletId: null`; the server resolves the
  final category when the queue syncs.

A true offline-first data layer (a local mirror of every entity, offline
edit/delete, and full bidirectional sync) is intentionally out of scope for
v2.0 and would be its own phase.

Verify with:

```bash
cd frontend
npm run verify
```
