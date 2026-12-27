/* Orbit 2.4 — tablet and laptop working as one, over your own Wi-Fi (encrypted, no cloud):
   clipboard history and shared clipboard, send a link, send a file, files on tasks, laptop screenshots marked up
   on the tablet, the tablet as a keyboard for the laptop, and a live scratchpad. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function has(fn) { try { return typeof A()[fn] === 'function'; } catch (e) { return false; } }
  function plat() { try { return A().platform ? A().platform() : 'android'; } catch (e) { return 'android'; } }
  var ME = function () { return plat() === 'windows' ? 'laptop' : 'tablet'; };
  function trim(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; }
  var ICON = function (p, n) { return '<svg width="' + (n || 16) + '" height="' + (n || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
  I.tablet = ICON('<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M11 18h2"/>');
  I.laptop = ICON('<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>');
  I.link = ICON('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>');
  I.copy = ICON('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>');
  I.pinS = ICON('<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>');
  I.kb = ICON('<rect x="2" y="6" width="20" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>');
  I.scratch = ICON('<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>');

  // ================= the push channel =================
  function peers() { return (O.S().syncPeers || []).filter(function (p) { return p.host && p.secret; }); }
  O.devicePeers = peers;
  O.push = function (msg, opts) {
    opts = opts || {};
    var list = peers(); if (!list.length) return Promise.resolve({ ok: false, error: 'nopeer' });
    msg.from = O.S().deviceName || (ME() === 'laptop' ? 'Laptop' : 'Tablet'); msg.dev = ME(); msg.at = Date.now();
    var body = JSON.stringify({ push: msg, id: O.S().syncId || '', name: msg.from });
    var p = list[0];
    return O.call('syncRequest', [p.host, p.secret, body], opts.timeout || 30000).then(function (r) {
      if (r.ok) return check(r.body);
      var why = errText(r.body);
      if (why !== 'unreachable') return { ok: false, error: why };
      return O.call('syncDiscover', [], 4000).then(function (d) {
        var found = null; try { found = JSON.parse(d.body || '[]').filter(function (x) { return x.id === p.id; })[0]; } catch (e) { }
        if (!found || found.host === p.host) return { ok: false, error: 'unreachable' };
        p.host = found.host; O.save();
        return O.call('syncRequest', [p.host, p.secret, body], opts.timeout || 30000).then(function (r2) { if (r2.ok) return check(r2.body); var o2 = {}; try { o2 = JSON.parse(r2.body); } catch (e) { } return { ok: r2.ok, reply: o2.reply || o2, error: r2.ok ? '' : 'unreachable' }; });
      });
    });
  };
  // The other device answers every push with {ok:true}. Anything else means it's on an older Orbit
  // (it treated the push as a normal sync) or it couldn't handle it.
  function check(bodyText) {
    var o = {}; try { o = JSON.parse(bodyText); } catch (e) { }
    var rep = o.reply;
    if (!rep || typeof rep !== 'object' || rep.ok === undefined) return { ok: false, error: 'old' };
    if (rep.ok === false) return { ok: false, error: rep.error || 'failed', reply: rep };
    return { ok: true, reply: rep };
  }
  function errText(e) {
    e = String(e || '');
    if (/busy/.test(e)) return 'open';
    if (/not paired/.test(e)) return 'unpaired';
    return 'unreachable';
  }
  O.pushErr = errText;
  function otherName() { var p = peers()[0]; return p ? p.name : (ME() === 'laptop' ? 'tablet' : 'laptop'); }
  function noPeer() { O.toast('Pair your ' + (ME() === 'laptop' ? 'tablet' : 'laptop') + ' first: Settings › Devices & sync', { ms: 5000 }); }
  function failed(r) {
    var e = r.error, n = otherName();
    var t = e === 'nopeer' ? 'Pair your other device first (Settings › Devices & sync)'
      : e === 'old' ? n + ' got it but has an older Orbit. Update Orbit on it to 2.4'
      : e === 'open' ? 'Open Orbit on ' + n + ' and try again'
      : e === 'unpaired' ? n + ' doesn\'t know this device any more. Pair them again in Settings › Devices & sync'
      : e === 'clipboard' ? n + ' couldn\'t put the image on its clipboard'
      : e === 'unknown' ? n + ' has an older Orbit. Update it to 2.4'
      : 'Couldn\'t reach ' + n + '. Is Orbit running on it, on the same Wi-Fi?';
    O.toast(t, { ms: 7000 });
  }
  // incoming
  O.onPush = function (m, peer) {
    var h = HANDLERS[m.type];
    if (!h) return { ok: false, error: 'unknown' };
    try { return h(m, peer) || { ok: true }; } catch (e) { return { ok: false, error: String(e && e.message) }; }
  };
  var HANDLERS = {};

  // ================= transfers log =================
  function transfers() { try { return JSON.parse(localStorage.getItem('orbit-transfers') || '[]'); } catch (e) { return []; } }
  function logTransfer(t) { var l = transfers(); l.unshift(Object.assign({ at: Date.now() }, t)); try { localStorage.setItem('orbit-transfers', JSON.stringify(l.slice(0, 30))); } catch (e) { } if (O.ui.view === 'devices' && !$('.scrim')) O.render(); }

  // ================= send a link =================
  O.sendLink = function (url) {
    if (!peers().length) return noPeer();
    url = String(url || '').trim();
    if (!/^https?:\/\//i.test(url)) { if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) url = 'https://' + url; else { O.toast('That doesn\'t look like a link'); return; } }
    O.push({ type: 'link', url: url }).then(function (r) { if (!r.ok) return failed(r); logTransfer({ kind: 'link', name: url, dir: 'out' }); O.toast('Opened on ' + otherName(), { tick: true }); });
  };
  HANDLERS.link = function (m) {
    logTransfer({ kind: 'link', name: m.url, dir: 'in', from: m.from });
    if (O.S().linkAutoOpen !== false) { try { A().openUrl(m.url); } catch (e) { } O.toast('Opened a link from ' + m.from); }
    else O.toast('Link from ' + m.from, { action: 'Open', onAction: function () { try { A().openUrl(m.url); } catch (e) { } }, ms: 8000 });
    try { A().notifyLocal && A().notifyLocal('Link from ' + m.from, m.url); } catch (e) { }
  };
  function sendLinkSheet() {
    var pre = ''; try { pre = (A().getClipboard() || '').trim(); } catch (e) { }
    if (!/^https?:\/\//i.test(pre)) pre = '';
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Send a link to ' + esc(otherName()) + '</b><span style="width:50px"></span></div>' +
      '<input class="inp" id="sl-u" placeholder="https://…" value="' + esc(pre) + '" autocomplete="off"><div style="font-size:12px;color:var(--faint);margin:8px 2px">It opens in the browser on ' + esc(otherName()) + ' straight away.</div>' +
      '<button class="btn accent" data-go style="width:100%;margin-top:8px">' + I.link + ' Send</button>');
    setTimeout(function () { var u = $('#sl-u', sc); if (u) u.focus(); }, 60);
    sc.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-close')) return O.closeSheet(); if (b.hasAttribute('data-go')) { var v = $('#sl-u', sc).value; O.closeSheet(); O.sendLink(v); } });
    sc.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'sl-u') { var v = e.target.value; O.closeSheet(); O.sendLink(v); } });
  }

  // ================= send a file =================
  var MAXF = 15 * 1024 * 1024;
  O.sendFiles = function (files) {   // [{ name, mime, b64 }]
    if (!peers().length) return noPeer();
    var big = (files || []).filter(function (f) { return f && f.tooBig; });
    if (big.length) O.toast((big.length === 1 ? big[0].name + ' is' : big.length + ' files are') + ' over 14 MB · too big to send over Wi-Fi');
    files = (files || []).filter(function (f) { return f && f.b64; });
    if (!files.length) return;
    var i = 0;
    (function next() {
      if (i >= files.length) return;
      var f = files[i++];
      if (f.b64.length * 0.75 > MAXF) { O.toast(f.name + ' is over 15 MB, too big to send'); return next(); }
      O.toast('Sending ' + f.name + '…');
      O.push({ type: 'file', name: f.name, mime: f.mime || 'application/octet-stream', b64: f.b64 }, { timeout: 120000 }).then(function (r) {
        if (!r.ok) return failed(r);
        logTransfer({ kind: 'file', name: f.name, dir: 'out' });
        O.toast('Sent ' + f.name + ' to ' + otherName(), { tick: true });
        next();
      });
    })();
  };
  App.onSendPicked = function (json) { var l = []; try { l = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { } O.sendFiles(l); };
  HANDLERS.file = function (m) {
    var path = ''; try { path = A().fileSaveIncoming(m.name, m.mime, m.b64); } catch (e) { }
    if (!path) return { ok: false, error: 'save failed' };
    logTransfer({ kind: 'file', name: m.name, dir: 'in', from: m.from, path: path });
    O.toast('Got ' + m.name + ' from ' + m.from, { ms: 8000, action: 'Open', onAction: function () { try { A().fileOpenPath(path, m.mime); } catch (e) { } } });
    try { A().notifyLocal && A().notifyLocal(m.name + ' from ' + m.from, 'Saved in Downloads/Orbit'); } catch (e) { }
    return { ok: true };
  };
  function fileToB64(file) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res({ name: file.name, mime: file.type || 'application/octet-stream', b64: String(r.result).split(',')[1] || '' }); }; r.onerror = function () { res(null); }; r.readAsDataURL(file); }); }
  function pickAndSend() {
    if (has('pickSendFile')) { try { A().pickSendFile(); return; } catch (e) { } }
    var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true;
    inp.onchange = function () { Promise.all(Array.prototype.slice.call(inp.files).map(fileToB64)).then(function (l) { O.sendFiles(l.filter(Boolean)); }); };
    inp.click();
  }
  // On the Devices page, dropped files go to the other device (not to screenshot reading)
  document.addEventListener('drop', function (e) {
    if (O.ui.view !== 'devices') return;
    var fl = e.dataTransfer && e.dataTransfer.files; if (!fl || !fl.length) return;
    e.preventDefault(); e.stopImmediatePropagation(); document.body.classList.remove('dropping');
    Promise.all(Array.prototype.slice.call(fl).map(fileToB64)).then(function (l) { O.sendFiles(l.filter(Boolean)); });
  }, true);

  // ================= files on tasks: copy missing ones from the other device =================
  HANDLERS.fileGet = function (m) {
    var b64 = ''; try { b64 = A().fileRead(m.id); } catch (e) { }
    return b64 ? { ok: true, b64: b64 } : { ok: false, error: 'missing' };
  };
  var fetching = {};
  O.requestMissingFiles = function () {
    if (!peers().length || !has('fileStatus')) return;
    var want = [];
    O.all().forEach(function (t) { (t.files || []).forEach(function (f) { if (!f.deleted) want.push({ f: f, t: t }); }); });
    if (!want.length) return;
    var st = {}; try { st = JSON.parse(A().fileStatus(JSON.stringify(want.map(function (w) { return w.f.id; }))) || '{}'); } catch (e) { return; }
    var missing = want.filter(function (w) { return !st[w.f.id] && !fetching[w.f.id]; }).slice(0, 3);
    missing.forEach(function (w) {
      fetching[w.f.id] = true;
      O.push({ type: 'fileGet', id: w.f.id }, { timeout: 120000 }).then(function (r) {
        delete fetching[w.f.id];
        if (r.ok && r.reply && r.reply.b64) { try { A().fileWrite(w.f.id, w.f.name, w.f.mime || '', r.reply.b64); } catch (e) { } if (O.refreshTaskSheet) O.refreshTaskSheet(w.t.id); }
      });
    });
  };
  setInterval(function () { if (!document.hidden) O.requestMissingFiles(); }, 90000);

  // ================= clipboard history =================
  var MAXC = 1000, KEEP_DAYS = 90, MAXIMG = 60;
  function clips() { try { return JSON.parse(localStorage.getItem('orbit-clips') || '[]'); } catch (e) { return []; } }
  function saveClips(l) {
    var cut = Date.now() - KEEP_DAYS * 864e5, imgs = 0;
    l = l.filter(function (c) { if (c.pin) return true; if (c.at < cut) return false; if (c.kind === 'image') { imgs++; if (imgs > MAXIMG) return false; } return true; });
    var pins = l.filter(function (c) { return c.pin; }), rest = l.filter(function (c) { return !c.pin; }).slice(0, MAXC);
    l = pins.concat(rest).sort(function (a, b) { return b.at - a.at; });
    for (var tries = 0; tries < 8; tries++) {
      try { localStorage.setItem('orbit-clips', JSON.stringify(l)); return; }
      catch (e) { var idx = -1; for (var i = l.length - 1; i >= 0; i--) { if (!l[i].pin && l[i].kind === 'image') { idx = i; break; } } if (idx < 0) l = l.slice(0, Math.floor(l.length * 0.8)); else l.splice(idx, 1); }
    }
  }
  O.clips = clips;
  function hash(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i += Math.max(1, Math.floor(s.length / 2000))) h = (h * 31 + s.charCodeAt(i)) | 0; return h + ':' + s.length; }
  var lastRemote = null, lastSeen = null;
  O.addClip = function (c, opts) {
    opts = opts || {};
    if (O.S().clipOn === false) return;
    if (!c || (!c.text && !c.img)) return;
    if (c.text && !c.text.trim()) return;
    var hsh = c.hash || hash(c.text || c.img);
    var l = clips();
    var dup = l.filter(function (x) { return x.hash === hsh; })[0];
    if (dup) { dup.at = Date.now(); dup.dev = c.dev || dup.dev; l = [dup].concat(l.filter(function (x) { return x !== dup; })); saveClips(l); }
    else {
      var item = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: c.img ? 'image' : 'text', text: c.text ? String(c.text).slice(0, 20000) : '', img: c.img || '', mime: c.mime || '', src: c.src || '', dev: c.dev || ME(), at: Date.now(), hash: hsh, pin: false };
      l.unshift(item); saveClips(l);
      if (!opts.remote && O.S().clipShare !== false && peers().length) O.push({ type: 'clip', item: { kind: item.kind, text: item.text, img: item.img, mime: item.mime, src: item.src, hash: hsh } }, { timeout: 20000 });
    }
    if (O.ui.view === 'devices' && !$('.scrim')) O.render();
  };
  HANDLERS.clip = function (m) {
    var it = m.item || {};
    lastRemote = it.hash;
    O.addClip({ text: it.text, img: it.img, mime: it.mime, src: it.src, dev: m.dev, hash: it.hash }, { remote: true });
    if (O.S().clipShare !== false) {   // shared clipboard: paste here what you copied there
      try { if (it.kind === 'image' && it.img && has('clipSetImage')) A().clipSetImage(it.img); else if (it.text && has('clipSetText')) A().clipSetText(it.text); } catch (e) { }
    }
    return { ok: true };
  };
  // Windows: main process watches the clipboard and calls this
  App.onClip = function (c) {
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { return; } }
    var hsh = hash(c.text || c.img);
    if (hsh === lastRemote || hsh === lastSeen) return;
    lastSeen = hsh;
    O.addClip({ text: c.text, img: c.img, mime: c.mime, src: c.src || '' });
  };
  // Android can only read the clipboard while Orbit is open
  function readAndroidClip() {
    if (plat() === 'windows' || O.S().clipOn === false) return;
    var t = ''; try { t = A().getClipboard() || ''; } catch (e) { return; }
    if (!t) return;
    var hsh = hash(t);
    if (hsh === lastRemote || hsh === lastSeen) return;
    lastSeen = hsh;
    O.addClip({ text: t, src: 'Tablet' });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(readAndroidClip, 400); });
  window.addEventListener('focus', function () { setTimeout(readAndroidClip, 300); });
  setTimeout(readAndroidClip, 2000);
  function copyClip(c) {
    lastSeen = c.hash;
    try {
      if (c.kind === 'image') { if (has('clipSetImage')) A().clipSetImage(c.img); else O.toast('Images can be copied on the laptop'); }
      else if (has('clipSetText')) A().clipSetText(c.text); else navigator.clipboard.writeText(c.text);
    } catch (e) { try { navigator.clipboard.writeText(c.text); } catch (x) { } }
    var l = clips(), it = l.filter(function (x) { return x.id === c.id; })[0]; if (it) { it.at = Date.now(); saveClips([it].concat(l.filter(function (x) { return x !== it; }))); }
    O.toast('Copied', { tick: true });
  }

  // ================= Devices page =================
  function clipKindLabel(c) {
    if (c.kind === 'image') return 'Image';
    if (/^https?:\/\//.test(c.text)) return 'Link';
    if (/^\+?[\d\s()-]{7,}$/.test(c.text.trim())) return 'Phone number';
    if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(c.text.trim())) return 'Email';
    return 'Text';
  }
  O.views = O.views || {};
  O.views.devices = function () {
    var ps = peers(), all = (O.S().syncPeers || []);
    var f = O.ui.clipFilter || 'all', q = (O.ui.clipQ || '').toLowerCase().trim();
    var list = clips().filter(function (c) {
      if (f === 'laptop' && c.dev !== 'laptop') return false;
      if (f === 'tablet' && c.dev !== 'tablet') return false;
      if (f === 'pinned' && !c.pin) return false;
      if (f === 'images' && c.kind !== 'image') return false;
      if (q && (c.text || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var shown = list.slice(0, O.ui.clipMore || 60);
    var h = '<div class="devgrid">';
    // left column
    h += '<div class="devleft"><h1 class="title" style="margin-bottom:12px">Devices</h1>';
    if (!all.length) h += '<div class="devcard off"><b>No device paired yet</b><small>Pair the tablet and laptop once in Settings › Devices &amp; sync. Everything here then works over your Wi-Fi.</small><button class="btn small line" data-act="go" data-view="settings" style="margin-top:10px">Open settings</button></div>';
    all.forEach(function (p) {
      var ok = !p.error && p.last && Date.now() - p.last < 15 * 60000;
      h += '<div class="devcard"><div class="devtop">' + (/windows|laptop|pc|dell/i.test(p.name) ? I.laptop : I.tablet) + '<b>' + esc(p.name) + '</b><span class="devst' + (ok ? ' on' : '') + '"><i></i>' + (ok ? 'Connected' : p.error ? 'Not reachable' : 'Paired') + '</span></div><small>' + (p.last ? 'Last synced ' + ago(p.last) : 'Not synced yet') + ' · encrypted</small></div>';
    });
    h += '<div class="row2 devbtns"><button class="btn line" data-act="devLink">' + I.link + ' Send link</button><button class="btn line" data-act="devFile">' + I.file + ' Send file</button></div>';
    if (ME() === 'tablet') h += '<button class="btn accent" data-act="go" data-view="keyboard" style="width:100%;margin-top:8px">' + I.kb + ' Use as laptop keyboard</button>';
    h += '<button class="btn line" data-act="go" data-view="scratch" style="width:100%;margin-top:8px">' + I.scratch + ' Live scratchpad</button>';
    if (ME() === 'laptop') h += '<div class="dropzone" data-act="devFile">' + I.file + '<b>Drop files here to send to ' + esc(otherName()) + '</b><small>or click to choose</small></div>';
    var tr = transfers().slice(0, 6);
    if (tr.length) h += '<div class="label" style="margin:16px 2px 6px">Recent</div><div class="stack" style="gap:6px">' + tr.map(function (t) {
      return '<div class="trow2"' + (t.path ? ' data-act="devOpenPath" data-path="' + esc(t.path) + '"' : t.kind === 'link' ? ' data-act="calOpen" data-url="' + esc(t.name) + '"' : '') + '><span class="tfi">' + (t.kind === 'link' ? I.link : t.kind === 'shot' ? I.img : I.file) + '</span><span class="grow">' + esc(trim(t.name, 48)) + '<small>' + (t.dir === 'in' ? 'from ' + esc(t.from || otherName()) : 'to ' + esc(otherName())) + ' · ' + ago(t.at) + '</small></span></div>';
    }).join('') + '</div>';
    h += '</div>';
    // clipboard
    h += '<div class="devright"><div class="cliphead"><b>Clipboard history</b><small>' + (O.S().clipOn === false ? 'Paused' : 'Last 1,000 items · pins kept') + '</small><span class="grow"></span><button class="btn small line" data-act="clipPause">' + (O.S().clipOn === false ? 'Resume' : 'Pause') + '</button></div>' +
      '<div class="clipbar"><input class="inp" id="clipq" placeholder="Search what you copied…" value="' + esc(O.ui.clipQ || '') + '" autocomplete="off"><div class="chips">' + [['all', 'All'], ['laptop', 'Laptop'], ['tablet', 'Tablet'], ['pinned', 'Pinned'], ['images', 'Images']].map(function (x) { return '<button class="chip' + (f === x[0] ? ' on' : '') + '" data-act="clipF" data-k="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>';
    if (plat() !== 'windows') h += '<div class="cliptip">On the tablet, Orbit saves what you copy while it is open. Copies on the laptop are always saved.</div>';
    if (!shown.length) h += '<div class="empty"><b>' + (q || f !== 'all' ? 'Nothing matches' : 'Nothing copied yet') + '</b><p>Copy something on either device and it shows here.</p></div>';
    h += '<div class="stack" style="gap:8px">' + shown.map(function (c) {
      var body = c.kind === 'image' ? '<img class="clipimg" src="data:' + esc(c.mime || 'image/jpeg') + ';base64,' + c.img + '" alt="Copied image">' : '<div class="cliptext">' + esc(trim(c.text, 400)) + '</div>';
      return '<div class="clip' + (c.pin ? ' pinned' : '') + '"><span class="clipdev" title="' + c.dev + '">' + (c.dev === 'laptop' ? I.laptop : I.tablet) + '</span><div class="grow">' + body + '<small>' + clipKindLabel(c) + (c.src ? ' · ' + esc(c.src) : '') + ' · ' + ago(c.at) + (c.pin ? ' · pinned' : '') + '</small></div>' +
        '<span class="clipbtns"><button class="iconbtn" data-act="clipCopy" data-id="' + c.id + '" aria-label="Copy">' + I.copy + '</button>' + (peers().length ? '<button class="iconbtn" data-act="clipSend" data-id="' + c.id + '" aria-label="Send to ' + esc(otherName()) + '">' + I.send + '</button>' : '') + '<button class="iconbtn' + (c.pin ? ' on' : '') + '" data-act="clipPin" data-id="' + c.id + '" aria-label="' + (c.pin ? 'Unpin' : 'Pin') + '">' + I.pinS + '</button><button class="iconbtn" data-act="clipDel" data-id="' + c.id + '" aria-label="Delete">' + I.close + '</button></span></div>';
    }).join('') + '</div>';
    if (list.length > shown.length) h += '<button class="btn line" data-act="clipMoreBtn" style="width:100%;margin-top:10px">Show more (' + (list.length - shown.length) + ')</button>';
    h += '</div></div>';
    return h;
  };
  O.renderDeviceSettings = function () {
    var s = O.S(), win = plat() === 'windows';
    function sw(on, act, key) { return '<button class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" data-act="' + act + '"' + (key ? ' data-key="' + key + '"' : '') + '></button>'; }
    function row(a, b, r) { return '<div class="srow"><div class="sl"><b>' + a + '</b><small>' + b + '</small></div>' + r + '</div>'; }
    return '<div class="sec"><h3>Tablet and laptop together</h3>' +
      row('Clipboard history', 'Keep the last 1,000 things you copied, for 90 days', sw(s.clipOn !== false, 'devToggle', 'clipOn')) +
      row('Shared clipboard', 'Copy on one device, paste on the other', sw(s.clipShare !== false, 'devToggle', 'clipShare')) +
      row('Open links right away', 'Links you send open in the other device\'s browser', sw(s.linkAutoOpen !== false, 'devToggle', 'linkAutoOpen')) +
      (win ? row('Send screenshots to the tablet', 'Print Screen or Win+Shift+S pops the screenshot up on the tablet to mark up', sw(s.shotsToTablet !== false, 'devToggle', 'shotsToTablet')) : row('Mark up laptop screenshots', 'Screenshots from the laptop open here, ready for your pen', sw(s.shotsToTablet !== false, 'devToggle', 'shotsToTablet'))) +
      (win ? row('Let the tablet type here', 'Text and shortcut buttons from the tablet are typed where your cursor is', sw(s.kbdAllow !== false, 'devToggle', 'kbdAllow')) : '') +
      '</div>';
  };

  // ================= laptop screenshot → mark up on the tablet =================
  App.onShot = function (c) {   // Windows: a new screenshot on the clipboard
    if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { return; } }
    if (O.S().shotsToTablet === false || !peers().length || !c || !c.b64) return;
    O.push({ type: 'shot', b64: c.b64, mime: c.mime || 'image/jpeg', w: c.w, h: c.h }, { timeout: 60000 }).then(function (r) { if (r.ok) logTransfer({ kind: 'shot', name: 'Screenshot', dir: 'out' }); });
  };
  HANDLERS.shot = function (m) {
    if (O.S().shotsToTablet === false) return { ok: false, error: 'off' };
    logTransfer({ kind: 'shot', name: 'Screenshot', dir: 'in', from: m.from });
    setTimeout(function () { O.markup(m.b64, m.mime, m.from); }, 30);
    try { A().notifyLocal && document.hidden && A().notifyLocal('Screenshot from ' + m.from, 'Tap to mark it up'); } catch (e) { }
    return { ok: true };
  };
  HANDLERS.clipimg = function (m) {   // a marked-up screenshot comes back to the laptop
    var okc = false; try { okc = A().clipSetImage(m.b64) !== false; } catch (e) { }
    if (!okc) return { ok: false, error: 'clipboard' };
    lastRemote = hash(m.b64);
    try { A().notifyLocal && A().notifyLocal('Marked-up screenshot copied', 'Press Ctrl+V to paste it'); } catch (e) { }
    O.toast('Marked-up screenshot copied · press Ctrl+V', { tick: true, ms: 6000 });
    return { ok: true };
  };
  var MK_COLORS = ['#D93A3A', '#1E5BD8', '#0B8574', '#2C2A3A', '#E07B1F', '#FFE14D'];
  O.markup = function (b64, mime, from) {
    var old = $('.mkpad'); if (old) old.remove();
    var st = { tool: 'pen', color: '#D93A3A', ops: [], redo: [], cur: null };
    var el = document.createElement('div'); el.className = 'mkpad';
    el.innerHTML = '<div class="mkbar"><button class="btn ghost" data-m="close">Close</button><span class="mkfrom">' + I.laptop + ' Screenshot from <b>' + esc(from || 'laptop') + '</b></span><span class="grow"></span>' +
      '<button class="btn line" data-m="task">' + I.check + ' Task</button><button class="btn line" data-m="save">Save</button><button class="btn accent" data-m="send">' + I.send + ' Send to laptop</button></div>' +
      '<div class="mkmain"><div class="mktools">' + [['pen', 'Pen', '<path d="M16.5 3.5l4 4L8 20H4v-4z"/>'], ['hl', 'Highlighter', '<path d="M14 4l6 6-7 7-6-6z"/><path d="M7 11l-2 5 3 3 5-2"/>'], ['arrow', 'Arrow', '<path d="M5 19L19 5"/><path d="M10 5h9v9"/>'], ['box', 'Box', '<rect x="4" y="6" width="16" height="12" rx="1.5"/>'], ['blur', 'Hide private info', '<rect x="4" y="7" width="16" height="10" rx="2"/><path d="M8 12h8"/>'], ['text', 'Text', '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>']].map(function (t) { return '<button class="mktool" data-tool="' + t[0] + '" aria-label="' + t[1] + '" title="' + t[1] + '">' + ICON(t[2], 21) + '</button>'; }).join('') +
      '<span class="mksep"></span><button class="mktool" data-m="undo" aria-label="Undo">' + (I.undo || '↶') + '</button></div>' +
      '<div class="mkstage"><canvas id="mkc"></canvas></div><div class="mkcolors">' + MK_COLORS.map(function (c) { return '<button class="sw" data-c="' + c + '" style="--sw:' + c + '" aria-label="Colour"></button>'; }).join('') + '</div></div>';
    document.body.appendChild(el);
    var img = new Image(), cv = $('#mkc', el), g = cv.getContext('2d'), stage = $('.mkstage', el), k = 1;
    function chrome() { $$('[data-tool]', el).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tool') === st.tool); }); $$('[data-c]', el).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-c') === st.color); }); }
    function fit() { var W = stage.clientWidth - 20, H = stage.clientHeight - 20; k = Math.min(W / img.width, H / img.height, 2); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); draw(); }
    function drawOp(ctx, op, s) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (op.t === 'pen' || op.t === 'hl') {
        ctx.strokeStyle = op.c; ctx.lineWidth = (op.t === 'hl' ? 22 : 4) * s / k * (k < 1 ? k : 1) * 1; if (op.t === 'hl') { ctx.globalAlpha = 0.38; ctx.lineCap = 'butt'; }
        ctx.lineWidth = (op.t === 'hl' ? 18 : 3.5) * s; ctx.beginPath();
        op.p.forEach(function (pt, i) { if (i) ctx.lineTo(pt[0] * s, pt[1] * s); else ctx.moveTo(pt[0] * s, pt[1] * s); }); ctx.stroke();
      } else if (op.t === 'arrow') {
        var x0 = op.a[0] * s, y0 = op.a[1] * s, x1 = op.b[0] * s, y1 = op.b[1] * s, ang = Math.atan2(y1 - y0, x1 - x0), L = 16 * s;
        ctx.strokeStyle = op.c; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.moveTo(x1, y1); ctx.lineTo(x1 - L * Math.cos(ang - 0.45), y1 - L * Math.sin(ang - 0.45)); ctx.moveTo(x1, y1); ctx.lineTo(x1 - L * Math.cos(ang + 0.45), y1 - L * Math.sin(ang + 0.45)); ctx.stroke();
      } else if (op.t === 'box') {
        ctx.strokeStyle = op.c; ctx.lineWidth = 3.5 * s; ctx.strokeRect(Math.min(op.a[0], op.b[0]) * s, Math.min(op.a[1], op.b[1]) * s, Math.abs(op.b[0] - op.a[0]) * s, Math.abs(op.b[1] - op.a[1]) * s);
      } else if (op.t === 'blur') {
        var x = Math.min(op.a[0], op.b[0]), y = Math.min(op.a[1], op.b[1]), w = Math.abs(op.b[0] - op.a[0]), h = Math.abs(op.b[1] - op.a[1]);
        if (w > 2 && h > 2) { var tmp = document.createElement('canvas'), px = Math.max(1, Math.round(w / 14)), py = Math.max(1, Math.round(h / 14)); tmp.width = px; tmp.height = py; tmp.getContext('2d').drawImage(img, x, y, w, h, 0, 0, px, py); ctx.imageSmoothingEnabled = false; ctx.drawImage(tmp, 0, 0, px, py, x * s, y * s, w * s, h * s); }
      } else if (op.t === 'text') {
        ctx.fillStyle = op.c; ctx.font = '700 ' + Math.round(26 * s) + 'px "Plus Jakarta Sans", sans-serif'; ctx.textBaseline = 'top';
        ctx.lineWidth = 5 * s; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(op.text, op.a[0] * s, op.a[1] * s); ctx.fillText(op.text, op.a[0] * s, op.a[1] * s);
      }
      ctx.restore();
    }
    // ops are stored in image pixels; on screen they're drawn at scale k
    function draw() { g.clearRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); st.ops.concat(st.cur ? [st.cur] : []).forEach(function (op) { drawOp(g, op, k); }); }
    function pt(e) { var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / k), Math.round((e.clientY - r.top) / k)]; }
    var active = null;
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' && O.S().penSeen && !O.S().inkFinger) return;
      e.preventDefault(); active = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      var p = pt(e);
      if (st.tool === 'text') { active = null; var t = prompt('Text to add'); if (t && t.trim()) { st.ops.push({ t: 'text', c: st.color, a: p, text: t.trim() }); st.redo = []; draw(); } return; }
      st.cur = st.tool === 'pen' || st.tool === 'hl' ? { t: st.tool, c: st.tool === 'hl' && st.color !== '#FFE14D' ? '#FFE14D' : st.color, p: [p] } : { t: st.tool, c: st.color, a: p, b: p };
      draw();
    });
    cv.addEventListener('pointermove', function (e) {
      if (active !== e.pointerId || !st.cur) return; e.preventDefault();
      var p = pt(e); if (st.cur.p) st.cur.p.push(p); else st.cur.b = p; draw();
    });
    function up(e) { if (active !== e.pointerId) return; active = null; if (st.cur) { st.ops.push(st.cur); st.cur = null; st.redo = []; draw(); } }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    function exportB64() {
      var c2 = document.createElement('canvas'); c2.width = img.width; c2.height = img.height; var g2 = c2.getContext('2d');
      g2.drawImage(img, 0, 0); st.ops.forEach(function (op) { drawOp(g2, op, 1); });
      var out = c2.toDataURL('image/png').split(',')[1];
      if (out.length > 6000000) out = c2.toDataURL('image/jpeg', 0.92).split(',')[1];   // huge screenshots: JPEG keeps it quick over Wi-Fi
      return out;
    }
    function close() { window.removeEventListener('resize', fit); el.remove(); }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-tool')) { st.tool = b.getAttribute('data-tool'); chrome(); return; }
      if (b.hasAttribute('data-c')) { st.color = b.getAttribute('data-c'); chrome(); return; }
      var m = b.getAttribute('data-m');
      if (m === 'close') { if (st.ops.length && !el._sure) { el._sure = true; O.toast('Tap Close again to throw away your marks'); setTimeout(function () { el._sure = false; }, 3000); return; } close(); return; }
      if (m === 'undo') { st.ops.pop(); draw(); return; }
      if (m === 'send') {
        b.disabled = true; b.innerHTML = '<span class="spin"></span> Sending…';
        O.push({ type: 'clipimg', b64: exportB64(), mime: 'image/png' }, { timeout: 60000 }).then(function (r) {
          b.disabled = false; b.innerHTML = I.send + ' Send to laptop';
          if (!r.ok) return failed(r);
          close(); O.toast('On the laptop clipboard · press Ctrl+V there', { tick: true, ms: 5000 });
        });
        return;
      }
      if (m === 'save') { var p = ''; try { p = A().fileSaveIncoming('Screenshot-' + O.dayKey(Date.now()) + '-' + Date.now().toString(36) + '.png', 'image/png', exportB64()); } catch (x) { } O.toast(p ? 'Saved in Downloads/Orbit' : 'Couldn\'t save', { tick: !!p }); return; }
      if (m === 'task') { var out = exportB64(); close(); O.imagesToTasks([{ mime: 'image/png', b64: out }]); return; }
    });
    img.onload = function () { fit(); chrome(); };
    img.src = 'data:' + (mime || 'image/jpeg') + ';base64,' + b64;
    window.addEventListener('resize', fit);
  };

  // ================= tablet as a keyboard for the laptop =================
  HANDLERS.type = function (m) {
    if (O.S().kbdAllow === false) return { ok: false, error: 'off' };
    lastRemote = hash(m.text);
    try { A().typeText(m.text); } catch (e) { return { ok: false, error: 'cannot type' }; }
    return { ok: true };
  };
  HANDLERS.key = function (m) {
    if (O.S().kbdAllow === false) return { ok: false, error: 'off' };
    if (m.url) { try { A().openUrl(m.url); } catch (e) { } return { ok: true }; }
    try { A().keyCombo(m.combo); } catch (e) { return { ok: false, error: 'cannot press' }; }
    return { ok: true };
  };
  var DECK = [['copy', 'Copy'], ['paste', 'Paste'], ['undo', 'Undo'], ['selectall', 'Select all'], ['snip', 'Snip screen'], ['alttab', 'Switch app'], ['enter', 'Enter'], ['backspace', 'Delete word'], ['newtab', 'New tab'], ['closetab', 'Close tab']];
  function kbdState() { return O.ui.kbd || (O.ui.kbd = { mode: 'polish', heard: '', out: '', tone: 'friendly', busy: false }); }
  function typeOnLaptop(text) {
    if (!text) return;
    O.push({ type: 'type', text: text }, { timeout: 15000 }).then(function (r) { if (!r.ok) return failed(r); O.haptic('success'); O.toast('Typed on ' + otherName(), { tick: true }); });
  }
  O.kbdText = function (text) {   // voice result in keyboard mode
    var k = kbdState(); k.heard = text;
    if (k.mode === 'speak') { k.out = text; O.render(); typeOnLaptop(text); return; }
    polish();
  };
  function polish() {
    var k = kbdState();
    if (!k.heard) return;
    if (!O.hasAI() || !O.online()) { k.out = k.heard; O.render(); return; }
    k.busy = true; O.render();
    var tone = k.tone === 'formal' ? 'professional and formal' : k.tone === 'short' ? 'very short and clear' : 'friendly and professional';
    O.ask('The user, a project manager in Kathmandu whose first language is Nepali, dictated this, often mixing Nepali (in English letters) with English. Turn it into clean, natural English text they can send, in a ' + tone + ' tone. Keep every fact, name, time, number and promise; do not add new facts or a signature. If it is a message to someone, write it as that message. JSON only: {"text":"..."}\n\nDICTATED: ' + k.heard, { timeout: 15000 }).then(function (r) {
      k.busy = false;
      if (r.ok) { try { k.out = JSON.parse(P.aiText(r.body)).text || k.heard; } catch (e) { k.out = k.heard; } } else { k.out = k.heard; O.toast(O.friendlyError(r.kind)); }
      O.render();
    });
  }
  O.views.keyboard = function () {
    var k = kbdState(), s = O.S(), snips = s.snippets || ['OrderQ is $100 a month with all services included.', 'Our support replies within 24 hours.', 'Thanks, I will update you shortly.'];
    var h = '<div class="headrow"><div class="grow"><h1 class="title">Laptop keyboard</h1><p class="sub">' + (peers().length ? 'Typing on <b>' + esc(otherName()) + '</b>, wherever its cursor is.' : 'Pair the laptop first in Settings › Devices &amp; sync.') + '</p></div></div>';
    h += '<div class="kbmodes">' + [['speak', 'Speak'], ['polish', 'Polish'], ['write', 'Write']].map(function (m) { return '<button class="' + (k.mode === m[0] ? 'on' : '') + '" data-act="kbMode" data-k="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="kbgrid"><div class="kbmain">';
    if (k.mode === 'write') {
      h += '<div class="kbbox"><div class="label">Write with your pen</div><p style="margin:6px 0 12px;color:var(--muted);font-size:14px">Orbit reads your handwriting and types it on the laptop.</p><button class="btn accent big" data-act="kbWrite" style="width:100%">' + (I.ink || I.pen) + ' Open the writing pad</button>' + (k.out ? '<div class="kbout" style="margin-top:12px">' + esc(k.out) + '</div><button class="btn accent" data-act="kbType" style="margin-top:10px">' + I.kb + ' Type on laptop</button>' : '') + '</div>';
    } else {
      h += '<div class="kbpair"><div class="kbbox"><div class="label">You said</div><div class="kbheard">' + (k.heard ? esc(k.heard) : '<span class="soft">Hold the mic and talk. Nepali and English mixed is fine.</span>') + '</div></div>' +
        (k.mode === 'polish' ? '<div class="kbbox dark"><div class="label">Will type</div><div class="kbout">' + (k.busy ? '<span class="shim">Polishing…</span>' : k.out ? esc(k.out) : '<span class="soft">Clean English appears here.</span>') + '</div></div>' : '') + '</div>';
      h += '<div class="row2 kbacts">' + (k.mode === 'polish' ? '<button class="btn accent" data-act="kbType"' + (k.out && !k.busy ? '' : ' disabled') + '>' + I.kb + ' Type on laptop</button><button class="btn line" data-act="kbTypeRaw"' + (k.heard ? '' : ' disabled') + '>Type as said</button><button class="btn line" data-act="kbRepolish"' + (k.heard ? '' : ' disabled') + '>Try again</button>' : '<button class="btn line" data-act="kbTypeRaw"' + (k.heard ? '' : ' disabled') + '>Type it again</button>') +
        (k.mode === 'polish' ? '<span class="grow"></span><span class="chips">' + [['friendly', 'Friendly'], ['formal', 'Formal'], ['short', 'Short']].map(function (t) { return '<button class="chip' + (k.tone === t[0] ? ' on' : '') + '" data-act="kbTone" data-k="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</span>' : '') + '</div>';
      h += '<div class="kbmic"><button class="mic kbmicbtn" data-act="kbMic" aria-label="Speak"><i class="ripple"></i><i class="ripple r2"></i>' + I.mic + '</button><small>' + (k.mode === 'speak' ? 'Talk, then tap Done. It is typed on the laptop straight away.' : 'Talk, then tap Done to see the polished text') + '</small></div>';
    }
    h += '<div class="label" style="margin:16px 2px 6px">Snippets · one tap types it</div><div class="chips">' + snips.map(function (t, i) { return '<button class="chip" data-act="kbSnip" data-i="' + i + '">' + esc(trim(t, 34)) + '</button>'; }).join('') + '<button class="chip" data-act="kbSnipAdd">' + I.plus + ' Add</button></div>';
    h += '</div><div class="kbdeck"><div class="label" style="margin-bottom:8px">Shortcut buttons</div><div class="deckgrid">' + DECK.map(function (d) { return '<button class="deckbtn" data-act="kbKey" data-k="' + d[0] + '">' + esc(d[1]) + '</button>'; }).join('') +
      (s.deckLinks || []).map(function (l, i) { return '<button class="deckbtn link" data-act="kbLink" data-i="' + i + '">' + I.link + esc(trim(l.name, 16)) + '</button>'; }).join('') +
      '<button class="deckbtn add" data-act="kbLinkAdd">' + I.plus + ' Link</button></div></div></div>';
    return h;
  };

  // ================= live scratchpad =================
  function scratch() { return O.data.scratch || (O.data.scratch = { text: '', ink: [], updated: 0, by: '' }); }
  var scrT = null;
  function pushScratch() {
    clearTimeout(scrT);
    scrT = setTimeout(function () { var s = scratch(); if (peers().length) O.push({ type: 'scratch', text: s.text, ink: s.ink, updated: s.updated }, { timeout: 15000 }); }, 280);
  }
  HANDLERS.scratch = function (m) {
    var s = scratch();
    if ((m.updated || 0) <= (s.updated || 0)) return { ok: true, stale: true };
    s.text = m.text || ''; if (m.ink) s.ink = m.ink; s.updated = m.updated; s.by = m.from; O.ui.scratchLive = Date.now();
    O.save();
    var ta = $('#scrtext');
    if (O.ui.view === 'scratch' && ta) {
      if (document.activeElement === ta) { var pos = ta.selectionStart, endGap = ta.value.length - ta.selectionEnd; ta.value = s.text; ta.setSelectionRange(Math.max(0, s.text.length - endGap), Math.max(0, s.text.length - endGap)); }
      else ta.value = s.text;
      var live = $('#scrlive'); if (live) live.innerHTML = liveLabel();
      var ink = $('#scrink'); if (ink) ink.innerHTML = inkHtml();
    }
    return { ok: true };
  };
  function liveLabel() { var s = scratch(); return s.by && O.ui.scratchLive && Date.now() - O.ui.scratchLive < 8000 ? '<i class="pulse"></i>' + esc(s.by) + ' is writing…' : peers().length ? '<i></i>Live on ' + esc(otherName()) : 'Pair a device to share it live'; }
  function inkHtml() { var s = scratch(); return (s.ink || []).length && O.inkSvg ? s.ink.map(function (p) { return O.inkSvg(p); }).join('') : ''; }
  O.views.scratch = function () {
    var s = scratch();
    return '<div class="headrow"><div class="grow"><h1 class="title">Live scratchpad</h1><p class="sub">One note on both devices, updating as you type or write.</p></div><span class="scrlive" id="scrlive">' + liveLabel() + '</span></div>' +
      '<div class="paper scrpaper nf-hand p-lined"><textarea id="scrtext" class="scrtext" placeholder="Jot anything: call notes, numbers, ideas…">' + esc(s.text) + '</textarea><div id="scrink" class="scrink">' + inkHtml() + '</div></div>' +
      '<div class="row2" style="margin-top:12px"><button class="btn line" data-act="scrWrite">' + (I.ink || I.pen) + ' Write with pen</button><button class="btn line" data-act="scrClear">Clear</button><span class="grow"></span><button class="btn line" data-act="scrNote">Save as note</button><button class="btn accent" data-act="scrTasks">' + I.check + ' Make tasks</button></div>';
  };
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'scrtext') return;
    var s = scratch(); s.text = e.target.value; s.updated = Date.now(); s.by = O.S().deviceName || ''; O.save(); pushScratch();
  });

  // ================= Android "Add to Orbit" on selected text, and pending pushes =================
  // (the text arrives as a normal share)

  // ================= actions =================
  var prev = O.extraAct;
  O.extraAct = function (act, el, e) {
    var id = el.getAttribute && el.getAttribute('data-id'), kk = el.getAttribute && el.getAttribute('data-k');
    var find = function () { return clips().filter(function (c) { return c.id === id; })[0]; };
    switch (act) {
      case 'devLink': sendLinkSheet(); return true;
      case 'devFile': pickAndSend(); return true;
      case 'devOpenPath': try { A().fileOpenPath(el.getAttribute('data-path'), ''); } catch (x) { } return true;
      case 'devToggle': { var key = el.getAttribute('data-key'), s = O.S(); s[key] = s[key] === false; O.save(); O.render(); if (key === 'shotsToTablet' || key === 'clipOn') { try { A().setDevicePrefs && A().setDevicePrefs(JSON.stringify({ shotsToTablet: s.shotsToTablet !== false, clipOn: s.clipOn !== false })); } catch (x) { } } return true; }
      case 'clipF': O.ui.clipFilter = kk; O.ui.clipMore = 60; O.render(); return true;
      case 'clipMoreBtn': O.ui.clipMore = (O.ui.clipMore || 60) + 100; O.render(); return true;
      case 'clipPause': O.S().clipOn = O.S().clipOn === false; O.save(); O.render(); try { A().setDevicePrefs && A().setDevicePrefs(JSON.stringify({ shotsToTablet: O.S().shotsToTablet !== false, clipOn: O.S().clipOn !== false })); } catch (x) { } return true;
      case 'clipCopy': { var c = find(); if (c) copyClip(c); return true; }
      case 'clipSend': { var c2 = find(); if (!c2) return true; O.push({ type: 'clip', item: { kind: c2.kind, text: c2.text, img: c2.img, mime: c2.mime, src: c2.src, hash: c2.hash } }).then(function (r) { if (!r.ok) return failed(r); O.toast('On ' + otherName() + '\'s clipboard', { tick: true }); }); return true; }
      case 'clipPin': { var l = clips(), c3 = l.filter(function (x) { return x.id === id; })[0]; if (c3) { c3.pin = !c3.pin; saveClips(l); O.render(); } return true; }
      case 'clipDel': { saveClips(clips().filter(function (x) { return x.id !== id; })); O.render(); return true; }
      case 'kbMode': kbdState().mode = kk; O.render(); return true;
      case 'kbTone': kbdState().tone = kk; O.render(); if (kbdState().heard) polish(); return true;
      case 'kbMic': O.startVoice('kbd'); return true;
      case 'kbType': typeOnLaptop(kbdState().out); return true;
      case 'kbTypeRaw': typeOnLaptop(kbdState().heard); return true;
      case 'kbRepolish': polish(); return true;
      case 'kbWrite':
        O.inkPad({ mode: 'note', onRead: function (text) { var k = kbdState(); k.out = text; k.heard = text; O.render(); typeOnLaptop(text); } });
        return true;
      case 'kbSnip': { var sn = O.S().snippets || ['OrderQ is $100 a month with all services included.', 'Our support replies within 24 hours.', 'Thanks, I will update you shortly.']; typeOnLaptop(sn[+el.getAttribute('data-i')]); return true; }
      case 'kbSnipAdd': { var t = prompt('Snippet text'); if (t && t.trim()) { var s2 = O.S(); s2.snippets = (s2.snippets || ['OrderQ is $100 a month with all services included.', 'Our support replies within 24 hours.', 'Thanks, I will update you shortly.']).concat([t.trim()]); O.save(); O.render(); } return true; }
      case 'kbKey': O.push({ type: 'key', combo: kk }, { timeout: 10000 }).then(function (r) { if (!r.ok) failed(r); else O.haptic('tick'); }); return true;
      case 'kbLink': { var lk = (O.S().deckLinks || [])[+el.getAttribute('data-i')]; if (lk) O.push({ type: 'key', url: lk.url }).then(function (r) { if (!r.ok) failed(r); }); return true; }
      case 'kbLinkAdd': { var u = prompt('Link to open on the laptop (for example https://crm.orderq.io)'); if (!u) return true; var nm = prompt('Button name', u.replace(/^https?:\/\//, '').split('/')[0]); var s3 = O.S(); s3.deckLinks = (s3.deckLinks || []).concat([{ url: /^https?:/.test(u) ? u : 'https://' + u, name: nm || u }]); O.save(); O.render(); return true; }
      case 'scrWrite': O.inkPad({ mode: 'note', onRead: function (text, pages) { var s4 = scratch(); s4.text = (s4.text ? s4.text.replace(/\s+$/, '') + '\n' : '') + text; s4.ink = (s4.ink || []).concat(pages || []); s4.updated = Date.now(); s4.by = O.S().deviceName || ''; O.save(); pushScratch(); O.render(); } }); return true;
      case 'scrClear': { if (!el._sure) { el._sure = true; O.toast('Tap Clear again to empty the scratchpad'); setTimeout(function () { el._sure = false; }, 3000); return true; } var s5 = scratch(); s5.text = ''; s5.ink = []; s5.updated = Date.now(); O.save(); pushScratch(); O.render(); return true; }
      case 'scrNote': { var s6 = scratch(); if (!s6.text.trim()) { O.toast('The scratchpad is empty'); return true; } var n = O.createNote(s6.text, 'type'); if (n && s6.ink && s6.ink.length) O.updateNote(n.id, { ink: s6.ink }); return true; }
      case 'scrTasks': { var s7 = scratch(); if (!s7.text.trim()) { O.toast('Write something first'); return true; } O.reviewTasks(s7.text, { title: 'From the scratchpad', source: 'share' }); return true; }
    }
    return prev ? prev(act, el, e) : false;
  };
  document.addEventListener('input', function (e) { if (e.target.id === 'clipq') { O.ui.clipQ = e.target.value; O.render(); var q = $('#clipq'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } } });
  setTimeout(function () { try { A().setDevicePrefs && A().setDevicePrefs(JSON.stringify({ shotsToTablet: O.S().shotsToTablet !== false, clipOn: O.S().clipOn !== false })); } catch (x) { } }, 1500);
  // pushes that arrived while the page was closed (Android keeps them for us)
  setTimeout(function () { var l = []; try { l = JSON.parse(A().pushPull ? A().pushPull() || '[]' : '[]'); } catch (e) { } l.forEach(function (m) { O.onPush(m); }); }, 2000);
})();
