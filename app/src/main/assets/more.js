/* Orbit 2.2 — AI services settings, start screen, history (export, merge import, archive search). Loaded after features.js. */
(function () {
  'use strict';
  var O = window.O, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var DAY = O.DAY;
  function has(fn) { try { return typeof A()[fn] === 'function'; } catch (e) { return false; } }

  // ================= AI services =================
  var PROV = {
    groq: { name: 'Groq', letter: 'G', what: 'Voice to text, and a fast backup for sorting', key: 'groqKey', url: 'https://console.groq.com/keys', ph: 'gsk_…' },
    gemini: { name: 'Gemini', letter: 'Ge', what: 'Sorts and tidies tasks, reads screenshots', key: 'apiKey', url: 'https://aistudio.google.com/apikey', ph: 'AIza…' },
    cerebras: { name: 'Cerebras', letter: 'C', what: 'Backup: about a million free words a day', key: 'cerebrasKey', url: 'https://cloud.cerebras.ai', ph: 'csk-…' },
    mistral: { name: 'Mistral', letter: 'M', what: 'Backup, and reads screenshots (Pixtral)', key: 'mistralKey', url: 'https://console.mistral.ai/api-keys', ph: 'Mistral key' }
  };
  O.renderAISettings = function () {
    var s = O.S(), order = (s.providers || ['groq', 'gemini', 'cerebras', 'mistral']).filter(function (k) { return PROV[k]; });
    Object.keys(PROV).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
    var h = '<div class="sec"><h3>AI services · tried in this order</h3><p style="font-size:12px;color:var(--faint);margin:-4px 0 6px">If one is busy or out of free quota, Orbit moves to the next. Keys stay on your devices and are left out of backups.</p>';
    h += order.map(function (k, i) {
      var p = PROV[k], on = !!s[p.key];
      return '<div class="srow provrow"><span class="provic"><b>' + p.letter + '</b><i class="' + (on ? 'on' : '') + '"></i></span><div class="sl"><b>' + (i + 1) + '. ' + p.name + '</b><small>' + esc(p.what) + '</small></div>' +
        '<span style="display:flex;gap:4px;align-items:center"><button class="btn small ghost" data-act="provUp" data-k="' + k + '" aria-label="Move ' + p.name + ' up"' + (i ? '' : ' disabled') + '>↑</button><button class="btn small ghost" data-act="provDown" data-k="' + k + '" aria-label="Move ' + p.name + ' down"' + (i < order.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button class="btn small ' + (on ? 'line' : 'accent') + '" data-act="provKey" data-k="' + k + '">' + (on ? 'Change' : 'Add key') + '</button></span></div>';
    }).join('');
    h += '</div>';
    var langLbl = '<select class="sel" data-set="lang"><option value="auto"' + (s.lang === 'auto' || !s.lang ? ' selected' : '') + '>English + Nepali</option><option value="en"' + (s.lang === 'en' ? ' selected' : '') + '>English only</option><option value="ne"' + (s.lang === 'ne' ? ' selected' : '') + '>Mostly Nepali</option></select>';
    h += '<div class="sec"><h3>Voice</h3><div class="srow"><div class="sl"><b>Speaking language</b><small>Nepali words come out as clean English</small></div>' + langLbl + '</div>' +
      '<div class="srow"><div class="sl"><b>Your name</b><small>Used in the greeting</small></div><input class="inp" data-set="name" value="' + esc(s.name || '') + '" placeholder="Name" style="width:140px;height:34px;font-size:13px"></div></div>';
    return h;
  };
  function moveProv(k, d) {
    var s = O.S(), l = (s.providers || ['groq', 'gemini', 'cerebras', 'mistral']).slice();
    var i = l.indexOf(k), j = i + d;
    if (i < 0 || j < 0 || j >= l.length) return;
    l[i] = l[j]; l[j] = k;
    s.providers = l; s.settingsAt = Date.now(); O.save(); O.render();
  }
  function keySheet(k) {
    if (k === 'groq') return O.extraKeyEditor ? O.extraKeyEditor('groq') : null;
    var p = PROV[k], s = O.S(), cur = s[p.key] || '';
    var sc = O.sheet('<div class="sheethead"><b>' + p.name + ' key</b><button class="btn ghost" data-close>Close</button></div>' +
      '<p class="sub" style="margin-top:0">' + esc(p.what) + '. Free tier.</p>' +
      '<div class="field"><label for="pk-v">Key</label><input class="inp" id="pk-v" type="password" autocomplete="off" spellcheck="false" value="' + esc(cur) + '" placeholder="' + esc(p.ph) + '"></div>' +
      '<div id="pk-st" style="font-size:12.5px;min-height:18px;color:var(--muted)"></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px"><button class="btn ghost" style="color:var(--link);padding:0" data-url="' + p.url + '">Get a free key ›</button><div style="display:flex;gap:8px">' + (cur ? '<button class="btn danger" data-remove>Remove</button>' : '') + '<button class="btn line" data-test>Test</button><button class="btn dark" data-save>Save</button></div></div>' +
      '<p style="font-size:12px;color:var(--muted);margin-top:14px;line-height:1.5">Stored only on your devices, synced over your own Wi-Fi, and never put in backups or exports.' + (k === 'gemini' ? ' On the free tier, Google may use what you send to improve its products.' : '') + '</p>');
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-url')) { try { A().openUrl(b.getAttribute('data-url')); } catch (x) { } return; }
      if (b.hasAttribute('data-remove')) { s[p.key] = ''; s.keysAt = Date.now(); O.save(); O.closeSheet(); O.render(); return; }
      var v = $('#pk-v', sc).value.trim();
      if (b.hasAttribute('data-test')) {
        $('#pk-st', sc).textContent = 'Testing…';
        var old = s[p.key]; s[p.key] = v;
        var order = s.providers; s.providers = [k];
        O.ask('Reply with JSON only: {"ok":true}', { timeout: 15000, only: k }).then(function (r) {
          s[p.key] = old; s.providers = order;
          $('#pk-st', sc).innerHTML = r.ok ? '<span style="color:var(--link);font-weight:600">✓ Works</span>' : '<span style="color:var(--coralink)">' + esc(O.friendlyError(r.kind, p.name)) + '</span>';
        });
        return;
      }
      if (b.hasAttribute('data-save')) {
        s[p.key] = v; s.keysAt = Date.now();
        if (k === 'gemini') { s.models = []; s.model = ''; }
        if (k === 'cerebras') s.cerebrasModels = null;
        O.save(); O.closeSheet(); O.render(); O.toast(p.name + ' key saved', { tick: true });
      }
    });
  }

  // ================= App: start screen =================
  O.renderAppSettings = function () {
    var s = O.S();
    return '<div class="sec"><h3>Start screen</h3><div class="srow"><div class="sl"><b>Open on</b><small>What you see when Orbit opens</small></div><span class="seg">' +
      [['home', 'Home'], ['today', 'Today']].map(function (x) { return '<button class="' + ((s.startView || 'home') === x[0] ? 'on' : '') + '" data-act="setv" data-key="startView" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</span></div>' +
      (window.Android && Android.platform && Android.platform() === 'windows' ? '<div class="srow"><div class="sl"><b>Hold Right Ctrl to speak</b><small>Works over any app: hold, speak, let go to save the task</small></div><button class="switch' + (s.pttKey !== 'off' ? ' on' : '') + '" role="switch" aria-checked="' + (s.pttKey !== 'off') + '" data-act="togglePtt"></button></div>' : '') +
      '<div class="srow"><div class="sl"><b>Time zones</b><small>Kathmandu, Eastern and Pacific on Today</small></div><button class="switch' + (s.tzStrip !== false ? ' on' : '') + '" role="switch" aria-checked="' + (s.tzStrip !== false) + '" data-act="tzToggle"></button></div>' +
      '<div class="srow"><div class="sl"><b>Nepali date</b><small>Show Bikram Sambat next to the date</small></div><button class="switch' + (s.bsDate !== false ? ' on' : '') + '" role="switch" aria-checked="' + (s.bsDate !== false) + '" data-act="toggle" data-key="bsDate"></button></div></div>';
  };

  // ================= History =================
  O.historySummary = function () {
    var s = O.S(), last = s.lastExport ? Math.round((Date.now() - s.lastExport) / DAY) : null;
    return '12 months kept · ' + (last == null ? 'never exported' : last === 0 ? 'exported today' : 'exported ' + last + ' days ago');
  };
  O.renderHistorySettings = function () {
    var s = O.S(), years = [];
    try { years = JSON.parse(A().archiveYears() || '[]'); } catch (e) { years = []; }
    var oldest = O.all().reduce(function (m, t) { return Math.min(m, t.created || Date.now()); }, Date.now());
    return '<div class="sec"><h3>History</h3>' +
      '<div class="srow"><div class="sl"><b>In the app</b><small>12 months of tasks and notes, 6 months of summaries and journal · since ' + esc(O.fmtDay(oldest, true)) + '</small></div></div>' +
      '<div class="srow"><div class="sl"><b>Archive</b><small>' + (years.length ? 'Older done tasks, by year: ' + years.join(', ') : 'Nothing archived yet. Done tasks older than a year move here.') + '</small></div>' + (years.length ? '<button class="btn small line" data-act="archiveSearch">Search</button>' : '') + '</div>' +
      '<div class="srow"><div class="sl"><b>Export history</b><small>Everything (keys left out). Import on any device: it merges, no duplicates, newest wins.</small></div><span style="display:flex;gap:6px"><button class="btn small accent" data-act="exportHistory">Export</button><button class="btn small line" data-act="importData">Import</button></span></div>' +
      '<div class="srow"><div class="sl"><b>Also save a readable copy</b><small>CSV for spreadsheets and Markdown for notes</small></div><button class="switch' + (s.exportReadable ? ' on' : '') + '" role="switch" aria-checked="' + !!s.exportReadable + '" data-act="toggle" data-key="exportReadable"></button></div>' +
      '<div class="srow"><div class="sl"><b>Remind me every 6 months</b><small>A banner on Home</small></div><button class="switch' + (s.exportRemind !== false ? ' on' : '') + '" role="switch" aria-checked="' + (s.exportRemind !== false) + '" data-act="toggle" data-key="exportRemind"></button></div></div>';
  };
  function cleanCopy() {
    var c = O.clone(O.data), st = c.settings;
    ['apiKey', 'groqKey', 'cerebrasKey', 'mistralKey'].forEach(function (k) { st[k] = ''; });
    ['syncPeers', 'syncSecret', 'googleSecret', 'googleToken', 'driveKey'].forEach(function (k) { delete st[k]; });
    return c;
  }
  O.cleanCopy = cleanCopy;
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function tasksCsv() {
    var rows = [['Title', 'Area', 'Subcategory', 'Clients', 'Person', 'Due', 'Done', 'Done at', 'Notes']];
    O.all().forEach(function (t) { rows.push([t.title, t.company || '', t.department || '', (t.tags || []).join(' '), t.person || '', t.due ? new Date(t.due).toISOString().slice(0, 16).replace('T', ' ') : '', t.done ? 'yes' : '', t.doneAt ? new Date(t.doneAt).toISOString().slice(0, 16).replace('T', ' ') : '', t.notes || '']); });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n');
  }
  function notesMd() {
    var out = ['# Orbit export · ' + O.dayKey(O.today0()), ''];
    (O.data.notes || []).filter(function (n) { return !n.deleted; }).sort(function (a, b) { return b.created - a.created; }).forEach(function (n) {
      out.push('## ' + (n.title || 'Note'), '_' + new Date(n.created).toDateString() + (n.area ? ' · ' + n.area : '') + '_', '', n.body || n.raw || '', '');
    });
    var j = O.data.journal || {};
    Object.keys(j).sort().reverse().forEach(function (k) { if (j[k].text) out.push('### Journal ' + k, j[k].text, ''); });
    return out.join('\n');
  }
  function exportHistory() {
    var name = 'orbit-history-' + O.dayKey(O.today0());
    try {
      A().exportFile(name + '.json', 'application/json', JSON.stringify(cleanCopy(), null, 1));
      if (O.S().exportReadable) {
        setTimeout(function () { try { A().exportFile(name + '-tasks.csv', 'text/csv', tasksCsv()); } catch (e) { } }, 1500);
        setTimeout(function () { try { A().exportFile(name + '-notes.md', 'text/markdown', notesMd()); } catch (e) { } }, 3000);
      }
      O.S().lastExport = Date.now(); O.save(); O.render();
    } catch (e) { O.toast('Couldn\'t export'); }
  }
  O.exportHistory = exportHistory;
  // Import = merge (same as Wi-Fi sync): new things added, changed things take the newest copy, nothing duplicated.
  var prevImport = App.onImport;
  App.onImport = function (text) {
    var d = null;
    try { d = JSON.parse(text); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.tasks) || !O.mergeRemote) return prevImport ? prevImport(text) : O.toast('That file isn\'t an Orbit backup');
    var before = O.all().length, notesBefore = (O.data.notes || []).length;
    var payload = { v: 1, tasks: d.tasks, notes: d.notes || [], focus: d.focus || [], summaries: d.summaries || {}, habits: d.habits || [], checklists: d.checklists || [], runs: d.runs || [], journal: d.journal || {}, weekly: d.weekly || {}, settings: null, settingsAt: 0 };
    // areas and clients from the file are added if missing; nothing else in your settings changes
    var s = O.S();
    if (d.settings) {
      (d.settings.areas || []).forEach(function (a) { if (a && a.name && !s.areas.some(function (x) { return x.name === a.name; })) s.areas.push(a); });
      if (d.settings.clients) O.ensureClients(d.settings.clients.map(function (c) { return c.name; }));
    }
    var n = O.mergeRemote(payload);
    O.save(); O.applySettings(); O.render();
    var addT = O.all().length - before, addN = (O.data.notes || []).length - notesBefore;
    O.toast(n ? 'Merged · ' + addT + ' new task' + (addT === 1 ? '' : 's') + (addN ? ', ' + addN + ' new note' + (addN === 1 ? '' : 's') : '') + ', the rest updated' : 'Already up to date', { tick: true, ms: 4000 });
    if (O.syncNow) setTimeout(function () { O.syncNow(false); }, 600);
  };
  function archiveSearch() {
    var years = []; try { years = JSON.parse(A().archiveYears() || '[]'); } catch (e) { }
    var st = { q: '', res: null };
    var sc = O.sheet('<div id="arc"></div>');
    function draw() {
      $('#arc', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Close</button><b>Archive</b><span style="width:50px"></span></div>' +
        '<input class="inp" id="arc-q" placeholder="Search old tasks (' + esc(years.join(', ')) + ')" value="' + esc(st.q) + '" autofocus>' +
        '<div class="stack" style="gap:4px;margin-top:10px">' + (st.res == null ? '' : st.res.length ? st.res.slice(0, 80).map(function (t) { return '<div class="prow pdone" style="cursor:default"><span class="pchk on"></span><span class="grow">' + esc(t.title) + '</span><span class="pwhen">' + esc(O.fmtDay(t.doneAt, true)) + '</span></div>'; }).join('') : '<div class="aempty">No match.</div>') + '</div>';
      var q = $('#arc-q', sc); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
    }
    var timer = null;
    draw();
    sc.addEventListener('input', function (e) {
      if (e.target.id !== 'arc-q') return;
      st.q = e.target.value; clearTimeout(timer);
      timer = setTimeout(function () {
        var q = st.q.trim().toLowerCase(); if (q.length < 2) { st.res = null; draw(); return; }
        var res = [];
        years.forEach(function (y) { try { JSON.parse(A().archiveRead(String(y)) || '[]').forEach(function (t) { if ((t.title + ' ' + (t.notes || '') + ' ' + (t.tags || []).join(' ')).toLowerCase().indexOf(q) >= 0) res.push(t); }); } catch (x) { } });
        st.res = res.sort(function (a, b) { return b.doneAt - a.doneAt; }); draw();
      }, 250);
    });
    sc.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && b.hasAttribute('data-close')) O.closeSheet(); });
  }

  // ================= actions =================
  var prev = O.extraAct;
  O.extraAct = function (act, el, e) {
    var k = el.getAttribute('data-k');
    switch (act) {
      case 'provUp': moveProv(k, -1); return true;
      case 'provDown': moveProv(k, 1); return true;
      case 'provKey': if (k === 'groq' || k === 'gemini') { O.editKey(k); } else keySheet(k); return true;
      case 'exportHistory': exportHistory(); return true;
      case 'togglePtt': { var s0 = O.S(); s0.pttKey = s0.pttKey === 'off' ? 'rctrl' : 'off'; O.save(); O.render(); return true; }
      case 'archiveSearch': archiveSearch(); return true;
    }
    return prev ? prev(act, el, e) : false;
  };
  if (O.archivedNow) setTimeout(function () { O.toast(O.archivedNow + ' old done task' + (O.archivedNow === 1 ? '' : 's') + ' moved to the archive'); }, 2500);
})();
