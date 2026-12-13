# Native releases — Android TWA and Windows desktop

Phase 30 ships two thin native shells around the hosted Next.js app:

- **Android** — a Trusted Web Activity (TWA) built from `android/`.
- **Windows** — a Tauri window built from `desktop/`.

Both load `https://spendwise-v2-staging.vercel.app`, so normal web deploys go
live without rebuilding a binary. Only shell changes (icon, name, permissions,
window settings) need a new build.

## Where builds come from

`.github/workflows/native.yml` builds both shells on GitHub Actions:

| Job | Runner | Output |
| --- | --- | --- |
| `android` | `ubuntu-latest` | `app-release.apk` |
| `windows` | `windows-latest` | NSIS `.exe` installer |
| `release` | `ubuntu-latest` | Both files attached to a `v*` tag release |

The workflow runs on pushes to `v2.0-dev` that touch `android/`, `desktop/`,
the app icon or the workflow itself. It also runs on any `v*` tag, and can be
started by hand with **Actions → Native builds → Run workflow**.

Download builds from the workflow run's **Artifacts** section, or from the
**Releases** page when a tag was pushed.

## Android (TWA)

### Install a sideload build

1. Download `app-release.apk` from Actions or Releases.
2. Copy it to the phone (USB, drive, chat, etc.).
3. Open the file and allow "install unknown apps" for the app doing the opening.
4. Finish the install, then launch **SpendWise AI**.

Sideloading is free. There is no store listing and no automatic update: install
a newer APK to update. Play Protect may warn because the APK was not
distributed by Google.

### How verification works

Chrome shows a TWA full-screen only when the site proves the app belongs to it.
The proof is `frontend/public/.well-known/assetlinks.json`, which lists the
`app.spendwise.twa` package and the signing certificate's SHA-256 fingerprint.

The current fingerprint belongs to the deliberately public debug keystore
`android/debug.keystore`:

```
2F:27:23:C4:6D:B2:89:55:6D:D1:C6:46:11:47:DF:D2:7E:EA:F3:57:4E:F6:0E:FD:26:8C:67:06:85:FF:48:D6
```

The keystore password and key password are both `android`, alias
`androiddebugkey`. That is acceptable **only** for free sideload builds. Never
put a real release key in the repository.

The proxy (`frontend/src/lib/supabase/proxy.ts` and `frontend/src/proxy.ts`)
keeps `/.well-known/` public so Chrome can read the file before login.

### Moving to Google Play

A new personal Play Console account costs **US$25 once** and, for accounts
created after 13 November 2023, needs a closed test with **12 testers opted in
for 14 continuous days** before production access. Organisation accounts need a
D-U-N-S number instead. Prices and rules can change; confirm in Play Console.

When publishing:

1. Generate a private release keystore. Do **not** commit it.
2. Add GitHub Actions secrets: `ANDROID_KEYSTORE_BASE64`,
   `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
3. Decode the keystore in CI, point `ANDROID_KEYSTORE_PATH` at it, and build a
   signed `.aab` for Play plus a signed `.apk` for sideloading.
4. Add the release certificate fingerprint to `assetlinks.json`. Keep the debug
   fingerprint too while old sideload builds are in use.
5. Add the Play service account if the pipeline should upload to a track.

`android/app/build.gradle` already reads the signing settings from environment
variables, so CI can switch from the public debug key to secrets without editing
the build file.

### Changing the host

The launch URL lives in `android/app/src/main/res/values/strings.xml`
(`launch_url`). When a production domain exists, change it there, update the
Tauri window URL in `desktop/src-tauri/tauri.conf.json`, and update the
`assetlinks.json` fingerprint/package if the signing key changes.

## Windows desktop (Tauri)

### Install a build

1. Download the `SpendWise AI_*_x64-setup.exe` installer from Actions or
   Releases.
2. Run it. Windows SmartScreen shows **"Windows protected your PC"** because the
   installer is unsigned: choose **More info → Run anyway**.
3. The installer is per-user and does not need admin rights.

Unsigned builds are free and fine for personal use. A code-signing certificate
costs roughly US$200–400 per year and usually needs a hardware token or HSM; add
it later through the `bundle.windows` signing settings without changing the app.

### What it is

Tauri uses the system WebView2 (already present on current Windows) instead of
bundling Chromium, so the installer is only a few megabytes. The window loads
the hosted app, which means it needs a network connection for auth, data and
server actions. It is a dedicated app window, not a local offline database.

## Cost summary

| Item | Cost |
| --- | --- |
| Android sideload APK | $0 |
| Play Store (personal) | $25 once + 12 testers / 14 days |
| Windows unsigned installer | $0 |
| Windows signed installer | ~$200–400 / year |
| GitHub Actions on this public repo | $0 |
| macOS build and notarisation | $99 / year + notarisation (not in scope) |

## Secrets and safety

- Never commit a real signing key, keystore password, service-account JSON or
  API key. The committed `android/debug.keystore` is intentionally public and is
  only for free sideload builds.
- Upload production secrets through GitHub **Settings → Secrets and variables →
  Actions**.
- The app's Supabase service-role key and `GEMINI_API_KEY` stay server-only and
  must never appear in the Android or desktop projects.
