/* Voice Tasks — UI */
(function () {
  'use strict';
  var P = window.Parser;
  var COLORS = { OrderQ: '#ea580c', ScreenQ: '#0891b2', eSrijana: '#7c3aed', Personal: '#16a34a' };
  var CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>';
  var BELL_SVG = '<svg class="bell" viewBox="0 0 24 24"><path d="M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>';
  var GROUPS = { overdue: 'Overdue', today: 'Today', nodate: 'Anytime', tomorrow: 'Tomorrow', week: 'Next 7 days', later: 'Later' };

  var state = { tasks: [], settings: defaults(), view: 'today', company: 'all', dept: 'all', q: '' };
  var sheetCtx = null;
  var reqSeq = 0, pending = {};
  var toastTimer = null;

  function defaults() {
    return {
      ai: false, apiKey: '', model: 'gemini-flash-latest', defaultTime: '09:00', defaultWorkCompany: 'OrderQ',
      voiceLang: '', autoSave: true, onboarded: false, keywords: clone(P.DEFAULT_KEYWORDS)
    };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function $(id) { return document.getElementById(id); }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function newId() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function call(name) {
    var args = Array.prototype.slice.call(arguments, 1);
    try { if (window.Android && typeof Android[name] === 'function') return Android[name].apply(Android, args); }
    catch (e) { console.log('bridge error', name, e); }
    return undefined;
  }

  // ---------- data ----------
  function load() {
    var raw = call('load') || '';
    if (!raw) return;
    try {
      var d = JSON.parse(raw);
      state.tasks = Array.isArray(d.tasks) ? d.tasks : [];
      var s = Object.assign(defaults(), d.settings || {});
      var def = P.DEFAULT_KEYWORDS, kw = s.keywords || {};
      kw.companies = Object.assign({}, def.companies, kw.companies || {});
      kw.departments = Object.assign({}, def.departments, kw.departments || {});
      s.keywords = kw;
      state.settings = s;
    } catch (e) { toast('Could not read saved data'); }
  }
  function reloadTasks() {
    var raw = call('load') || '';
    if (!raw) return;
    try { var d = JSON.parse(raw); if (Array.isArray(d.tasks)) state.tasks = d.tasks; } catch (e) {}
  }
  function persist() {
    call('save', JSON.stringify({ version: 1, tasks: state.tasks, settings: state.settings }));
  }

  // ---------- formatting ----------
  function fmtTime(d) { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function dayLabel(d, now) {
    var diff = Math.round((startOfDay(d) - startOfDay(now)) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    if (diff > 1 && diff < 7) return d.toLocaleDateString([], { weekday: 'long' });
    var o = { weekday: 'short', day: 'numeric', month: 'short' };
    if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString([], o);
  }
  function fmtDue(t) {
    if (!t.due) return '';
    var d = new Date(t.due), now = new Date();
    return dayLabel(d, now) + (t.hasTime ? ', ' + fmtTime(d) : '');
  }
  function bucket(t, now) {
    if (!t.due) return 'nodate';
    var diff = Math.round((startOfDay(new Date(t.due)) - startOfDay(now)) / 86400000);
    if (diff < 0) return 'overdue';
    if (diff === 0) return (t.hasTime && t.due < now.getTime()) ? 'overdue' : 'today';
    if (diff === 1) return 'tomorrow';
    if (diff < 7) return 'week';
    return 'later';
  }

  // ---------- render ----------
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return state.tasks.filter(function (t) {
      if (state.company === 'none') { if (t.company) return false; }
      else if (state.company !== 'all' && t.company !== state.company) return false;
      if (state.dept !== 'all' && t.department !== state.dept) return false;
      if (q && (t.title + ' ' + (t.notes || '') + ' ' + (t.company || '') + ' ' + (t.department || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function render() { renderViews(); renderChips(); renderList(); }

  function renderViews() {
    var now = new Date(), c = { today: 0, upcoming: 0, all: 0, done: 0 };
    filtered().forEach(function (t) {
      if (t.done) { c.done++; return; }
      c.all++;
      var b = bucket(t, now);
      if (b === 'overdue' || b === 'today' || b === 'nodate') c.today++; else c.upcoming++;
    });
    var views = [['today', 'Today'], ['upcoming', 'Upcoming'], ['all', 'All'], ['done', 'Done']];
    $('views').innerHTML = views.map(function (v) {
      return '<button data-view="' + v[0] + '" class="' + (state.view === v[0] ? 'on' : '') + '">' + v[1] +
        (v[0] !== 'done' ? '<span class="n">' + c[v[0]] + '</span>' : '') + '</button>';
    }).join('');
  }

  function renderChips() {
    var hasNone = state.tasks.some(function (t) { return !t.company && !t.done; });
    var list = [['all', 'All']].concat(P.COMPANIES.map(function (c) { return [c, c]; }));
    if (hasNone) list.push(['none', 'Unsorted']);
    $('companyChips').innerHTML = list.map(function (c) {
      var dot = COLORS[c[0]] ? '<span class="dot" style="background:' + COLORS[c[0]] + '"></span>' : '';
      return '<button class="chip ' + (state.company === c[0] ? 'on' : '') + '" data-company="' + h(c[0]) + '">' + dot + h(c[1]) + '</button>';
    }).join('');
    var showDept = P.WORK.indexOf(state.company) >= 0 || state.company === 'all';
    var dc = $('deptChips');
    if (!showDept) { dc.classList.add('hidden'); state.dept = 'all'; return; }
    dc.classList.remove('hidden');
    dc.innerHTML = [['all', 'All departments']].concat(P.DEPTS.map(function (d) { return [d, d]; })).map(function (d) {
      return '<button class="chip sm ' + (state.dept === d[0] ? 'on' : '') + '" data-dept="' + h(d[0]) + '">' + h(d[1]) + '</button>';
    }).join('');
  }

  function rowHtml(t, now) {
    var meta = [];
    if (t.due) {
      var b = bucket(t, now), cls = t.done ? '' : (b === 'overdue' ? 'late' : (b === 'today' ? 'today' : ''));
      meta.push('<span class="due ' + cls + '">' + (t.remind && !t.done ? BELL_SVG + ' ' : '') + h(fmtDue(t)) + '</span>');
    }
    if (t.company) meta.push('<span class="pill co" style="background:' + COLORS[t.company] + '">' + h(t.company) + '</span>');
    if (t.department) meta.push('<span class="pill">' + h(t.department) + '</span>');
    return '<div class="task ' + (t.done ? 'done' : '') + '" data-id="' + h(t.id) + '" style="border-left-color:' + (COLORS[t.company] || 'transparent') + '">' +
      '<button class="check" data-act="toggle" aria-label="Done">' + CHECK_SVG + '</button>' +
      '<div class="t-body"><div class="t-title">' + h(t.title) + '</div>' +
      (meta.length ? '<div class="t-meta">' + meta.join('') + '</div>' : '') +
      (t.notes ? '<div class="t-notes">' + h(t.notes) + '</div>' : '') + '</div></div>';
  }

  function renderList() {
    var now = new Date(), items = filtered(), html = '';
    if (state.view === 'done') {
      var done = items.filter(function (t) { return t.done; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); }).slice(0, 300);
      html = done.length ? '<div class="group">' + done.map(function (t) { return rowHtml(t, now); }).join('') + '</div>' : '';
    } else {
      var order = state.view === 'today' ? ['overdue', 'today', 'nodate'] :
        state.view === 'upcoming' ? ['tomorrow', 'week', 'later'] : ['overdue', 'today', 'tomorrow', 'week', 'later', 'nodate'];
      var groups = {};
      items.forEach(function (t) {
        if (t.done) return;
        var b = bucket(t, now);
        if (order.indexOf(b) < 0) return;
        (groups[b] = groups[b] || []).push(t);
      });
      order.forEach(function (g) {
        var list = groups[g];
        if (!list || !list.length) return;
        list.sort(function (a, b) { return (a.due || Infinity) - (b.due || Infinity) || (b.createdAt || 0) - (a.createdAt || 0); });
        html += '<div class="group"><h2 class="' + (g === 'overdue' ? 'overdue' : '') + '"><span>' + GROUPS[g] + '</span><span>' + list.length + '</span></h2>' +
          list.map(function (t) { return rowHtml(t, now); }).join('') + '</div>';
      });
    }
    if (!html) {
      var msg = state.q ? '<b>No matches</b>Try another word.' :
        state.view === 'done' ? '<b>Nothing done yet</b>Tick a task to see it here.' :
        state.view === 'upcoming' ? '<b>Nothing upcoming</b>Tasks with future dates show here.' :
        '<b>All clear</b>Tap the mic and say something like<br>“Send ScreenQ demo video to Ram tomorrow at 4pm”.';
      html = '<div class="empty">' + msg + '</div>';
    }
    $('list').innerHTML = html;
  }

  // ---------- toast ----------
  function toast(msg, actionLabel, actionFn, ms) {
    var el = $('toast');
    el.innerHTML = '<span>' + h(msg) + '</span>' + (actionLabel ? '<button>' + h(actionLabel) + '</button>' : '');
    el.classList.remove('hidden');
    if (actionLabel) el.querySelector('button').onclick = function () { el.classList.add('hidden'); actionFn(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, ms || (actionLabel ? 5000 : 2800));
  }

  // ---------- task actions ----------
  function findTask(id) { for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i]; return null; }
  function toggleDone(id) {
    var t = findTask(id); if (!t) return;
    var was = { done: t.done, doneAt: t.doneAt };
    t.done = !t.done; t.doneAt = t.done ? Date.now() : null;
    persist(); render();
    call('vibrate');
    toast(t.done ? 'Marked done' : 'Moved back to open', 'Undo', function () { t.done = was.done; t.doneAt = was.doneAt; persist(); render(); });
  }
  function deleteTask(id) {
    var idx = -1;
    state.tasks.forEach(function (t, i) { if (t.id === id) idx = i; });
    if (idx < 0) return;
    var removed = state.tasks.splice(idx, 1)[0];
    persist(); render();
    toast('Task deleted', 'Undo', function () { state.tasks.splice(idx, 0, removed); persist(); render(); });
  }

  // ---------- sheet ----------
  function openSheet(html, type, extra) {
    var s = $('sheet');
    s.innerHTML = html;
    s.classList.remove('hidden');
    $('scrim').classList.remove('hidden');
    sheetCtx = Object.assign({ type: type }, extra || {});
  }
  function closeSheet() {
    if (sheetCtx && sheetCtx.timer) clearTimeout(sheetCtx.timer);
    $('sheet').classList.add('hidden');
    $('scrim').classList.add('hidden');
    $('sheet').innerHTML = '';
    sheetCtx = null;
  }

  function showLoading(text) {
    openSheet('<div class="sheet-head"><h3>' + h(text) + '</h3><button class="btn small" data-act="cancel">Cancel</button></div>' +
      '<div class="sheet-body"><div class="spinner"></div><div class="center">Gemini is sorting your tasks</div></div>', 'loading');
  }

  // ----- task card used by review + edit -----
  function cardHtml(it, i, opts) {
    opts = opts || {};
    var due = it.due ? P.localIso(new Date(it.due)) : '';
    var html = '<div class="card ' + (it.selected === false ? 'off' : '') + '" data-i="' + i + '">';
    html += '<div class="card-top">';
    if (opts.checkbox) html += '<input type="checkbox" class="inc" data-f="selected" data-i="' + i + '"' + (it.selected !== false ? ' checked' : '') + '>';
    html += '<input class="field title-in" data-f="title" data-i="' + i + '" value="' + h(it.title) + '" placeholder="Task title"></div>';
    html += '<div class="lbl">When</div><div class="row">' +
      '<input class="field" type="datetime-local" data-f="due" data-i="' + i + '" value="' + due + '">' +
      '<button class="toggle ' + (it.remind !== false && it.due ? 'on' : '') + '" data-act="remind" data-i="' + i + '">' + BELL_SVG + (it.remind !== false && it.due ? ' Remind' : ' No reminder') + '</button></div>';
    html += '<div class="quick">' +
      '<button data-act="quick" data-q="1h" data-i="' + i + '">In 1 hour</button>' +
      '<button data-act="quick" data-q="eve" data-i="' + i + '">This evening</button>' +
      '<button data-act="quick" data-q="tom" data-i="' + i + '">Tomorrow</button>' +
      '<button data-act="quick" data-q="mon" data-i="' + i + '">Next Monday</button>' +
      '<button data-act="quick" data-q="none" data-i="' + i + '">No date</button></div>';
    html += '<div class="lbl">Company ' + (!it.company ? '<span class="need">· pick one</span>' : '') + '</div><div class="pick">' +
      P.COMPANIES.map(function (c) {
        return '<button class="chip sm co-' + c + (it.company === c ? ' on' : '') + '" data-act="company" data-val="' + c + '" data-i="' + i + '">' + c + '</button>';
      }).join('') + '</div>';
    if (it.company && it.company !== 'Personal') {
      html += '<div class="lbl">Department</div><div class="pick">' + P.DEPTS.map(function (d) {
        return '<button class="chip sm' + (it.department === d ? ' on' : '') + '" data-act="dept" data-val="' + h(d) + '" data-i="' + i + '">' + h(d) + '</button>';
      }).join('') + '</div>';
    }
    if (opts.notes || it.notes) {
      html += '<div class="lbl">Notes</div><textarea class="field" data-f="notes" data-i="' + i + '" rows="2" placeholder="Optional">' + h(it.notes || '') + '</textarea>';
    }
    if (opts.heard && it.original) html += '<div class="orig">Heard: “' + h(it.original) + '”</div>';
    return html + '</div>';
  }

  function quickDate(it, q) {
    var now = new Date(), t = (state.settings.defaultTime || '09:00').split(':'), dh = +t[0] || 9, dm = +t[1] || 0, d;
    if (q === 'none') { it.due = null; it.hasTime = false; return; }
    if (q === '1h') { d = new Date(now.getTime() + 3600000); d.setSeconds(0, 0); it.hasTime = true; }
    else if (q === 'eve') { d = new Date(now); d.setHours(18, 0, 0, 0); if (d <= now) d.setDate(d.getDate() + 1); it.hasTime = true; }
    else if (q === 'tom') { d = startOfDay(now); d.setDate(d.getDate() + 1); d.setHours(dh, dm); it.hasTime = false; }
    else if (q === 'mon') { d = startOfDay(now); d.setDate(d.getDate() + ((1 - now.getDay() + 7) % 7 || 7)); d.setHours(dh, dm); it.hasTime = false; }
    it.due = d.getTime();
    if (it.remind == null) it.remind = true;
  }

  function cardAction(items, el) {
    var act = el.getAttribute('data-act'), i = +el.getAttribute('data-i'), it = items[i];
    if (!it) return false;
    if (act === 'company') {
      var c = el.getAttribute('data-val');
      it.company = it.company === c ? null : c;
      if (it.company === 'Personal' || !it.company) it.department = null;
      else if (!it.department) it.department = 'Misc';
    } else if (act === 'dept') {
      it.department = el.getAttribute('data-val');
    } else if (act === 'remind') {
      if (!it.due) { toast('Pick a date first'); return true; }
      it.remind = it.remind === false;
    } else if (act === 'quick') {
      quickDate(it, el.getAttribute('data-q'));
    } else return false;
    return true;
  }

  function cardInput(items, el) {
    var f = el.getAttribute('data-f'), i = +el.getAttribute('data-i'), it = items[i];
    if (!it || !f) return false;
    if (f === 'title') it.title = el.value;
    else if (f === 'notes') it.notes = el.value;
    else if (f === 'selected') { it.selected = el.checked; el.closest('.card').classList.toggle('off', !el.checked); updateReviewFoot(); }
    else if (f === 'due') {
      var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(el.value);
      if (m) { it.due = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime(); it.hasTime = true; if (it.remind == null) it.remind = true; }
      else if (!el.value) it.due = null;
      return 'rerender-light';
    }
    return true;
  }

  // ----- review -----
  function openReview(items, source, mode, ai, original) {
    items = items || [];
    items.forEach(function (it) { if (it.remind == null) it.remind = true; if (it.selected == null) it.selected = true; });
    if (!items.length) {
      openSheet('<div class="sheet-head"><div><h3>No tasks found</h3><div class="sub">' +
        (mode === 'chat' ? 'Nothing in that chat looked like a task.' : 'I could not read a task from that.') + '</div></div></div>' +
        '<div class="sheet-body"><div class="card"><div class="orig">' + h(String(original).slice(0, 600)) + '</div></div></div>' +
        '<div class="sheet-foot"><button class="btn" data-act="cancel">Close</button><button class="btn primary" data-act="asone">Save as one task</button></div>', 'empty', { original: original, source: source });
      return;
    }
    var many = items.length > 1;
    var sub = ai ? '✨ Sorted by Gemini · check and save' :
      mode === 'chat' ? 'From the chat · untick anything you don’t need' : 'Check the details and save';
    var head = '<div class="sheet-head"><div><h3>' + (many ? items.length + ' tasks found' : 'New task') + '</h3><div class="sub">' + sub + '</div></div></div>';
    var body = '<div class="sheet-body" id="reviewBody">' + items.map(function (it, i) {
      return cardHtml(it, i, { checkbox: many, heard: source === 'voice' && !many });
    }).join('') + '</div>';
    var foot = '<div class="sheet-foot"><button class="btn" data-act="cancel">Cancel</button><button class="btn primary" data-act="saveReview" id="saveBtn">Save</button></div>';
    openSheet(head + '<div class="countdown hidden" id="cd"></div>' + body + foot, 'review', { items: items, source: source });
    updateReviewFoot();
    if (state.settings.autoSave && source === 'voice' && !many && items[0].company && items[0].title) startCountdown();
  }
  function updateReviewFoot() {
    if (!sheetCtx || sheetCtx.type !== 'review') return;
    var n = sheetCtx.items.filter(function (x) { return x.selected !== false; }).length;
    var btn = $('saveBtn');
    if (btn) btn.textContent = sheetCtx.timer ? 'Saving…' : (n > 1 ? 'Save ' + n + ' tasks' : (n === 1 ? 'Save' : 'Nothing selected'));
  }
  function rerenderReview() {
    if (!sheetCtx || sheetCtx.type !== 'review') return;
    var body = $('reviewBody'), st = body.scrollTop, many = sheetCtx.items.length > 1;
    body.innerHTML = sheetCtx.items.map(function (it, i) { return cardHtml(it, i, { checkbox: many, heard: sheetCtx.source === 'voice' && !many }); }).join('');
    body.scrollTop = st;
    updateReviewFoot();
  }
  function startCountdown() {
    var cd = $('cd');
    cd.classList.remove('hidden');
    cd.style.transition = 'none'; cd.style.transform = 'scaleX(1)';
    void cd.offsetWidth;
    cd.style.transition = 'transform 3s linear'; cd.style.transform = 'scaleX(0)';
    sheetCtx.timer = setTimeout(function () { if (sheetCtx) { sheetCtx.timer = null; saveReview(); } }, 3000);
    updateReviewFoot();
  }
  function stopCountdown() {
    if (!sheetCtx || !sheetCtx.timer) return;
    clearTimeout(sheetCtx.timer); sheetCtx.timer = null;
    var cd = $('cd'); if (cd) cd.classList.add('hidden');
    updateReviewFoot();
  }
  function saveReview() {
    var items = sheetCtx.items.filter(function (x) { return x.selected !== false && String(x.title || '').trim(); });
    if (!items.length) { toast('Nothing to save'); return; }
    var now = Date.now(), source = sheetCtx.source;
    items.forEach(function (it, k) {
      state.tasks.push({
        id: newId(), title: String(it.title).trim(), notes: it.notes || '', company: it.company || null,
        department: it.company && it.company !== 'Personal' ? (it.department || 'Misc') : null,
        due: it.due || null, hasTime: !!it.hasTime, remind: it.due ? it.remind !== false : false,
        done: false, doneAt: null, createdAt: now + k, source: source || 'text'
      });
    });
    persist(); closeSheet(); render();
    var first = items[0];
    toast(items.length > 1 ? 'Saved ' + items.length + ' tasks' : 'Saved' + (first.due ? ' · ' + fmtDue(first) : ''));
  }

  // ----- edit -----
  function openEdit(id) {
    var t = findTask(id); if (!t) return;
    var it = clone(t);
    var html = '<div class="sheet-head"><h3>Edit task</h3><button class="btn small" data-act="toggleDone">' + (t.done ? 'Reopen' : '✓ Done') + '</button></div>' +
      '<div class="sheet-body" id="editBody">' + cardHtml(it, 0, { notes: true }) +
      '<div class="quick" style="margin:4px 2px 0"><span style="font-size:13px;color:var(--ink3);padding:6px 0">Snooze:</span>' +
      '<button data-act="snooze" data-q="1h">+1 hour</button><button data-act="snooze" data-q="3h">+3 hours</button><button data-act="snooze" data-q="tom">Tomorrow</button></div></div>' +
      '<div class="sheet-foot"><button class="btn danger" data-act="delete" style="flex:none;padding:13px 16px">Delete</button><button class="btn" data-act="cancel">Cancel</button><button class="btn primary" data-act="saveEdit">Save</button></div>';
    openSheet(html, 'edit', { id: id, items: [it] });
  }
  function rerenderEdit() {
    var body = $('editBody'); if (!body) return;
    var card = body.querySelector('.card');
    var tmp = document.createElement('div'); tmp.innerHTML = cardHtml(sheetCtx.items[0], 0, { notes: true });
    card.replaceWith(tmp.firstChild);
  }
  function saveEdit() {
    var t = findTask(sheetCtx.id), it = sheetCtx.items[0];
    if (!t) { closeSheet(); return; }
    if (!String(it.title || '').trim()) { toast('Title is empty'); return; }
    t.title = String(it.title).trim(); t.notes = it.notes || ''; t.company = it.company || null;
    t.department = t.company && t.company !== 'Personal' ? (it.department || 'Misc') : null;
    t.due = it.due || null; t.hasTime = !!it.hasTime; t.remind = t.due ? it.remind !== false : false;
    persist(); closeSheet(); render(); toast('Saved');
  }

  // ----- settings -----
  function sw(on, key) { return '<button class="switch ' + (on ? 'on' : '') + '" data-act="sw" data-key="' + key + '" aria-label="toggle"></button>'; }
  function openSettings() {
    var s = state.settings, canN = call('canNotify') !== false, exact = call('exactAlarmsAllowed') !== false;
    var kwHtml = '';
    P.COMPANIES.forEach(function (c) {
      kwHtml += '<div class="kw-label"><span class="dot" style="width:9px;height:9px;border-radius:50%;background:' + COLORS[c] + '"></span>' + c + '</div>' +
        '<textarea class="field" rows="2" data-kw="companies" data-name="' + c + '">' + h((s.keywords.companies[c] || []).join(', ')) + '</textarea>';
    });
    P.DEPTS.forEach(function (d) {
      if (d === 'Misc') return;
      kwHtml += '<div class="kw-label">' + h(d) + '</div><textarea class="field" rows="2" data-kw="departments" data-name="' + h(d) + '">' + h((s.keywords.departments[d] || []).join(', ')) + '</textarea>';
    });
    var html = '<div class="sheet-head"><h3>Settings</h3><button class="btn small" data-act="cancel">Close</button></div><div class="sheet-body set">' +
      '<h4>Reminders</h4><div class="card">' +
      '<div class="set-row"><div><div class="k">Notifications</div><div class="status ' + (canN ? 'good' : 'bad') + '">' + (canN ? 'Allowed' : 'Off') + '</div></div>' + (canN ? '' : '<button class="btn small primary" data-act="allowNotify">Allow</button>') + '</div>' +
      '<div class="set-row"><div><div class="k">Exact-time alarms</div><div class="status ' + (exact ? 'good' : 'bad') + '">' + (exact ? 'Allowed' : 'Off — reminders may be late') + '</div></div>' + (exact ? '' : '<button class="btn small primary" data-act="exact">Allow</button>') + '</div>' +
      '<div class="set-row"><div><div class="k">Default reminder time</div><div class="v">Used when you give a day but no time</div></div><input class="field" style="width:150px;flex:none" type="time" data-set="defaultTime" value="' + h(s.defaultTime) + '"></div>' +
      '<div class="set-row"><div><div class="k">Test reminder</div><div class="v">Sends one in 10 seconds</div></div><button class="btn small" data-act="test">Test</button></div>' +
      '</div><div class="card"><p><b>Xiaomi / Redmi:</b> to make sure reminders arrive, open App info → turn on <b>Autostart</b>, and set <b>Battery saver</b> to <b>No restrictions</b>.</p>' +
      '<div class="row" style="margin-top:0"><button class="btn small" data-act="appSettings">Open App info</button><button class="btn small" data-act="battery">Battery settings</button></div></div>' +

      '<h4>Sorting</h4><div class="card">' +
      '<div class="set-row"><div><div class="k">Default company for work tasks</div><div class="v">Used when a task sounds like work but names no company</div></div></div>' +
      '<div class="pick" style="margin-bottom:8px">' + ['OrderQ', 'ScreenQ', 'eSrijana', ''].map(function (c) {
        return '<button class="chip sm ' + (c ? 'co-' + c : '') + (s.defaultWorkCompany === c ? ' on' : '') + '" data-act="defco" data-val="' + c + '">' + (c || 'Ask me') + '</button>';
      }).join('') + '</div>' +
      '<div class="set-row"><div><div class="k">Auto-save voice tasks</div><div class="v">Saves after 3 seconds when it’s sure. Tap the card to stop.</div></div>' + sw(s.autoSave, 'autoSave') + '</div>' +
      '<div class="set-row"><div><div class="k">Voice language</div></div><select class="field" style="width:170px;flex:none" data-set="voiceLang">' +
      [['', 'Phone default'], ['en-IN', 'English (India)'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['ne-NP', 'Nepali']].map(function (o) {
        return '<option value="' + o[0] + '"' + (s.voiceLang === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div></div>' +

      '<h4>Smart sorting with Gemini (optional)</h4><div class="card">' +
      '<div class="set-row"><div><div class="k">Use Gemini</div><div class="v">' + (s.apiKey ? 'Key saved' : 'Needs an API key') + '</div></div>' + sw(s.ai, 'ai') + '</div>' +
      '<p style="margin-top:8px">Better at messy speech and WhatsApp chats. Needs internet; without it the app sorts offline with keywords. On Google’s free tier, what you send may be used to improve Google’s products — leave it off if that matters for client details.</p>' +
      '<input class="field" type="password" data-set="apiKey" placeholder="Paste Gemini API key" value="' + h(s.apiKey) + '" autocomplete="off">' +
      '<div class="row"><input class="field" data-set="model" placeholder="Model" value="' + h(s.model) + '"><button class="btn small" data-act="testAi">Test key</button></div>' +
      '<div class="result" id="aiResult"></div></div>' +

      '<h4>Keywords</h4><div class="card"><p>Words that send a task to a company or department. Separate with commas. Add your client names, staff names and product words here — they stay on this device.</p>' + kwHtml +
      '<div class="row"><button class="btn small" data-act="resetKw">Reset to defaults</button></div></div>' +

      '<h4>Backup</h4><div class="card"><p>Your tasks are stored only on this device. Export a backup file now and then, or to move tasks to another device.</p>' +
      '<div class="row" style="margin-top:0"><button class="btn small" data-act="export">Export backup</button><button class="btn small" data-act="import">Import backup</button></div></div>' +
      '<div class="center" style="font-size:12px;padding:10px 0 20px">Voice Tasks ' + h(call('version') || '') + '</div>' +
      '</div>';
    openSheet(html, 'settings');
  }

  function settingsAction(el) {
    var act = el.getAttribute('data-act'), s = state.settings;
    if (act === 'sw') {
      var k = el.getAttribute('data-key');
      if (k === 'ai' && !s.ai && !s.apiKey) { toast('Paste your API key first'); return; }
      s[k] = !s[k]; el.classList.toggle('on', s[k]); persist();
    } else if (act === 'defco') { s.defaultWorkCompany = el.getAttribute('data-val'); persist(); openSettingsKeepScroll(); }
    else if (act === 'allowNotify') { call('requestNotify'); setTimeout(openSettingsKeepScroll, 1500); }
    else if (act === 'exact') call('openExactAlarmSettings');
    else if (act === 'appSettings') call('openAppSettings');
    else if (act === 'battery') call('openBatterySettings');
    else if (act === 'test') { call('testReminder'); toast('Test reminder in 10 seconds'); }
    else if (act === 'testAi') testAi();
    else if (act === 'resetKw') { s.keywords = clone(P.DEFAULT_KEYWORDS); persist(); openSettingsKeepScroll(); toast('Keywords reset'); }
    else if (act === 'export') {
      var copy = clone(s); copy.apiKey = '';
      call('exportData', JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), tasks: state.tasks, settings: copy }, null, 1));
    } else if (act === 'import') call('importData');
  }
  function openSettingsKeepScroll() {
    if (!sheetCtx || sheetCtx.type !== 'settings') return;
    var b = document.querySelector('#sheet .sheet-body'), st = b ? b.scrollTop : 0;
    openSettings();
    b = document.querySelector('#sheet .sheet-body'); if (b) b.scrollTop = st;
  }
  function settingsInput(el) {
    var s = state.settings, key = el.getAttribute('data-set'), kw = el.getAttribute('data-kw');
    if (key) {
      s[key] = el.value.trim();
      if (key === 'apiKey' && !s.apiKey) s.ai = false;
      if (key === 'apiKey' && s.apiKey && el.dataset.was !== '1') { s.ai = true; el.dataset.was = '1'; }
      persist();
    } else if (kw) {
      s.keywords[kw][el.getAttribute('data-name')] = el.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      persist();
    }
  }

  // ---------- Gemini ----------
  function callGemini(body, cb, retried) {
    var s = state.settings, id = 'g' + (++reqSeq);
    var timer = setTimeout(function () { if (pending[id]) { delete pending[id]; cb(false, 'Timed out'); } }, 25000);
    pending[id] = function (ok, text) {
      clearTimeout(timer);
      if (!ok && !retried && /HTTP 404|not found|not supported/i.test(text)) {
        fixModel(function (found) { if (found) callGemini(body, cb, true); else cb(false, text); });
        return;
      }
      cb(ok, text);
    };
    call('gemini', id, s.apiKey, s.model || 'gemini-flash-latest', JSON.stringify(body));
  }
  function fixModel(done) {
    var id = 'm' + (++reqSeq);
    pending[id] = function (ok, text) {
      var m = null;
      if (ok) { try { m = P.pickModel(text); } catch (e) {} }
      if (m) { state.settings.model = m; persist(); }
      done(m);
    };
    call('listModels', id, state.settings.apiKey);
  }
  function testAi() {
    var out = $('aiResult');
    if (!state.settings.apiKey) { out.textContent = 'Paste a key first.'; return; }
    out.textContent = 'Testing…';
    var body = P.geminiBody('call Ram tomorrow at 3pm about the ScreenQ demo', 'list', new Date(), state.settings);
    callGemini(body, function (ok, raw) {
      if (!sheetCtx || sheetCtx.type !== 'settings') return;
      if (!ok) { out.textContent = '✗ ' + String(raw).slice(0, 300); return; }
      try {
        var t = P.parseGemini(raw, new Date())[0];
        out.textContent = '✓ Working (' + state.settings.model + ')\n“' + t.title + '” · ' + (t.company || '?') + ' · ' + (t.due ? new Date(t.due).toLocaleString() : 'no date');
        var mi = document.querySelector('[data-set="model"]'); if (mi) mi.value = state.settings.model;
      } catch (e) { out.textContent = '✗ Unexpected reply: ' + String(raw).slice(0, 200); }
    });
  }

  // ---------- capture ----------
  function process(text, source) {
    text = String(text || '').trim();
    if (!text) return;
    var now = new Date(), local = P.parseInput(text, now, state.settings);
    if (!(state.settings.ai && state.settings.apiKey)) { openReview(local.tasks, source, local.mode, false, text); return; }
    showLoading(local.mode === 'chat' ? 'Reading the chat…' : 'Organizing…');
    callGemini(P.geminiBody(text, local.mode, now, state.settings), function (ok, raw) {
      if (!sheetCtx || sheetCtx.type !== 'loading') return;
      if (ok) {
        try {
          var tasks = P.parseGemini(raw, now);
          tasks.forEach(function (t) {
            if (!t.company && state.settings.defaultWorkCompany && t.department && t.department !== 'Misc') t.company = state.settings.defaultWorkCompany;
            if (source === 'voice' && tasks.length === 1) t.original = text;
          });
          if (tasks.length) { openReview(tasks, source, local.mode, true, text); return; }
        } catch (e) { console.log(e); }
      }
      openReview(local.tasks, source, local.mode, false, text);
      if (!ok) toast('Gemini unavailable — used offline sorting');
    });
  }

  function startVoice() {
    $('btnMic').classList.add('listening');
    call('startVoice', state.settings.voiceLang || '');
  }

  function autosize() {
    var el = $('input');
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
    $('btnMic').classList.toggle('send', !!el.value.trim());
  }

  // ---------- events ----------
  function bind() {
    $('views').addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]'); if (!b) return;
      state.view = b.getAttribute('data-view'); render();
    });
    $('companyChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-company]'); if (!b) return;
      var c = b.getAttribute('data-company');
      state.company = state.company === c && c !== 'all' ? 'all' : c;
      state.dept = 'all'; render();
    });
    $('deptChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dept]'); if (!b) return;
      var d = b.getAttribute('data-dept');
      state.dept = state.dept === d ? 'all' : d; render();
    });
    $('list').addEventListener('click', function (e) {
      var row = e.target.closest('.task'); if (!row) return;
      var id = row.getAttribute('data-id');
      if (e.target.closest('[data-act="toggle"]')) toggleDone(id); else openEdit(id);
    });
    $('btnSearch').addEventListener('click', function () {
      var s = $('search'); s.classList.toggle('hidden');
      if (!s.classList.contains('hidden')) s.focus(); else { s.value = ''; state.q = ''; render(); }
    });
    $('search').addEventListener('input', function (e) { state.q = e.target.value; render(); });
    $('btnSettings').addEventListener('click', openSettings);
    $('input').addEventListener('input', autosize);
    $('btnMic').addEventListener('click', function () {
      var el = $('input'), v = el.value.trim();
      if (v) { el.value = ''; autosize(); el.blur(); process(v, P.isChat(v) ? 'whatsapp' : 'text'); }
      else startVoice();
    });
    $('btnPaste').addEventListener('click', function () {
      var c = call('getClipboard') || '';
      if (!c.trim()) { toast('Clipboard is empty — copy a message first'); return; }
      process(c, P.isChat(c) ? 'whatsapp' : 'paste');
    });
    $('scrim').addEventListener('click', function () {
      if (sheetCtx && (sheetCtx.type === 'review' || sheetCtx.type === 'loading')) { stopCountdown(); return; }
      closeSheet();
    });

    var sheet = $('sheet');
    sheet.addEventListener('pointerdown', function () { stopCountdown(); });
    sheet.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]'); if (!el || !sheetCtx) return;
      var act = el.getAttribute('data-act');
      if (act === 'cancel') { closeSheet(); return; }
      var type = sheetCtx.type;
      if (type === 'settings') { settingsAction(el); return; }
      if (type === 'empty' && act === 'asone') {
        var orig = sheetCtx.original, src = sheetCtx.source;
        closeSheet();
        openReview([{ title: String(orig).replace(/\s+/g, ' ').slice(0, 200), due: null, company: null, department: null, notes: '', selected: true }], src, 'list', false, orig);
        return;
      }
      if (type === 'review') {
        if (act === 'saveReview') { stopCountdown(); saveReview(); return; }
        if (cardAction(sheetCtx.items, el)) rerenderReview();
        return;
      }
      if (type === 'edit') {
        var it = sheetCtx.items[0];
        if (act === 'saveEdit') { saveEdit(); return; }
        if (act === 'delete') { var id = sheetCtx.id; closeSheet(); deleteTask(id); return; }
        if (act === 'toggleDone') { var tid = sheetCtx.id; closeSheet(); toggleDone(tid); return; }
        if (act === 'snooze') {
          var q = el.getAttribute('data-q'), base = Math.max(Date.now(), it.due || 0);
          if (q === '1h') { it.due = Date.now() + 3600000; it.hasTime = true; }
          else if (q === '3h') { it.due = Date.now() + 3 * 3600000; it.hasTime = true; }
          else quickDate(it, 'tom');
          it.remind = true; void base;
          rerenderEdit(); return;
        }
        if (cardAction(sheetCtx.items, el)) rerenderEdit();
      }
    });
    function onField(e) {
      if (!sheetCtx) return;
      var el = e.target;
      if (sheetCtx.type === 'settings') { settingsInput(el); return; }
      if (sheetCtx.type === 'review' || sheetCtx.type === 'edit') {
        var r = cardInput(sheetCtx.items, el);
        if (r === 'rerender-light') {
          var card = el.closest('.card'), i = +el.getAttribute('data-i'), it = sheetCtx.items[i];
          var tg = card && card.querySelector('[data-act="remind"]');
          if (tg) { var on = it.remind !== false && !!it.due; tg.classList.toggle('on', on); tg.innerHTML = BELL_SVG + (on ? ' Remind' : ' No reminder'); }
        }
      }
    }
    sheet.addEventListener('input', onField);
    sheet.addEventListener('change', onField);

    document.addEventListener('visibilitychange', function () { if (!document.hidden) { reloadTasks(); if (!sheetCtx) render(); } });
    setInterval(function () { if (!sheetCtx && !document.hidden) renderList(); }, 60000);
  }

  // ---------- native callbacks ----------
  window.App = {
    onVoice: function (text) { $('btnMic').classList.remove('listening'); process(text, 'voice'); },
    onVoiceCancel: function () { $('btnMic').classList.remove('listening'); },
    onVoiceError: function (msg) {
      $('btnMic').classList.remove('listening');
      toast(msg || 'Voice input not available — use the keyboard mic instead');
      $('input').focus();
    },
    onGemini: function (id, ok, text) { var cb = pending[id]; delete pending[id]; if (cb) cb(!!ok, text); },
    onModels: function (id, ok, text) { var cb = pending[id]; delete pending[id]; if (cb) cb(!!ok, text); },
    onShared: function (text) { if (sheetCtx) closeSheet(); process(text, P.isChat(text) ? 'whatsapp' : 'share'); },
    voice: function () { if (sheetCtx) closeSheet(); startVoice(); },
    onImport: function (text) {
      try {
        var d = JSON.parse(text), list = Array.isArray(d) ? d : d.tasks;
        if (!Array.isArray(list)) throw new Error('no tasks');
        var byId = {}, added = 0, updated = 0;
        state.tasks.forEach(function (t, i) { byId[t.id] = i; });
        list.forEach(function (t) {
          if (!t || !t.title) return;
          if (!t.id) t.id = newId();
          if (byId[t.id] != null) { state.tasks[byId[t.id]] = t; updated++; } else { state.tasks.push(t); added++; }
        });
        if (d.settings && d.settings.keywords) state.settings.keywords = d.settings.keywords;
        persist(); render();
        if (sheetCtx && sheetCtx.type === 'settings') closeSheet();
        toast('Imported ' + added + ' new, ' + updated + ' updated');
      } catch (e) { toast('That file is not a Voice Tasks backup'); }
    },
    reload: function () { reloadTasks(); if (!sheetCtx) render(); },
    back: function () {
      if (sheetCtx) { closeSheet(); return true; }
      var s = $('search');
      if (!s.classList.contains('hidden')) { s.classList.add('hidden'); s.value = ''; state.q = ''; render(); return true; }
      return false;
    },
    toast: function (m) { toast(m); }
  };

  // ---------- start ----------
  load();
  bind();
  render();
  if (!state.settings.onboarded) {
    state.settings.onboarded = true; persist();
    if (call('canNotify') === false) call('requestNotify');
  }
  var r = {};
  try { r = JSON.parse(call('ready') || '{}'); } catch (e) {}
  if (r.shared) App.onShared(r.shared);
  else if (r.voice) startVoice();
})();
