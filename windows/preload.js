// Gives the shared web app the same window.Android bridge it has on Android, backed by Electron.
'use strict';
const { ipcRenderer } = require('electron');

function sync(name, ...args) { return ipcRenderer.sendSync('sync', name, args); }
function call(name) { return function (rid, ...args) { ipcRenderer.send('call', name, rid, args); }; }
function fire(name) { return function (...args) { ipcRenderer.send('fire', name, args); }; }
function app(fn, ...args) { try { if (window.App && typeof window.App[fn] === 'function') window.App[fn].apply(window.App, args); } catch (e) { console.error(e); } }
ipcRenderer.on('cb', (e, fn, args) => app(fn, ...(args || [])));

// ---------- voice: 16 kHz mono WAV, cut into pieces at pauses and transcribed while you talk ----------
const RATE = 16000;
let V = null;
function wavFrom(int16) {
  const b = new ArrayBuffer(44 + int16.length * 2), v = new DataView(b);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + int16.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, int16.length * 2, true);
  new Int16Array(b, 44).set(int16);
  return new Uint8Array(b);
}
function join(chunks) { let n = 0; chunks.forEach((c) => { n += c.length; }); const out = new Int16Array(n); let o = 0; chunks.forEach((c) => { out.set(c, o); o += c.length; }); return out; }
async function voiceStart(key, hint, lang) {
  if (V) return;
  V = { key, hint: hint || '', lang: lang || '', all: [], piece: [], pieceLen: 0, silent: 0, texts: [], jobs: [], started: Date.now(), lastLevel: 0, stopping: false };
  try {
    V.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, autoGainControl: true, echoCancellation: true } });
  } catch (e) { V = null; app('onVoiceDone', false, '', "Couldn't use the microphone. Allow it in Windows Settings → Privacy → Microphone."); return; }
  const ctx = new AudioContext({ sampleRate: RATE });
  const src = ctx.createMediaStreamSource(V.stream), proc = ctx.createScriptProcessor(4096, 1, 1);
  V.ctx = ctx; V.proc = proc; V.src = src;
  proc.onaudioprocess = (ev) => {
    if (!V || V.stopping) return;
    const f = ev.inputBuffer.getChannelData(0), s = new Int16Array(f.length);
    let sum = 0;
    for (let i = 0; i < f.length; i++) { const x = Math.max(-1, Math.min(1, f[i])); s[i] = x * 32767; sum += x * x; }
    const rms = Math.sqrt(sum / f.length);
    V.all.push(s); V.piece.push(s); V.pieceLen += s.length;
    const now = Date.now();
    if (now - V.lastLevel > 60) { V.lastLevel = now; app('onVoiceLevel', Math.min(1, rms * 6)); }
    V.silent = rms < 0.012 ? V.silent + s.length : 0;
    const secs = V.pieceLen / RATE;
    if ((secs >= 4 && V.silent >= RATE * 0.45) || secs >= 24) cutPiece();
    if ((now - V.started) / 1000 > 360) voiceStop();
  };
  src.connect(proc); proc.connect(ctx.destination);
  app('onVoiceStarted');
}
function cutPiece() {
  if (!V || !V.pieceLen) return;
  const pcm = join(V.piece); V.piece = []; V.pieceLen = 0;
  let peak = 0; for (let i = 0; i < pcm.length; i += 40) peak = Math.max(peak, Math.abs(pcm[i]));
  if (peak < 900) return; // only silence
  const idx = V.texts.length; V.texts.push('');
  if (!V.key) return;
  const job = (async () => {
    const before = V.texts.slice(0, idx).join(' ');
    const prompt = (V.hint.slice(0, 400) + ' ' + before.slice(-180)).trim();
    const r = await ipcRenderer.invoke('transcribeWav', wavFrom(pcm), V.key, prompt, V.lang);
    if (!V) return r;
    if (r[0]) { V.texts[idx] = r[1]; app('onVoicePartial', V.texts.filter(Boolean).join(' ')); } else V.err = r[1];
    return r;
  })();
  V.jobs.push(job);
}
async function voiceStop() {
  if (!V || V.stopping) return;
  const v = V; v.stopping = true;
  cutPiece();
  try { v.proc.disconnect(); v.src.disconnect(); v.stream.getTracks().forEach((t) => t.stop()); v.ctx.close(); } catch (e) { }
  const all = join(v.all);
  if (all.length < RATE * 0.6) { V = null; app('onVoiceDone', false, '', "Didn't catch anything. Try again a bit closer to the mic."); return; }
  ipcRenderer.send('saveWav', wavFrom(all));
  if (!v.key) { V = null; app('onVoiceDone', false, '', 'nokey'); return; }
  await Promise.all(v.jobs);
  const text = v.texts.filter(Boolean).join(' ').trim();
  V = null;
  if (text) app('onVoiceDone', true, text, '');
  else app('onVoiceDone', false, '', v.err || "Didn't catch anything. Try again a bit closer to the mic.");
}
function voiceCancel() {
  if (!V) return;
  const v = V; V = null;
  try { v.proc.disconnect(); v.src.disconnect(); v.stream.getTracks().forEach((t) => t.stop()); v.ctx.close(); } catch (e) { }
}

window.Android = {
  load: () => sync('load'), save: (j) => { sync('save', j); }, ready: () => sync('ready'),
  systemDark: () => sync('systemDark'), setBars: () => { }, online: () => navigator.onLine !== false,
  voiceStart, voiceStop, voiceCancel,
  queueSave: () => sync('queueSave'), queueList: () => sync('queueList'), queueDelete: (id) => { sync('queueDelete', id); },
  transcribe: call('transcribe'), geminiAudio: call('geminiAudio'), gemini: call('gemini'), groq: call('groq'),
  listModels: call('listModels'), groqModels: call('groqModels'), httpGet: call('httpGet'),
  canNotify: () => sync('canNotify'), requestNotify: () => { }, exactAlarmsAllowed: () => true,
  openExactAlarmSettings: () => { }, openAppSettings: fire('openAppSettings'), openBatterySettings: () => { },
  testReminder: () => sync('testReminder'), openUrl: fire('openUrl'), exportFile: fire('exportFile'), importData: fire('importData'),
  vibrate: () => { }, lastBackup: () => sync('lastBackup'), backupNow: () => sync('backupNow'), version: () => sync('version'),
  getClipboard: () => sync('getClipboard'), focusStart: fire('focusStart'), focusStop: fire('focusStop'),
  syncInfo: () => sync('syncInfo'), syncSetPeers: (j) => { sync('syncSetPeers', j); }, syncPairBegin: (p) => { sync('syncPairBegin', p); }, syncPairEnd: () => { sync('syncPairEnd'); },
  syncReply: (rid, j) => { sync('syncReply', rid, j); }, syncDiscover: call('syncDiscover'), syncPair: call('syncPair'), syncRequest: call('syncRequest')
};
window.addEventListener('online', () => app('onResume'));
