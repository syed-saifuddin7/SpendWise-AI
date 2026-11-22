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

## Not included yet

There is no service worker or full offline caching in this phase. Offline
behaviour is a later concern; the current phase is deliberately limited to
installability so it cannot interfere with Supabase auth or Server Actions.

Verify with:

```bash
cd frontend
npm run verify
```
