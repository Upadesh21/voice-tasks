// Orbit for Windows — the same app as on Android, in a desktop window with tray, global hotkey,
// reminders, voice and encrypted Wi-Fi sync. The web app in ./web is shared with Android.
'use strict';
const { app, BrowserWindow, ipcMain, Tray, Menu, Notification, globalShortcut, shell, dialog, clipboard, nativeTheme, nativeImage, powerMonitor, screen, safeStorage } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), dgram = require('dgram'), crypto = require('crypto');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('com.upadesh.orbit');

const DATA_DIR = app.getPath('userData');
const DATA = path.join(DATA_DIR, 'data.json');
const QUEUE = path.join(DATA_DIR, 'voice-queue');
const LAST_WAV = path.join(DATA_DIR, 'last-voice.wav');
const PREFS = path.join(DATA_DIR, 'prefs.json');
fs.mkdirSync(QUEUE, { recursive: true });

let win = null, quick = null, tray = null, quitting = false, pageReady = false, pending = {}, quickReady = false, quickPending = {};
const ARCHIVE = path.join(DATA_DIR, 'archive');
const SECRETS = path.join(DATA_DIR, 'secrets.bin');
fs.mkdirSync(ARCHIVE, { recursive: true });
function prefs() { try { return JSON.parse(fs.readFileSync(PREFS, 'utf8')); } catch (e) { return {}; } }
function setPrefs(p) { fs.writeFileSync(PREFS, JSON.stringify(Object.assign(prefs(), p))); }
function readData() { try { return fs.readFileSync(DATA, 'utf8'); } catch (e) { return ''; } }
function dataObj() { try { return JSON.parse(readData() || '{}'); } catch (e) { return {}; } }
function writeData(json) {
  const tmp = DATA + '.tmp';
  fs.writeFileSync(tmp, json);
  fs.renameSync(tmp, DATA);
}
function send(fn, ...args) { if (win && !win.isDestroyed()) win.webContents.send('cb', fn, args); }
function sendQuick(fn, ...args) { if (quick && !quick.isDestroyed()) quick.webContents.send('cb', fn, args); }
function show() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }

// ---------- window ----------
function createWindow() {
  const p = prefs();
  win = new BrowserWindow({
    width: p.w || 1280, height: p.h || 820, minWidth: 380, minHeight: 560, show: false, title: 'Orbit',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#14132B' : '#F6F4EF',
    icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: false, nodeIntegration: false, sandbox: false, backgroundThrottling: false, spellcheck: true }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'web', 'index.html'));
  win.once('ready-to-show', () => { if (!process.argv.includes('--hidden')) win.show(); });
  win.on('close', (e) => {
    const b = win.getBounds(); setPrefs({ w: b.width, h: b.height });
    if (!quitting) {
      e.preventDefault(); win.hide();
      if (!prefs().trayTold) { setPrefs({ trayTold: true }); notify('Orbit is still running', 'Reminders and sync keep working. Press Ctrl+Shift+Space to speak a task.'); }
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.session.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' || perm === 'clipboard-read' || perm === 'notifications'));
  win.webContents.on('before-input-event', (e, input) => { if (input.key === 'F12' && input.control) win.webContents.toggleDevTools(); });
}

// ---------- quick capture bar (Ctrl+Shift+Space): a small Spotlight-style window over everything ----------
function createQuick() {
  quick = new BrowserWindow({
    width: 640, height: 560, show: false, frame: false, transparent: true, resizable: false, movable: true, skipTaskbar: true, alwaysOnTop: true,
    backgroundColor: '#00000000', hasShadow: false, title: 'Add to Orbit', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: false, nodeIntegration: false, sandbox: false, spellcheck: true }
  });
  quick.loadFile(path.join(__dirname, 'web', 'index.html'), { hash: 'quick' });
  quick.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  quick.webContents.session.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' || perm === 'clipboard-read' || perm === 'notifications'));
  quick.on('close', (e) => { if (!quitting) { e.preventDefault(); quick.hide(); } });
}
function showQuick(o) {
  if (!quick || quick.isDestroyed()) createQuick();
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  quick.setBounds({ x: Math.round(d.x + (d.width - 640) / 2), y: Math.round(d.y + d.height * 0.16), width: 640, height: 560 });
  quick.show(); quick.focus();
  if (quickReady) sendQuick('reloadData'), sendQuick('onIntent', o || { type: true }); else Object.assign(quickPending, o || { type: true });
}
// ---------- hold Right Ctrl to speak (walkie-talkie): hold, speak, let go → the task is saved ----------
// Works over any app without opening Orbit. Holding Right Ctrl types nothing, and Ctrl+key shortcuts still work:
// pressing any other key while holding cancels it.
const PTT_HOLD_MS = 450;
let ptt = { down: false, timer: null, live: false, cancelled: false }, pttSettingsAt = 0, pttOn = true;
function pttEnabled() {
  if (Date.now() - pttSettingsAt > 5000) { pttSettingsAt = Date.now(); const s = (dataObj().settings || {}); pttOn = s.pttKey !== 'off'; }
  return pttOn;
}
function pttStart() {
  if (!quick || quick.isDestroyed()) createQuick();
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  quick.setBounds({ x: Math.round(d.x + (d.width - 640) / 2), y: Math.round(d.y + d.height * 0.16), width: 640, height: 560 });
  quick.showInactive();            // don't take the keyboard away from the app you're in
  quick.setAlwaysOnTop(true, 'screen-saver');
  ptt.live = true;
  sendQuick('onPttDown');
  const o = { voice: true, ptt: true };
  if (quickReady) sendQuick('reloadData'), sendQuick('onIntent', o); else Object.assign(quickPending, o);
}
function pttSetup() {
  let hook;
  try { hook = require('uiohook-napi'); } catch (e) { console.log('Right Ctrl push-to-talk not available:', e.message); return; }
  const { uIOhook, UiohookKey } = hook;
  uio = hook;
  const RCTRL = UiohookKey.CtrlRight;
  uIOhook.on('keydown', (e) => {
    if (e.keycode === RCTRL) {
      if (ptt.down) return;                       // key repeat while held
      if (!pttEnabled()) return;
      ptt.down = true; ptt.cancelled = false;
      ptt.timer = setTimeout(() => { ptt.timer = null; if (ptt.down && !ptt.cancelled) pttStart(); }, PTT_HOLD_MS);
      return;
    }
    if (ptt.down) {                                // a shortcut like Right Ctrl + C: not for Orbit
      ptt.cancelled = true;
      if (ptt.timer) { clearTimeout(ptt.timer); ptt.timer = null; }
      if (ptt.live) { ptt.live = false; sendQuick('onPttCancel'); }
    }
  });
  uIOhook.on('keyup', (e) => {
    if (e.keycode !== RCTRL || !ptt.down) return;
    ptt.down = false;
    if (ptt.timer) { clearTimeout(ptt.timer); ptt.timer = null; }
    if (ptt.live) { ptt.live = false; sendQuick('onPttUp'); }
  });
  try { uIOhook.start(); } catch (e) { console.log('key hook failed', e.message); }
  app.on('will-quit', () => { try { uIOhook.stop(); } catch (e) { } });
}

// ---------- 2.4: tablet ↔ laptop ----------
let uio = null, updateFile = null;
const RD_DIR = () => { const d = path.join(DATA_DIR, 'reading'); fs.mkdirSync(d, { recursive: true }); return d; };
const rdPath = (name) => /^[A-Za-z0-9._-]{1,120}$/.test(name || '') ? path.join(RD_DIR(), name) : null;   // uiohook-napi, also used to type and press shortcuts sent from the tablet
const ATTACH = path.join(DATA_DIR, 'attach');
const DL = () => { const d = path.join(app.getPath('downloads'), 'Orbit'); fs.mkdirSync(d, { recursive: true }); return d; };
const MAX_SEND = 14 * 1024 * 1024;
let devPrefs = { clipOn: true, shotsToTablet: true };
let clipLast = { text: null, img: null }, clipIgnore = '', clipTimer = null;
const hashOf = (b) => crypto.createHash('sha1').update(b).digest('hex');
function safeName(n) { n = String(n || 'file').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'file'; return n.length > 120 ? n.slice(-120) : n; }
function uniquePath(dir, name) {
  let p = path.join(dir, name), i = 1;
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  while (fs.existsSync(p)) p = path.join(dir, base + ' (' + (i++) + ')' + ext);
  return p;
}
function mimeOf(name) {
  const e = path.extname(name).toLowerCase().slice(1);
  return ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv', wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'video/mp4', zip: 'application/zip',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })[e] || 'application/octet-stream';
}
function attachFile(id) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id || '')) return null;
  try { const d = path.join(ATTACH, id), l = fs.readdirSync(d); return l.length ? path.join(d, l[0]) : null; } catch (e) { return null; }
}
function attachCopy(src, name) {
  const id = 'f' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const d = path.join(ATTACH, id); fs.mkdirSync(d, { recursive: true });
  const dst = path.join(d, safeName(name || path.basename(src)));
  fs.copyFileSync(src, dst);
  return { id, name: path.basename(dst), mime: mimeOf(dst), size: fs.statSync(dst).size };
}
// Watch the clipboard: history, shared clipboard and screenshots for the tablet.
// What is already on the clipboard when Orbit starts is not counted as new.
function clipTick() {
  if (!pageReady || devPrefs.clipOn === false) return;
  try {
    if (clipboard.has && clipboard.has('ExcludeClipboardContentFromMonitorProcessing')) return;   // password managers ask not to be watched
    const formats = clipboard.availableFormats();
    if (formats.some((f) => f.indexOf('image') === 0)) {
      const img = clipboard.readImage();
      if (img && !img.isEmpty()) {
        const sz = img.getSize(), h = hashOf(img.resize({ width: 48 }).toBitmap());
        if (h === clipLast.img) return;
        const first = clipLast.img === null && clipLast.text === null;
        clipLast.img = h; clipLast.text = clipboard.readText() || '';
        if (first || h === clipIgnore) return;
        const k = Math.min(1, 1600 / Math.max(sz.width, sz.height));
        const small = k < 1 ? img.resize({ width: Math.round(sz.width * k), quality: 'good' }) : img;
        const hist = small.resize({ width: Math.min(640, small.getSize().width) }).toJPEG(78).toString('base64');
        send('onClip', JSON.stringify({ img: hist, mime: 'image/jpeg' }));
        if (devPrefs.shotsToTablet !== false) send('onShot', JSON.stringify({ b64: small.toPNG().toString('base64'), mime: 'image/png', w: sz.width, h: sz.height }));
        return;
      }
    }
    const t = clipboard.readText() || '';
    if (t === clipLast.text) return;
    const first = clipLast.text === null && clipLast.img === null;
    clipLast.text = t; if (clipLast.img === null) clipLast.img = '';
    if (first || !t.trim() || hashOf(t) === clipIgnore || t.length > 20000) return;
    send('onClip', JSON.stringify({ text: t }));
  } catch (e) { }
}
function clipStart() { if (!clipTimer) clipTimer = setInterval(clipTick, 1000); }
function setClipText(t) { t = String(t); clipIgnore = hashOf(t); clipLast.text = t; clipboard.writeText(t); }
function setClipImage(b64) {
  const img = nativeImage.createFromBuffer(Buffer.from(b64, 'base64'));
  if (img.isEmpty()) return false;
  clipLast.img = clipIgnore = hashOf(img.resize({ width: 48 }).toBitmap());
  clipboard.writeImage(img);
  return true;
}
const COMBOS = { copy: ['C', 'Ctrl'], paste: ['V', 'Ctrl'], undo: ['Z', 'Ctrl'], redo: ['Y', 'Ctrl'], selectall: ['A', 'Ctrl'], snip: ['S', 'Meta', 'Shift'], alttab: ['Tab', 'Alt'],
  enter: ['Enter'], backspace: ['Backspace', 'Ctrl'], newtab: ['T', 'Ctrl'], closetab: ['W', 'Ctrl'], save: ['S', 'Ctrl'], find: ['F', 'Ctrl'], escape: ['Escape'], tab: ['Tab'] };
function pressCombo(name) {
  if (!uio) return false;
  const c = COMBOS[name]; if (!c) return false;
  const K = uio.UiohookKey;
  try { uio.uIOhook.keyTap(K[c[0]], c.slice(1).map((m) => K[m])); return true; } catch (e) { return false; }
}
// Types by pasting (works for any language), then puts back what was on the clipboard
function typeText(text) {
  if (!uio) return false;
  const before = clipboard.readText();
  setClipText(text);
  setTimeout(() => {
    pressCombo('paste');
    setTimeout(() => { try { if (before) setClipText(before); } catch (e) { } }, 800);
  }, 60);
  return true;
}

function quickFromClipboard() {
  const img = clipboard.readImage();
  if (img && !img.isEmpty()) {
    const sz = img.getSize(), k = Math.min(1, 1280 / Math.max(sz.width, sz.height));
    const small = k < 1 ? img.resize({ width: Math.round(sz.width * k), quality: 'good' }) : img;
    return showQuick({ images: [{ mime: 'image/jpeg', b64: small.toJPEG(82).toString('base64') }] });
  }
  const t = (clipboard.readText() || '').trim();
  if (t) return showQuick({ shared: t });
  showQuick({ type: true });
}
function imagesFromFiles(files) {
  return (files || []).slice(0, 5).map((f) => {
    try {
      const img = nativeImage.createFromPath(f); if (img.isEmpty()) return null;
      const sz = img.getSize(), k = Math.min(1, 1280 / Math.max(sz.width, sz.height));
      const small = k < 1 ? img.resize({ width: Math.round(sz.width * k), quality: 'good' }) : img;
      return { mime: 'image/jpeg', b64: small.toJPEG(82).toString('base64') };
    } catch (e) { return null; }
  }).filter(Boolean);
}

// ---------- secrets (backup passphrase, Google sign-in): encrypted with Windows' own protection, never in data.json ----------
function secrets() {
  try { const b = fs.readFileSync(SECRETS); return JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString('utf8')); } catch (e) { return {}; }
}
function setSecret(k, v) {
  const o = secrets(); if (v) o[k] = v; else delete o[k];
  const txt = JSON.stringify(o);
  fs.writeFileSync(SECRETS, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(txt) : Buffer.from(txt));
}

// ---------- Google sign-in for Gmail (read-only) and Drive: your own Desktop OAuth client, PKCE, loopback ----------
let gAccess = null, gAccessUntil = 0;
async function googleToken(scopes, interactive, clientId) {
  const s = dataObj().settings || {};
  clientId = clientId || s.googleClientId;
  const secret = secrets().googleClientSecret || '';
  if (!clientId) return [false, 'Add your Google app ID first (Settings → AI & connections → Google app ID).'];
  if (gAccess && Date.now() < gAccessUntil - 60000 && !interactive) return [true, gAccess];
  const refresh = secrets().googleRefresh;
  if (refresh && !interactive) {
    const r = await request('POST', 'https://oauth2.googleapis.com/token', { 'Content-Type': 'application/x-www-form-urlencoded' },
      new URLSearchParams({ client_id: clientId, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }).toString(), 20000);
    if (r[0]) { const o = JSON.parse(r[1]); gAccess = o.access_token; gAccessUntil = Date.now() + (o.expires_in || 3600) * 1000; return [true, gAccess]; }
    if (/invalid_grant/.test(r[1])) setSecret('googleRefresh', '');
    return [false, 'Reconnect Google in Settings'];
  }
  if (!interactive) return [false, 'Reconnect Google in Settings'];
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(12).toString('hex');
  const code = await new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { res.writeHead(404); return res.end(); }
      const ok = u.searchParams.get('state') === state && u.searchParams.get('code');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html><body style="font-family:Segoe UI,sans-serif;background:#F6F4EF;color:#221F47;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>' + (ok ? 'Orbit is connected to Google.' : 'Google sign-in didn\'t finish.') + '</h2><p>You can close this tab.</p></div></body></html>');
      srv.close(); resolve(ok ? u.searchParams.get('code') + '|' + srv.redirect : null);
    });
    srv.listen(0, '127.0.0.1', () => {
      srv.redirect = 'http://127.0.0.1:' + srv.address().port;
      shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: clientId, redirect_uri: srv.redirect, response_type: 'code', scope: scopes, code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent', state }).toString());
    });
    setTimeout(() => { try { srv.close(); } catch (e) { } resolve(null); }, 170000);
  });
  if (!code) return [false, 'Google sign-in didn\'t finish'];
  const [c, redirect] = code.split('|');
  const r = await request('POST', 'https://oauth2.googleapis.com/token', { 'Content-Type': 'application/x-www-form-urlencoded' },
    new URLSearchParams({ client_id: clientId, client_secret: secret, code: c, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirect }).toString(), 20000);
  if (!r[0]) return [false, 'Google: ' + r[1].slice(0, 200)];
  const o = JSON.parse(r[1]);
  if (o.refresh_token) setSecret('googleRefresh', o.refresh_token);
  gAccess = o.access_token; gAccessUntil = Date.now() + (o.expires_in || 3600) * 1000;
  if (win) show();
  return [true, gAccess];
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'tray.png')));
  tray.setToolTip('Orbit');
  const build = () => Menu.buildFromTemplate([
    { label: 'Open Orbit', click: show },
    { label: 'Quick add   Ctrl+Shift+Space', click: () => showQuick({ type: true }) },
    { label: 'Speak a task', click: () => showQuick({ voice: true }) },
    { label: 'Screenshot to tasks   Ctrl+Shift+V', click: quickFromClipboard },
    { label: 'Search', click: () => { show(); intent({ search: true }); } },
    { type: 'separator' },
    { label: 'Start with Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked, args: ['--hidden'] }) },
    { type: 'separator' },
    { label: 'Quit Orbit', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(build());
  tray.on('click', show);
}
function intent(o) { if (pageReady) send('onIntent', o); else Object.assign(pending, o); }

// ---------- HTTP helpers (same error text as the Android app) ----------
async function request(method, url, headers, body, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs || 20000);
  try {
    const r = await fetch(url, { method, headers, body, signal: ctrl.signal });
    const text = await r.text();
    if (!r.ok) return [false, 'HTTP ' + r.status + ' ' + text.slice(0, 600)];
    return [true, text];
  } catch (e) {
    return [false, e.name === 'AbortError' ? 'No connection: timeout' : 'No connection: ' + e.message];
  } finally { clearTimeout(t); }
}
const COMPAT = { cerebras: 'https://api.cerebras.ai/v1', mistral: 'https://api.mistral.ai/v1' };
const geminiUrl = (m) => 'https://generativelanguage.googleapis.com/v1beta/models/' + String(m).trim() + ':generateContent';
async function transcribe(key, wav, prompt, lang) {
  if (!key) return [false, 'nokey'];
  let last = null;
  for (let i = 0; i < 2; i++) {
    const fd = new FormData();
    fd.append('model', 'whisper-large-v3-turbo'); fd.append('response_format', 'json'); fd.append('temperature', '0');
    if (prompt) fd.append('prompt', prompt);
    if (lang) fd.append('language', lang);
    fd.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
    last = await request('POST', 'https://api.groq.com/openai/v1/audio/transcriptions', { Authorization: 'Bearer ' + key.trim() }, fd, 60000);
    if (last[0] || /^HTTP 40[01]|^No connection/.test(last[1])) break;
    await new Promise((r) => setTimeout(r, 600));
  }
  if (!last[0]) {
    const m = last[1];
    if (/^HTTP 401/.test(m)) return [false, "Groq key isn't valid"];
    if (/^HTTP 429/.test(m)) return [false, 'Groq is busy (limit reached)'];
    if (/^No connection/.test(m)) return [false, 'offline'];
    return [false, 'Groq: ' + m.slice(0, 120)];
  }
  try { return [true, String(JSON.parse(last[1]).text || '').trim()]; } catch (e) { return [false, 'Groq sent an unexpected reply']; }
}
function audioFor(source) { return !source || source === 'last' ? LAST_WAV : path.join(QUEUE, path.basename(source)); }

// ---------- reminders ----------
let timers = [];
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function hm(s, d) { const p = String(s || d).split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
function inQuiet(s, at) {
  if (!s.quietOn) return false;
  const m = new Date(at).getHours() * 60 + new Date(at).getMinutes(), a = hm(s.quietStart, '22:00'), b = hm(s.quietEnd, '07:00');
  return a <= b ? m >= a && m < b : m >= a || m < b;
}
function notify(title, body, opts) {
  opts = opts || {};
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, silent: !!opts.silent, icon: path.join(__dirname, 'build', 'icon.png') });
  n.on('click', () => { show(); if (opts.taskId) intent({ taskId: opts.taskId }); if (opts.summary) intent({ summary: true }); });
  n.show();
}
function fmtTime(ms) { return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function schedule() {
  clearTimers();
  const d = dataObj(), s = d.settings || {}, now = Date.now(), horizon = now + 2 * 86400000;
  (d.tasks || []).forEach((t) => {
    if (!t || t.done || t.deleted || !t.due || !t.hasTime || t.remind === false) return;
    const early = t.early == null ? (s.defaultEarly == null ? 15 : s.defaultEarly) : t.early;
    let at = t.due - early * 60000;
    if (at < now) at = t.due;
    if (at < now - 1000 || at > horizon) return;
    timers.push(setTimeout(() => {
      const quiet = inQuiet(s, Date.now()) || (s.focusQuietUntil || 0) > Date.now();
      const area = [t.company, t.department].filter(Boolean).join(' › ');
      notify(t.title, fmtTime(t.due) + (area ? ' · ' + area : '') + (t.notes ? '\n' + String(t.notes).slice(0, 120) : ''), { silent: quiet, taskId: t.id });
    }, at - now));
  });
  if (s.summaryOn !== false) {
    const m = hm(s.summaryTime, '20:00'), d0 = new Date(); d0.setHours(Math.floor(m / 60), m % 60, 0, 0);
    if (d0.getTime() > now) timers.push(setTimeout(() => notify('Your day, wrapped', 'Open Orbit to see today\'s summary.', { summary: true }), d0.getTime() - now));
  }
  timers.push(setTimeout(schedule, 6 * 3600000));
}
let focusTimer = null;

// ---------- backups (Documents\Orbit, keys left out) ----------
function backupDir() { const d = path.join(app.getPath('documents'), 'Orbit'); fs.mkdirSync(d, { recursive: true }); return d; }
function stripKeys(json) {
  const o = JSON.parse(json);
  if (o.settings) { o.settings.apiKey = ''; o.settings.groqKey = ''; o.settings.cerebrasKey = ''; o.settings.mistralKey = ''; delete o.settings.syncPeers; delete o.settings.syncSecret; delete o.settings.googleSecret; delete o.settings.driveKey; }
  return JSON.stringify(o, null, 1);
}
function backupNow() {
  try { const day = new Date().toISOString().slice(0, 10); fs.writeFileSync(path.join(backupDir(), 'orbit-' + day + '.json'), stripKeys(readData() || '{}')); setPrefs({ lastBackup: new Date().toLocaleString() }); prune(); return 'ok'; }
  catch (e) { return e.message; }
}
function prune() {
  const d = backupDir();
  fs.readdirSync(d).filter((f) => /^orbit-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse().slice(14).forEach((f) => fs.unlinkSync(path.join(d, f)));
  // one copy per month, 12 kept
  const month = new Date().toISOString().slice(0, 7), mf = path.join(d, 'orbit-month-' + month + '.json');
  if (!fs.existsSync(mf)) { try { fs.writeFileSync(mf, stripKeys(readData() || '{}')); } catch (e) { } }
  fs.readdirSync(d).filter((f) => /^orbit-month-\d{4}-\d\d\.json$/.test(f)).sort().reverse().slice(12).forEach((f) => fs.unlinkSync(path.join(d, f)));
}
function maybeDailyBackup() {
  const s = (dataObj().settings || {}), day = new Date().toISOString().slice(0, 10);
  if (s.autoBackup === false || prefs().backupDay === day) return;
  if (backupNow() === 'ok') setPrefs({ backupDay: day });
}

// ---------- Wi-Fi sync (same protocol and encryption as Android) ----------
const PORT = 47321, DPORT = 47322;
let peerSecrets = {}, pairPin = null, pairUntil = 0, server = null, udp = null;
const waiting = {};
function deviceId() { let p = prefs(); if (!p.deviceId) { p.deviceId = crypto.randomBytes(8).toString('hex'); setPrefs({ deviceId: p.deviceId }); } return p.deviceId; }
function deviceName() { const s = dataObj().settings || {}; return s.deviceName || (os.hostname() + ' (Windows)'); }
function ips() { const out = []; Object.values(os.networkInterfaces()).forEach((l) => (l || []).forEach((a) => { if (a.family === 'IPv4' && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) out.push(a.address); })); return out; }
function pinKey(pin, salt) { return crypto.pbkdf2Sync(pin, salt, 120000, 32, 'sha256'); }
function seal(key, plain) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final(), c.getAuthTag()]);
  return { iv: iv.toString('base64'), ct: ct.toString('base64') };
}
function open(key, box) {
  const iv = Buffer.from(box.iv, 'base64'), all = Buffer.from(box.ct, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(all.subarray(all.length - 16));
  return Buffer.concat([d.update(all.subarray(0, all.length - 16)), d.final()]).toString('utf8');
}
function askPage(kind, peer, json) {
  return new Promise((resolve) => {
    if (!pageReady) return resolve(null);
    const rid = 's' + Date.now() + Math.random().toString(36).slice(2, 6);
    waiting[rid] = resolve;
    send('onSyncIn', rid, kind, peer, json);
    setTimeout(() => { if (waiting[rid]) { delete waiting[rid]; resolve(null); } }, 10000);
  });
}
function startSync() {
  if (server) return;
  server = http.createServer((req, res) => {
    let chunks = [], size = 0;
    req.on('data', (c) => { size += c.length; if (size > 20 * 1024 * 1024) req.destroy(); else chunks.push(c); });
    req.on('end', async () => {
      const reply = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        if (req.url.startsWith('/hello')) return reply(200, { app: 'orbit', id: deviceId(), name: deviceName(), pairing: !!pairPin && Date.now() < pairUntil });
        if (req.url.startsWith('/pair')) {
          if (!pairPin || Date.now() > pairUntil) return reply(200, { error: 'not pairing' });
          const o = JSON.parse(body), key = pinKey(pairPin, Buffer.from(o.salt, 'base64'));
          let hello; try { hello = JSON.parse(open(key, o.box)); } catch (e) { return reply(200, { error: 'wrong code' }); }
          const secret = crypto.randomBytes(32).toString('base64');
          hello.secret = secret;
          const ans = await askPage('pair', hello.id, JSON.stringify(hello));
          if (!ans) return reply(200, { error: 'refused' });
          const a = JSON.parse(ans); a.secret = secret; a.id = deviceId(); a.name = deviceName();
          pairPin = null;
          return reply(200, { box: seal(key, JSON.stringify(a)) });
        }
        if (req.url.startsWith('/sync')) {
          const o = JSON.parse(body), sec = peerSecrets[o.id];
          if (!sec) return reply(403, { error: 'not paired' });
          let plain; try { plain = open(sec, o.box); } catch (e) { return reply(403, { error: 'not paired' }); }
          const ans = await askPage('sync', o.id, plain);
          if (!ans) return reply(200, { error: 'busy' });
          return reply(200, { id: deviceId(), box: seal(sec, ans) });
        }
        reply(404, {});
      } catch (e) { reply(500, {}); }
    });
  });
  server.on('error', () => { server = null; setTimeout(startSync, 15000); });
  server.listen(PORT, '0.0.0.0');
  udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  udp.on('message', (msg, rinfo) => {
    const m = msg.toString('utf8');
    if (!m.startsWith('ORBIT?') || m.slice(6) === deviceId()) return;
    const r = Buffer.from('ORBIT!' + JSON.stringify({ app: 'orbit', id: deviceId(), name: deviceName(), port: PORT, pairing: !!pairPin && Date.now() < pairUntil }));
    udp.send(r, rinfo.port, rinfo.address);
  });
  udp.on('error', () => { try { udp.close(); } catch (e) { } udp = null; });
  udp.bind(DPORT, () => { try { udp.setBroadcast(true); } catch (e) { } });
}
function broadcasts() {
  const out = new Set(['255.255.255.255']);
  Object.values(os.networkInterfaces()).forEach((l) => (l || []).forEach((a) => {
    if (a.family !== 'IPv4' || a.internal) return;
    const ip = a.address.split('.').map(Number), mask = a.netmask.split('.').map(Number);
    out.add(ip.map((v, i) => (v & mask[i]) | (~mask[i] & 255)).join('.'));
  }));
  return [...out];
}
function discover() {
  return new Promise((resolve) => {
    const s = dgram.createSocket('udp4'), found = {}, list = [];
    s.on('message', (msg, rinfo) => {
      const m = msg.toString('utf8');
      if (!m.startsWith('ORBIT!')) return;
      try { const o = JSON.parse(m.slice(6)); if (found[o.id] || o.id === deviceId()) return; found[o.id] = 1; o.host = rinfo.address; list.push(o); } catch (e) { }
    });
    s.bind(() => {
      s.setBroadcast(true);
      const q = Buffer.from('ORBIT?' + deviceId());
      broadcasts().forEach((b) => s.send(q, DPORT, b, () => { }));
    });
    setTimeout(() => { try { s.close(); } catch (e) { } resolve(JSON.stringify(list)); }, 1500);
  });
}
// Talks to another Orbit on the Wi-Fi. Gives up on a device that isn't there after 3.5 s instead of waiting the full timeout.
function lanPost(hostPort, p, body, timeout) {
  return new Promise((resolve) => {
    const [h, port] = hostPort.split(':');
    let done = false; const end = (v) => { if (!done) { done = true; clearTimeout(all); resolve(v); } };
    const req = http.request({ host: h, port: +port || PORT, path: p, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c));
      res.on('end', () => { const t = Buffer.concat(parts).toString('utf8'); end(res.statusCode >= 200 && res.statusCode < 300 ? [true, t] : [false, 'HTTP ' + res.statusCode + ' ' + t.slice(0, 300)]); });
      res.on('error', (e) => end([false, 'No connection: ' + e.message]));
    });
    const all = setTimeout(() => { req.destroy(); end([false, 'No connection: timeout']); }, timeout || 20000);
    req.on('socket', (sock) => {
      const ct = setTimeout(() => { if (sock.connecting) { req.destroy(); end([false, 'No connection: not found on Wi-Fi']); } }, 3500);
      sock.on('connect', () => clearTimeout(ct));
    });
    req.on('error', (e) => end([false, 'No connection: ' + (e.code || e.message)]));
    req.end(body);
  });
}
async function postJson(host, p, obj, timeout) {
  const h = host.includes(':') ? host : host + ':' + PORT;
  const r = await lanPost(h, p, JSON.stringify(obj), timeout);
  if (!r[0]) throw new Error(r[1]);
  const o = JSON.parse(r[1]);
  if (o.error) throw new Error(o.error);
  return o;
}

// ---------- bridge (window.Android in the page) ----------
// ---------- Windows Firewall: let the tablet and phone reach this laptop ----------
const FW = 'Orbit Wi-Fi sync';
function firewallStatus() {
  if (process.platform !== 'win32') return 'ok';
  try {
    const out = require('child_process').execFileSync('netsh', ['advfirewall', 'firewall', 'show', 'rule', 'name=' + FW], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
    return /47321/.test(out) && /47322/.test(out) ? 'ok' : 'missing';
  } catch (e) { return 'missing'; }
}
let fwCache = null, fwAt = 0;
function firewallCache() { if (!fwCache || Date.now() - fwAt > 60000) { fwCache = firewallStatus(); fwAt = Date.now(); } return fwCache; }
function firewallFix() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve([true, 'ok']);
    const exe = process.execPath;
    const bat = path.join(app.getPath('temp'), 'orbit-firewall.cmd');
    fs.writeFileSync(bat, [
      '@echo off',
      `netsh advfirewall firewall delete rule name="${FW}" >nul 2>&1`,
      `netsh advfirewall firewall add rule name="${FW}" dir=in action=allow protocol=TCP localport=47321 profile=any program="${exe}"`,
      `netsh advfirewall firewall add rule name="${FW}" dir=in action=allow protocol=UDP localport=47322 profile=any program="${exe}"`
    ].join('\r\n'));
    // Windows asks once (the "allow changes" prompt). Only Orbit's two ports are opened, and only for Orbit itself; every message is still encrypted and needs pairing.
    const ps = `Start-Process -FilePath cmd.exe -ArgumentList '/c','"${bat.replace(/'/g, "''")}"' -Verb RunAs -Wait -WindowStyle Hidden`;
    require('child_process').execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 120000 }, () => {
      try { fs.unlinkSync(bat); } catch (e) { }
      const st = firewallStatus(); resolve([st === 'ok', st]);
    });
  });
}

const sync = {
  load: () => readData(),
  save: (json) => { writeData(json); schedule(); maybeDailyBackup(); return true; },
  ready: () => { pageReady = true; const p = JSON.stringify(pending); pending = {}; return p; },
  readyQuick: () => { quickReady = true; const p = JSON.stringify(quickPending); quickPending = {}; return p; },
  platform: () => 'windows',
  finishQuick: () => { if (quick && !quick.isDestroyed()) quick.hide(); send('reload'); return true; },
  openMain: () => { if (quick && !quick.isDestroyed()) quick.hide(); show(); return true; },
  archiveAppend: (year, json) => {
    try {
      if (!/^\d{4}$/.test(year)) return 'bad year';
      const f = path.join(ARCHIVE, year + '.json');
      const cur = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [], ids = new Set(cur.map((t) => t.id));
      JSON.parse(json).forEach((t) => { if (!ids.has(t.id)) { ids.add(t.id); cur.push(t); } });
      fs.writeFileSync(f + '.tmp', JSON.stringify(cur)); fs.renameSync(f + '.tmp', f);
      return 'ok';
    } catch (e) { return 'error: ' + e.message; }
  },
  archiveYears: () => JSON.stringify(fs.readdirSync(ARCHIVE).filter((f) => /^\d{4}\.json$/.test(f)).map((f) => +f.slice(0, 4)).sort()),
  archiveRead: (year) => { try { return fs.readFileSync(path.join(ARCHIVE, String(year).replace(/\D/g, '') + '.json'), 'utf8'); } catch (e) { return '[]'; } },
  secretGet: (k) => secrets()[k] || '',
  secretSet: (k, v) => { setSecret(k, v); return true; },
  systemDark: () => nativeTheme.shouldUseDarkColors,
  canNotify: () => Notification.isSupported(), exactAlarmsAllowed: () => true,
  testReminder: () => { setTimeout(() => notify('Test reminder', 'This is how Orbit reminders look on Windows.'), 10000); return 'ok'; },
  getClipboard: () => clipboard.readText() || '',
  // 2.4: files, clipboard and typing
  fileStatus: (ids) => { const o = {}; try { JSON.parse(ids).forEach((id) => { o[id] = !!attachFile(id); }); } catch (e) { } return JSON.stringify(o); },
  fileRead: (id) => { const f = attachFile(id); try { return f && fs.statSync(f).size <= MAX_SEND ? fs.readFileSync(f).toString('base64') : ''; } catch (e) { return ''; } },
  fileWrite: (id, name, mime, b64) => { if (!/^[A-Za-z0-9_-]{1,64}$/.test(id || '')) return false; try { const d = path.join(ATTACH, id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, safeName(name)), Buffer.from(b64, 'base64')); return true; } catch (e) { return false; } },
  fileDelete: (id) => { const f = attachFile(id); if (f) { try { fs.unlinkSync(f); fs.rmdirSync(path.dirname(f)); } catch (e) { } } return true; },
  fileOpen: (id) => { const f = attachFile(id); if (f) shell.openPath(f); return !!f; },
  attachLastRecording: () => { try { if (!fs.existsSync(LAST_WAV) || fs.statSync(LAST_WAV).size < 2000) return ''; const d = new Date(); return JSON.stringify([attachCopy(LAST_WAV, 'Voice memo ' + d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).replace(/[,:]/g, '.') + '.wav')]); } catch (e) { return ''; } },
  fileSaveIncoming: (name, mime, b64) => { try { const p = uniquePath(DL(), safeName(name)); fs.writeFileSync(p, Buffer.from(b64, 'base64')); return p; } catch (e) { return ''; } },
  fileOpenPath: (p) => { if (p && fs.existsSync(p)) { shell.openPath(p); return true; } return false; },
  clipSetText: (t) => { setClipText(t); return true; },
  clipSetImage: (b64) => setClipImage(b64),
  typeText: (t) => typeText(t),
  keyCombo: (c) => pressCombo(c),
  notifyLocal: (title, text) => { if (win && win.isFocused()) return true; notify(title, text); return true; },
  setDevicePrefs: (j) => { try { devPrefs = Object.assign(devPrefs, JSON.parse(j)); } catch (e) { } return true; },
  pushPull: () => '[]',
  rdPut: (name, text) => { const p = rdPath(name); if (!p) return false; try { fs.writeFileSync(p + '.tmp', text); fs.renameSync(p + '.tmp', p); return true; } catch (e) { return false; } },
  rdGet: (name) => { const p = rdPath(name); try { return p && fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; } catch (e) { return null; } },
  rdGetB64: (name) => { const p = rdPath(name); try { return p && fs.existsSync(p) ? fs.readFileSync(p).toString('base64') : ''; } catch (e) { return ''; } },
  rdDel: (name) => { const p = rdPath(name); try { if (p) fs.unlinkSync(p); } catch (e) { } return true; },
  rdList: () => { try { return JSON.stringify(fs.readdirSync(RD_DIR()).map((n) => ({ name: n, size: fs.statSync(path.join(RD_DIR(), n)).size }))); } catch (e) { return '[]'; } },
  lastBackup: () => prefs().lastBackup || '',
  backupNow: () => backupNow(),
  version: () => app.getVersion() + ' (Windows)',
  appVersion: () => app.getVersion(),
  isPortable: () => !!process.env.PORTABLE_EXECUTABLE_FILE,
  // Quit, swap in the new version, start again. Installed: silent setup. Portable: replace the .exe.
  updateInstall: () => {
    if (!updateFile || !fs.existsSync(updateFile)) return false;
    const { spawn } = require('child_process');
    const q = (p) => '"' + p + '"';
    let cmd;
    const portable = process.env.PORTABLE_EXECUTABLE_FILE;
    if (portable) cmd = 'timeout /t 2 /nobreak >nul & taskkill /f /t /im ' + q(path.basename(portable)) + ' >nul 2>&1 & timeout /t 1 /nobreak >nul & copy /y ' + q(updateFile) + ' ' + q(portable) + ' >nul & start "" ' + q(portable);
    else cmd = 'timeout /t 2 /nobreak >nul & taskkill /f /t /im ' + q(path.basename(process.execPath)) + ' >nul 2>&1 & timeout /t 1 /nobreak >nul & start "" /wait ' + q(updateFile) + ' /S & start "" ' + q(process.execPath);
    try {
      spawn('cmd.exe', ['/d', '/s', '/c', cmd], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref();
    } catch (e) { return false; }
    setTimeout(() => { quitting = true; app.quit(); }, 300);
    return true;
  },
  queueSave: () => { if (!fs.existsSync(LAST_WAV)) return ''; const id = 'v' + Date.now() + '.wav'; fs.copyFileSync(LAST_WAV, path.join(QUEUE, id)); return id; },
  queueList: () => JSON.stringify(fs.readdirSync(QUEUE).filter((f) => f.endsWith('.wav')).sort()),
  queueDelete: (id) => { try { fs.unlinkSync(path.join(QUEUE, path.basename(id))); } catch (e) { } return true; },
  syncInfo: () => JSON.stringify({ id: deviceId(), name: deviceName(), port: PORT, ips: ips(), running: !!server && server.listening, firewall: firewallCache() }),
  syncSetPeers: (json) => { peerSecrets = {}; try { JSON.parse(json).forEach((p) => { if (p.secret) peerSecrets[p.id] = Buffer.from(p.secret, 'base64'); }); } catch (e) { } return true; },
  syncPairBegin: (pin) => { startSync(); pairPin = pin; pairUntil = Date.now() + 5 * 60000; return true; },
  syncPairEnd: () => { pairPin = null; return true; },
  syncReply: (rid, json) => { const f = waiting[rid]; delete waiting[rid]; if (f) f(json || null); return true; }
};
ipcMain.on('sync', (e, name, args) => {
  if (name === 'ready' && quick && e.sender === quick.webContents) name = 'readyQuick';
  try { const f = sync[name]; e.returnValue = f ? f.apply(null, args || []) : null; } catch (err) { e.returnValue = null; }
  // Keep both windows on the same data: the quick popup must not keep an old copy (old keys, old tasks)
  if (name === 'save') {
    if (quick && e.sender === quick.webContents) send('reload');
    else if (quick && !quick.isDestroyed()) sendQuick('reloadData');
  }
});
const asyncCalls = {
  gemini: async (key, model, body, timeout) => request('POST', geminiUrl(model), { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body, timeout || 20000),
  groq: async (key, body, timeout) => request('POST', 'https://api.groq.com/openai/v1/chat/completions', { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body, timeout || 20000),
  listModels: async (key) => request('GET', 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': key }, null, 15000),
  groqModels: async (key) => request('GET', 'https://api.groq.com/openai/v1/models', { Authorization: 'Bearer ' + key }, null, 15000),
  chat: async (provider, key, body, timeout) => { const b = COMPAT[provider]; return b ? request('POST', b + '/chat/completions', { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body, timeout || 20000) : [false, 'Unknown AI service']; },
  chatModels: async (provider, key) => { const b = COMPAT[provider]; return b ? request('GET', b + '/models', { Authorization: 'Bearer ' + key }, null, 15000) : [false, 'Unknown AI service']; },
  googleConnect: async (scopes, interactive, clientId) => {
    const t = await googleToken(scopes, interactive, clientId);
    if (!t[0]) return t;
    const p = await request('GET', 'https://gmail.googleapis.com/gmail/v1/users/me/profile', { Authorization: 'Bearer ' + t[1] }, null, 15000);
    let email = ''; try { email = JSON.parse(p[1]).emailAddress || ''; } catch (e) { }
    return [true, JSON.stringify({ token: t[1], email })];
  },
  googleApi: async (method, url, token, body, ctype) => {
    let u; try { u = new URL(url); } catch (e) { return [true, JSON.stringify({ status: 0, body: 'bad url' })]; }
    if (u.protocol !== 'https:' || !u.hostname.endsWith('.googleapis.com')) return [true, JSON.stringify({ status: 0, body: 'blocked' })];
    try {
      const r = await fetch(url, { method, headers: Object.assign({ Authorization: 'Bearer ' + token }, body && method !== 'GET' && method !== 'DELETE' ? { 'Content-Type': ctype || 'application/json' } : {}), body: body && method !== 'GET' && method !== 'DELETE' ? body : undefined });
      return [true, JSON.stringify({ status: r.status, body: await r.text() })];
    } catch (e) { return [true, JSON.stringify({ status: 0, body: 'No connection: ' + e.message })]; }
  },
  pickImages: async () => {
    const r = await dialog.showOpenDialog(quick && quick.isVisible() ? quick : win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }] });
    return [true, JSON.stringify(r.canceled ? [] : imagesFromFiles(r.filePaths))];
  },
  rdDownload: async (url, name) => {
    const DL = /^https:\/\/((www\.)?gutenberg\.org|gutenberg\.pglaf\.org|aleph\.gutenberg\.org|library\.oapen\.org)(\/.*)?$/;
    const p = rdPath(name); if (!p || !DL.test(url || '')) return [false, 'blocked'];
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 Orbit/2.6' } });
      if (!r.ok || !DL.test(r.url || url)) return [false, 'HTTP ' + r.status];
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 80 * 1024 * 1024) return [false, 'too big'];
      fs.writeFileSync(p + '.part', buf); fs.renameSync(p + '.part', p);
      return [true, JSON.stringify({ size: buf.length, type: r.headers.get('content-type') || '' })];
    } catch (e) { return [false, 'No connection: ' + (e && e.message)]; }
  },
  fetchUrl: async (url, headersJson) => {
    const ALLOW = /^https:\/\/(api-fxpractice\.oanda\.com|api-fxtrade\.oanda\.com|query[12]\.finance\.yahoo\.com|production\.dataviz\.cnn\.io|nfs\.faireconomy\.media|news\.google\.com|(www\.)?sciencedaily\.com|api\.quantamagazine\.org|(www\.)?quantamagazine\.org|(www\.)?kathmandupost\.com|earthquake\.usgs\.gov|(www\.)?nrb\.org\.np|api\.wikimedia\.org|(www\.)?gutenberg\.org|gutenberg\.pglaf\.org|aleph\.gutenberg\.org|date\.nager\.at|gutendex\.com|library\.oapen\.org|api\.dictionaryapi\.dev|en\.wikipedia\.org|([a-z-]+\.)?open-meteo\.com)(\/.*)?$/;
    if (!ALLOW.test(url || '')) return [false, 'blocked'];
    try {
      let h = {}; try { h = JSON.parse(headersJson || '{}'); } catch (e) { }
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), /gutendex\.com|library\.oapen\.org|gutenberg\.org\/ebooks\/search/.test(url) ? 45000 : 20000);
      const r = await fetch(url, { headers: Object.assign({ 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', Accept: '*/*' }, h), signal: ctl.signal });
      clearTimeout(tm);
      if (!ALLOW.test(r.url || url)) return [false, 'blocked'];
      const buf = Buffer.from(await r.arrayBuffer());
      const body = buf.subarray(0, 4 * 1024 * 1024).toString('utf8');
      return r.ok ? [true, body] : [false, 'HTTP ' + r.status + ' ' + body.slice(0, 200)];
    } catch (e) { return [false, 'No connection: ' + (e && e.message)]; }
  },
  httpGet: async (url) => /^https:\/\/([a-z-]+\.)?open-meteo\.com\//.test(url) ? request('GET', url, {}, null, 15000) : [false, 'blocked'],
  transcribe: async (source, key, hint, lang) => { const f = audioFor(source); if (!fs.existsSync(f)) return [false, 'No recording found']; return transcribe(key, fs.readFileSync(f), hint, lang); },
  geminiAudio: async (source, key, model, prompt, cfg) => {
    const f = audioFor(source);
    if (!fs.existsSync(f)) return [false, 'No recording found'];
    let gc; try { gc = cfg ? JSON.parse(cfg) : null; } catch (e) { gc = null; }
    const body = { contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: 'audio/wav', data: fs.readFileSync(f).toString('base64') } }] }], generationConfig: gc || { temperature: 0.2, responseMimeType: 'application/json' } };
    return request('POST', geminiUrl(model), { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, JSON.stringify(body), 60000);
  },
  syncDiscover: async () => [true, await discover()],
  firewallFix: async () => { const r = await firewallFix(); fwCache = null; return r; },
  syncPair: async (host, pin, hello) => {
    try {
      const salt = crypto.randomBytes(16), key = pinKey(pin, salt);
      const o = await postJson(host, '/pair', { salt: salt.toString('base64'), box: seal(key, hello) }, 20000);
      return [true, open(key, o.box)];
    } catch (e) { return [false, e.message]; }
  },
  // In-app update: download the new installer from the GitHub release
  updateDownload: async (url) => {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Orbit' } });   // follows GitHub's redirect
      if (!r.ok) return [false, 'HTTP ' + r.status];
      const total = Number(r.headers.get('content-length')) || 0, parts = [];
      let got = 0, last = -1;
      const rd = r.body.getReader();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(Buffer.from(value)); got += value.length;
        const pct = total ? Math.floor(got * 100 / total) : -1;
        if (pct !== last && pct % 5 === 0) { last = pct; send('onUpdateProgress', pct); }
      }
      if (total && got !== total) return [false, 'download cut off'];
      const dir = path.join(app.getPath('temp'), 'orbit-update'); fs.mkdirSync(dir, { recursive: true });
      updateFile = path.join(dir, path.basename(new URL(url).pathname) || 'Orbit-update.exe');
      fs.writeFileSync(updateFile, Buffer.concat(parts));
      return [true, String(got)];
    } catch (e) { return [false, String(e && e.message)]; }
  },
  syncRequest: async (host, secret, json) => {
    try {
      const key = Buffer.from(secret, 'base64');
      const o = await postJson(host, '/sync', { id: deviceId(), box: seal(key, json) }, 20000);
      return [true, open(key, o.box)];
    } catch (e) { return [false, e.message]; }
  }
};
ipcMain.on('call', async (e, name, rid, args) => {
  let r;
  try { r = asyncCalls[name] ? await asyncCalls[name].apply(null, args || []) : [false, 'unknown']; } catch (err) { r = [false, String(err && err.message)]; }
  if (!e.sender.isDestroyed()) e.sender.send('cb', 'onAI', [rid, !!r[0], r[1] == null ? '' : String(r[1])]);
});
ipcMain.on('saveWav', (e, buf) => { try { fs.writeFileSync(LAST_WAV, Buffer.from(buf)); } catch (err) { } });
ipcMain.handle('transcribeWav', async (e, buf, key, hint, lang) => transcribe(key, Buffer.from(buf), hint, lang));
ipcMain.handle('transcribeLast', async (e, key, hint, lang) => transcribe(key, fs.readFileSync(LAST_WAV), hint, lang));
ipcMain.on('fire', (e, name, args) => {
  const a = args || [];
  if (name === 'openUrl') { if (/^https?:\/\//.test(a[0])) shell.openExternal(a[0]); }
  else if (name === 'googleDisconnect') { const t = a[0] || gAccess; gAccess = null; const rf = secrets().googleRefresh; setSecret('googleRefresh', ''); if (t || rf) request('POST', 'https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(rf || t), {}, null, 10000); }
  else if (name === 'focusStart') { clearTimeout(focusTimer); const end = a[0]; tray && tray.setToolTip('Orbit · ' + (a[2] === 'break' ? 'break' : 'focus') + ' until ' + fmtTime(end)); focusTimer = setTimeout(() => { tray && tray.setToolTip('Orbit'); notify(a[2] === 'break' ? "Break's over" : 'Focus round done', a[2] === 'break' ? 'Ready for the next round?' : 'Nice focus' + (a[1] ? ' on ' + a[1] : '') + '.'); }, Math.max(0, end - Date.now())); }
  else if (name === 'focusStop') { clearTimeout(focusTimer); tray && tray.setToolTip('Orbit'); }
  else if (name === 'exportFile') {
    dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), a[0]) }).then((r) => {
      if (r.canceled || !r.filePath) return send('onExported', false);
      try { fs.writeFileSync(r.filePath, a[2]); send('onExported', true); } catch (err) { send('onExported', false); }
    });
  } else if (name === 'importData') {
    dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Orbit backup or text', extensions: ['json', 'md', 'txt'] }] }).then((r) => {
      if (r.canceled || !r.filePaths[0]) return;
      try { send('onImport', fs.readFileSync(r.filePaths[0], 'utf8')); } catch (err) { }
    });
  } else if (name === 'openAppSettings') shell.openExternal('ms-settings:notifications');
  else if (name === 'attachFiles') {
    const [taskId, kind] = a;
    dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: kind === 'image' ? [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }] : [] }).then((r) => {
      if (r.canceled || !r.filePaths.length) return;
      const out = []; r.filePaths.forEach((p) => { try { out.push(attachCopy(p)); } catch (e) { } });
      send('onFileAttached', taskId, JSON.stringify(out));
    });
  } else if (name === 'pickSendFile') {
    dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'] }).then((r) => {
      if (r.canceled || !r.filePaths.length) return;
      const out = r.filePaths.map((p) => { try { const st = fs.statSync(p); if (st.size > MAX_SEND) return { name: path.basename(p), tooBig: true }; return { name: path.basename(p), mime: mimeOf(p), b64: fs.readFileSync(p).toString('base64') }; } catch (e) { return null; } }).filter(Boolean);
      send('onSendPicked', JSON.stringify(out));
    });
  }
});

// ---------- start ----------
app.on('second-instance', () => show());
app.whenReady().then(() => {
  createWindow();
  createTray();
  startSync();
  schedule();
  maybeDailyBackup();
  if (!prefs().loginSet) { app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] }); setPrefs({ loginSet: true }); }
  createQuick();
  globalShortcut.register('Control+Shift+Space', () => { if (quick && quick.isVisible() && quick.isFocused()) quick.hide(); else showQuick({ type: true }); });
  globalShortcut.register('Control+Shift+V', quickFromClipboard);
  pttSetup();
  clipStart();
  globalShortcut.register('Control+Shift+O', () => { if (win.isVisible() && win.isFocused()) win.hide(); else show(); });
  nativeTheme.on('updated', () => send('onSystemTheme'));
  powerMonitor.on('resume', () => { schedule(); send('onResume'); });
  let lastResume = 0; const resume = () => { if (Date.now() - lastResume > 20000) { lastResume = Date.now(); send('onResume'); } };
  win.on('show', resume); win.on('focus', resume); win.on('restore', resume);
});
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); try { server && server.close(); udp && udp.close(); } catch (e) { } });
app.on('window-all-closed', (e) => e.preventDefault());
