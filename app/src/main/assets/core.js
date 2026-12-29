/* Orbit — core: data, task actions, dates, AI (Gemini + Groq). Shared by the Android and Windows apps. */
(function () {
  'use strict';
  var P = window.Parser;
  var O = window.O = {};
  var A = function () { return window.Android; };

  // ---------- small helpers ----------
  O.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  O.uid = function () { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  O.clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  O.haptic = function (type) { try { A().vibrate(type || 'tick'); } catch (e) { } };
  O.online = function () { try { return A().online() !== false; } catch (e) { return true; } };

  // ---------- dates ----------
  var DAY = 86400000;
  O.DAY = DAY;
  O.sod = function (t) { var d = new Date(t == null ? Date.now() : t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  O.today0 = function () { return O.sod(); };
  O.today1 = function () { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1); return d.getTime(); };
  O.addDays = function (t, n) { var d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  O.dayKey = function (t) { var d = new Date(t == null ? Date.now() : t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  O.minutesOf = function (t) { var d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
  O.atMinutes = function (day, mins) { var d = new Date(O.sod(day)); d.setHours(Math.floor(mins / 60), mins % 60, 0, 0); return d.getTime(); };
  var WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  O.WD = WD; O.MO = MO;
  O.fmtTime = function (t) {
    var d = new Date(t), h = d.getHours(), m = d.getMinutes(), ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + ('0' + m).slice(-2) + ' ' + ap;
  };
  O.fmtMins = function (mins) { return O.fmtTime(O.atMinutes(Date.now(), mins)); };
  O.fmtShortTime = function (t) { var s = O.fmtTime(t); return s.replace(':00 ', ' '); };
  O.fmtDay = function (t, long) {
    var s0 = O.today0(), d = O.sod(t), diff = Math.round((d - s0) / DAY), dt = new Date(t);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    if (diff > 1 && diff < 7) return long ? WD[dt.getDay()] : WD[dt.getDay()].slice(0, 3);
    return (long ? WD[dt.getDay()] + ', ' : WD[dt.getDay()].slice(0, 3) + ' ') + dt.getDate() + ' ' + MO[dt.getMonth()].slice(0, 3);
  };
  O.fmtWhen = function (t) {
    if (!t.due) return '';
    var day = O.fmtDay(t.due), time = O.hasTime(t) ? O.fmtTime(t.due) : '';
    if (day === 'Today') return time || 'Today';
    return time ? day + ' ' + time : day;
  };
  O.hasTime = function (t) { return t.due ? (t.hasTime == null ? true : !!t.hasTime) : false; };
  O.greeting = function () { var h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

  // ---------- defaults & data ----------
  O.DEFAULTS = {
    name: '', apiKey: '', groqKey: '', model: '', models: [], modelsAt: 0, groqModels: [], groqModelsAt: 0, noThinkingCfg: false,
    areas: null, keywords: null, fixes: null, people: [], defaultTime: '09:00', defaultEarly: 15,
    summaryOn: true, summaryTime: '20:00', carryOver: true, quietOn: true, quietStart: '23:00', quietEnd: '07:00',
    theme: 'auto', lang: 'auto', autoBackup: true, context: '', contextName: '', contextTerms: [], setupDone: false, weekend: [6],
    deviceName: '', paymentsNoticeDone: false,
    notesFont: 'hand', notesPaper: 'lined', notesSize: 'm', notesTint: true, notesTidy: 'full', notesKeepRaw: true, notesMicNote: true, notesDefaultArea: '',
    city: 'Kathmandu', units: 'c', cityGeo: null,
    focusMins: 25, focusBreaks: true, focusQuiet: true, focusRounds: 2, focusQuietUntil: 0
  };
  O.data = null;

  O.load = function () {
    var raw = '';
    try { raw = A().load() || ''; } catch (e) { }
    var d = null;
    if (raw) { try { d = JSON.parse(raw); } catch (e) { d = null; } }
    if (!d || typeof d !== 'object') d = { version: 4, tasks: [], settings: {} };
    O.data = O.migrate(d);
    O.applySettings();
  };

  O.migrate = function (d) {
    d.tasks = Array.isArray(d.tasks) ? d.tasks.filter(function (t) { return t && t.id; }) : [];
    var s = d.settings && typeof d.settings === 'object' ? d.settings : {};
    var fresh = !d.version || d.version < 4;
    Object.keys(O.DEFAULTS).forEach(function (k) { if (!(k in s)) s[k] = O.clone(O.DEFAULTS[k]); });
    if (fresh) {
      if (typeof s.defaultEarly !== 'number') s.defaultEarly = 15;
      if (s.apiKey) s.setupDone = false; // show the welcome once so the Groq key can be added
      if (s.theme === 'system') s.theme = 'auto';
    }
    if (!Array.isArray(s.areas) || !s.areas.length) s.areas = O.clone(P.DEFAULT_AREAS);
    if (!Array.isArray(s.fixes)) s.fixes = O.clone(P.DEFAULT_FIXES).map(function (f) { return { to: f.to, from: f.from, src: 'added', uses: 0 }; });
    var now = Date.now();
    d.tasks.forEach(function (t) {
      if (!t.created) t.created = t.createdAt || now;
      if (!t.updated) t.updated = t.created;
      if (t.subtasks && t.subtasks.length && fresh) {
        var lines = t.subtasks.map(function (x) { return '• ' + (x.title || x.text || x); }).join('\n');
        t.notes = (t.notes ? t.notes + '\n' : '') + lines;
        t.subtasks = [];
      }
      if (t.company && !P.areaOf(t.company) && s.areas.filter(function (a) { return a.name === t.company; }).length === 0) t.company = null;
    });
    // forget deleted tasks after 30 days (they are kept briefly so other devices learn about the delete)
    d.tasks = d.tasks.filter(function (t) { return !t.deleted || now - (t.updated || 0) < 30 * DAY; });
    d.summaries = d.summaries && typeof d.summaries === 'object' ? d.summaries : {};
    // keep 6 months of written summaries and journal entries; tasks finished more than 12 months ago move to the yearly archive
    var keepFrom = O.dayKey(O.addDays(O.sod(), -183));
    Object.keys(d.summaries).forEach(function (k) { if (k < keepFrom) delete d.summaries[k]; });
    d.journal = d.journal && typeof d.journal === 'object' ? d.journal : {};
    Object.keys(d.journal).forEach(function (k) { if (k < keepFrom) delete d.journal[k]; });
    d.habits = Array.isArray(d.habits) ? d.habits : [];
    d.checklists = Array.isArray(d.checklists) ? d.checklists : [];
    d.runs = Array.isArray(d.runs) ? d.runs : [];
    d.meetings = Array.isArray(d.meetings) ? d.meetings.filter(function (m) { return m && m.id && (!m.deleted || now - (m.updated || 0) < 30 * DAY); }) : [];
    d.mailSeen = d.mailSeen && typeof d.mailSeen === 'object' ? d.mailSeen : {};
    d.review = Array.isArray(d.review) ? d.review.filter(function (r) { return !r.done || Date.now() - (r.at || 0) < 7 * DAY; }) : [];
    d.weekly = d.weekly && typeof d.weekly === 'object' ? d.weekly : {};
    var yearAgo = now - 365 * DAY;
    // Done tasks older than a year move to a yearly archive file (searchable from Settings). Only removed once the file write succeeded.
    var old = d.tasks.filter(function (t) { return t.done && t.doneAt && t.doneAt < yearAgo && !t.repeat && !t.deleted; });
    if (old.length) {
      var byYear = {};
      old.forEach(function (t) { var y = new Date(t.doneAt).getFullYear(); (byYear[y] = byYear[y] || []).push(t); });
      var moved = [];
      Object.keys(byYear).forEach(function (y) {
        var okW = false;
        try { okW = A().archiveAppend(String(y), JSON.stringify(byYear[y])) === 'ok'; } catch (e) { okW = false; }
        if (okW) moved = moved.concat(byYear[y]);
      });
      if (moved.length) d.tasks = d.tasks.filter(function (t) { return moved.indexOf(t) < 0; });
      O.archivedNow = moved.length;
    }
    d.notes = Array.isArray(d.notes) ? d.notes.filter(function (n) { return n && n.id && (!n.deleted || now - (n.updated || 0) < 30 * DAY); }) : [];
    d.focus = Array.isArray(d.focus) ? d.focus.filter(function (f) { return f && f.start && now - f.start < 365 * DAY; }) : [];
    if (!Array.isArray(s.clients)) s.clients = [];
    if (!Array.isArray(s.providers)) s.providers = ['groq', 'gemini', 'cerebras', 'mistral'];
    ['exportRemind', 'bsDate', 'journalOn'].forEach(function (k) { if (s[k] == null) s[k] = true; });
    if (!s.startView) s.startView = 'home';
    d.version = 4;
    d.settings = s;
    return d;
  };

  O.S = function () { return O.data.settings; };
  O.applySettings = function () { P.setAreas(O.S().areas); if (P.setClients) P.setClients(O.S().clients); };
  // Client tags: remember every client mentioned so #taa autocompletes to "Taaza Bistro" and the sidebar can list them.
  var CLIENT_COLORS = ['#E07A2F', '#D94F70', '#1F8FA8', '#7C5CE0', '#2F9460', '#B7791F', '#0B8574', '#6B7280'];
  O.ensureClients = function (tags) {
    var s = O.S(), changed = false;
    (tags || []).forEach(function (n) {
      if (!n) return;
      if (!s.clients.some(function (c) { return c.name.toLowerCase() === String(n).toLowerCase(); })) { s.clients.push({ name: n, color: CLIENT_COLORS[s.clients.length % CLIENT_COLORS.length] }); changed = true; }
    });
    if (changed && P.setClients) P.setClients(s.clients);
  };
  O.clientColor = function (n) { var c = (O.S().clients || []).filter(function (x) { return x.name === n; })[0]; return c ? c.color : '#8A857B'; };

  var saveTimer = null;
  O.save = function (now) {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    var go = function () { saveTimer = null; try { A().save(JSON.stringify(O.data)); } catch (e) { } };
    if (now) go(); else saveTimer = setTimeout(go, 120);
  };
  O.flush = function () { if (saveTimer) O.save(true); };

  // ---------- text matching (search and Ask Orbit) ----------
  O.norm = function (s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/\bn\b/g, 'and').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim(); };
  O.lev1 = function (a, b) { // true if edit distance is 0 or 1
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, e = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    return e + (a.length - i) + (b.length - j) <= 1;
  };

  // ---------- task queries ----------
  O.all = function () { return O.data.tasks.filter(function (t) { return !t.deleted; }); };
  O.get = function (id) { for (var i = 0; i < O.data.tasks.length; i++) if (O.data.tasks[i].id === id) return O.data.tasks[i]; return null; };
  O.open = function () { return O.all().filter(function (t) { return !t.done; }); };
  O.area = function (name) { for (var i = 0; i < O.S().areas.length; i++) if (O.S().areas[i].name === name) return O.S().areas[i]; return null; };
  O.color = function (name) { var a = O.area(name); return a ? a.color : '#8A857B'; };
  O.areaLabel = function (t) { return t.company ? t.company + (t.department ? ' › ' + t.department : '') : ''; };
  O.byDue = function (a, b) { return (a.due || 0) - (b.due || 0) || (a.created || 0) - (b.created || 0); };

  O.todayList = function () {
    var s0 = O.today0(), s1 = O.today1();
    return O.all().filter(function (t) {
      if (t.done) return t.doneAt >= s0 && t.doneAt < s1;   // anything finished today counts, as on Home and Summary
      return t.due && t.due < s1;
    });
  };
  O.isCarried = function (t) { return !t.done && t.due && t.due < O.today0(); };
  O.carriedDays = function (t) { return t.due ? Math.max(0, Math.round((O.today0() - O.sod(t.due)) / DAY)) : 0; };
  O.inboxList = function () { return O.open().filter(function (t) { return !t.due || t.inbox; }).sort(function (a, b) { return (b.created || 0) - (a.created || 0); }); };
  O.upcomingList = function () { var s1 = O.today1(); return O.open().filter(function (t) { return t.due && t.due >= s1; }).sort(O.byDue); };
  O.counts = function () {
    var today = O.todayList(), open = today.filter(function (t) { return !t.done; });
    return { today: open.length, done: today.length - open.length, total: today.length, inbox: O.inboxList().length, upcoming: O.upcomingList().length, carried: open.filter(O.isCarried).length };
  };
  // The week starts on Sunday everywhere (Today, Weekly review).
  O.weekStart = function (d) { var x = O.sod(d || Date.now()); return O.addDays(x, -new Date(x).getDay()); };
  O.areaCounts = function () {
    var out = {};
    O.open().forEach(function (t) {
      if (!t.company) return;
      var a = out[t.company] || (out[t.company] = { n: 0, subs: {} });
      a.n++;
      if (t.department) a.subs[t.department] = (a.subs[t.department] || 0) + 1;
    });
    return out;
  };

  // ---------- task changes (with undo) ----------
  var undoSnap = null;
  O.snapshot = function (ids, label) {
    var snap = { label: label, items: ids.map(function (id) { var t = O.get(id); return t ? O.clone(t) : { id: id, __new: true }; }), extra: [] };
    undoSnap = snap;
    return snap;
  };
  O.undo = function (snap) {
    snap = snap || undoSnap;
    if (!snap) return false;
    snap.items.forEach(function (old) {
      var i = O.data.tasks.findIndex(function (t) { return t.id === old.id; });
      if (old.__new) { if (i >= 0) { O.data.tasks[i].deleted = true; O.data.tasks[i].updated = Date.now(); } }
      else { old.updated = Date.now(); if (i >= 0) O.data.tasks[i] = old; else O.data.tasks.push(old); }
    });
    (snap.extra || []).forEach(function (id) {
      var t = O.get(id);
      if (t) { t.deleted = true; t.updated = Date.now(); }
    });
    if (undoSnap === snap) undoSnap = null;
    O.save();
    return true;
  };

  O.makeTask = function (f, source) {
    var now = Date.now();
    var t = {
      id: O.uid(), title: String(f.title || '').trim() || 'Untitled', notes: f.notes || '', company: f.company || null, department: f.department || null,
      due: f.due || null, hasTime: f.due ? !!f.hasTime : false, remind: f.remind !== false, early: f.early == null ? null : f.early,
      repeat: f.repeat || null, priority: f.priority ? 1 : 0, person: f.person || null, minutes: f.minutes || null,
      done: false, doneAt: 0, created: now, updated: now, source: source || 'type', original: f.original || '', inbox: !!f.inbox
    };
    if (f.noteId) t.noteId = f.noteId;
    if (f.tags && f.tags.length) { t.tags = f.tags.slice(0, 4); O.ensureClients(t.tags); }
    if (f.waiting && t.person) t.waiting = true;
    if (f.checklist) t.checklist = f.checklist;
    if (f.meetingId) t.meetingId = f.meetingId;
    if (f.mailId) { t.mailId = f.mailId; t.mailLink = f.mailLink || ''; }
    if (!t.company && !t.due) t.inbox = true;
    return t;
  };
  O.addTasks = function (list, source) {
    var ids = [];
    list.forEach(function (f) { var t = O.makeTask(f, source); O.data.tasks.push(t); ids.push(t.id); });
    O.save();
    return ids;
  };
  O.update = function (id, patch) {
    var t = O.get(id);
    if (!t) return null;
    Object.keys(patch).forEach(function (k) { t[k] = patch[k]; });
    if (patch.tags && patch.tags.length) O.ensureClients(patch.tags);
    if ('due' in patch && !patch.due) t.hasTime = false;
    if (t.company && t.due && t.inbox && !('inbox' in patch)) t.inbox = false;
    t.updated = Date.now();
    O.save();
    return t;
  };
  O.complete = function (id, done) {
    var t = O.get(id);
    if (!t) return null;
    var now = Date.now();
    if (done === false) { t.done = false; t.doneAt = 0; t.updated = now; O.save(); return t; }
    if (t.repeat && t.due) {
      var rec = O.clone(t);
      rec.id = O.uid(); rec.done = true; rec.doneAt = now; rec.repeat = null; rec.repeatOf = t.id; rec.remind = false; rec.updated = now; rec.created = now;
      O.data.tasks.push(rec);
      t.due = P.nextDue(t.due, t.repeat, now, O.S().weekend);
      t.updated = now;
      O.save();
      return rec;
    }
    t.done = true; t.doneAt = now; t.updated = now;
    O.save();
    return t;
  };
  O.remove = function (id) { var t = O.get(id); if (t) { t.deleted = true; t.updated = Date.now(); O.save(); } };

  // Move to a day, keeping the time of day if the task had one.
  O.moveToDay = function (id, day) {
    var t = O.get(id);
    if (!t) return;
    var mins = t.due && O.hasTime(t) ? O.minutesOf(t.due) : null;
    var parts = (O.S().defaultTime || '09:00').split(':');
    var def = (+parts[0] || 9) * 60 + (+parts[1] || 0);
    O.update(id, { due: O.atMinutes(day, mins == null ? def : mins), hasTime: mins != null, inbox: false });
  };
  O.snooze = function (id, kind) {
    var t = O.get(id);
    if (!t) return;
    var now = Date.now();
    // an hour later than planned; an hour from now if it's already due or has no time
    if (kind === 'hour') O.update(id, { due: Math.max(now, O.hasTime(t) ? t.due : 0) + 3600000, hasTime: true, inbox: false });
    else if (kind === 'tonight') O.update(id, { due: O.atMinutes(now, 20 * 60), hasTime: true, inbox: false });
    else O.moveToDay(id, O.addDays(O.today0(), 1));
  };

  // ---------- dictionary (learned spellings) ----------
  O.learnFix = function (from, to) {
    from = String(from || '').trim().toLowerCase(); to = String(to || '').trim();
    if (!from || !to || from === to.toLowerCase() || from.length > 40 || to.length > 40) return null;
    var fixes = O.S().fixes, hit = null;
    fixes.forEach(function (f) { if (f.to.toLowerCase() === to.toLowerCase()) hit = f; });
    if (hit) { if (hit.from.indexOf(from) < 0) hit.from.push(from); }
    else { hit = { to: to, from: [from], src: 'learned', uses: 0, at: Date.now() }; fixes.push(hit); }
    O.save();
    return hit;
  };
  // Compare an old and a corrected title: one changed run of 1–3 words becomes a learned spelling.
  O.diffFix = function (oldT, newT) {
    var a = String(oldT).split(/\s+/), b = String(newT).split(/\s+/);
    if (!a.length || !b.length) return null;
    var i = 0, same = function (x, y, k) { return k === 0 ? x.toLowerCase() === y.toLowerCase() : x === y; };
    while (i < a.length && i < b.length && same(a[i], b[i], i)) i++;
    var ja = a.length - 1, jb = b.length - 1;
    while (ja >= i && jb >= i && a[ja] === b[jb]) { ja--; jb--; }
    var from = a.slice(i, ja + 1).join(' '), to = b.slice(i, jb + 1).join(' ');
    if (!from || !to || ja - i > 2 || jb - i > 2) return null;
    if (!/[A-Z0-9&]/.test(to) || from.toLowerCase() === to.toLowerCase()) return null;
    return { from: from.replace(/[.,!?]+$/, ''), to: to.replace(/[.,!?]+$/, '') };
  };

  // ---------- AI ----------
  var waiting = {}, seq = 0;
  window.App = window.App || {};
  window.App.onAI = function (id, ok, body) { var cb = waiting[id]; if (cb) { delete waiting[id]; cb(!!ok, body || ''); } };
  function call(method, args, guardMs) {
    return new Promise(function (resolve) {
      var id = 'r' + (++seq);
      var timer = setTimeout(function () { if (waiting[id]) { delete waiting[id]; resolve({ ok: false, body: 'timeout' }); } }, guardMs || 30000);
      waiting[id] = function (ok, body) { clearTimeout(timer); resolve({ ok: ok, body: body }); };
      try { A()[method].apply(A(), [id].concat(args)); }
      catch (e) { clearTimeout(timer); delete waiting[id]; resolve({ ok: false, body: 'bridge: ' + e.message }); }
    });
  }
  O.call = call;

  function errKind(body) {
    var b = String(body || '');
    if (/^No connection|offline|Unable to resolve|timeout/i.test(b)) return /timeout/i.test(b) ? 'slow' : 'offline';
    if (/^HTTP 40[13]/.test(b)) return 'key';
    if (/^HTTP 429/.test(b)) return 'busy';
    if (/^HTTP (5\d\d|404)/.test(b) || /overloaded|unavailable/i.test(b)) return 'busy';
    if (/^HTTP 400/.test(b) && /thinking/i.test(b)) return 'thinking';
    if (/^HTTP 400/.test(b)) return 'bad';
    return 'other';
  }
  O.errKind = errKind;
  O.friendlyError = function (kind, who) {
    return kind === 'offline' ? 'No internet connection' : kind === 'key' ? (who || 'AI') + ' key isn\'t working' : kind === 'busy' ? (who || 'AI') + ' is busy right now' : kind === 'slow' ? (who || 'AI') + ' took too long' : 'AI couldn\'t answer';
  };

  function liteFirst(raw) {
    var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    var names = (data.models || []).filter(function (m) {
      var n = m.name || '';
      return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0 && /gemini/.test(n) && /flash/.test(n) && !/image|tts|live|audio|embed|vision|thinking|exp|robotics|computer|native/.test(n);
    }).map(function (m) { return m.name.replace(/^models\//, ''); });
    function ver(n) { var m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? parseFloat(m[1]) : 0; }
    function score(n) { return (/preview/.test(n) ? 100 : 0) + (/lite/.test(n) ? 0 : 10) + (/latest/.test(n) ? -1 : 0); }
    names.sort(function (a, b) { return score(a) - score(b) || ver(b) - ver(a) || a.length - b.length; });
    var out = [];
    names.forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); });
    return out.slice(0, 6);
  }
  var FALLBACK_GEMINI = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
  var FALLBACK_GROQ = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b'];

  O.geminiModels = function () {
    var s = O.S();
    if (s.models && s.models.length && Date.now() - (s.modelsAt || 0) < 3 * DAY) return Promise.resolve(order(s.models, s.model));
    return call('listModels', [s.apiKey], 20000).then(function (r) {
      if (r.ok) { try { var l = liteFirst(r.body); if (l.length) { s.models = l; s.modelsAt = Date.now(); O.save(); } } catch (e) { } }
      return order(s.models && s.models.length ? s.models : FALLBACK_GEMINI, s.model);
    });
  };
  O.groqModels = function () {
    var s = O.S();
    if (s.groqModels && s.groqModels.length && Date.now() - (s.groqModelsAt || 0) < 3 * DAY) return Promise.resolve(s.groqModels.slice());
    return call('groqModels', [s.groqKey], 20000).then(function (r) {
      if (r.ok) { try { var l = P.rankGroq(r.body); if (l.length) { s.groqModels = l; s.groqModelsAt = Date.now(); O.save(); } s.groqAll = (JSON.parse(r.body).data || []).map(function (m) { return m.id; }); } catch (e) { } }
      return (s.groqModels && s.groqModels.length ? s.groqModels : FALLBACK_GROQ).slice();
    });
  };
  function order(list, first) { var l = list.slice(); if (first && l.indexOf(first) > 0) { l.splice(l.indexOf(first), 1); l.unshift(first); } return l; }

  function geminiBody(prompt, model, audio) {
    var cfg = P.genConfig({ model: model, noThinkingCfg: O.S().noThinkingCfg });
    return { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: cfg };
  }

  // Runs a prompt on Gemini (trying models in order), then Groq. Resolves {ok, body, via, kind}.
  O.ask = function (prompt, opts) {
    opts = opts || {};
    var s = O.S(), tried = [], lastKind = 'nokey';
    function tryGemini() {
      if (!s.apiKey || opts.skipGemini) return Promise.resolve(null);
      return O.geminiModels().then(function (models) {
        models = models.slice(0, 3);
        if (opts.light) { var lite = models.filter(function (m) { return /lite/.test(m); }); if (lite.length) models = lite.concat(models.filter(function (m) { return lite.indexOf(m) < 0; })); }
        var i = 0, thinkingRetried = false;
        function next() {
          if (i >= models.length) return null;
          var m = models[i];
          return call('gemini', [s.apiKey, m, JSON.stringify(geminiBody(prompt, m)), opts.timeout || 15000], (opts.timeout || 15000) + 5000).then(function (r) {
            if (r.ok) { if (s.model !== m) { s.model = m; O.save(); } return { ok: true, body: r.body, via: 'Gemini' }; }
            var k = errKind(r.body); lastKind = k; tried.push('Gemini ' + m + ': ' + k);
            if (k === 'thinking' && !thinkingRetried) { thinkingRetried = true; s.noThinkingCfg = true; O.save(); return next(); }
            if (k === 'key' || k === 'offline') return null;
            i++;
            return next();
          });
        }
        return next();
      });
    }
    function tryGroq() {
      if (!s.groqKey || opts.skipGroq) return Promise.resolve(null);
      return O.groqModels().then(function (models) {
        models = models.slice(0, 2);
        // light jobs (reading look-ups) go to a small model first, which has its own limits, so task capture keeps its quota
        if (opts.light) { var lite = (s.groqAll || []).filter(function (m) { return /llama-3\.1-8b-instant|gpt-oss-20b|llama-4-scout/.test(m); }); if (lite.length) models = [lite[0]].concat(models.filter(function (m) { return m !== lite[0]; })); }
        var i = 0;
        function next() {
          if (i >= models.length) return null;
          var m = models[i];
          var body = { model: m, messages: [{ role: 'user', content: prompt }], temperature: 0.2, response_format: { type: 'json_object' } };
          if (/gpt-oss/.test(m)) body.reasoning_effort = 'low';
          return call('groq', [s.groqKey, JSON.stringify(body), opts.timeout || 15000], (opts.timeout || 15000) + 5000).then(function (r) {
            if (r.ok) return { ok: true, body: r.body, via: 'Groq' };
            var k = errKind(r.body); lastKind = k; tried.push('Groq ' + m + ': ' + k);
            if (k === 'key' || k === 'offline') return null;
            i++;
            return next();
          });
        }
        return next();
      });
    }
    // Cerebras and Mistral speak the same chat format as Groq; the native side knows their addresses.
    function tryCompat(name) {
      var key = name === 'cerebras' ? s.cerebrasKey : s.mistralKey;
      if (!key || opts['skip' + name]) return Promise.resolve(null);
      return O.compatModels(name).then(function (models) {
        var i = 0;
        function next() {
          if (i >= models.length) return null;
          var m = models[i];
          var pr = name === 'cerebras' && prompt.length > 24000 ? prompt.slice(0, 24000) : prompt;
          var body = { model: m, messages: [{ role: 'user', content: pr }], temperature: 0.2, response_format: { type: 'json_object' } };
          if (/gpt-oss/.test(m)) body.reasoning_effort = 'low';
          return call('chat', [name, key, JSON.stringify(body), opts.timeout || 15000], (opts.timeout || 15000) + 5000).then(function (r) {
            var who = name === 'cerebras' ? 'Cerebras' : 'Mistral';
            if (r.ok) return { ok: true, body: r.body, via: who };
            var k = errKind(r.body); lastKind = k; tried.push(who + ' ' + m + ': ' + k);
            if (k === 'key' || k === 'offline') return null;
            i++;
            return next();
          });
        }
        return next();
      });
    }
    var fns = { gemini: tryGemini, groq: tryGroq, cerebras: function () { return tryCompat('cerebras'); }, mistral: function () { return tryCompat('mistral'); } };
    var orderList = (s.providers || ['groq', 'gemini', 'cerebras', 'mistral']).filter(function (k) { return fns[k]; });
    // Gemini usually sorts best, so it goes first for organising unless you put another brain above it; Groq leads for speed when asked.
    if (opts.only) orderList = [opts.only];
    if (opts.groqFirst) { orderList = orderList.filter(function (k) { return k !== 'groq'; }); orderList.unshift('groq'); }
    var chain = Promise.resolve(null);
    orderList.forEach(function (k) { chain = chain.then(function (r) { return r || fns[k](); }); });
    return chain.then(function (r) { return r || { ok: false, kind: lastKind, tried: tried }; });
  };

  O.provKey = function (k) { var s = O.S(); return k === 'groq' ? s.groqKey : k === 'gemini' ? s.apiKey : k === 'cerebras' ? s.cerebrasKey : k === 'mistral' ? s.mistralKey : ''; };
  var COMPAT_FALLBACK = { cerebras: ['gpt-oss-120b', 'llama-3.3-70b', 'llama3.1-8b'], mistral: ['mistral-small-latest', 'open-mistral-nemo'] };
  O.compatModels = function (name) {
    var s = O.S(), ck = name + 'Models';
    if (name === 'mistral') return Promise.resolve(COMPAT_FALLBACK.mistral.slice());
    if (s[ck] && s[ck].length && Date.now() - (s[ck + 'At'] || 0) < 3 * DAY) return Promise.resolve(s[ck].slice(0, 3));
    return call('chatModels', [name, s.cerebrasKey], 15000).then(function (r) {
      if (r.ok) {
        try {
          var ids = (JSON.parse(r.body).data || []).map(function (m) { return m.id; });
          var rank = function (id) { return /gpt-oss-120b/.test(id) ? 0 : /llama-3\.3-70b/.test(id) ? 1 : /qwen-3.*(235|32)b/.test(id) ? 2 : /llama/.test(id) ? 3 : 4; };
          ids.sort(function (a, b) { return rank(a) - rank(b); });
          if (ids.length) { s[ck] = ids; s[ck + 'At'] = Date.now(); O.save(); }
        } catch (e) { }
      }
      return (s[ck] && s[ck].length ? s[ck] : COMPAT_FALLBACK[name]).slice(0, 3);
    });
  };

  // ---------- reading pictures (screenshots, photos) ----------
  // images: [{ mime, b64 }]. Gemini first, then a Groq vision model, then Mistral's vision model.
  O.askVision = function (prompt, images, opts) {
    opts = opts || {};
    var s = O.S(), tried = [], lastKind = 'nokey';
    function gem() {
      if (!s.apiKey) return Promise.resolve(null);
      return O.geminiModels().then(function (models) {
        models = models.slice(0, 2);
        var i = 0;
        function next() {
          if (i >= models.length) return null;
          var m = models[i];
          var body = geminiBody(prompt, m);
          images.forEach(function (im) { body.contents[0].parts.push({ inlineData: { mimeType: im.mime || 'image/jpeg', data: im.b64 } }); });
          return call('gemini', [s.apiKey, m, JSON.stringify(body), 40000], 45000).then(function (r) {
            if (r.ok) return { ok: true, body: r.body, via: 'Gemini' };
            var k = errKind(r.body); lastKind = k; tried.push('Gemini: ' + k);
            if (k === 'key' || k === 'offline') return null;
            i++; return next();
          });
        }
        return next();
      });
    }
    function compatVision(name, key, models) {
      if (!key) return Promise.resolve(null);
      var i = 0;
      function next() {
        if (i >= models.length) return null;
        var content = [{ type: 'text', text: prompt }].concat(images.slice(0, name === 'groq' ? 5 : 8).map(function (im) { return { type: 'image_url', image_url: { url: 'data:' + (im.mime || 'image/jpeg') + ';base64,' + im.b64 } }; }));
        var body = { model: models[i], messages: [{ role: 'user', content: content }], temperature: 0.2, response_format: { type: 'json_object' } };
        return call(name === 'groq' ? 'groq' : 'chat', name === 'groq' ? [key, JSON.stringify(body), 40000] : [name, key, JSON.stringify(body), 40000], 45000).then(function (r) {
          if (r.ok) return { ok: true, body: r.body, via: name === 'groq' ? 'Groq' : 'Mistral' };
          var k = errKind(r.body); lastKind = k; tried.push(name + ' ' + models[i] + ': ' + k);
          if (k === 'key' || k === 'offline') return null;
          i++; return next();
        });
      }
      return next();
    }
    function groqVisionModels() {
      var list = s.groqAll || [];
      var v = list.filter(function (id) { return /vision|scout|maverick|qwen3\.[5-9]|qwen-?vl|llava/i.test(id); });
      return v.length ? v.slice(0, 3) : ['meta-llama/llama-4-scout-17b-16e-instruct', 'meta-llama/llama-4-maverick-17b-128e-instruct'];
    }
    return gem().then(function (r) { return r || compatVision('groq', s.groqKey, groqVisionModels()); })
      .then(function (r) { return r || compatVision('mistral', s.mistralKey, ['pixtral-12b-latest', 'mistral-small-latest']); })
      .then(function (r) { return r || { ok: false, kind: lastKind, tried: tried }; });
  };


  // Text → structured result {action, tasks, edits, answer, ...}
  O.organize = function (text, mode, exclude) {
    var s = O.S();
    var settings = aiSettings();
    exclude = exclude || [];
    var open = O.open().filter(function (t) { return exclude.indexOf(t.id) < 0; }).sort(O.byDue).slice(0, 80);
    var prompt = P.geminiPrompt(text, mode || 'text', new Date(), settings, open);
    return O.ask(prompt, { timeout: mode === 'dump' ? 30000 : 15000 }).then(function (r) {
      if (!r.ok) return r;
      try {
        var own = !mode || mode === 'text' || mode === 'dump';   // typed or spoken here, not a shared message
        var res = P.parseGemini(r.body, new Date(), settings, own ? { text: text } : null);
        res.tasks.forEach(function (t) { if (t.duplicateOf && (exclude.indexOf(t.duplicateOf) >= 0 || !O.get(t.duplicateOf))) t.duplicateOf = null; });
        res.ok = true; res.via = r.via; return res;
      }
      catch (e) { return { ok: false, kind: 'other', error: e.message }; }
    });
  };
  // Audio (last recording or a queued one) → result, via Gemini (used when Groq can't transcribe).
  O.audioToTasks = function (source, mode) {
    var s = O.S();
    if (!s.apiKey) return Promise.resolve({ ok: false, kind: 'nokey' });
    var settings = aiSettings();
    var prompt = P.geminiPrompt('', 'voice', new Date(), settings, O.open().sort(O.byDue).slice(0, 80));
    if (mode === 'dump') prompt = prompt.replace('Then decide what the user wants', 'This is a long brain dump: split it into separate tasks and put details that are not tasks into notes. Then decide what the user wants');
    return O.geminiModels().then(function (models) {
      var i = 0;
      function next() {
        if (i >= Math.min(models.length, 3)) return { ok: false, kind: 'busy' };
        var m = models[i];
        var cfg = P.genConfig({ model: m, noThinkingCfg: s.noThinkingCfg });
        return call('geminiAudio', [source || 'last', s.apiKey, m, prompt, JSON.stringify(cfg)], 70000).then(function (r) {
          if (r.ok) { try { var res = P.parseGemini(r.body, new Date(), settings, {}); res.ok = true; res.via = 'Gemini'; return res; } catch (e) { return { ok: false, kind: 'other' }; } }
          var k = errKind(r.body);
          if (k === 'key' || k === 'offline') return { ok: false, kind: k };
          if (k === 'thinking') { s.noThinkingCfg = true; }
          i++;
          return next();
        });
      }
      return next();
    });
  };
  function aiSettings() {
    var s = O.S();
    return { keywords: s.keywords, fixes: s.fixes, people: s.people, defaultTime: s.defaultTime, weekend: s.weekend, context: s.context, contextTerms: s.contextTerms, noThinkingCfg: s.noThinkingCfg };
  }
  O.aiSettings = aiSettings;
  O.hasAI = function () { var s = O.S(); return !!(s.apiKey || s.groqKey || s.cerebrasKey || s.mistralKey); };
  O.parseLocal = function (text) { return P.parseTask(text, new Date(), aiSettings()); };
  O.splitLocal = function (text) { return P.splitTasks(text).map(function (x) { return O.parseLocal(x); }); };
  O.speechHint = function () { return P.speechHint(aiSettings()); };
  O.speechLang = function () { var l = O.S().lang; return l === 'en' ? 'en' : l === 'ne' ? 'ne' : ''; };

  // Pulls key names out of the context file for the speech hint (capitalised words and phrases that repeat).
  O.extractTerms = function (text) {
    var counts = {}, out = [];
    String(text || '').replace(/\b([A-Z][A-Za-z0-9&']+(?:\s+(?:&\s+)?[A-Z][A-Za-z0-9']+){0,3})\b/g, function (m) {
      var k = m.trim();
      if (k.length < 3 || /^(The|This|That|These|When|What|Where|Which|With|From|Into|Each|Every|They|There|Their|Then|And|But|For|You|Your|Our|We|It|In|On|At|To|Of|A|An|If|Or|As|By|Is|Are|Be|Do|Not|All|Any|Can|Will|May|Also|Note|Notes|Use|See|Yes|No)$/.test(k)) return m;
      counts[k] = (counts[k] || 0) + 1;
      return m;
    });
    Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).forEach(function (k) { if (out.length < 80) out.push(k); });
    return out;
  };

  // ---------- notes ----------
  O.notes = function () { return (O.data.notes || []).filter(function (n) { return !n.deleted; }); };
  O.note = function (id) { var l = O.data.notes || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; };
  O.addNote = function (f) {
    var now = Date.now();
    var n = { id: 'n' + now.toString(36) + Math.random().toString(36).slice(2, 6), title: f.title || firstWords(f.raw || f.body || ''), body: f.body || f.raw || '', raw: f.raw || '', area: f.area || null, department: f.department || null,
      created: now, updated: now, pinned: false, source: f.source || 'type', seconds: f.seconds || 0, tasks: [], tidied: !!f.tidied };
    O.data.notes.push(n);
    O.save();
    return n;
  };
  O.updateNote = function (id, patch) { var n = O.note(id); if (!n) return null; Object.keys(patch).forEach(function (k) { n[k] = patch[k]; }); n.updated = Date.now(); O.save(); return n; };
  O.removeNote = function (id) { var n = O.note(id); if (n) { n.deleted = true; n.updated = Date.now(); O.save(); } };
  function firstWords(t) { var w = String(t).replace(/\s+/g, ' ').trim().split(' ').slice(0, 7).join(' '); return w ? w.charAt(0).toUpperCase() + w.slice(1) : 'Note'; }
  O.firstWords = firstWords;
  // Ask the AI for a title, area and (if Full tidy is on) a clean version of the note. Your own words stay in "raw".
  O.tidyNote = function (id, manual) {
    var n = O.note(id), s = O.S();
    if (!n || (s.notesTidy === 'off' && !manual)) return Promise.resolve({ ok: false, kind: 'other' });
    if (!O.hasAI()) return Promise.resolve({ ok: false, kind: 'nokey' });
    if (!O.online()) return Promise.resolve({ ok: false, kind: 'offline' });
    var prompt = P.notePrompt(n.raw || n.body, aiSettings(), s.notesTidy === 'title' ? 'title' : 'full');
    return O.ask(prompt, { timeout: 30000 }).then(function (r) {
      if (!r.ok) return r;
      try {
        var x = P.parseNote(r.body), cur = O.note(id);
        if (!cur) return { ok: false };
        var patch = { tidied: true };
        if (x.title) patch.title = x.title;
        if (x.area && !cur.areaSet) { patch.area = x.area; patch.department = x.department; }
        else if (!cur.area && s.notesDefaultArea) patch.area = s.notesDefaultArea;
        if (s.notesTidy === 'full' && x.body && !cur.edited) patch.body = x.body;
        O.updateNote(id, patch);
        return { ok: true, via: r.via };
      } catch (e) { return { ok: false, kind: 'bad' }; }
    });
  };

  // ---------- focus sessions ----------
  O.focusList = function (from, to) { return (O.data.focus || []).filter(function (f) { return f.start >= from && f.start < to; }); };
  O.focusMinutes = function (from, to) { return O.focusList(from, to).reduce(function (a, f) { return a + (f.minutes || 0); }, 0); };
  O.fmtDur = function (m) { m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' m' : '') : m + ' m'; };

  // ---------- weather (Open-Meteo, no key; cached 30 min) ----------
  var WX = {
    0: ['Clear', 'sun'], 1: ['Mostly clear', 'sun'], 2: ['Partly cloudy', 'pc'], 3: ['Cloudy', 'cloud'], 45: ['Fog', 'cloud'], 48: ['Fog', 'cloud'],
    51: ['Light drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Drizzle', 'rain'], 56: ['Freezing drizzle', 'rain'], 57: ['Freezing drizzle', 'rain'],
    61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'], 66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
    71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow', 'snow'], 80: ['Showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'rain'],
    85: ['Snow showers', 'snow'], 86: ['Snow showers', 'snow'], 95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm', 'storm'], 99: ['Thunderstorm', 'storm']
  };
  O.wx = function (code, isDay) { var w = WX[code] || ['—', 'cloud']; var k = w[1]; if (isDay === 0 && (k === 'sun' || k === 'pc')) k = k === 'sun' ? 'moon' : 'mooncloud'; return { label: w[0], icon: k }; };
  O.weather = null;
  var wxBusy = false;
  O.loadWeather = function (force) {
    var s = O.S();
    if (wxBusy) return Promise.resolve(O.weather);
    var cached = O.weather || (function () { try { return JSON.parse(localStorage.getItem('orbit-wx') || 'null'); } catch (e) { return null; } })();
    if (cached && cached.city === s.city) O.weather = cached;
    if (!force && cached && cached.city === s.city && Date.now() - cached.at < 30 * 60000) return Promise.resolve(cached);
    if (!s.city || !O.online()) return Promise.resolve(O.weather);
    wxBusy = true;
    var geo = s.cityGeo && s.cityGeo.name && s.cityGeo.q === s.city ? Promise.resolve(s.cityGeo) :
      call('httpGet', ['https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(s.city)], 20000).then(function (r) {
        if (!r.ok) return null;
        var j = JSON.parse(r.body), g = j.results && j.results[0];
        if (!g) return null;
        s.cityGeo = { q: s.city, name: g.name, lat: g.latitude, lon: g.longitude, country: g.country_code || '' };
        O.save();
        return s.cityGeo;
      });
    return geo.then(function (g) {
      if (!g) { wxBusy = false; return O.weather; }
      var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + g.lat + '&longitude=' + g.lon +
        '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,is_day' +
        '&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&timezone=auto&forecast_days=6' + (s.units === 'f' ? '&temperature_unit=fahrenheit&wind_speed_unit=mph' : '');
      return call('httpGet', [url], 20000).then(function (r) {
        wxBusy = false;
        if (!r.ok) return O.weather;
        try {
          var j = JSON.parse(r.body);
          O.weather = { at: Date.now(), city: s.city, name: g.name, data: j };
          try { localStorage.setItem('orbit-wx', JSON.stringify(O.weather)); } catch (e) { }
        } catch (e) { }
        return O.weather;
      });
    }, function () { wxBusy = false; return O.weather; });
  };

  // ---------- day stats for the summary dashboard ----------
  O.dayStats = function (day) {
    var s0 = O.sod(day), s1 = O.addDays(s0, 1), all = O.all();
    var done = all.filter(function (t) { return t.done && t.doneAt >= s0 && t.doneAt < s1; });
    var isToday = s0 === O.today0();
    var planned = isToday ? O.todayList() : all.filter(function (t) { return (t.due && t.due >= s0 && t.due < s1) || (t.done && t.doneAt >= s0 && t.doneAt < s1); });
    var timedDone = done.filter(function (t) { return t.due && O.hasTime(t); });
    // timed tasks that are late and still open count against "on time" too
    var missed = all.filter(function (t) { return !t.done && t.due && O.hasTime(t) && t.due < s1 && t.due + 30 * 60000 < Date.now() && (isToday || t.due >= s0); }).length, timed = timedDone.length + missed;
    var onTime = timedDone.filter(function (t) { return t.doneAt <= t.due + 30 * 60000; }).length;
    var created = all.filter(function (t) { return t.created >= s0 && t.created < s1; });
    var hours = []; for (var h = 0; h < 24; h++) hours.push(0);
    done.forEach(function (t) { hours[new Date(t.doneAt).getHours()]++; });
    var byArea = {};
    done.forEach(function (t) { var k = t.company || 'Other'; (byArea[k] = byArea[k] || { done: 0, focus: 0 }).done++; });
    O.focusList(s0, s1).forEach(function (f) { var k = f.area || 'Other'; (byArea[k] = byArea[k] || { done: 0, focus: 0 }).focus += f.minutes || 0; });
    return {
      day: s0, done: done.length, planned: Math.max(planned.length, done.length), doneList: done,
      onTime: timed ? Math.round(onTime / timed * 100) : null, onTimeN: onTime, timed: timed, timedDone: timedDone.length,
      captured: created.length, voice: created.filter(function (t) { return t.source === 'voice'; }).length, shared: created.filter(function (t) { return t.source === 'share'; }).length,
      focus: O.focusMinutes(s0, s1), sessions: O.focusList(s0, s1).length, hours: hours, byArea: byArea
    };
  };

  // ---------- summary facts ----------
  function info(t) {
    var o = { title: t.title, area: O.areaLabel(t) };
    if (t.person) o.person = t.person;
    if (t.notes) o.notes = String(t.notes).replace(/\s+/g, ' ').slice(0, 220);
    if (t.priority) o.urgent = true;
    if (t.tags && t.tags.length) o.clients = t.tags;
    return o;
  }
  O.dayFacts = function (day) {
    var s0 = O.sod(day), s1 = O.addDays(s0, 1);
    var done = O.all().filter(function (t) { return t.done && t.doneAt >= s0 && t.doneAt < s1; });
    var open = O.open().filter(function (t) { return t.due && t.due < s1; });
    var next = O.open().filter(function (t) { return t.due && t.due >= s1 && t.due < O.addDays(s1, 1); }).sort(O.byDue);
    return {
      date: O.dayKey(s0), weekday: WD[new Date(s0).getDay()],
      done: done.map(function (t) { return info(t); }),
      still_open: open.map(function (t) { var o = info(t); o.carried_days = Math.max(0, Math.round((s0 - O.sod(t.due)) / DAY)); o.time = O.hasTime(t) ? O.fmtTime(t.due) : null; return o; }),
      waiting_on_others: O.open().filter(function (t) { return t.waiting && t.person; }).slice(0, 15).map(function (t) { var o = info(t); o.waiting_days = Math.max(0, Math.round((s1 - (t.created || s0)) / DAY)); return o; }),
      tomorrow: next.slice(0, 8).map(function (t) { var o = info(t); o.time = O.hasTime(t) ? O.fmtTime(t.due) : null; return o; }),
      focus_minutes: O.focusMinutes(s0, s1),
      weather_tomorrow: O.weatherTomorrowLine ? O.weatherTomorrowLine() : ''
    };
  };
})();
