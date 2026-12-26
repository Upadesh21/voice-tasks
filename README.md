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
