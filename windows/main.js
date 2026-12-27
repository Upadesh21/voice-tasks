// Orbit for Windows — the same app as on Android, in a desktop window with tray, global hotkey,
// reminders, voice and encrypted Wi-Fi sync. The web app in ./web is shared with Android.
'use strict';
const { app, BrowserWindow, ipcMain, Tray, Menu, Notification, globalShortcut, shell, dialog, clipboard, nativeTheme, nativeImage, powerMonitor } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), dgram = require('dgram'), crypto = require('crypto');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('com.upadesh.orbit');

const DATA_DIR = app.getPath('userData');
const DATA = path.join(DATA_DIR, 'data.json');
const QUEUE = path.join(DATA_DIR, 'voice-queue');
const LAST_WAV = path.join(DATA_DIR, 'last-voice.wav');
const PREFS = path.join(DATA_DIR, 'prefs.json');
fs.mkdirSync(QUEUE, { recursive: true });

let win = null, tray = null, quitting = false, pageReady = false, pending = {};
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

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'tray.png')));
  tray.setToolTip('Orbit');
  const build = () => Menu.buildFromTemplate([
    { label: 'Open Orbit', click: show },
    { label: 'Speak a task   Ctrl+Shift+Space', click: () => { show(); intent({ voice: true }); } },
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
function prune() { const d = backupDir(); fs.readdirSync(d).filter((f) => /^orbit-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse().slice(14).forEach((f) => fs.unlinkSync(path.join(d, f))); }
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
  server.on('error', () => { server = null; });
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
async function postJson(host, p, obj, timeout) {
  const h = host.includes(':') ? host : host + ':' + PORT;
  const r = await request('POST', 'http://' + h + p, { 'Content-Type': 'application/json' }, JSON.stringify(obj), timeout);
  if (!r[0]) throw new Error(r[1]);
  const o = JSON.parse(r[1]);
  if (o.error) throw new Error(o.error);
  return o;
}

// ---------- bridge (window.Android in the page) ----------
const sync = {
  load: () => readData(),
  save: (json) => { writeData(json); schedule(); maybeDailyBackup(); return true; },
  ready: () => { pageReady = true; const p = JSON.stringify(pending); pending = {}; return p; },
  systemDark: () => nativeTheme.shouldUseDarkColors,
  canNotify: () => Notification.isSupported(), exactAlarmsAllowed: () => true,
  testReminder: () => { setTimeout(() => notify('Test reminder', 'This is how Orbit reminders look on Windows.'), 10000); return 'ok'; },
  getClipboard: () => clipboard.readText() || '',
  lastBackup: () => prefs().lastBackup || '',
  backupNow: () => backupNow(),
  version: () => app.getVersion() + ' (Windows)',
  queueSave: () => { if (!fs.existsSync(LAST_WAV)) return ''; const id = 'v' + Date.now() + '.wav'; fs.copyFileSync(LAST_WAV, path.join(QUEUE, id)); return id; },
  queueList: () => JSON.stringify(fs.readdirSync(QUEUE).filter((f) => f.endsWith('.wav')).sort()),
  queueDelete: (id) => { try { fs.unlinkSync(path.join(QUEUE, path.basename(id))); } catch (e) { } return true; },
  syncInfo: () => JSON.stringify({ id: deviceId(), name: deviceName(), port: PORT, ips: ips(), running: !!server }),
  syncSetPeers: (json) => { peerSecrets = {}; try { JSON.parse(json).forEach((p) => { if (p.secret) peerSecrets[p.id] = Buffer.from(p.secret, 'base64'); }); } catch (e) { } return true; },
  syncPairBegin: (pin) => { startSync(); pairPin = pin; pairUntil = Date.now() + 5 * 60000; return true; },
  syncPairEnd: () => { pairPin = null; return true; },
  syncReply: (rid, json) => { const f = waiting[rid]; delete waiting[rid]; if (f) f(json || null); return true; }
};
ipcMain.on('sync', (e, name, args) => {
  try { const f = sync[name]; e.returnValue = f ? f.apply(null, args || []) : null; } catch (err) { e.returnValue = null; }
});
const asyncCalls = {
  gemini: async (key, model, body, timeout) => request('POST', geminiUrl(model), { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body, timeout || 20000),
  groq: async (key, body, timeout) => request('POST', 'https://api.groq.com/openai/v1/chat/completions', { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body, timeout || 20000),
  listModels: async (key) => request('GET', 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': key }, null, 15000),
  groqModels: async (key) => request('GET', 'https://api.groq.com/openai/v1/models', { Authorization: 'Bearer ' + key }, null, 15000),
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
  syncPair: async (host, pin, hello) => {
    try {
      const salt = crypto.randomBytes(16), key = pinKey(pin, salt);
      const o = await postJson(host, '/pair', { salt: salt.toString('base64'), box: seal(key, hello) }, 20000);
      return [true, open(key, o.box)];
    } catch (e) { return [false, e.message]; }
  },
  syncRequest: async (host, secret, json) => {
    try {
      const key = Buffer.from(secret, 'base64');
      const o = await postJson(host, '/sync', { id: deviceId(), box: seal(key, json) }, 25000);
      return [true, open(key, o.box)];
    } catch (e) { return [false, e.message]; }
  }
};
ipcMain.on('call', async (e, name, rid, args) => {
  let r;
  try { r = asyncCalls[name] ? await asyncCalls[name].apply(null, args || []) : [false, 'unknown']; } catch (err) { r = [false, String(err && err.message)]; }
  send('onAI', rid, !!r[0], r[1] == null ? '' : String(r[1]));
});
ipcMain.on('saveWav', (e, buf) => { try { fs.writeFileSync(LAST_WAV, Buffer.from(buf)); } catch (err) { } });
ipcMain.handle('transcribeWav', async (e, buf, key, hint, lang) => transcribe(key, Buffer.from(buf), hint, lang));
ipcMain.handle('transcribeLast', async (e, key, hint, lang) => transcribe(key, fs.readFileSync(LAST_WAV), hint, lang));
ipcMain.on('fire', (e, name, args) => {
  const a = args || [];
  if (name === 'openUrl') shell.openExternal(a[0]);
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
  globalShortcut.register('Control+Shift+Space', () => { show(); intent({ voice: true }); });
  globalShortcut.register('Control+Shift+O', () => { if (win.isVisible() && win.isFocused()) win.hide(); else show(); });
  nativeTheme.on('updated', () => send('onSystemTheme'));
  powerMonitor.on('resume', () => { schedule(); send('onResume'); });
  win.on('show', () => send('onResume'));
});
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); try { server && server.close(); udp && udp.close(); } catch (e) { } });
app.on('window-all-closed', (e) => e.preventDefault());
