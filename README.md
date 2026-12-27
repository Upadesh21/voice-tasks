# Orbit

A personal task app for Android (and soon Windows). Speak, type or share a message, and Orbit turns it
into tasks: it works out the date and time, sorts each task into an area (OrderQ, ScreenQ, eSrijana,
Personal) and a subcategory, and reminds you on time. Everything is stored on your devices; there is no server.

## Install
Open **Releases** (right side of the repo page) → newest version → tap the `.apk` file → Install.
A newer version installs over the old one (including Voice Tasks 1.x) and keeps your tasks.

## How it works
- `app/src/main/assets/` — the app (HTML/CSS/JS): `parser.js` (offline dates and categories), `core.js` (data and AI),
  `views.js` (screens), `ui.js` (interactions). The same files will power the Windows app.
- `app/src/main/java/...` — Android parts: the recorder that streams speech to Groq Whisper, reminders with
  Done / +1 hour / Tomorrow buttons, the evening summary, share-to-Orbit, backups.
- `.github/workflows/build.yml` — GitHub builds the APK on every push to `main` and publishes it as a release.

## AI (both free)
- **Groq** (Whisper Large v3 Turbo) turns speech into text in about a second.
- **Gemini** (Flash-Lite first) sorts, dates and tidies tasks and writes the evening summary. Groq's GPT-OSS models take over if Gemini is busy.
- Keys are entered on the device only and are left out of backups and exports.

## Windows app (Orbit 2.1)
Same app as Android, in `windows/` (Electron). Built by GitHub Actions on every push to `main` and attached to the release as
`Orbit-Setup-2.1.N.exe` (installer) and `Orbit-Portable-2.1.N.exe`.
- Ctrl+Shift+Space: speak a task from anywhere · Ctrl+Shift+O: show/hide Orbit
- Lives in the tray; reminders, evening summary and sync keep working when the window is closed
- Starts with Windows (turn off from the tray menu)

## Wi-Fi sync
Settings → Devices → Pair. One device shows a 6-digit code, the other enters it. Every message is AES-256-GCM
encrypted with a secret exchanged during pairing (the code itself is stretched with PBKDF2). Only your devices on the
same Wi-Fi talk to each other; nothing goes through a server. The laptop app is a good hub because it runs in the tray.

## Orbit 2.2: connecting Gmail and Drive (one-time setup)

Orbit only reads email (it never sends or deletes). Because Orbit is your own app, Google needs your own OAuth client:

1. Go to console.cloud.google.com → create a project (e.g. "Orbit").
2. APIs & Services → Library: enable **Gmail API** and **Google Drive API**.
3. OAuth consent screen: External, add your Gmail address as a **Test user**.
4. Credentials → Create OAuth client:
   - **Android**: package `com.upadesh.voicetasks`, SHA-1 `25:9C:F4:A8:F9:B1:0B:40:2C:13:EF:6C:34:EC:B5:D2:84:72:99:A8`.
   - **Desktop app** (for Windows): copy its Client ID and secret into Orbit → Settings → AI & connections → Google app ID.
5. In Orbit: Settings → AI & connections → Google → Connect. Then add the Gmail label **Orbit** to any email you want turned into tasks.

While the consent screen is in "Testing", Google may ask you to reconnect on Windows about once a week.
