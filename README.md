# Voice Tasks

A personal Android to-do app. Speak, type or share a WhatsApp chat, and it turns that into tasks:
it works out the date, sorts each task into a company (OrderQ, ScreenQ, eSrijana, Personal) and a
department, and reminds you on time. Everything is stored on the device; there is no server.

## Install
Open **Releases** (right side of the repo page) → newest version → tap the `.apk` file → Install.
A newer version installs over the old one and keeps your tasks.

## How it works
- `app/src/main/assets/` — the app screens and the offline task parser (HTML/JS).
- `app/src/main/java/...` — Android parts: voice input, reminders, share-from-WhatsApp, home-screen widget, optional Gemini calls.
- `.github/workflows/build.yml` — GitHub builds the APK on every push and publishes it as a release.

Optional: add a Gemini API key in Settings for smarter sorting. The key is stored only on your device.
