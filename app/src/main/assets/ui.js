/* Orbit — interactions: shell, capture bar, voice, AI pipeline, drag & swipe, sheets, search, settings. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  O.ui = { expandAreas: true, view: 'today', area: null, sub: null, narrow: false, sorting: {}, openFolds: {}, queueCount: 0, dup: null, aiNote: '', setupStep: 0, keyTest: {}, dictFilter: 'all', dictQuery: '' };
  var root;

  // ---------- shell ----------
  function shell() {
    root = $('#app');
    root.innerHTML = '<aside class="side" id="side"></aside><div class="main"><div class="top phone-only" id="top"></div><div class="scroll" id="scroll"><div class="page" id="page"></div></div>' +
      '<div class="capture" id="capture"><form class="capbar" id="capbar" autocomplete="off"><span class="capmode" role="tablist"><button type="button" data-capmode="task" role="tab">Task</button><button type="button" data-capmode="note" role="tab">Note</button></span><label for="cap" class="sr">New task</label><input id="cap" autocomplete="off" enterkeyhint="done" placeholder="Type a task, or tap the mic"><span class="tags">#area @person !</span>' +
      '<button type="button" class="pastebtn" id="pastebtn" aria-label="Paste a copied message" title="Paste a copied message (WhatsApp etc.)">' + I.paste + '</button>' +
      '<button type="button" class="mic" id="mic" aria-label="Speak a task (hold for brain dump)"><i class="ripple"></i><i class="ripple r2"></i>' + I.mic + '</button></form></div></div>';
    measure();
  }
  function measure() {
    var narrow = window.innerWidth < 900, changed = narrow !== O.ui.narrow;
    O.ui.narrow = narrow;
    document.documentElement.classList.toggle('narrow', narrow);
    document.documentElement.classList.toggle('wide', !narrow);
    if (root) root.classList.toggle('narrow', narrow);
    return changed;
  }

  var lastView = '';
  O.render = function () {
    if (!root) return;
    if (O.closeOpenSwipe) O.closeOpenSwipe(true);
    if (O.ui.setup) { renderSetupScreen(); return; }
    var side = $('#side'), page = $('#page'), top = $('#top'), sc = $('#scroll');
    if (!page) { shell(); return O.render(); }
    side.innerHTML = O.renderSide();
    var dr = $('.drawer .side'); if (dr) { var dst = dr.scrollTop; dr.innerHTML = O.renderSide(); dr.scrollTop = dst; }   // the open phone menu follows too
    top.innerHTML = '<button class="iconbtn" data-act="menu" aria-label="Menu">' + I.menu + '</button>' + syncChip() + '<span style="display:flex;gap:2px"><button class="iconbtn" data-act="focus" aria-label="Start focus">' + I.focus.replace(/16/g, '19') + '</button><button class="iconbtn" data-act="search" aria-label="Search">' + I.search + '</button></span>';
    var key = O.ui.view + '|' + (O.ui.area || '') + '|' + (O.ui.sub || '');
    var keep = key === lastView ? sc.scrollTop : 0;
    O.views = O.views || {};
    var v = O.ui.area ? O.renderArea() : O.views[O.ui.view] ? O.views[O.ui.view]() : O.ui.view === 'notes' ? O.renderNotes() : O.ui.view === 'inbox' ? O.renderInbox() : O.ui.view === 'upcoming' ? O.renderUpcoming() : O.ui.view === 'summary' ? O.renderSummary() :
      O.ui.view === 'dictionary' ? O.renderDictionary() : O.ui.view === 'settings' ? O.renderSettings() : O.renderToday();
    var clocks = O.tzStripHtml && !(O.ui.view === 'today' && !O.ui.area) && !(O.ui.view === 'home' && !O.ui.area) ? O.tzStripHtml(true) : '';
    var railed = O.railOn && O.railOn();
    var isToday = O.ui.view === 'today' && !O.ui.area;
    var head = O.ui.narrow ? (clocks ? '<div class="tzhead">' + clocks + '</div>' : '') : (O.ui.view === 'home' && !O.ui.area) ? '' : '<div class="pagehead' + (isToday && !railed ? ' overlay' : '') + '">' + (clocks ? '<div class="phclocks">' + clocks + '</div>' : '') +
      '<div class="phchips">' + (O.weatherChip ? O.weatherChip(false) : '') + '<button class="searchbtn" data-act="focus" title="Start a focus session">' + I.focus + '<span class="lbl">Focus</span></button><button class="searchbtn" data-act="search" title="Search (Ctrl+K)">' + I.search + '<span class="lbl">Search</span><kbd class="kbd">Ctrl K</kbd></button>' + syncChip() + '</div></div>';
    if (railed) { var rh = ''; try { rh = O.railHtml(); } catch (e) { rh = ''; } if (rh) v = '<div class="withrail"><div class="railmain">' + v + '</div><aside class="rail" aria-label="At a glance">' + rh + '</aside></div>'; else railed = false; }
    page.className = 'page' + (['ask', 'summary', 'settings', 'dictionary', 'notes', 'home', 'people', 'habits', 'weekly', 'checklists', 'meeting', 'client', 'devices', 'keyboard', 'scratch', 'waReview', 'book', 'markets', 'reading', 'reader', 'rhl', 'rwords', 'rmargin', 'rask', 'rpdf'].indexOf(O.ui.view) >= 0 && !O.ui.area ? ' wide' : '') + (O.ui.view === 'home' && !O.ui.area ? ' homepage' : '') + (railed ? ' railed' : '') + (key !== lastView ? ' enter' : '');
    page.innerHTML = head + v;
    var pillHost = $('#focuspillhost');
    if (!pillHost) { pillHost = document.createElement('div'); pillHost.id = 'focuspillhost'; $('#capture').insertBefore(pillHost, $('#capture').firstChild); }
    pillHost.innerHTML = O.focusPill ? O.focusPill() : '';
    var cb = $('#capbar'); if (cb) cb.classList.toggle('onnotes', O.ui.view === 'notes');
    if (key !== lastView) { sc.scrollTop = 0; lastView = key; } else sc.scrollTop = keep;
    (O.afterRender || []).forEach(function (f) { try { f(); } catch (e) { } });
    var dq = $('#dictq');
    if (dq && O.ui.dictFocus) { dq.focus(); dq.setSelectionRange(dq.value.length, dq.value.length); }
  };
  function syncChip() {
    if (O.syncChipHtml) return O.syncChipHtml();
    var on = O.online();
    return '<span class="syncchip" title="' + (on ? 'Online' : 'Offline') + '"><i class="' + (on ? '' : 'off') + '"></i>' + (on ? 'Online' : 'Offline') + '</span>';
  }
  function renderSetupScreen() {
    root.innerHTML = '<div class="scroll" style="width:100%">' + O.renderSetup() + '</div>';
    lastView = '';
  }

  O.go = function (view) {
    if (O.ui.view === 'notes' && view !== 'notes' && O.ui.capMode === 'note' && O.setCapMode) O.setCapMode('task');
    O.ui.view = view; O.ui.area = null; O.ui.sub = null;
    if (view === 'notes' && O.setCapMode) O.setCapMode('note');
    closeDrawer();
    O.render();
    if (view === 'summary') maybeWriteSummary(false);
  };

  // ---------- theme ----------
  O.applyTheme = function () {
    var t = O.S().theme, dark = t === 'dark' || (t === 'auto' && (function () { try { return A().systemDark(); } catch (e) { return false; } })());
    document.documentElement.classList.toggle('dark', !!dark);
    try { A().setBars(!!dark); } catch (e) { }
  };

  // ---------- toast & undo ----------
  var toastTimer = null;
  O.openTaskById = function (id) { openTask(id); };
  O.closeDrawer = function () { closeDrawer(); };
  O.editKey = function (k) { editKey(k); };
  O.toast = function (msg, opts) {
    opts = opts || {};
    var old = $('.toast');
    if (old) old.remove();
    clearTimeout(toastTimer);
    var el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = (opts.tick ? '<span class="tk">' + I.check + '</span>' : '') + '<span>' + esc(msg) + '</span>' + (opts.undo ? '<button data-undo>Undo</button>' : '') + (opts.action ? '<button data-toast-act>' + esc(opts.action) + '</button>' : '') +
      (opts.undo ? '<svg class="timer" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="none" stroke="#3F3A78" stroke-width="2.4"/><circle cx="10" cy="10" r="8" fill="none" stroke="#8FE3D2" stroke-width="2.4" stroke-dasharray="50.3" transform="rotate(-90 10 10)" style="animation:drain 5s linear forwards;stroke-dashoffset:0"><animate attributeName="stroke-dashoffset" from="0" to="50.3" dur="5s" fill="freeze"/></circle></svg>' : '');
    document.body.appendChild(el);
    var b = el.querySelector('[data-undo]');
    if (b) b.onclick = function () { O.haptic(); if (O.undo(opts.undo)) { O.toast('Undone'); O.render(); } };
    var ta = el.querySelector('[data-toast-act]');
    if (ta) ta.onclick = function () { el.remove(); opts.onAction && opts.onAction(); };
    toastTimer = setTimeout(function () { el.remove(); }, opts.ms || (opts.undo || opts.action ? 5200 : 2600));
  };
  App.toast = function (m) { O.toast(m); };

  // ---------- sheets ----------
  var sheetStack = [];
  O.sheet = function (html, opts) {
    opts = opts || {};
    var scrim = document.createElement('div');
    scrim.className = 'scrim' + (opts.center ? ' center' : '') + (opts.full ? ' full' : '');
    scrim.innerHTML = opts.raw ? html : '<div class="sheet" role="dialog">' + (O.ui.narrow ? '<div class="grabber"></div>' : '') + html + '</div>';
    scrim.addEventListener('mousedown', function (e) { if (e.target === scrim) scrim._down = true; });
    scrim.addEventListener('click', function (e) { if (e.target === scrim && scrim._down !== false) O.closeSheet(); });
    document.body.appendChild(scrim);
    var sh = scrim.querySelector('.sheet');
    if (sh && !opts.center) dragToClose(sh);
    var entry = { el: scrim, onClose: opts.onClose };
    sheetStack.push(entry);
    return scrim;
  };
  // Pull a bottom sheet down to close it (from the grabber, or anywhere when it's scrolled to the top).
  function dragToClose(sh) {
    var d = null;
    sh.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      var onGrab = e.target.closest('.grabber') || e.target.closest('.sheethead');
      if (!onGrab && sh.scrollTop > 0) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      d = { y0: e.touches[0].clientY, x0: e.touches[0].clientX, dy: 0, t0: Date.now(), grab: !!onGrab, on: false };
    }, { passive: true });
    sh.addEventListener('touchmove', function (e) {
      if (!d) return;
      var dy = e.touches[0].clientY - d.y0, dx = e.touches[0].clientX - d.x0;
      if (!d.on) {
        if (dy > 8 && dy > Math.abs(dx) * 1.2 && (d.grab || sh.scrollTop <= 0)) { d.on = true; sh.style.transition = 'none'; }
        else if (Math.abs(dy) > 8 || Math.abs(dx) > 8) { d = null; return; }
        else return;
      }
      d.dy = Math.max(0, dy);
      e.preventDefault();
      sh.style.transform = 'translate3d(0,' + d.dy + 'px,0)';
      sh.parentNode.style.background = 'rgba(20,19,43,' + (0.32 * Math.max(0, 1 - d.dy / 400)).toFixed(3) + ')';
    }, { passive: false });
    function end() {
      if (!d) return;
      var g = d; d = null;
      if (!g.on) return;
      var v = g.dy / Math.max(1, Date.now() - g.t0);
      sh.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
      if (g.dy > 110 || (v > 0.5 && g.dy > 30)) {
        sh.style.transform = 'translate3d(0,100%,0)';
        var top = sheetStack[sheetStack.length - 1];
        setTimeout(function () { if (top && top.el === sh.parentNode) O.closeSheet(); }, 180);
      } else { sh.style.transform = ''; sh.parentNode.style.background = ''; }
    }
    sh.addEventListener('touchend', end);
    sh.addEventListener('touchcancel', end);
  }
  O.closeSheet = function (silent) {
    var e = sheetStack.pop();
    if (!e) return false;
    e.el.remove();
    if (e.onClose && !silent) e.onClose();
    return true;
  };
  function closeAllSheets() { while (sheetStack.length) O.closeSheet(true); }

  // ---------- drawer (phone menu) ----------
  function openDrawer() {
    var d = document.createElement('div');
    d.className = 'drawer';
    d.innerHTML = '<aside class="side">' + O.renderSide() + '</aside>';
    d.addEventListener('click', function (e) { if (e.target === d) closeDrawer(); });
    document.body.appendChild(d);
  }
  function closeDrawer() { var d = $('.drawer'); if (d) { d.remove(); return true; } return false; }

  // ---------- task actions ----------
  function toggleDone(id, el) {
    var t = O.get(id);
    if (!t) return;
    O.haptic(t.done ? 'tick' : 'success');
    var snap = O.snapshot([id], 'done');
    if (t.done) { O.complete(id, false); O.render(); O.toast('Marked not done', { undo: snap }); return; }
    if (el) el.classList.add('done');
    var rec = O.complete(id);
    if (rec && rec.id !== id) snap.extra = [rec.id];
    setTimeout(function () { O.render(); }, el ? 260 : 0);
    O.toast('“' + trim(t.title, 34) + '” done', { undo: snap, tick: true });
  }
  function trim(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  // ---------- task detail sheet ----------
  function openTask(id) {
    var t = O.get(id);
    if (!t) return;
    var s = O.S();
    var areaChips = s.areas.map(function (a) { return '<button class="chip' + (t.company === a.name ? ' solid' : '') + '" data-pick-area="' + esc(a.name) + '" style="' + (t.company === a.name ? 'background:' + esc(a.color) : '') + '">' + esc(a.name) + '</button>'; }).join('');
    var subs = t.company && O.area(t.company) ? O.area(t.company).subs : [];
    var subChips = subs.map(function (x) { return '<button class="chip' + (t.department === x ? ' on' : '') + '" data-pick-sub="' + esc(x) + '">' + esc(x) + '</button>'; }).join('');
    var dateStr = t.due ? O.dayKey(t.due) : '', timeStr = t.due && O.hasTime(t) ? ('0' + new Date(t.due).getHours()).slice(-2) + ':' + ('0' + new Date(t.due).getMinutes()).slice(-2) : '';
    var rep = t.repeat ? t.repeat.freq : '';
    var html = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Close</button><b>Task</b><button class="btn dark small" data-save>Save</button></div>' +
      '<textarea class="titleinput" id="dt-title" rows="1">' + esc(t.title) + '</textarea>' +
      '<div class="field"><div class="flabel">Area</div><div class="chips" id="dt-areas">' + areaChips + '<button class="chip' + (!t.company ? ' on' : '') + '" data-pick-area="">None</button></div></div>' +
      '<div class="field' + (subs.length ? '' : ' hidden') + '" id="dt-subwrap"><div class="flabel">Subcategory</div><div class="chips" id="dt-subs">' + subChips + '</div></div>' +
      '<div class="field"><div class="flabel">When</div><div class="row2" style="flex-wrap:wrap"><input type="date" class="inp" id="dt-date" value="' + dateStr + '" style="flex:1.2;min-width:140px"><input type="time" class="inp" id="dt-time" value="' + timeStr + '" style="flex:1;min-width:110px"></div>' +
      '<div class="chips" style="margin-top:8px"><button class="chip" data-quick="today">Today</button><button class="chip" data-quick="tonight">Tonight</button><button class="chip" data-quick="tomorrow">Tomorrow</button><button class="chip" data-quick="week">Next week</button><button class="chip" data-quick="none">No date</button></div></div>' +
      '<div class="field"><div class="flabel">Reminder & repeat</div><div class="row2" style="flex-wrap:wrap"><select class="inp" id="dt-early" style="flex:1;min-width:140px">' +
      [['def', 'Default (' + (s.defaultEarly ? s.defaultEarly + ' min before' : 'at the time') + ')'], ['0', 'At the time'], ['5', '5 min before'], ['15', '15 min before'], ['30', '30 min before'], ['60', '1 hour before'], ['off', 'No reminder']].map(function (o) {
        var cur = t.remind === false ? 'off' : t.early == null ? 'def' : String(t.early);
        return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select><select class="inp" id="dt-repeat" style="flex:1;min-width:130px">' +
      [['', 'Doesn\'t repeat'], ['daily', 'Every day'], ['workdays', 'Workdays'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']].map(function (o) { return '<option value="' + o[0] + '"' + (rep === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="field"><div class="row2"><button class="chip' + (t.priority ? ' red' : '') + '" id="dt-urgent">' + (t.priority ? 'Urgent ✓' : 'Mark urgent') + '</button><input class="inp" id="dt-person" placeholder="@ Person (optional)" value="' + esc(t.person || '') + '" style="height:34px;font-size:13px"></div></div>' +
      '<div class="field"><label for="dt-notes">Description</label><textarea class="inp" id="dt-notes" placeholder="Details, links, who asked…">' + esc(t.notes || '') + '</textarea></div>' +
      (t.original && t.original !== t.title ? '<div class="field"><div class="flabel" style="display:flex;align-items:center">' + (t.source === 'share' ? 'Original message' : 'What you said') + '<button class="btn small ghost" style="margin-left:auto;height:26px;color:var(--link)" data-act="copyText" data-text="' + esc(t.original) + '">' + (I.copy || '') + ' Copy</button></div><div class="shared selectable" style="font-size:13px">' + esc(t.original) + '</div></div>' : '') +
      (t.noteId && O.note(t.noteId) ? '<div class="field"><button class="chip" data-opennote="' + esc(t.noteId) + '">🔗 From note “' + esc(trim(O.note(t.noteId).title, 40)) + '”</button></div>' : '') +
      (O.taskSheetExtra ? O.taskSheetExtra(t) : '') +
      '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:18px"><button class="btn danger" data-del>' + I.trash + ' Delete</button><span style="display:flex;gap:8px">' + (t.done ? '' : '<button class="btn line" data-focus>' + I.focus + ' Focus</button>') + '<button class="btn line" data-toggle>' + (t.done ? 'Mark not done' : 'Mark done') + '</button></span></div>';
    var sc = O.sheet(html);
    var st = { company: t.company, department: t.department, priority: t.priority };
    var ta = $('#dt-title', sc);
    autosize(ta);
    ta.addEventListener('input', function () { autosize(ta); });
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-tx') && O.taskSheetClick) { O.taskSheetClick(b.getAttribute('data-tx'), t, b, sc); return; }
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-pick-area')) {
        st.company = b.getAttribute('data-pick-area') || null;
        var a = O.area(st.company);
        st.department = a && a.subs.indexOf(st.department) >= 0 ? st.department : null;
        $$('#dt-areas .chip', sc).forEach(function (c) { var on = c.getAttribute('data-pick-area') === (st.company || ''); var ar = O.area(c.getAttribute('data-pick-area')); c.className = 'chip' + (on ? (ar ? ' solid' : ' on') : ''); c.style.background = on && ar ? ar.color : ''; });
        $('#dt-subs', sc).innerHTML = (a ? a.subs : []).map(function (x) { return '<button class="chip' + (st.department === x ? ' on' : '') + '" data-pick-sub="' + esc(x) + '">' + esc(x) + '</button>'; }).join('');
        $('#dt-subwrap', sc).classList.toggle('hidden', !a || !a.subs.length);
        return;
      }
      if (b.hasAttribute('data-pick-sub')) {
        var v = b.getAttribute('data-pick-sub');
        st.department = st.department === v ? null : v;
        $$('#dt-subs .chip', sc).forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-pick-sub') === st.department); });
        return;
      }
      if (b.hasAttribute('data-quick')) {
        var q = b.getAttribute('data-quick'), d = $('#dt-date', sc), tm = $('#dt-time', sc);
        if (q === 'none') { d.value = ''; tm.value = ''; }
        else if (q === 'today') d.value = O.dayKey();
        else if (q === 'tonight') { d.value = O.dayKey(); tm.value = '20:00'; }
        else if (q === 'tomorrow') d.value = O.dayKey(O.addDays(O.today0(), 1));
        else if (q === 'week') d.value = O.dayKey(O.addDays(O.today0(), 7));
        return;
      }
      if (b.id === 'dt-urgent') { st.priority = st.priority ? 0 : 1; b.className = 'chip' + (st.priority ? ' red' : ''); b.textContent = st.priority ? 'Urgent ✓' : 'Mark urgent'; return; }
      if (b.hasAttribute('data-del')) { var snap = O.snapshot([id], 'delete'); O.remove(id); O.closeSheet(); O.render(); O.toast('Task deleted', { undo: snap }); return; }
      if (b.hasAttribute('data-toggle')) { O.closeSheet(); toggleDone(id); return; }
      if (b.hasAttribute('data-focus')) { O.closeSheet(); O.focusSheet(id); return; }
      if (b.hasAttribute('data-opennote')) { var nid = b.getAttribute('data-opennote'); closeAllSheets(); O.openNote(nid); return; }
      if (b.hasAttribute('data-save')) save();
    });
    function save() {
      var title = $('#dt-title', sc).value.trim();
      if (!title) { $('#dt-title', sc).focus(); return; }
      var dv = $('#dt-date', sc).value, tv = $('#dt-time', sc).value, due = null, hasTime = false;
      if (dv) {
        var p = dv.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
        if (tv) { var q = tv.split(':'); d.setHours(+q[0], +q[1], 0, 0); hasTime = true; }
        else { var dp = (O.S().defaultTime || '09:00').split(':'); d.setHours(+dp[0] || 9, +dp[1] || 0, 0, 0); }
        due = d.getTime();
      } else if (tv) { var q2 = tv.split(':'); due = O.atMinutes(Date.now(), (+q2[0]) * 60 + (+q2[1])); hasTime = true; }
      var early = $('#dt-early', sc).value, repv = $('#dt-repeat', sc).value;
      var snap = O.snapshot([id], 'edit');
      var old = O.get(id);
      if (old && old.source === 'voice' && old.title !== title) {
        var fx = O.diffFix(old.title, title);
        if (fx) { O.learnFix(fx.from, fx.to); O.toast('Learned: ' + fx.from + ' → ' + fx.to, { ms: 3500 }); }
      }
      O.update(id, {
        title: title, company: st.company, department: st.department, due: due, hasTime: hasTime, priority: st.priority,
        remind: early !== 'off', early: early === 'off' || early === 'def' ? null : +early,
        repeat: repv ? { freq: repv, interval: 1, days: repv === 'weekly' && due ? [new Date(due).getDay()] : [] } : null,
        person: $('#dt-person', sc).value.replace(/^@/, '').trim() || null, notes: $('#dt-notes', sc).value, inbox: !due && !st.company
      });
      O.closeSheet();
      O.render();
      maybeAskNotify(O.get(id));
    }
  }
  function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.max(32, ta.scrollHeight) + 'px'; }

  // ---------- time picker popover ----------
  function openPicker(id, anchor) {
    closePicker();
    var t = O.get(id);
    if (!t) return;
    var r = anchor.getBoundingClientRect();
    var curM = t.due && O.hasTime(t) ? O.minutesOf(t.due) : -1;
    var times = [540, 660, 780, 870, 960, 1080];
    if (curM >= 0 && times.indexOf(curM) < 0) { times[3] = curM; times.sort(function (a, b) { return a - b; }); }
    var el = document.createElement('div');
    el.className = 'picker';
    el.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b style="font-size:14px">Change time</b><span style="font-size:13px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(t.title) + '</span></div>' +
      '<div class="grid">' + times.map(function (m) { return '<button data-m="' + m + '" class="' + (m === curM ? 'on' : '') + '">' + O.fmtMins(m) + '</button>'; }).join('') + '</div>' +
      '<div class="row2"><button data-k="tonight">Tonight 8 PM</button><button data-k="tomorrow">Tomorrow</button><button data-k="none">No time</button></div>' +
      '<div class="row2"><input type="date" id="pk-d" value="' + (t.due ? O.dayKey(t.due) : O.dayKey()) + '"><input type="time" id="pk-t" value="' + (curM >= 0 ? ('0' + Math.floor(curM / 60)).slice(-2) + ':' + ('0' + curM % 60).slice(-2) : '') + '"><button data-k="set" style="flex:0 0 56px;background:var(--navy);color:#fff;border:0;font-weight:600">Set</button></div>';
    document.body.appendChild(el);
    var w = el.offsetWidth, h = el.offsetHeight;
    var left = Math.min(Math.max(12, r.left - 20), window.innerWidth - w - 12);
    var top = r.bottom + 8 + h > window.innerHeight - 10 ? Math.max(10, r.top - h - 8) : r.bottom + 8;
    el.style.left = left + 'px'; el.style.top = top + 'px';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var snap = O.snapshot([id], 'time'), day = t.due && !O.isCarried(t) ? t.due : Date.now();
      if (b.hasAttribute('data-m')) O.update(id, { due: O.atMinutes(day, +b.getAttribute('data-m')), hasTime: true, inbox: false });
      else {
        var k = b.getAttribute('data-k');
        if (k === 'tonight') O.snooze(id, 'tonight');
        else if (k === 'tomorrow') O.moveToDay(id, O.addDays(O.today0(), 1));
        else if (k === 'none') O.update(id, { hasTime: false, due: t.due || O.atMinutes(Date.now(), 540) });
        else if (k === 'set') {
          var dv = $('#pk-d', el).value, tv = $('#pk-t', el).value;
          if (!dv) return;
          var p = dv.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
          if (tv) { var q = tv.split(':'); d.setHours(+q[0], +q[1], 0, 0); } else d.setHours(9, 0, 0, 0);
          O.update(id, { due: d.getTime(), hasTime: !!tv, inbox: false });
        }
      }
      O.haptic();
      closePicker();
      O.render();
      var nt = O.get(id);
      O.toast(nt.due ? 'Moved to ' + O.fmtWhen(nt) : 'Time removed', { undo: snap });
      maybeAskNotify(nt);
    });
    setTimeout(function () { document.addEventListener('pointerdown', outside, true); }, 0);
    function outside(e) { if (!el.contains(e.target)) { closePicker(); } }
    el._outside = outside;
  }
  function closePicker() { var p = $('.picker'); if (p) { document.removeEventListener('pointerdown', p._outside, true); p.remove(); return true; } return false; }

  // ---------- notifications prompt ----------
  var askedNotify = false;
  function maybeAskNotify(t) {
    if (askedNotify || !t || !O.hasTime(t)) return;
    try { if (!A().canNotify()) { askedNotify = true; A().requestNotify(); } } catch (e) { }
  }

  // ---------- capture bar ----------
  var slashIndex = 0;
  var SLASH = [
    { c: '/move', d: 'Move a task to a new time', ex: '/move taaza 4pm' },
    { c: '/done', d: 'Mark a task done', ex: '/done printer' },
    { c: '/tomorrow', d: 'Push a task to tomorrow', ex: '/tomorrow ram' },
    { c: '/snooze', d: 'Snooze a task by 1 hour', ex: '/snooze report' },
    { c: '/area', d: 'Change a task\'s area', ex: '/area printer orderq' },
    { c: '/dump', d: 'Start brain-dump mode', ex: '/dump' },
    { c: '/search', d: 'Search everything', ex: '/search yak' },
    { c: '/summary', d: 'Open today\'s summary', ex: '/summary' },
    { c: '/note', d: 'Save a note instead of a task', ex: '/note idea for the eSrijana homepage' },
    { c: '/paste', d: 'Make a task from a copied message', ex: '/paste' },
    { c: '/focus', d: 'Start a focus session', ex: '/focus taaza report' }
  ];
  function capInput() {
    var inp = $('#cap'), v = inp.value, bar = $('#capbar');
    var old = $('.preview', bar) || $('.slash', bar);
    if (v.charAt(0) === '/') {
      var word = v.split(/\s+/)[0].toLowerCase();
      var list = SLASH.filter(function (s) { return s.c.indexOf(word) === 0 || word === '/'; });
      if (v.indexOf(' ') > 0) list = SLASH.filter(function (s) { return s.c === word; });
      slashIndex = Math.min(slashIndex, Math.max(0, list.length - 1));
      var prev = slashPreview(v);
      var html = '<div class="slash"><div class="label" style="padding:8px 16px 4px">Commands</div>' + (list.length ? list.map(function (s, i) {
        return '<button type="button" class="row' + (i === slashIndex ? ' on' : '') + '" data-slash="' + s.c + '"><code>' + s.c + '</code><div>' + esc(s.d) + (i === slashIndex && prev ? '<small>Preview: ' + esc(prev) + '</small>' : '<small>' + esc(s.ex) + '</small>') + '</div></button>';
      }).join('') : '<div style="padding:10px 16px;font-size:13px;color:var(--muted)">No command like that. Try /move, /done or /tomorrow.</div>') + '</div>';
      if (old) old.remove();
      bar.insertAdjacentHTML('afterbegin', html);
      return;
    }
    if (old) old.remove();
    if (v.trim().length < 3) return;
    if (O.ui.capMode === 'note' || /^note\s*:/i.test(v)) { bar.insertAdjacentHTML('afterbegin', '<div class="preview"><span class="pt" style="font-family:var(--hand)">✎ New note</span><span style="font-size:13px;color:var(--faint);margin-left:auto;white-space:nowrap">Enter to save</span></div>'); return; }
    if (looksShared(v) && v.length > 140) { bar.insertAdjacentHTML('afterbegin', '<div class="preview"><span class="pt">Looks like a copied message</span><span class="chip">AI will read it</span><span style="font-size:13px;color:var(--faint);margin-left:auto;white-space:nowrap">Enter to review</span></div>'); pastedLong = true; return; }
    var tasks = O.splitLocal(v);
    if (!tasks.length) return;
    var t = tasks[0], chips = '';
    if (t.company) chips += '<span class="chip solid" style="background:' + esc(O.color(t.company)) + '">' + esc(O.areaLabel(t)) + '</span>';
    if (t.due) chips += '<span class="chip">' + esc(O.fmtWhen(t)) + '</span>';
    if (t.person) chips += '<span class="chip">@' + esc(t.person) + '</span>';
    if (t.priority) chips += '<span class="chip red">Urgent</span>';
    if (t.repeat) chips += '<span class="chip">' + esc(P.repeatLabel(t.repeat)) + '</span>';
    if (tasks.length > 1) chips += '<span class="chip">+' + (tasks.length - 1) + ' more</span>';
    bar.insertAdjacentHTML('afterbegin', '<div class="preview"><span class="pt">' + esc(t.title) + '</span>' + chips + '<span style="font-size:13px;color:var(--faint);margin-left:auto;white-space:nowrap">Enter to add</span></div>');
  }
  function findTask(q) {
    q = String(q || '').toLowerCase().trim();
    if (!q) return null;
    var best = null, bs = 0;
    O.open().forEach(function (t) {
      var title = t.title.toLowerCase(), sc = 0;
      q.split(/\s+/).forEach(function (w) { if (w.length > 1 && title.indexOf(w) >= 0) sc += w.length; });
      if (title.indexOf(q) >= 0) sc += 10;
      if (sc > bs || (sc === bs && best && t.due && (!best.due || t.due < best.due))) { bs = sc; best = t; }
    });
    return bs > 0 ? best : null;
  }
  function slashParse(v) {
    var m = /^\/(\w+)\s*(.*)$/.exec(v.trim());
    if (!m) return null;
    var cmd = m[1].toLowerCase(), rest = m[2];
    if (cmd === 'move') {
      var w = P.parseWhen(rest, new Date(), {});
      var q = w.due ? P.cleanTitle(rest, w.spans) : rest;
      return { cmd: cmd, task: findTask(q), due: w.due ? w.due.getTime() : null, hasTime: w.hasTime };
    }
    if (cmd === 'area') {
      var area = null;
      O.S().areas.forEach(function (a) { var re = new RegExp('\\b' + a.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'); if (re.test(rest)) { area = a.name; rest = rest.replace(re, ''); } });
      return { cmd: cmd, task: findTask(rest), area: area };
    }
    return { cmd: cmd, task: findTask(rest), rest: rest };
  }
  function slashPreview(v) {
    var p = slashParse(v);
    if (!p || !p.task) return '';
    var t = '“' + trim(p.task.title, 28) + '”';
    if (p.cmd === 'move') return p.due ? t + ' → ' + O.fmtWhen({ due: p.due, hasTime: p.hasTime }) : t + ' → (say a time)';
    if (p.cmd === 'done') return t + ' → done';
    if (p.cmd === 'tomorrow') return t + ' → tomorrow';
    if (p.cmd === 'snooze') return t + ' → ' + (O.hasTime(p.task) && p.task.due > Date.now() ? '1 hour later' : 'in 1 hour');
    if (p.cmd === 'area') return t + ' → ' + (p.area || '(name an area)');
    return '';
  }
  function runSlash(v) {
    var word = v.split(/\s+/)[0].toLowerCase();
    var known = SLASH.filter(function (s) { return s.c === word; })[0];
    if (!known) {
      var list = SLASH.filter(function (s) { return s.c.indexOf(word) === 0; });
      if (list.length) { $('#cap').value = list[slashIndex] ? list[slashIndex].c + ' ' : list[0].c + ' '; capInput(); return true; }
      O.toast('Unknown command'); return false;
    }
    if (word === '/paste') { clearCap(); pasteFlow(); return true; }
    if (word === '/note') { var nt = v.replace(/^\/note\s*/i, ''); clearCap(); if (nt.trim()) O.createNote(nt, 'type'); else setCapMode('note'); return true; }
    if (word === '/focus') { var fq = v.replace(/^\/focus\s*/i, '').trim(), ft = fq ? findTask(fq) : null; clearCap(); O.focusSheet(ft ? ft.id : null); return true; }
    if (v.trim() === word && ['/dump', '/summary', '/search'].indexOf(word) < 0) { $('#cap').value = word + ' '; capInput(); return true; }
    var p = slashParse(v);
    if (word === '/dump') { clearCap(); startVoice('dump'); return true; }
    if (word === '/summary') { clearCap(); O.go('summary'); return true; }
    if (word === '/search') { clearCap(); openSearch(p.rest || ''); return true; }
    if (!p.task) { O.toast('Couldn\'t find that task'); return false; }
    var snap = O.snapshot([p.task.id], word);
    if (word === '/move') { if (!p.due) { O.toast('Add a time, like “/move taaza 4pm”'); return false; } O.update(p.task.id, { due: p.due, hasTime: p.hasTime, inbox: false }); }
    else if (word === '/done') { var rec = O.complete(p.task.id); if (rec && rec.id !== p.task.id) snap.extra = [rec.id]; }
    else if (word === '/tomorrow') O.moveToDay(p.task.id, O.addDays(O.today0(), 1));
    else if (word === '/snooze') O.snooze(p.task.id, 'hour');
    else if (word === '/area') { if (!p.area) { O.toast('Name an area, like “/area printer OrderQ”'); return false; } O.update(p.task.id, { company: p.area, department: P.fitSub(p.area, p.task.department), inbox: false }); }
    clearCap();
    O.haptic('success');
    O.render();
    O.toast(slashPreview(v) || 'Done', { undo: snap });
    return true;
  }
  function clearCap() { var i = $('#cap'); i.value = ''; capInput(); }
  function capKey(e) {
    var inp = $('#cap'), v = inp.value;
    if (v.charAt(0) === '/' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      var n = $$('.slash .row').length;
      if (n) { slashIndex = (slashIndex + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; capInput(); e.preventDefault(); }
      return;
    }
    if (e.key === 'Escape') { inp.value = ''; capInput(); inp.blur(); return; }
    if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); capSubmit(); }
  }
  // Some Android keyboards don't send a normal Enter key; the form's submit catches those.
  function capSubmit() {
    var inp = $('#cap'), v = inp.value;
    if (!v.trim()) return;
    if (/^\/note\b/i.test(v)) { var nt = v.replace(/^\/note\s*/i, ''); inp.value = ''; capInput(); if (nt.trim()) O.createNote(nt, 'type'); else setCapMode('note'); return; }
    if (/^\/paste\b/i.test(v)) { inp.value = ''; capInput(); pasteFlow(); return; }
    if (v.charAt(0) === '/') { runSlash(v); return; }
    inp.value = '';
    capInput();
    if (O.ui.capMode === 'note' || /^note\s*:/i.test(v)) { O.createNote(v.replace(/^note\s*:\s*/i, ''), 'type'); return; }
    if (pastedLong && looksShared(v)) { pastedLong = false; O.submitText(v, 'share'); return; }
    pastedLong = false;
    O.submitText(v, 'type');
  }
  // Long, chat-like text (copied from WhatsApp, email…) is treated like a shared message: AI reads it and you review the task.
  var pastedLong = false;
  function looksShared(v) {
    v = String(v || '');
    return v.length > 140 || /\n/.test(v) || /^\[?\d{1,2}[\/.:]\d{1,2}/.test(v) || /\b\d{1,2}:\d{2}\s*(am|pm)?\s*[-–]\s*\S/i.test(v) || /^[^\n:]{2,30}:\s/.test(v) && v.length > 60;
  }
  function readClipboard() {
    var t = '';
    try { t = A().getClipboard() || ''; } catch (e) { }
    if (t) return Promise.resolve(t);
    try { if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText().catch(function () { return ''; }); } catch (e) { }
    return Promise.resolve('');
  }
  function pasteFlow() {
    readClipboard().then(function (t) {
      t = String(t || '').trim();
      if (!t) { O.toast('Nothing copied yet. In WhatsApp, long-press the message → Copy, then tap Paste.', { ms: 5000 }); return; }
      lastClip = t;
      if (O.ui.capMode === 'note') { O.createNote(t, 'share'); return; }
      O.submitText(t, 'share');
    });
  }
  O.pasteFlow = pasteFlow;
  // When Orbit opens with a fresh message on the clipboard, offer to use it (once per copied text).
  var lastClip = null;
  function offerClipboard() {
    if (O.ui.setup || sheetStack.length || V) return;
    var t = '';
    try { t = A().getClipboard() || ''; } catch (e) { return; }
    t = String(t).trim();
    if (lastClip === null) { try { lastClip = localStorage.getItem('orbit-clip') || ''; } catch (e) { lastClip = ''; } }
    if (!t || t === lastClip || t.length < 12 || t.length > 4000 || /^https?:\/\/\S+$/.test(t)) return;
    lastClip = t;
    try { localStorage.setItem('orbit-clip', t); } catch (e) { }
    O.toast('Use the copied message? “' + trim(t.replace(/\s+/g, ' '), 48) + '”', { action: 'Make task', onAction: function () { O.submitText(t, 'share'); }, ms: 7000 });
  }
  function setCapMode(m) {
    O.ui.capMode = m === 'note' ? 'note' : 'task';
    var bar = $('#capbar'); if (!bar) return;
    $$('[data-capmode]', bar).forEach(function (b) { var on = b.getAttribute('data-capmode') === O.ui.capMode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    bar.classList.toggle('notemode', O.ui.capMode === 'note');
    var inp = $('#cap');
    inp.placeholder = O.ui.capMode === 'note' ? 'Jot an idea, or tap the mic' : 'Type a task, or tap the mic';
    $('label[for=cap]', bar).textContent = O.ui.capMode === 'note' ? 'New note' : 'New task';
    $('#mic').setAttribute('aria-label', O.ui.capMode === 'note' ? 'Speak a note' : 'Speak a task (hold for brain dump)');
    capInput();
  }
  O.setCapMode = setCapMode;

  // ---------- the AI pipeline ----------
  // Simple, clearly-understood input is saved instantly from the on-device parser; anything else is saved
  // optimistically and tidied by AI in the background, or reviewed when there's more than one task or doubt.
  function isSimple(text, parsed) {
    var words = text.trim().split(/\s+/).length;
    return parsed.length === 1 && !!parsed[0].company && words <= 14 && !/[\u0900-\u097F]/.test(text) && !P.looksLikeCommand(text) && /^[\x00-\x7F]*$/.test(text);
  }
  function hasKeys() { return O.hasAI(); }

  O.submitText = function (text, source, opts) {
    opts = opts || {};
    text = String(text || '').trim();
    if (!text) return;
    if (/^https:\/\/docs\.google\.com\/document\/d\/\S+$/.test(text) && O.docLinkToNote && O.docLinkToNote(text)) return;
    var mode = opts.mode || (source === 'share' ? 'share' : 'text');
    var parsed = O.splitLocal(text);
    if (mode === 'share' || mode === 'dump') return reviewFlow(text, mode, source, parsed, opts);
    if (P.looksLikeCommand(text) && hasKeys() && O.online()) return commandFlow(text, source, parsed);
    if (!parsed.length) parsed = [O.parseLocal(text)];
    parsed.forEach(function (t) { t.original = text; });
    var ids = O.addTasks(parsed, source);
    var snap = { items: [], extra: ids };
    O.haptic('success');
    // Spoken input usually carries extra detail worth a description, so only very short voice tasks skip the AI.
    var simple = isSimple(text, parsed) && !(source === 'voice' && text.trim().split(/\s+/).length > 7);
    if (simple || !hasKeys() || !O.online()) {
      O.render();
      var t0 = O.get(ids[0]);
      O.toast(ids.length > 1 ? ids.length + ' tasks added' : 'Added' + (t0 && t0.due ? ' · ' + O.fmtWhen(t0) : t0 && t0.inbox ? ' to Inbox' : ''), { undo: snap, tick: true });
      maybeAskNotify(t0);
      checkLocalDuplicate(ids[0]);
      if (!hasKeys() && source === 'voice') O.ui.aiNote = 'Add a Gemini or Groq key in Settings so Orbit can tidy what you say.';
      return;
    }
    ids.forEach(function (id) { O.ui.sorting[id] = true; });
    O.render();
    O.organize(text, 'text', ids).then(function (res) {
      ids.forEach(function (id) { delete O.ui.sorting[id]; });
      if (!res.ok) {
        O.render();
        O.toast('Saved. ' + O.friendlyError(res.kind) + ', so Orbit sorted it on the phone.', { undo: snap, ms: 4500 });
        return;
      }
      if (res.action === 'edit' && res.edits.length) {
        ids.forEach(function (id) { var t = O.get(id); if (t) { t.deleted = true; t.updated = Date.now(); } });
        return applyEdits(res);
      }
      if (res.action === 'ask') {
        ids.forEach(function (id) { var t = O.get(id); if (t) { t.deleted = true; t.updated = Date.now(); } });
        O.save(); O.render();
        return showAnswer(res);
      }
      if (!res.tasks.length) { O.render(); return; }
      applyAITasks(ids, res, text, source, snap);
    });
  };

  // Replace the optimistic tasks with the AI's version.
  function applyAITasks(ids, res, text, source, snap) {
    var tasks = res.tasks, newIds = [];
    tasks.forEach(function (nt, i) {
      var patch = { title: nt.title, company: nt.company, department: nt.department, due: nt.due, hasTime: nt.hasTime, notes: nt.notes || '', priority: nt.priority, repeat: nt.repeat, person: nt.person, minutes: nt.minutes, tags: nt.tags || [], waiting: !!nt.waiting, inbox: !nt.confident || (!nt.due && !nt.company), original: text };
      if (i < ids.length) { O.update(ids[i], patch); newIds.push(ids[i]); }
      else { var nid = O.addTasks([Object.assign({}, patch)], source)[0]; newIds.push(nid); snap.extra.push(nid); }
    });
    for (var j = tasks.length; j < ids.length; j++) { var t = O.get(ids[j]); if (t) { t.deleted = true; t.updated = Date.now(); } }
    O.save();
    var dupTask = tasks.filter(function (t) { return t.duplicateOf && ids.indexOf(t.duplicateOf) < 0 && newIds.indexOf(t.duplicateOf) < 0 && O.get(t.duplicateOf) && !O.get(t.duplicateOf).done; })[0];
    if (dupTask) O.ui.dup = { existing: dupTask.duplicateOf, added: newIds[tasks.indexOf(dupTask)] };
    O.render();
    var first = O.get(newIds[0]);
    var msg = newIds.length > 1 ? newIds.length + ' tasks added' : 'Added' + (first && first.due ? ' · ' + O.fmtWhen(first) : first && first.inbox ? ' to Inbox' : first && first.company ? ' to ' + first.company : '');
    var unsure = tasks.filter(function (t) { return !t.confident; }).length;
    O.toast(msg + (unsure ? ' · check Inbox' : ''), { undo: snap, tick: true });
    maybeAskNotify(first);
  }

  function checkLocalDuplicate(id) {
    var t = O.get(id);
    if (!t) return;
    var norm = function (s) { return s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\b(the|a|an|to|at|for|of|and)\b/g, '').replace(/\s+/g, ' ').trim(); };
    var n = norm(t.title);
    if (n.length < 6) return;
    var hit = O.open().filter(function (x) { return x.id !== id && norm(x.title) === n; })[0];
    if (hit) { O.ui.dup = { existing: hit.id, added: id }; O.render(); }
  }

  function commandFlow(text, source, parsed) {
    O.ui.aiNote = 'Working on: “' + trim(text, 60) + '”';
    O.render();
    O.organize(text, 'text').then(function (res) {
      O.ui.aiNote = '';
      if (!res.ok) {
        var ids = O.addTasks(parsed.length ? parsed : [O.parseLocal(text)], source);
        O.render();
        O.toast('Saved as a task. ' + O.friendlyError(res.kind) + '.', { undo: { items: [], extra: ids } });
        return;
      }
      if (res.action === 'edit' && res.edits.length) return applyEdits(res);
      if (res.action === 'ask') { O.render(); return showAnswer(res); }
      var ids2 = O.addTasks(res.tasks.length ? res.tasks.map(function (t) { t.original = text; t.inbox = !t.confident; return t; }) : parsed, source);
      O.render();
      O.toast(ids2.length > 1 ? ids2.length + ' tasks added' : 'Added', { undo: { items: [], extra: ids2 }, tick: true });
    });
  }

  function applyEdits(res) {
    if (O.previewEdits && (res.edits.length >= 2 || res.edits.some(function (e) { return e.delete; }))) return O.previewEdits(res, doApplyEdits);
    return doApplyEdits(res);
  }
  function doApplyEdits(res) {
    var ids = res.edits.map(function (e) { return e.id; }).filter(function (id) { return O.get(id); });
    if (!ids.length) { O.render(); O.toast('Couldn\'t find that task'); return; }
    var snap = O.snapshot(ids, 'edit'), lines = [];
    res.edits.forEach(function (e) {
      var t = O.get(e.id);
      if (!t) return;
      if (e.delete) { O.remove(e.id); lines.push('Deleted “' + trim(t.title, 30) + '”'); return; }
      if (e.done) { O.complete(e.id); lines.push('Done: “' + trim(t.title, 30) + '”'); return; }
      var patch = {};
      ['title', 'due', 'hasTime', 'priority', 'person', 'company', 'department', 'notes', 'repeat'].forEach(function (k) { if (k in e) patch[k] = e[k]; });
      if (patch.company && !('department' in patch)) patch.department = P.fitSub(patch.company, t.department);
      if ('due' in patch) patch.inbox = false;
      O.update(e.id, patch);
      var nt = O.get(e.id);
      lines.push('“' + trim(nt.title, 30) + '”' + ('due' in patch && nt.due ? ' → ' + O.fmtWhen(nt) : ' updated'));
    });
    O.haptic('success');
    O.render();
    O.toast(lines.length === 1 ? lines[0] : lines.length + ' tasks changed', { undo: snap, ms: 5200 });
  }

  function showAnswer(res) {
    var items = res.answerIds.map(function (id) { return O.get(id); }).filter(Boolean);
    var sc = O.sheet('<div class="sheethead"><b>' + I.spark + ' Orbit</b><button class="btn ghost" data-close>Close</button></div><div class="answer">' + O.mdBold(res.answer || 'Here\'s what I found.') + '</div>' +
      (items.length ? '<div class="stack" style="margin-top:14px">' + items.map(function (t) { return O.card(t); }).join('') + '</div>' : ''));
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return O.closeSheet();
      var c = e.target.closest('.task');
      if (c && e.target.closest('[data-act=open]')) { O.closeSheet(); openTask(c.getAttribute('data-id')); }
      if (c && e.target.closest('[data-act=done]')) { toggleDone(c.getAttribute('data-id')); O.closeSheet(); }
    });
  }

  // Share / brain dump: always shown as a review card before anything is added.
  function reviewFlow(text, mode, source, parsed, opts) {
    var state = { tasks: null, busy: true, note: '', via: '' };
    var title = opts.title || (mode === 'share' ? 'From WhatsApp' : 'Brain dump');
    if (mode === 'share' && !/whatsapp|\[\d{1,2}[:.]\d{2}/i.test(text)) title = 'Shared with Orbit';
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>' + title + '</b><button class="btn dark pill small" data-addall disabled>Add</button></div><div id="rv"></div>');
    function draw() {
      var h = '';
      if (mode === 'share') h += '<div class="label" style="margin-bottom:8px">What you shared</div><div class="shared">' + esc(text) + '</div>';
      else if (opts.seconds) h += '<div class="banner violet" style="margin-top:0">' + I.spark + '<span class="grow">' + Math.floor(opts.seconds / 60) + ' min ' + (opts.seconds % 60) + ' s of talking' + (state.tasks ? ' → ' + state.tasks.length + ' task' + (state.tasks.length === 1 ? '' : 's') : '') + '</span></div>';
      if (opts.headHtml) h += opts.headHtml;
      if (mode === 'dump' && !opts.noteId && !opts.headHtml) h += '<div style="font-size:13px;color:var(--muted);margin-top:12px;line-height:1.5">Heard: “' + esc(trim(text, 400)) + '”</div>';
      if (opts.noteId) h += '<div style="font-size:13px;color:var(--muted);line-height:1.5">' + (state.busy ? 'Reading your note…' : 'Untick anything you don\'t want. Each task stays linked to the note.') + '</div>';
      if (state.busy) h += '<div class="aicard shim" style="margin-top:14px;color:var(--muted)">' + (mode === 'share' ? 'Refining it into a clear task…' : 'Splitting it into tasks…') + '</div>';
      else {
        if (state.note) h += '<div class="banner ' + (state.ok ? 'green' : 'amber') + '">' + (state.ok ? I.spark : '') + '<span class="grow">' + esc(state.note) + '</span></div>';
        h += '<div style="margin-top:12px">' + state.tasks.map(function (t, i) {
          var chips = '<button class="chip' + (t.company ? ' solid' : '') + '" data-rv-area="' + i + '" style="' + (t.company ? 'background:' + esc(O.color(t.company)) : '') + '">' + esc(t.company || 'Area?') + '</button>' +
            (t.department ? '<span class="chip">' + esc(t.department) + '</span>' : '') +
            '<span class="chip">' + esc(t.due ? O.fmtWhen(t) : 'No date') + '</span>' + (t.priority ? '<span class="chip red">Urgent</span>' : '') + (t.person ? '<span class="chip">@' + esc(t.person) + '</span>' : '');
          return '<div class="aicard' + (t.off ? ' off' : '') + '" data-i="' + i + '"><div style="display:flex;gap:10px;align-items:flex-start"><textarea class="at" rows="1" data-rv-title="' + i + '">' + esc(t.title) + '</textarea><button class="btn small ghost" data-rv-toggle="' + i + '" style="height:26px;padding:0 4px">' + (t.off ? 'Undo' : I.close) + '</button></div>' +
            (t.notes && mode === 'share' ? '<div class="an">' + esc(t.notes) + '</div>' : '') + '<div class="chips">' + chips + '</div></div>' +
            (t.notes && mode === 'dump' ? '<div class="notebox">' + (opts.noteId ? '' : 'Note: ') + esc(t.notes) + '</div>' : '');
        }).join('') + '</div>';
        if (mode === 'share') h += '<div style="font-size:13px;color:var(--muted);margin-top:12px">The original message is kept in the task\'s notes.</div>';
      }
      $('#rv', sc).innerHTML = h;
      $$('.at', sc).forEach(autosize);
      var btn = $('[data-addall]', sc), n = state.tasks ? state.tasks.filter(function (t) { return !t.off; }).length : 0;
      btn.disabled = state.busy || !n;
      btn.textContent = n > 1 ? 'Add ' + n : 'Add';
    }
    draw();
    sc.addEventListener('input', function (e) { var i = e.target.getAttribute('data-rv-title'); if (i != null) { state.tasks[+i].title = e.target.value; autosize(e.target); } });
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) { if (opts.onSkip && !state.busy) opts.onSkip(); return O.closeSheet(); }
      if (b.hasAttribute('data-rv-toggle')) { var t = state.tasks[+b.getAttribute('data-rv-toggle')]; t.off = !t.off; draw(); return; }
      if (b.hasAttribute('data-rv-area')) {
        var tk = state.tasks[+b.getAttribute('data-rv-area')], names = O.S().areas.map(function (a) { return a.name; });
        var idx = names.indexOf(tk.company);
        tk.company = names[(idx + 1) % names.length]; tk.department = P.fitSub(tk.company, tk.department);
        draw(); return;
      }
      if (b.hasAttribute('data-addall')) {
        var add = state.tasks.filter(function (t) { return !t.off && t.title.trim(); }).map(function (t) {
          var x = Object.assign({}, t);
          x.original = text;
          if (mode === 'share') x.notes = (t.notes ? t.notes + '\n\n' : '') + 'Original message:\n' + text;
          x.inbox = !x.due && !x.company;
          if (opts.noteId) x.noteId = opts.noteId;
          if (opts.extra) Object.assign(x, opts.extra(t));
          return x;
        });
        var ids = O.addTasks(add, source);
        if (opts.onAdded) opts.onAdded(ids);
        O.closeSheet();
        O.haptic('success');
        O.render();
        O.toast(ids.length > 1 ? ids.length + ' tasks added' : 'Added', { undo: { items: [], extra: ids }, tick: true });
        maybeAskNotify(O.get(ids[0]));
      }
    });
    var go = opts.preset ? function () { return Promise.resolve(opts.preset); } : function () {
      if (!hasKeys() || !O.online()) return Promise.resolve({ ok: false, kind: hasKeys() ? 'offline' : 'nokey' });
      return O.organize(opts.prompt || text, mode);
    };
    go().then(function (res) {
      state.busy = false;
      if (res.ok && res.tasks && res.tasks.length) {
        state.tasks = res.tasks; state.ok = true;
        state.note = (mode === 'share' ? 'Refined by ' : 'Sorted by ') + res.via + (res.languageNote ? ' · ' + res.languageNote : '');
      } else {
        state.tasks = parsed.length ? parsed : [O.parseLocal(text.split('\n').filter(Boolean).slice(-1)[0] || text)];
        state.ok = false;
        state.note = res.kind === 'nokey' ? 'Sorted on the phone. Add a Gemini or Groq key for a cleaner result.' : O.friendlyError(res.kind) + '. Sorted on the phone instead. Edit anything before adding.';
      }
      if (sheetStack.length && sheetStack[sheetStack.length - 1].el === sc) draw();
    });
  }

  // ---------- voice ----------
  var V = null; // current recording state
  function startVoice(mode) {
    if (V || O.mtg) return;
    var s = O.S();
    if (!s.groqKey && !s.apiKey) {
      O.toast('Add a free Groq or Gemini key to use voice', { action: 'Add key', onAction: function () { O.go('settings'); editKey('groq'); } });
      return;
    }
    closePicker();
    var tst = $('.toast'); if (tst) tst.remove();
    O.haptic('tick');
    V = { mode: mode || 'task', started: 0, text: '', levels: [], stopping: false };
    var el = document.createElement('div');
    el.className = 'voice';
    el.innerHTML = '<div class="vp" role="dialog" aria-label="Listening"><div class="vtop"><span class="rec"><i></i><span id="v-time">Starting…</span></span><span>' + (V.mode === 'dump' ? 'Brain dump · talk freely' : V.mode === 'note' ? 'New note · talk freely' : V.mode === 'append' ? 'Adding to your note' : V.mode === 'journal' ? 'Journal · talk freely' : V.mode === 'memo' ? 'Voice memo for the task' : V.mode === 'kbd' ? 'Typing on the laptop' : (s.groqKey ? 'Groq Whisper · live' : 'Gemini')) + '</span></div>' +
      '<div class="words" id="v-words"><span class="soft">' + (V.mode === 'dump' ? 'Say everything on your mind. Orbit will split it into tasks.' : V.mode === 'note' ? 'Say your idea. Orbit gives it a title and keeps your words.' : V.mode === 'append' ? 'Say what to add.' : V.mode === 'journal' ? 'How was your day? What\'s on your mind?' : V.mode === 'memo' ? 'Record your memo. It stays attached to the task.' : V.mode === 'kbd' ? 'Say what to type. Nepali and English mixed is fine.' : 'Listening… say a task, or several.') + '</span></div>' +
      '<div class="note" id="v-note">Take your time. Pause as long as you like.</div>' +
      '<div class="vviz" id="v-viz"><canvas id="v-canvas" aria-hidden="true"></canvas><div class="vorb" aria-hidden="true"><i class="vrip"></i><i class="vrip r2"></i><i class="vring"></i><span class="vcore" id="v-core"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span></div></div>' +
      '<div class="vbtns"><button class="cancel" id="v-cancel">Cancel</button><button class="done" id="v-done">' + svgCheck() + 'Done</button></div></div>';
    document.body.appendChild(el);
    V.lv = 0; V.target = 0;
    startViz();
    $('#v-cancel').onclick = cancelVoice;
    $('#v-done').onclick = stopVoice;
    try { A().voiceStart(s.groqKey || '', O.speechHint(), O.speechLang()); } catch (e) { endVoice(); O.toast('Couldn\'t start the microphone'); }
  }
  function svgCheck() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'; }
  var voiceTick = null;
  App.onVoiceStarted = function () {
    if (O.mtg) return O.mtg.onStarted();
    if (!V) { try { A().voiceCancel(); } catch (e) { } return; }
    V.started = Date.now();
    clearInterval(voiceTick);
    voiceTick = setInterval(function () {
      if (!V || !V.started) return;
      var sec = Math.floor((Date.now() - V.started) / 1000), t = $('#v-time');
      if (t) t.textContent = (V.stopping ? 'Finishing' : 'Listening') + ' · ' + Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2);
      if (V.mode !== 'dump' && sec === 60) { var n = $('#v-note'); if (n) n.textContent = 'Long one! It will be split into tasks.'; }
    }, 250);
  };
  App.onVoiceLevel = function (l) {
    if (O.mtg) return O.mtg.onLevel(l);
    if (!V) return;
    V.target = Math.min(1, Math.pow(Math.max(0, l), 0.7) * 1.5);
  };
  // Listening animation: three flowing aurora waves that breathe when quiet and swell with your voice,
  // around a glowing mic orb that pulses with the level. Calm and still when Reduce Motion is on.
  function startViz() {
    var cv = $('#v-canvas'); if (!cv) return;
    var g = cv.getContext('2d'), dpr = window.devicePixelRatio || 1, still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var waves = [
      { f: 1.6, s: 1.9, a: 1.0, ph: 0, c: ['rgba(62,224,192,0)', 'rgba(62,224,192,.95)', 'rgba(143,227,210,0)'], w: 2.6 },
      { f: 2.3, s: -2.6, a: 0.72, ph: 1.7, c: ['rgba(42,107,255,0)', 'rgba(110,150,255,.85)', 'rgba(42,107,255,0)'], w: 2.2 },
      { f: 3.1, s: 3.4, a: 0.5, ph: 3.1, c: ['rgba(203,239,74,0)', 'rgba(203,239,74,.75)', 'rgba(203,239,74,0)'], w: 1.8 }
    ];
    function size() { var r = cv.getBoundingClientRect(); cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr)); }
    size();
    function draw(t) {
      if (!V || !document.body.contains(cv)) return;
      if (cv.width !== Math.round(cv.getBoundingClientRect().width * dpr)) size();
      V.lv += ((V.stopping ? 0.05 : V.target) - V.lv) * 0.16;
      V.target *= 0.92;   // fall back gently between level updates
      var W = cv.width, H = cv.height, mid = H / 2, lv = V.lv, time = t / 1000;
      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      waves.forEach(function (wv, k) {
        var amp = H * 0.42 * (0.24 + lv * 0.76) * wv.a * (0.85 + 0.15 * Math.sin(time * 1.3 + k));
        var grad = g.createLinearGradient(0, 0, W, 0);
        grad.addColorStop(0, wv.c[0]); grad.addColorStop(0.5, wv.c[1]); grad.addColorStop(1, wv.c[2]);
        g.beginPath();
        for (var x = 0; x <= W; x += 3 * dpr) {
          var p = x / W, env = Math.pow(Math.sin(Math.PI * p), 2);
          var y = mid + Math.sin(p * Math.PI * 2 * wv.f + time * wv.s + wv.ph) * amp * env;
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = grad; g.lineWidth = wv.w * dpr; g.stroke();
        // soft glow fill under the first wave
        if (k === 0) { g.lineTo(W, mid); g.lineTo(0, mid); g.closePath(); g.fillStyle = 'rgba(62,224,192,' + (0.05 + lv * 0.08) + ')'; g.fill(); }
      });
      g.globalCompositeOperation = 'source-over';
      var core = $('#v-core');
      if (core) core.style.transform = 'scale(' + (1 + lv * 0.22).toFixed(3) + ')';
      var viz = $('#v-viz');
      if (viz) viz.style.setProperty('--lv', lv.toFixed(3));
      if (!still) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
  App.onVoicePartial = function (text) {
    if (O.mtg) return O.mtg.onPartial(text);
    if (!V) return;
    V.text = text;
    var w = $('#v-words');
    if (w) { w.innerHTML = esc(text) + ' <span class="soft">…</span>'; w.scrollTop = w.scrollHeight; }
  };
  function stopVoice() {
    if (!V || V.stopping) return;
    V.stopping = true;
    O.haptic('tick');
    var d = $('#v-done');
    if (d) d.innerHTML = '<span class="spin"></span>' + (O.S().groqKey ? 'Finishing…' : 'Sending…');
    var viz = $('#v-viz'); if (viz) viz.classList.add('busy');
    try { A().voiceStop(); } catch (e) { }
  }
  function cancelVoice() { if (!V) return; try { A().voiceCancel(); } catch (e) { } endVoice(); }
  O.cancelVoice = cancelVoice;
  function endVoice() { clearInterval(voiceTick); var el = $('.voice'); if (el) el.remove(); var mode = V && V.mode; V = null; return mode; }

  App.onVoiceDone = function (ok, text, error) {
    if (O.mtg) return O.mtg.onDone(ok, text, error);
    if (!V) return;
    var seconds = V.started ? Math.round((Date.now() - V.started) / 1000) : 0;
    var mode = endVoice();
    text = String(text || '').trim();
    if (ok && text) return voiceText(text, mode, seconds);
    // Groq couldn't do it: missing key, offline or busy → try Gemini with the saved audio, else queue it.
    if (error && /^(Didn't catch|Couldn't use the microphone|Orbit needs|You left)/.test(error)) { O.toast(error, { ms: 4000 }); return; }
    if (!O.online()) return queueRecording();
    if (!O.S().apiKey) { O.toast(error === 'nokey' ? 'Voice needs a Groq or Gemini key' : 'Groq: ' + error, { ms: 4000 }); return; }
    O.ui.aiNote = 'Groq ' + (error === 'nokey' ? 'isn\'t set up' : 'didn\'t answer') + ', so Gemini is listening to your recording…';
    O.render();
    O.audioToTasks('last', mode === 'note' || mode === 'append' || mode === 'journal' || mode === 'memo' || mode === 'kbd' ? 'dump' : mode).then(function (res) {
      O.ui.aiNote = '';
      if ((mode === 'note' || mode === 'append' || mode === 'journal' || mode === 'memo' || mode === 'kbd') && res.ok && res.transcript) { if (mode === 'kbd') O.kbdText(res.transcript); else if (mode === 'memo') O.voiceMemo(res.transcript); else if (mode === 'journal') O.journalAppend(res.transcript); else if (mode === 'append') O.voiceAppend(res.transcript); else O.createNote(res.transcript, 'voice', { seconds: seconds }); return; }
      if (!res.ok) {
        if (res.kind === 'offline') return queueRecording();
        queueRecording(true);
        O.toast(O.friendlyError(res.kind, 'Gemini') + '. Your voice note is saved and will be tried again.', { action: 'Try now', onAction: function () { O.processQueue(true); }, ms: 6000 });
        return;
      }
      handleVoiceResult(res, res.transcript || '', mode, seconds);
    });
  };
  function voiceText(text, mode, seconds) {
    if (mode === 'note') return O.createNote(text, 'voice', { seconds: seconds });
    if (mode === 'append') return O.voiceAppend(text);
    if (mode === 'journal') return O.journalAppend(text);
    if (mode === 'memo') return O.voiceMemo(text);
    if (mode === 'kbd') return O.kbdText(text);
    if (mode === 'dump' || seconds > 75) return O.submitText(text, 'voice', { mode: 'dump', seconds: seconds });
    O.submitText(text, 'voice');
  }
  function handleVoiceResult(res, transcript, mode, seconds) {
    if (transcript) { O.lastHeard = { text: transcript, at: Date.now() }; if (O.onHeard) try { O.onHeard(O.lastHeard); } catch (e) { } }
    if (res.action === 'edit' && res.edits.length) return applyEdits(res);
    if (res.action === 'ask') { O.render(); return showAnswer(res); }
    if (!res.tasks.length) { O.render(); O.toast('Didn\'t catch a task in that'); return; }
    if (mode === 'dump' || res.tasks.length > 3) {
      return reviewWithTasks(transcript, res, seconds);
    }
    var ids = O.addTasks(res.tasks.map(function (t) { t.original = transcript; t.inbox = !t.confident || (!t.due && !t.company); return t; }), 'voice');
    var dupT = res.tasks.filter(function (t) { return t.duplicateOf && ids.indexOf(t.duplicateOf) < 0 && O.get(t.duplicateOf) && !O.get(t.duplicateOf).done; })[0];
    if (dupT) O.ui.dup = { existing: dupT.duplicateOf, added: ids[res.tasks.indexOf(dupT)] };
    O.haptic('success');
    O.render();
    var first = O.get(ids[0]);
    O.toast(ids.length > 1 ? ids.length + ' tasks added' : 'Added' + (first && first.due ? ' · ' + O.fmtWhen(first) : ''), { undo: { items: [], extra: ids }, tick: true });
    maybeAskNotify(first);
  }
  O.reviewTasks = function (text, opts) { reviewFlow(text, 'dump', opts.source || 'note', [], opts); };
  function reviewWithTasks(text, res, seconds) {
    reviewFlow(text, 'dump', 'voice', [], { seconds: seconds, preset: res });
  }
  function queueRecording(silent) {
    var id = '';
    try { id = A().queueSave(); } catch (e) { }
    refreshQueue();
    O.render();
    if (!silent) O.toast(id ? 'No internet. Voice note saved; Orbit will sort it when you\'re back online.' : 'No internet, and the recording couldn\'t be saved', { ms: 4500 });
  }
  function refreshQueue() { try { O.ui.queueCount = JSON.parse(A().queueList() || '[]').length; } catch (e) { O.ui.queueCount = 0; } }
  var queueBusy = false;
  O.processQueue = function (manual) {
    if (queueBusy) return;
    var list = [];
    try { list = JSON.parse(A().queueList() || '[]'); } catch (e) { }
    O.ui.queueCount = list.length;
    if (!list.length || !O.online() || !hasKeys()) { if (manual && list.length) O.toast(O.online() ? 'Add a key to sort voice notes' : 'Still offline'); return; }
    queueBusy = true;
    var s = O.S(), added = 0;
    function next() {
      if (!list.length) { queueBusy = false; refreshQueue(); O.render(); if (added) O.toast(added + ' saved voice note' + (added === 1 ? '' : 's') + ' sorted', { tick: true }); return; }
      var qid = list.shift();
      var p = s.groqKey ? O.call('transcribe', [qid, s.groqKey, O.speechHint(), O.speechLang()], 60000).then(function (r) {
        if (r.ok && r.body) return O.organize(r.body, r.body.length > 600 ? 'dump' : 'text').then(function (res) { res.transcript = r.body; return res; });
        return s.apiKey ? O.audioToTasks(qid) : { ok: false, kind: O.errKind(r.body) };
      }) : O.audioToTasks(qid);
      p.then(function (res) {
        if (res.ok && res.tasks && res.tasks.length) {
          O.addTasks(res.tasks.map(function (t) { t.original = res.transcript || ''; t.inbox = !t.confident; return t; }), 'voice');
          added += res.tasks.length;
          try { A().queueDelete(qid); } catch (e) { }
        } else if (res.ok) { try { A().queueDelete(qid); } catch (e) { } }
        else if (res.kind === 'offline') { list = []; }
        next();
      });
    }
    next();
  };

  // ---------- summary ----------
  O.writeSummary = function (force) { maybeWriteSummary(force); };
  function maybeWriteSummary(force) {
    var s = O.S(), key = O.dayKey(), have = O.data.summaries[key];
    var after = O.minutesOf(Date.now()) >= O.hm(s.summaryTime) - 60;
    if (!hasKeys() || O.ui.summaryBusy) return;
    if (!force && (have || !after)) return;
    var facts = O.dayFacts(Date.now());
    if (!facts.done.length && !facts.still_open.length) return;
    O.ui.summaryBusy = true;
    O.render();
    O.ask(P.summaryPrompt(facts), { timeout: 20000 }).then(function (r) {
      O.ui.summaryBusy = false;
      if (r.ok) {
        try { var sm = P.parseSummary(r.body); if (sm.text) O.data.summaries[key] = { text: sm.text, wins: sm.wins, slipped: sm.slipped, tomorrow: sm.tomorrow, short: sm.short, areas: sm.areas, tomorrowList: sm.tomorrowList, at: Date.now(), via: r.via, done: facts.done.length, open: facts.still_open.length }; O.save(); }
        catch (e) { O.toast('The summary came back garbled. Try again.'); }
      } else O.toast(O.friendlyError(r.kind) + '. Try again in a moment.');
      if (O.ui.view === 'summary') O.render();
    });
  }

  // ---------- search ----------
  var norm = O.norm, lev1 = O.lev1;
  function matches(text, qWords) {
    var words = norm(text).split(' ');
    return qWords.every(function (q) {
      return words.some(function (w) { return w.indexOf(q) === 0 || (q.length >= 4 && lev1(w.slice(0, q.length + 1), q)) || (q.length >= 4 && lev1(w, q)); });
    });
  }
  function highlight(text, qWords) {
    var out = esc(text);
    qWords.forEach(function (q) {
      if (q.length < 2) return;
      var re = new RegExp('(^|[^a-z0-9])(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z0-9]*)', 'gi');
      out = out.replace(re, '$1<mark>$2</mark>');
    });
    return out;
  }
  function searchAll(q) {
    var fixed = P.applyFixes(q, O.S().fixes);
    var qWords = norm(fixed).split(' ').filter(Boolean);
    if (!qWords.length) return [];
    var groups = { tasks: [], notes: [], shared: [], done: [], dict: [], settings: [], mynotes: [] };
    O.notes().forEach(function (n) {
      var txt = n.title + ' ' + n.body + ' ' + (n.raw || '') + ' ' + (n.area || '');
      if (matches(txt, qWords)) groups.mynotes.push({ n: n, kind: 'mynote', snip: matches(n.title, qWords) ? O.notePreview(n) : snippet(n.body + ' ' + (n.raw || ''), qWords) });
    });
    groups.mynotes.sort(function (a, b) { return b.n.created - a.n.created; });
    O.all().forEach(function (t) {
      var inTitle = matches(t.title + ' ' + (t.company || '') + ' ' + (t.department || '') + ' ' + (t.person || ''), qWords);
      if (inTitle) { (t.done ? groups.done : groups.tasks).push({ t: t, kind: t.done ? 'done' : 'task' }); return; }
      if (t.notes && matches(t.notes, qWords)) { groups.notes.push({ t: t, kind: 'note', snip: snippet(t.notes, qWords) }); return; }
      if (t.original && matches(t.original, qWords)) { groups.shared.push({ t: t, kind: 'msg', snip: snippet(t.original, qWords) }); }
    });
    O.S().fixes.forEach(function (f, i) { if (matches(f.to + ' ' + f.from.join(' '), qWords)) groups.dict.push({ fix: f, i: i, kind: 'dict' }); });
    O.S().areas.forEach(function (a) { if (matches(a.name + ' ' + a.subs.join(' '), qWords)) groups.dict.push({ area: a, kind: 'area' }); });
    if (O.settingsIndex) { O.settingsIndex().forEach(function (x) { if (matches(x.label + ' ' + x.small + ' ' + x.groupName, qWords)) groups.settings.push({ label: x.label, snip: x.groupName + (x.small ? ' · ' + x.small : ''), act: 'settingsRow', group: x.group, kind: 'setting' }); }); groups.settings = groups.settings.slice(0, 12); }
    else [['Groq key', 'keyGroq'], ['Gemini key', 'keyGemini'], ['Evening summary time', 'settings'], ['Quiet hours', 'settings'], ['Default reminder', 'settings'], ['Context file', 'editContext'], ['Backup export import', 'settings'], ['Dark mode appearance theme', 'settings'], ['Speaking language Nepali', 'settings'], ['Notes font paper handwriting', 'settings'], ['Weather city celsius fahrenheit', 'settings'], ['Focus mode timer', 'settings']].forEach(function (x) { if (matches(x[0], qWords)) groups.settings.push({ label: x[0], act: x[1], kind: 'setting' }); });
    groups.tasks.sort(function (a, b) { return (a.t.due || 9e15) - (b.t.due || 9e15); });
    groups.done.sort(function (a, b) { return (b.t.doneAt || 0) - (a.t.doneAt || 0); });
    return [['Tasks', groups.tasks], ['Notes', groups.mynotes.slice(0, 12)], ['Inside task descriptions', groups.notes], ['Shared messages & what you said', groups.shared], ['Done', groups.done.slice(0, 15)], ['Dictionary & areas', groups.dict], ['Settings', groups.settings]].filter(function (g) { return g[1].length; });
  }
  function snippet(text, qWords) {
    var t = String(text).replace(/\s+/g, ' '), low = t.toLowerCase(), at = -1;
    qWords.forEach(function (q) { var i = low.indexOf(q); if (i >= 0 && (at < 0 || i < at)) at = i; });
    if (at < 0) return t.slice(0, 90);
    var s = Math.max(0, at - 30);
    return (s > 0 ? '…' : '') + t.slice(s, s + 100) + (s + 100 < t.length ? '…' : '');
  }
  function openSearch(initial) {
    if ($('.search')) return;
    var sc = O.sheet('<div class="search" role="dialog" aria-label="Search everything"><div class="q">' + I.search.replace('16', '20') + '<label class="sr" for="sq">Search</label><input id="sq" placeholder="Search tasks, notes, settings…" autocomplete="off" value="' + esc(initial || '') + '"><button class="clearq" id="sqclear" aria-label="Clear search"' + (initial ? '' : ' hidden') + '>' + I.close + '</button><button class="kbd" data-close>Esc</button></div><div class="res" id="sres"></div><div class="foot"><span><b>↑ ↓</b> move</span><span><b>Enter</b> open</span><span style="flex:1"></span><span>Finds misspellings and Nepali-English too</span></div></div>', { raw: true, center: true });
    var inp = $('#sq', sc), sel = 0, flat = [];
    function draw() {
      var q = inp.value.trim(), groups = q ? searchAll(q) : [], qWords = norm(P.applyFixes(q, O.S().fixes)).split(' ').filter(Boolean);
      flat = [];
      var h = '';
      if (!q) h = '<div style="padding:22px 18px;font-size:13.5px;color:var(--muted);line-height:1.6">Search everything: task titles, notes, shared WhatsApp messages, what you said, finished tasks, your dictionary and settings.</div>';
      else if (!groups.length) h = '<div style="padding:22px 18px;font-size:13.5px;color:var(--muted)">Nothing found for “' + esc(q) + '”.</div>';
      groups.forEach(function (g) {
        h += '<div class="gl">' + g[0] + '</div>';
        g[1].forEach(function (r) {
          var i = flat.length; flat.push(r);
          var icon = r.kind === 'mynote' ? I.pen : r.kind === 'task' ? I.task : r.kind === 'done' ? I.done : r.kind === 'note' ? I.note : r.kind === 'msg' ? I.msg : r.kind === 'setting' ? I.settings : I.dict;
          var color = 'var(--muted)';
          var t1 = r.n ? r.n.title : r.t ? r.t.title : r.fix ? r.fix.to : r.area ? r.area.name : r.label;
          var t2 = r.snip ? r.snip : r.t ? [O.areaLabel(r.t), r.t.done ? 'Finished ' + O.fmtDay(r.t.doneAt) : O.fmtWhen(r.t)].filter(Boolean).join(' · ') : r.fix ? 'Dictionary word · also heard as ' + r.fix.from.slice(0, 3).join(', ') : r.area ? 'Area · ' + r.area.subs.join(', ') : 'Settings';
          h += '<button class="hit' + (i === sel ? ' on' : '') + '" data-i="' + i + '"><span style="color:' + esc(color) + ';flex:none">' + icon + '</span><div style="flex:1;min-width:0"><div class="ht">' + highlight(t1, qWords) + '</div><div class="hs">' + highlight(t2, qWords) + '</div></div>' + (i === sel ? '<span class="kbd">Enter</span>' : '') + '</button>';
        });
      });
      if (q && O.askOrbit) h += '<button class="hit askhit" data-askq><span style="color:var(--link);flex:none">' + I.spark.replace(/14/g, '18') + '</span><div style="flex:1;min-width:0"><div class="ht">Ask Orbit</div><div class="hs">' + esc(q) + '</div></div></button>';
      $('#sres', sc).innerHTML = h;
    }
    function pick(i) {
      var r = flat[i];
      if (!r) return;
      O.closeSheet();
      if (r.n) O.openNote(r.n.id);
      else if (r.t) openTask(r.t.id);
      else if (r.fix) { O.go('dictionary'); editWord(r.i); }
      else if (r.area) { O.ui.area = r.area.name; O.ui.sub = null; O.ui.view = 'area'; O.render(); }
      else if (r.act === 'keyGroq') { O.go('settings'); editKey('groq'); }
      else if (r.act === 'keyGemini') { O.go('settings'); editKey('gemini'); }
      else if (r.act === 'editContext') { O.go('settings'); editContext(); }
      else if (r.act === 'settingsRow' && O.gotoSetting) O.gotoSetting(r.group, r.label);
      else O.go('settings');
    }
    inp.addEventListener('input', function () { sel = 0; draw(); $('#sqclear', sc).hidden = !inp.value; });
    $('#sqclear', sc).addEventListener('click', function () { inp.value = ''; sel = 0; draw(); this.hidden = true; inp.focus(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, flat.length - 1); draw(); e.preventDefault(); scrollSel(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); scrollSel(); }
      else if (e.key === 'Enter') { pick(sel); e.preventDefault(); }
      else if (e.key === 'Escape') { O.closeSheet(); }
    });
    function scrollSel() { var b = $('.hit.on', sc); if (b) b.scrollIntoView({ block: 'nearest' }); }
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return O.closeSheet();
      if (e.target.closest('[data-askq]')) { var aq = inp.value.trim(); O.closeSheet(); O.askOrbit(aq); return; }
      var b = e.target.closest('.hit');
      if (b) pick(+b.getAttribute('data-i'));
    });
    draw();
    setTimeout(function () { inp.focus(); }, 50);
  }

  // ---------- settings editors ----------
  function editKey(kind) {
    var s = O.S(), isG = kind === 'groq', cur = isG ? s.groqKey : s.apiKey;
    O.ui.keyTest = {};
    var sc = O.sheet('<div class="sheethead"><b>' + (isG ? 'Groq key' : 'Gemini key') + '</b><button class="btn ghost" data-close>Close</button></div>' +
      '<p class="sub" style="margin-top:0">' + (isG ? 'Groq turns your voice into text in about a second (Whisper). Free: 2,000 recordings a day.' : 'Gemini sorts, dates and tidies your tasks, and writes the evening summary. Free tier.') + '</p>' +
      '<div id="kf">' + O.keyField(kind, 'Key', cur, isG ? 'gsk_…' : 'AIza…') + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px"><button class="btn ghost" style="color:var(--link);padding:0" data-act="openUrl" data-url="' + (isG ? 'https://console.groq.com/keys' : 'https://aistudio.google.com/apikey') + '">Get a free key ›</button><div style="display:flex;gap:8px">' + (cur ? '<button class="btn danger" data-remove>Remove</button>' : '') + '<button class="btn dark" data-savekey>Save</button></div></div>' +
      '<p style="font-size:13px;color:var(--muted);margin-top:14px;line-height:1.5">The key is stored only on your devices and left out of backups.' + (isG ? '' : ' On the free tier, Google may use what you send to improve its products.') + '</p>');
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.getAttribute('data-act') === 'openUrl') { try { A().openUrl(b.getAttribute('data-url')); } catch (x) { } return; }
      if (b.getAttribute('data-act') === 'testKey') { testKey(kind, $('#key-' + kind, sc).value.trim(), function () { $('#kf', sc).innerHTML = O.keyField(kind, 'Key', $('#key-' + kind, sc) ? $('#key-' + kind, sc).value : cur, isG ? 'gsk_…' : 'AIza…'); }); return; }
      if (b.hasAttribute('data-remove')) { if (isG) s.groqKey = ''; else s.apiKey = ''; O.save(); O.closeSheet(); O.render(); return; }
      if (b.hasAttribute('data-savekey')) {
        var v = $('#key-' + kind, sc).value.trim();
        if (isG) { s.groqKey = v; s.groqModels = []; } else { s.apiKey = v; s.models = []; s.model = ''; s.noThinkingCfg = false; }
        O.save(); O.closeSheet(); O.render(); O.toast('Key saved', { tick: true });
        if (v) O.processQueue();
      }
    });
  }
  function testKey(kind, key, redraw) {
    if (!key) { O.ui.keyTest[kind] = { ok: false, msg: 'Paste a key first' }; redraw(); return; }
    O.ui.keyTest[kind] = 'testing'; redraw();
    var t0 = Date.now();
    O.call(kind === 'groq' ? 'groqModels' : 'listModels', [key], 20000).then(function (r) {
      var k = O.errKind(r.body);
      O.ui.keyTest[kind] = r.ok ? { ok: true, ms: Date.now() - t0 } : { ok: false, msg: k === 'key' ? 'That key didn\'t work. Check you copied all of it.' : k === 'offline' ? 'No internet connection.' : 'Couldn\'t check it right now (' + String(r.body).slice(0, 60) + ')' };
      redraw();
    });
  }

  function editArea(i) {
    var s = O.S(), isNew = i == null, a = isNew ? { name: '', color: '#4F8FD8', subs: ['Misc'], personal: false } : O.clone(s.areas[i]);
    var colors = ['#E07A2F', '#1F8FA8', '#7C5CE0', '#2F9460', '#D14D72', '#4F8FD8', '#B88A1E', '#6B675F'];
    var sc = O.sheet('<div class="sheethead"><b>' + (isNew ? 'New area' : 'Edit area') + '</b><button class="btn ghost" data-close>Close</button></div>' +
      '<div class="field"><label for="ar-name">Name</label><input class="inp" id="ar-name" value="' + esc(a.name) + '" placeholder="e.g. OrderQ"></div>' +
      '<div class="field"><div class="flabel">Colour</div><div class="chips" id="ar-colors">' + colors.map(function (c) { return '<button data-color="' + c + '" aria-label="' + c + '" style="width:30px;height:30px;border-radius:50%;background:' + c + ';box-shadow:' + (c === a.color ? '0 0 0 3px var(--bg),0 0 0 5px ' + c : 'none') + '"></button>'; }).join('') + '</div></div>' +
      '<div class="field"><div class="flabel">Subcategories</div><div class="chips" id="ar-subs"></div><div class="row2" style="margin-top:8px"><input class="inp" id="ar-new" placeholder="Add a subcategory" style="height:38px"><button class="btn line small" data-addsub>Add</button></div></div>' +
      '<div class="srow" style="margin-top:8px"><div class="sl"><b>Personal life area</b><small>Not work; reminders and summaries treat it separately</small></div><button class="switch' + (a.personal ? ' on' : '') + '" data-personal></button></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:16px">' + (isNew ? '<span></span>' : '<button class="btn danger" data-delarea>' + I.trash + ' Delete</button>') + '<button class="btn dark" data-savearea>Save</button></div>');
    function drawSubs() { $('#ar-subs', sc).innerHTML = a.subs.map(function (x, k) { return '<span class="chip">' + esc(x) + '<button data-rmsub="' + k + '" aria-label="Remove" style="color:var(--faint);margin-left:2px">×</button></span>'; }).join('') || '<span style="font-size:13px;color:var(--faint)">None yet</span>'; }
    drawSubs();
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-color')) { a.color = b.getAttribute('data-color'); $$('#ar-colors button', sc).forEach(function (x) { var c = x.getAttribute('data-color'); x.style.boxShadow = c === a.color ? '0 0 0 3px var(--bg),0 0 0 5px ' + c : 'none'; }); return; }
      if (b.hasAttribute('data-rmsub')) { a.subs.splice(+b.getAttribute('data-rmsub'), 1); drawSubs(); return; }
      if (b.hasAttribute('data-addsub')) { var v = $('#ar-new', sc).value.trim(); if (v && a.subs.indexOf(v) < 0) a.subs.push(v); $('#ar-new', sc).value = ''; drawSubs(); return; }
      if (b.hasAttribute('data-personal')) { a.personal = !a.personal; b.classList.toggle('on', a.personal); return; }
      if (b.hasAttribute('data-delarea')) {
        var n = O.all().filter(function (t) { return t.company === s.areas[i].name; }).length;
        if (s.areas.length <= 1) { O.toast('Keep at least one area'); return; }
        if (n && !b._sure) { b._sure = true; b.textContent = 'Delete (' + n + ' tasks move to Inbox)'; return; }
        var old = s.areas[i].name;
        O.all().forEach(function (t) { if (t.company === old) { t.company = null; t.department = null; t.inbox = true; t.updated = Date.now(); } });
        s.areas.splice(i, 1); O.applySettings(); O.save(); O.closeSheet(); O.render(); return;
      }
      if (b.hasAttribute('data-savearea')) {
        var name = $('#ar-name', sc).value.trim();
        var nv = $('#ar-new', sc).value.trim(); if (nv && a.subs.indexOf(nv) < 0) a.subs.push(nv);
        if (!name) { $('#ar-name', sc).focus(); return; }
        if (s.areas.some(function (x, k) { return k !== i && x.name.toLowerCase() === name.toLowerCase(); })) { O.toast('There\'s already an area with that name'); return; }
        if (!isNew && s.areas[i].name !== name) {
          var oldN = s.areas[i].name;
          O.all().forEach(function (t) { if (t.company === oldN) { t.company = name; t.updated = Date.now(); } });
          if (s.keywords && s.keywords.companies && s.keywords.companies[oldN]) { s.keywords.companies[name] = s.keywords.companies[oldN]; delete s.keywords.companies[oldN]; }
        }
        a.name = name;
        O.all().forEach(function (t) { if (t.company === a.name && t.department && a.subs.indexOf(t.department) < 0) { t.department = a.subs.indexOf('Misc') >= 0 ? 'Misc' : null; t.updated = Date.now(); } });
        if (isNew) s.areas.push(a); else s.areas[i] = a;
        O.applySettings(); O.save(); O.closeSheet(); O.render();
      }
    });
  }

  function editWord(i) {
    var s = O.S(), isNew = i == null, f = isNew ? { to: '', from: [], src: 'added' } : O.clone(s.fixes[i]);
    var sc = O.sheet('<div class="sheethead"><b>' + (isNew ? 'Add a word' : 'Edit word') + '</b><button class="btn ghost" data-close>Close</button></div>' +
      '<div class="field"><label for="w-to">Always spell it</label><input class="inp" id="w-to" value="' + esc(f.to) + '" placeholder="e.g. Yak & Spice"></div>' +
      '<div class="field"><label for="w-from">When it sounds like (comma separated)</label><textarea class="inp" id="w-from" placeholder="yak and spice, yak n spice">' + esc(f.from.join(', ')) + '</textarea></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:16px">' + (isNew ? '<span></span>' : '<button class="btn danger" data-delw>' + I.trash + ' Delete</button>') + '<button class="btn dark" data-savew>Save</button></div>');
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-delw')) { s.fixes.splice(i, 1); O.save(); O.closeSheet(); O.render(); return; }
      if (b.hasAttribute('data-savew')) {
        var to = $('#w-to', sc).value.trim(), from = $('#w-from', sc).value.split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
        if (!to) { $('#w-to', sc).focus(); return; }
        f.to = to; f.from = from;
        if (isNew) { f.at = Date.now(); s.fixes.push(f); } else s.fixes[i] = f;
        O.save(); O.closeSheet(); O.render();
      }
    });
  }

  var importMode = 'backup';
  function editContext() {
    var s = O.S();
    var sc = O.sheet('<div class="sheethead"><b>Context file</b><button class="btn ghost" data-close>Close</button></div>' +
      '<p class="sub" style="margin-top:0">Describe your products, clients, team and how your work is split. Gemini reads all of it each time; the key names are also sent to Groq as voice hints. Keep it to a few pages so requests stay fast.</p>' +
      '<div class="field"><label for="cx-name">Name</label><input class="inp" id="cx-name" value="' + esc(s.contextName || 'orderq-context.md') + '"></div>' +
      '<div class="field"><label for="cx-text">Text</label><textarea class="inp" id="cx-text" style="min-height:220px;font-size:13.5px" placeholder="# OrderQ\nOrderQ is a restaurant tech platform…\nClients: Yak & Spice, Taaza Bistro…\nTeam: Nischal (web), Prakriti (mobile)…">' + esc(s.context || '') + '</textarea></div>' +
      '<div style="font-size:13px;color:var(--muted);margin-top:6px" id="cx-count"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:16px;gap:8px;flex-wrap:wrap"><span style="display:flex;gap:8px"><button class="btn line" data-cximport>Import file</button>' + (s.context ? '<button class="btn danger" data-cxclear>Remove</button>' : '') + '</span><button class="btn dark" data-cxsave>Save</button></div>');
    var ta = $('#cx-text', sc);
    function count() { var n = ta.value.length; $('#cx-count', sc).textContent = n ? n.toLocaleString() + ' characters · about ' + Math.max(1, Math.ceil(n / 2500)) + ' page' + (n > 2500 ? 's' : '') + (n > 12000 ? ' · only the first ~5 pages are sent' : '') : ''; }
    count();
    ta.addEventListener('input', count);
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-cximport')) { importMode = 'context'; try { A().importData(); } catch (x) { } return; }
      if (b.hasAttribute('data-cxclear')) { s.context = ''; s.contextTerms = []; O.save(); O.closeSheet(); O.render(); return; }
      if (b.hasAttribute('data-cxsave')) {
        s.context = ta.value.trim(); s.contextName = $('#cx-name', sc).value.trim() || 'My context';
        s.contextTerms = O.extractTerms(s.context);
        O.save(); O.closeSheet(); O.render();
        O.toast('Context saved · ' + s.contextTerms.length + ' names picked out for voice', { tick: true });
      }
    });
  }
  App.onImport = function (text) {
    if (importMode === 'context') {
      importMode = 'backup';
      var ta = $('#cx-text');
      if (ta) { ta.value = String(text).slice(0, 60000); ta.dispatchEvent(new Event('input')); }
      return;
    }
    try {
      var d = JSON.parse(text);
      if (!d || !Array.isArray(d.tasks)) throw new Error('not an Orbit backup');
      var keep = { apiKey: O.S().apiKey, groqKey: O.S().groqKey, cerebrasKey: O.S().cerebrasKey, mistralKey: O.S().mistralKey, syncPeers: O.S().syncPeers };
      var have = {};
      O.data.tasks.forEach(function (t) { have[t.id] = t; });
      var added = 0;
      d.tasks.forEach(function (t) { if (!t || !t.id) return; if (!have[t.id] || (t.updated || 0) > (have[t.id].updated || 0)) { if (!have[t.id]) added++; have[t.id] = t; } });
      O.data.tasks = Object.keys(have).map(function (k) { return have[k]; });
      if (d.settings) { Object.keys(d.settings).forEach(function (k) { if (['apiKey', 'groqKey', 'cerebrasKey', 'mistralKey', 'syncPeers', 'setupDone'].indexOf(k) < 0) O.S()[k] = d.settings[k]; }); }
      Object.keys(keep).forEach(function (k) { if (keep[k] != null) O.S()[k] = keep[k]; });
      O.data = O.migrate(O.data);
      O.applySettings(); O.save(); O.render();
      O.toast('Imported · ' + added + ' new task' + (added === 1 ? '' : 's'), { tick: true });
    } catch (e) { O.toast('That file isn\'t an Orbit backup'); }
  };
  var exportKind = '';
  App.onExported = function (ok) {
    if (ok && exportKind === 'payments') { O.S().paymentsNoticeDone = true; O.save(); O.render(); O.toast('Payments saved as CSV', { tick: true }); }
    else if (ok) O.toast('Saved', { tick: true });
    exportKind = '';
  };
  function paymentsCsv() {
    var rows = [['Date', 'Type', 'Amount (USD)', 'From / to', 'Company', 'Method', 'Status', 'Invoice', 'Tags', 'Note']];
    (O.data.money || []).forEach(function (m) {
      rows.push([m.date ? O.dayKey(m.date) : '', m.type === 'out' ? 'Out' : 'In', m.amount != null ? m.amount : '', m.party || '', m.company || '', m.method || '', m.status || '', m.invoiceNo || '', (m.tags || []).join(' '), m.note || '']);
    });
    return rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n');
  }

  // ---------- drag (Today timeline) & swipe ----------
  var G = null; // gesture state
  function pointFrom(e) { var p = e.touches ? e.touches[0] || e.changedTouches[0] : e; return { x: p.clientX, y: p.clientY }; }
  function gestureStart(e) {
    if (G || V) return;
    var card = e.target.closest('.task');
    if (!card || e.target.closest('.check') || e.target.closest('.time') || card.closest('.scrim') || e.target.closest('[data-sn]')) return;
    if (e.type === 'mousedown' && e.button !== 0) return;
    var inTimeline = !!card.closest('#timeline, #late') && !!$('#timeline');
    var p = pointFrom(e);
    G = { card: card, id: card.getAttribute('data-id'), x0: p.x, y0: p.y, x: p.x, y: p.y, mode: 'pending', touch: e.type === 'touchstart', timeline: inTimeline, late: !!card.closest('#late'), grip: !!e.target.closest('[data-grip]'), t0: Date.now() };
    if (G.touch && inTimeline) G.timer = setTimeout(function () { if (G && G.mode === 'pending') beginDrag(); }, 300);
    if (!G.touch && G.grip && inTimeline) { /* mouse on the grip: start immediately on move */ }
  }
  function gestureMove(e) {
    if (!G) return;
    var p = pointFrom(e);
    G.x = p.x; G.y = p.y;
    var dx = p.x - G.x0, dy = p.y - G.y0;
    if (G.mode === 'pending') {
      if (G.touch) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.3) { clearTimeout(G.timer); G.mode = 'swipe'; }
        else if (Math.abs(dy) > 10 || Math.abs(dx) > 12) { clearTimeout(G.timer); G = null; return; }
      } else if (G.timeline && Math.hypot(dx, dy) > 5) { beginDrag(); }
      else if (Math.hypot(dx, dy) > 5) { G = null; return; }
    }
    if (G && G.mode === 'drag') { e.preventDefault(); moveDrag(); }
    else if (G && G.mode === 'swipe') { e.preventDefault(); moveSwipe(dx); }
  }
  function gestureEnd(e) {
    if (!G) return;
    clearTimeout(G.timer);
    var g = G;
    if (g.mode === 'drag') { e.preventDefault && e.cancelable && e.preventDefault(); endDrag(Math.hypot(g.x - g.x0, g.y - g.y0) < 10); }
    else if (g.mode === 'swipe') endSwipe(g.x - g.x0);
    G = null;
    if (g.mode !== 'pending') { suppressClick = Date.now(); }
  }
  var suppressClick = 0;

  function beginDrag() {
    if (!G) return;
    G.mode = 'drag';
    O.haptic('heavy');
    var r = G.card.getBoundingClientRect();
    G.offY = G.y - r.top;
    var clone = G.card.cloneNode(true);
    clone.classList.add('dragclone');
    clone.style.width = r.width + 'px'; clone.style.left = r.left + 'px'; clone.style.top = r.top + 'px';
    document.body.appendChild(clone);
    G.clone = clone;
    G.card.classList.add('dragging');
    G.bubble = document.createElement('div'); G.bubble.className = 'timebubble'; document.body.appendChild(G.bubble);
    G.busy = document.createElement('div'); G.busy.className = 'busyhint hidden'; document.body.appendChild(G.busy);
    G.scroller = $('#scroll');
    autoScroll();
    moveDrag();
  }
  function autoScroll() {
    if (!G || G.mode !== 'drag') return;
    var r = G.scroller.getBoundingClientRect(), edge = 70, v = 0;
    if (G.y < r.top + edge) v = -Math.ceil((r.top + edge - G.y) / 6);
    else if (G.y > r.bottom - edge - 60) v = Math.ceil((G.y - (r.bottom - edge - 60)) / 6);
    if (v) { G.scroller.scrollTop += v; moveDrag(); }
    G.raf = requestAnimationFrame(autoScroll);
  }
  // Works out the drop time from where the finger is: between the cards above and below in that part of the day.
  function dropTarget() {
    var bands = $$('#timeline .band'), y = G.y, target = null;
    bands.forEach(function (b) { var r = b.getBoundingClientRect(); if (y >= r.top - 6 && y < r.bottom + 6) target = b; });
    if (!target && G.late && y < bands[0].getBoundingClientRect().top) return null;
    if (!target) target = y < bands[0].getBoundingClientRect().top ? bands[0] : bands[bands.length - 1];
    var key = target.getAttribute('data-band');
    if (key === 'anytime') return { band: target, mins: null };
    var from = +target.getAttribute('data-from'), to = +target.getAttribute('data-to'), start = +target.getAttribute('data-start');
    var cards = $$('.task', target).filter(function (c) { return c.getAttribute('data-id') !== G.id && !c.classList.contains('done'); });
    var prevM = start, prevY = target.querySelector('.band-body').getBoundingClientRect().top, nextM = to, nextY = target.getBoundingClientRect().bottom;
    for (var i = 0; i < cards.length; i++) {
      var r = cards[i].getBoundingClientRect(), t = O.get(cards[i].getAttribute('data-id')), m = t && t.due && O.hasTime(t) ? O.minutesOf(t.due) : null;
      if (m == null) continue;
      var mid = r.top + r.height / 2;
      if (mid < y) { prevM = m; prevY = mid; } else { nextM = m; nextY = mid; break; }
    }
    if (nextM <= prevM) nextM = Math.min(to, prevM + 60);
    var frac = nextY > prevY ? Math.max(0, Math.min(1, (y - prevY) / (nextY - prevY))) : 0.5;
    var mins = Math.round((prevM + (nextM - prevM) * frac) / 15) * 15;
    mins = Math.max(from === 0 ? 0 : from, Math.min(to - 15, mins));
    return { band: target, mins: mins };
  }
  function moveDrag() {
    var g = G;
    g.clone.style.top = (g.y - g.offY) + 'px';
    var d = dropTarget();
    $$('#timeline .band.drop').forEach(function (b) { if (!d || b !== d.band) b.classList.remove('drop'); });
    if (d) d.band.classList.add('drop');
    g.drop = d;
    var label = !d ? 'Drop on a time' : d.mins == null ? 'No time' : O.fmtMins(d.mins);
    if (label !== g.lastLabel) { g.lastLabel = label; O.haptic('tick'); }
    g.bubble.textContent = label;
    var cr = g.clone.getBoundingClientRect();
    var bx = O.ui.narrow ? Math.max(4, cr.left - 6) : Math.max(4, cr.left - g.bubble.offsetWidth - 10);
    g.bubble.style.left = bx + 'px';
    g.bubble.style.top = (cr.top + (O.ui.narrow ? -22 : cr.height / 2 - 11)) + 'px';
    if (d && d.mins != null) {
      var near = O.todayList().filter(function (t) { return !t.done && !O.isCarried(t) && t.id !== g.id && O.hasTime(t) && Math.abs(O.minutesOf(t.due) - d.mins) < 60; }).length;
      if (near) { g.busy.textContent = near + ' task' + (near === 1 ? '' : 's') + ' already around ' + O.fmtShortTime(O.atMinutes(Date.now(), d.mins)); g.busy.classList.remove('hidden'); g.busy.style.left = (cr.right - g.busy.offsetWidth - 4) + 'px'; g.busy.style.top = (cr.top - 24) + 'px'; }
      else g.busy.classList.add('hidden');
    } else g.busy.classList.add('hidden');
  }
  function endDrag(cancel) {
    var g = G;
    cancelAnimationFrame(g.raf);
    g.clone.remove(); g.bubble.remove(); g.busy.remove();
    g.card.classList.remove('dragging');
    $$('#timeline .band.drop').forEach(function (b) { b.classList.remove('drop'); });
    var t = O.get(g.id), d = g.drop;
    if (!t || !d || cancel) return;
    var snap = O.snapshot([g.id], 'move');
    var oldWhen = O.fmtWhen(t);
    if (d.mins == null) O.update(g.id, { due: O.isCarried(t) ? O.atMinutes(Date.now(), 540) : (t.due || O.atMinutes(Date.now(), 540)), hasTime: false });
    else O.update(g.id, { due: O.atMinutes(Date.now(), d.mins), hasTime: true, inbox: false });
    var nt = O.get(g.id);
    O.haptic('success');
    O.render();
    if (O.fmtWhen(nt) !== oldWhen || O.isCarried(t)) O.toast('Moved to ' + (d.mins == null ? 'Anytime' : O.fmtTime(nt.due)), { undo: snap });
    maybeAskNotify(nt);
  }
  // Swipe: the card follows the finger on the compositor (transform only); left opens snooze buttons that react on touch-up.
  var openSwipe = null;
  function closeOpenSwipe(instant) {
    var o = openSwipe; if (!o) return false;
    openSwipe = null;
    document.removeEventListener('touchstart', o.outside, true);
    document.removeEventListener('mousedown', o.outside, true);
    o.card.style.transition = instant ? 'none' : 'transform .18s cubic-bezier(.2,.8,.2,1)';
    o.card.style.transform = '';
    setTimeout(function () { unwrap(o.card, o.wrap); }, instant ? 0 : 190);
    return true;
  }
  O.closeOpenSwipe = closeOpenSwipe;
  function unwrap(card, wrap) { if (wrap && wrap.parentNode) { wrap.parentNode.insertBefore(card, wrap); wrap.remove(); } card.style.transition = ''; card.style.willChange = ''; }
  function moveSwipe(dx) {
    var g = G;
    if (!g.wrap && openSwipe && openSwipe.card === g.card) {
      // dragging a card whose buttons are already open: continue from the open position
      var os = openSwipe; openSwipe = null;
      document.removeEventListener('touchstart', os.outside, true); document.removeEventListener('mousedown', os.outside, true);
      g.wrap = os.wrap; g.bg = os.wrap.firstChild; g.base = -SNOOZE_W; g.last = []; g.dir = -1;
      g.card.style.transition = 'none'; g.card.style.willChange = 'transform';
    }
    if (!g.wrap) {
      if (openSwipe) closeOpenSwipe(true);
      var wrap = document.createElement('div');
      wrap.className = 'swipewrap';
      wrap.innerHTML = '<div class="swipebg right">' + svgCheck() + ' Done</div>';
      g.card.parentNode.insertBefore(wrap, g.card);
      wrap.appendChild(g.card);
      g.wrap = wrap;
      g.bg = wrap.firstChild;
      g.card.style.transition = 'none';
      g.card.style.willChange = 'transform';
      g.base = 0;
      g.last = []; g.dir = 0;
    }
    var x = g.base + dx;
    var dir = x > 0 ? 1 : -1;
    if (dir !== g.dir) {
      g.dir = dir;
      if (dir > 0) { g.bg.className = 'swipebg right'; g.bg.innerHTML = svgCheck() + ' Done'; }
      else { g.bg.className = 'swipebg left'; g.bg.innerHTML = '<button data-sn="hour">+1 hr</button><button data-sn="tonight">Tonight</button><button class="pri" data-sn="tomorrow">Tmrw</button>'; }
    }
    // gentle resistance past the buttons
    if (x < -SNOOZE_W) x = -SNOOZE_W + (x + SNOOZE_W) * 0.35;
    g.card.style.transform = 'translate3d(' + x + 'px,0,0)';
    g.bg.classList.toggle('armed', dir > 0 && x > g.card.offsetWidth * 0.33);
    g.last.push({ x: x, t: Date.now() }); if (g.last.length > 5) g.last.shift();
  }
  var SNOOZE_W = 188;
  function endSwipe(dx) {
    var g = G, card = g.card, wrap = g.wrap, id = g.id, w = card.offsetWidth;
    if (!wrap) return;
    var x = (g.base || 0) + dx, v = 0;
    if (g.last && g.last.length > 1) { var a = g.last[0], b = g.last[g.last.length - 1]; v = (b.x - a.x) / Math.max(1, b.t - a.t); }
    card.style.transition = 'transform .18s cubic-bezier(.2,.8,.2,1)';
    if (x > w * 0.33 || (v > 0.6 && x > 40)) { card.style.transform = 'translate3d(' + w + 'px,0,0)'; setTimeout(function () { toggleDone(id); }, 150); return; }
    if (x < -60 || (v < -0.4 && x < -20)) {
      card.style.transform = 'translate3d(-' + SNOOZE_W + 'px,0,0)';
      O.haptic('tick');
      var bg = wrap.firstChild;
      var o = { card: card, wrap: wrap, id: id };
      o.outside = function (ev) { if (wrap.contains(ev.target) && ev.target.closest('[data-sn]')) return; if (ev.target.closest('.task') === card) return; closeOpenSwipe(); };
      openSwipe = o;
      setTimeout(function () { document.addEventListener('touchstart', o.outside, true); document.addEventListener('mousedown', o.outside, true); }, 0);
      var fire = function (ev) {
        var btn = ev.target.closest('[data-sn]');
        if (!btn || o.fired) return;
        ev.preventDefault(); ev.stopPropagation();
        o.fired = true;
        openSwipe = null;
        document.removeEventListener('touchstart', o.outside, true);
        document.removeEventListener('mousedown', o.outside, true);
        var snap = O.snapshot([id], 'snooze');
        O.snooze(id, btn.getAttribute('data-sn'));
        O.haptic('success');
        O.render();
        O.toast('Snoozed to ' + O.fmtWhen(O.get(id)), { undo: snap });
      };
      bg.addEventListener('touchend', fire);
      bg.addEventListener('click', fire);
      return;
    }
    card.style.transform = '';
    setTimeout(function () { unwrap(card, wrap); }, 190);
  }

  // ---------- mic button: tap = speak, hold = brain dump ----------
  var micHold = null;
  function micDown(e) {
    e.preventDefault();
    if (V) { stopVoice(); micHold = null; return; }
    micHold = setTimeout(function () { micHold = 'dump'; startVoice(micNoteMode() ? 'note' : 'dump'); }, 550);
  }
  function micUp(e) {
    e.preventDefault();
    if (micHold === 'dump' || micHold == null) { micHold = null; return; }
    clearTimeout(micHold);
    micHold = null;
    startVoice(micNoteMode() ? 'note' : 'task');
  }
  function micNoteMode() { return O.ui.capMode === 'note' || (O.ui.view === 'notes' && O.S().notesMicNote !== false); }
  O.startVoice = function (m) { startVoice(m); };

  // ---------- click handling ----------
  function onClick(e) {
    if (Date.now() - suppressClick < 350) { e.preventDefault(); e.stopPropagation(); return; }
    var el = e.target.closest('[data-act]');
    if (!el || el.closest('.scrim')) return; // sheets handle their own buttons
    var act = el.getAttribute('data-act'), card = el.closest('.task'), id = card && card.getAttribute('data-id');
    switch (act) {
      case 'go': O.go(el.getAttribute('data-view')); break;
      case 'subsToggleNoop': break;
      case 'area': O.ui.area = el.getAttribute('data-area'); O.ui.sub = el.getAttribute('data-sub') || null; O.ui.view = 'area'; closeDrawer(); O.render(); break;
      case 'menu': openDrawer(); break;
      case 'navMore': { var mo = el.getAttribute('data-open') === '1'; O.S().navMore = !mo; O.ui.moreShut = mo; O.save(); O.render(); } break;
      case 'accToggle': { var ak = el.getAttribute('data-k'); O.ui.setOpen = O.ui.setOpen || {}; O.ui.setOpen[ak] = !O.ui.setOpen[ak]; O.render(); var ac = document.querySelector('[data-acc="' + ak + '"]'); if (ac && O.ui.setOpen[ak] && ac.getBoundingClientRect().top > window.innerHeight * .6) ac.scrollIntoView({ behavior: 'smooth', block: 'start' }); } break;
      default: if (O.extraAct) O.extraAct(act, el, e); break;
      case 'subsToggle': { var an = el.getAttribute('data-area'), ss = O.S(); ss.areasOpen = ss.areasOpen || {}; var wasOpen = ss.areasOpen[an] === true || (ss.areasOpen[an] !== false && O.ui.area === an); ss.areasOpen[an] = !wasOpen; O.save(); O.render(); } break;
      case 'search': closeDrawer(); openSearch(); break;
      case 'done': toggleDone(id, card); break;
      case 'open': openTask(id || el.getAttribute('data-id')); break;   // side-panel rows carry their own id
      case 'time': openPicker(id, el); break;
      case 'fold': O.ui.openFolds[el.getAttribute('data-key')] = !O.ui.openFolds[el.getAttribute('data-key')]; O.render(); break;
      case 'dupMerge': mergeDup(); break;
      case 'dupKeep': O.ui.dup = null; O.render(); break;
      case 'closeNote': O.ui.aiNote = ''; O.render(); break;
      case 'retryQueue': O.processQueue(true); break;
      case 'exportPayments': exportKind = 'payments'; try { A().exportFile('orbit-payments-' + O.dayKey() + '.csv', 'text/csv', paymentsCsv()); } catch (x) { } break;
      case 'paymentsLater': O.S().paymentsNoticeDone = true; O.save(); O.render(); O.toast('You can save them any time from Settings → App'); break;
      case 'deletePayments': if (!el._sure) { el._sure = true; el.textContent = 'Sure? Delete'; } else { O.data.money = []; O.save(); O.render(); O.toast('Old payments deleted'); } break;
      case 'writeSummary': maybeWriteSummary(true); break;
      case 'toTomorrow': { var row = el.closest('[data-id]'), tid = row && row.getAttribute('data-id'); if (tid) { var sn = O.snapshot([tid], 'tomorrow'); O.moveToDay(tid, O.addDays(O.today0(), 1)); O.render(); O.toast('Moved to tomorrow', { undo: sn }); } } break;
      case 'allTomorrow': { var ids = O.open().filter(function (t) { return t.due && t.due < O.today1(); }).map(function (t) { return t.id; }); var sn2 = O.snapshot(ids, 'tomorrow'); ids.forEach(function (x) { O.moveToDay(x, O.addDays(O.today0(), 1)); }); O.render(); O.toast(ids.length + ' moved to tomorrow', { undo: sn2 }); } break;
      case 'pastSummary': { var k = el.getAttribute('data-key'), x = O.data.summaries[k]; if (x) O.sheet('<div class="sheethead"><b>' + esc(O.fmtDay(new Date(k + 'T12:00:00').getTime(), true)) + '</b><button class="btn ghost" data-close onclick="O.closeSheet()">Close</button></div><div class="sumtext">' + O.mdBold(x.text) + '</div>'); } break;
      case 'addWord': editWord(); break;
      case 'editWord': editWord(+el.getAttribute('data-i')); break;
      case 'dictFilter': O.ui.dictFilter = el.getAttribute('data-f'); O.render(); break;
      case 'unlearn': { var to = el.getAttribute('data-to'), s = O.S(); s.fixes = s.fixes.filter(function (f) { return !(f.to === to && f.src === 'learned'); }); O.save(); O.render(); } break;
      case 'keyGroq': editKey('groq'); break;
      case 'keyGemini': editKey('gemini'); break;
      case 'editArea': editArea(+el.getAttribute('data-i')); break;
      case 'addArea': editArea(null); break;
      case 'editContext': editContext(); break;
      case 'toggle': { var key = el.getAttribute('data-key'); O.S()[key] = !O.S()[key]; O.save(); O.render(); } break;
      case 'theme': O.S().theme = el.getAttribute('data-k'); O.save(); O.applyTheme(); O.render(); break;
      case 'allowNotify': try { A().requestNotify(); if (A().canNotify()) O.toast('Notifications are on', { tick: true }); else setTimeout(function () { try { if (!A().canNotify()) A().openAppSettings(); } catch (x) { } }, 1500); } catch (x) { } break;
      case 'appSettings': try { A().openAppSettings(); } catch (x) { } break;
      case 'soundSettings': try { A().openSoundSettings(); } catch (x) { } break;
      case 'remindHush': try { localStorage.setItem('orbit-remind-hush', O.dayKey() + el.getAttribute('data-k')); } catch (x) { } O.render(); break;
      case 'exactAlarms': try { if (A().exactAlarmsAllowed()) O.toast('Exact times are allowed', { tick: true }); else A().openExactAlarmSettings(); } catch (x) { } break;
      case 'testReminder': {
        var tr = 'ok';
        try { tr = A().testReminder(); } catch (x) { }
        if (tr === 'noperm') { O.toast('Allow notifications first, so reminders can appear', { action: 'Allow', onAction: function () { try { A().requestNotify(); setTimeout(function () { try { if (!A().canNotify()) A().openAppSettings(); } catch (y) { } }, 1500); } catch (y) { } }, ms: 6000 }); }
        else if (tr === 'off') { O.toast('Orbit\'s notifications are turned off in Android settings', { action: 'Open', onAction: function () { try { A().openAppSettings(); } catch (y) { } }, ms: 6000 }); }
        else O.toast('A test reminder will ring in 10 seconds. You can lock the phone.');
      } break;
      case 'battery': try { A().openBatterySettings(); } catch (x) { } break;
      case 'backupNow': { var r = 'ok'; try { r = A().backupNow(); } catch (x) { } O.toast(r === 'ok' ? 'Backed up to Downloads/Orbit' : 'Backup failed: ' + r); O.render(); } break;
      case 'exportData': { var copy = O.clone(O.data); copy.settings.apiKey = ''; copy.settings.groqKey = ''; copy.settings.cerebrasKey = ''; copy.settings.mistralKey = ''; delete copy.settings.syncPeers; delete copy.settings.googleSecret; delete copy.settings.driveKey; O.S().lastExport = Date.now(); O.save(); exportKind = 'data'; try { A().exportFile('orbit-backup-' + O.dayKey() + '.json', 'application/json', JSON.stringify(copy, null, 1)); } catch (x) { } } break;
      case 'importData': importMode = 'backup'; try { A().importData(); } catch (x) { } break;
      case 'rerunSetup': O.ui.setup = true; O.ui.setupStep = 0; O.ui.keyTest = {}; O.render(); break;
      case 'openUrl': try { A().openUrl(el.getAttribute('data-url')); } catch (x) { } break;
      case 'testKey': { var kind = el.getAttribute('data-k'), inp = $('#key-' + kind); if (!el.closest('.scrim')) { syncSetupKeys(); testKey(kind, inp ? inp.value.trim() : '', O.render); } } break;
      case 'setupNext': setupNext(); break;
      case 'setupBack': syncSetupKeys(); O.ui.setupStep = Math.max(0, O.ui.setupStep - 1); O.render(); break;
      case 'setupSkip': syncSetupKeys(); finishSetup(); break;
    }
  }
  function mergeDup() {
    var d = O.ui.dup;
    O.ui.dup = null;
    if (!d) return;
    var keep = O.get(d.existing), drop = O.get(d.added);
    if (!keep || !drop) { O.render(); return; }
    var snap = O.snapshot([d.existing, d.added], 'merge');
    var notes = [keep.notes, drop.notes].filter(Boolean).join('\n');
    O.update(d.existing, { notes: notes, due: drop.due && (!keep.due || drop.due > keep.due) ? drop.due : keep.due, hasTime: drop.due && (!keep.due || drop.due > keep.due) ? drop.hasTime : keep.hasTime, priority: keep.priority || drop.priority });
    O.remove(d.added);
    O.render();
    O.toast('Merged into “' + trim(keep.title, 30) + '”', { undo: snap });
  }

  // ---------- setup ----------
  function syncSetupKeys() {
    var g = $('#key-groq'), m = $('#key-gemini'), n = $('#setname'), s = O.S();
    if (g) s.groqKey = g.value.trim();
    if (m && m.value.trim() !== s.apiKey) { s.apiKey = m.value.trim(); s.models = []; s.model = ''; }
    if (n) s.name = n.value.trim();
    O.save();
  }
  function setupNext() {
    syncSetupKeys();
    if (O.ui.setupStep < 2) { O.ui.setupStep++; O.render(); return; }
    finishSetup();
  }
  function finishSetup() {
    O.S().setupDone = true;
    O.save();
    O.ui.setup = false;
    shell();
    bindMain();
    O.render();
  }

  function onChange(e) {
    var el = e.target, key = el.getAttribute('data-set');
    if (!key) return;
    var v = el.value;
    if (el.getAttribute('data-num')) v = +v;
    if (el.type === 'time' && !v) return;
    O.S()[key] = v;
    O.save();
    if (key !== 'name') O.render();
  }

  // ---------- wiring ----------
  function bindMain() {
    var cap = $('#cap'), mic = $('#mic');
    if (!cap) return;
    cap.addEventListener('input', function () { slashIndex = 0; capInput(); });
    cap.addEventListener('keydown', capKey);
    cap.addEventListener('blur', function () { setTimeout(function () { var p = $('.preview'); if (p && !$('#cap').value) p.remove(); }, 150); });
    mic.addEventListener('touchstart', micDown, { passive: false });
    mic.addEventListener('touchend', micUp, { passive: false });
    mic.addEventListener('mousedown', function (e) { if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; micDown(e); });
    mic.addEventListener('mouseup', function (e) { if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; micUp(e); });
    $('#capbar').addEventListener('submit', function (e) { e.preventDefault(); capSubmit(); });
    $('#capbar').addEventListener('click', function (e) {
      var m = e.target.closest('[data-capmode]');
      if (m) { setCapMode(m.getAttribute('data-capmode')); $('#cap').focus(); return; }
      if (e.target.closest('#pastebtn')) { pasteFlow(); return; }
      var b = e.target.closest('[data-slash]');
      if (b) { var c = b.getAttribute('data-slash'); $('#cap').value = c + ' '; $('#cap').focus(); capInput(); if (['/dump', '/summary', '/paste', '/focus'].indexOf(c) >= 0) runSlash(c); }
    });
    cap.addEventListener('paste', function (e) {
      var t = '';
      try { t = (e.clipboardData || window.clipboardData).getData('text'); } catch (x) { }
      if (t && looksShared(t) && O.ui.capMode !== 'note' && !cap.value.trim()) { e.preventDefault(); lastClip = t; O.submitText(t, 'share'); }
    });
    setCapMode(O.ui.capMode || 'task');
  }
  function bindGlobal() {
    bindReorder();
    document.addEventListener('click', onClick, true);
    document.addEventListener('change', onChange);
    document.addEventListener('input', function (e) {
      if (e.target.id === 'dictq') { O.ui.dictQuery = e.target.value; O.ui.dictFocus = true; O.render(); O.ui.dictFocus = false; }
      if (e.target.getAttribute('data-set') === 'name') { O.S().name = e.target.value; O.save(); }
    });
    document.addEventListener('touchstart', gestureStart, { passive: true });
    document.addEventListener('touchmove', gestureMove, { passive: false });
    document.addEventListener('touchend', gestureEnd, { passive: false });
    document.addEventListener('touchcancel', function () { if (G && G.mode === 'drag') endDrag(true); if (G && G.mode === 'swipe') endSwipe(0); if (G) clearTimeout(G.timer); G = null; });
    document.addEventListener('mousedown', function (e) { if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; gestureStart(e); });
    document.addEventListener('mousemove', function (e) { if (G && !G.touch) gestureMove(e); });
    document.addEventListener('mouseup', function (e) { if (G && !G.touch) gestureEnd(e); });
    document.addEventListener('contextmenu', function (e) { if (e.target.closest('.task') || e.target.closest('.mic')) e.preventDefault(); });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
      else if (e.key === 'Escape' && !e.target.closest('#capbar')) App.back();
      else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !sheetStack.length) { e.preventDefault(); var c = $('#cap'); if (c) { c.focus(); c.value = '/'; capInput(); } }
    });
    window.addEventListener('resize', function () { if (measure()) O.render(); });
    window.addEventListener('online', function () { O.render(); O.processQueue(); });
    window.addEventListener('offline', function () { O.render(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) O.flush(); });
  }

  // ---------- reorder areas (Settings): drag the ⋮⋮ handle ----------
  var R = null;
  function reorderStart(e) {
    var h = e.target.closest('[data-areahandle]');
    if (!h) return;
    e.preventDefault(); e.stopPropagation();
    var row = h.closest('[data-arearow]'), list = row.parentNode;
    var rows = $$('[data-arearow]', list), p = pointFrom(e);
    R = { row: row, list: list, rows: rows, from: rows.indexOf(row), to: rows.indexOf(row), y0: p.y, h: row.offsetHeight, touch: e.type === 'touchstart' };
    row.classList.add('lifting');
    O.haptic('tick');
  }
  function reorderMove(e) {
    if (!R) return;
    e.preventDefault();
    var dy = pointFrom(e).y - R.y0;
    R.row.style.transform = 'translate3d(0,' + dy + 'px,0)';
    var to = Math.max(0, Math.min(R.rows.length - 1, R.from + Math.round(dy / R.h)));
    if (to !== R.to) { R.to = to; O.haptic('tick'); }
    R.rows.forEach(function (r, i) {
      if (r === R.row) return;
      var shift = 0;
      if (R.from < R.to && i > R.from && i <= R.to) shift = -R.h;
      if (R.from > R.to && i < R.from && i >= R.to) shift = R.h;
      r.style.transform = shift ? 'translate3d(0,' + shift + 'px,0)' : '';
    });
  }
  function reorderEnd() {
    if (!R) return;
    var r = R; R = null;
    r.rows.forEach(function (x) { x.style.transform = ''; x.classList.remove('lifting'); });
    if (r.to === r.from) return;
    var areas = O.S().areas, moved = areas.splice(r.from, 1)[0];
    areas.splice(r.to, 0, moved);
    O.save(); P.setAreas && P.setAreas(areas);
    O.render();
    O.toast(moved.name + ' moved to position ' + (r.to + 1));
  }
  function bindReorder() {
    document.addEventListener('touchstart', reorderStart, { passive: false, capture: true });
    document.addEventListener('touchmove', function (e) { if (R) reorderMove(e); }, { passive: false, capture: true });
    document.addEventListener('touchend', function () { if (R) reorderEnd(); }, true);
    document.addEventListener('mousedown', function (e) { if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; reorderStart(e); }, true);
    document.addEventListener('mousemove', function (e) { if (R && !R.touch) reorderMove(e); }, true);
    document.addEventListener('mouseup', function () { if (R && !R.touch) reorderEnd(); }, true);
  }

  // ---------- App API (called by the Android/Windows shell) ----------
  App.back = function () {
    if (V) { cancelVoice(); return true; }
    var fs = $('.focusscreen'); if (fs) { var b = fs.querySelector('[data-f="min"]'); if (b) b.click(); return true; }
    var wp = $('.wxpop'); if (wp) { wp.remove(); return true; }
    if (O.ui.noteSelLine) { O.ui.noteSelLine = null; var np = $('.notepage'); if (np) { np.click(); } O.render(); return true; }
    if (closePicker()) return true;
    if (closeDrawer()) return true;
    if (O.closeSheet()) return true;
    if (O.ui.setup) return false;
    if (O.ui.area || O.ui.view !== 'today') { O.go('today'); return true; }
    return false;
  };
  App.reload = function () {
    O.flush();
    var before = JSON.stringify(O.data.settings);
    O.load();
    if (JSON.stringify(O.data.settings) !== before) O.applyTheme();
    if (!O.ui.setup) O.render();
  };
  App.onResume = function () {
    O.flush();
    App.reload();
    setTimeout(offerClipboard, 600);
    refreshQueue();
    O.processQueue();
    if (O.ui.view === 'summary') maybeWriteSummary(false);
  };
  App.onSystemTheme = function () { O.applyTheme(); };
  App.onIntent = function (p) {
    if (!p) return;
    if (O.ui.setup && (p.shared || p.voice || p.dump)) finishSetup();
    if (p.shared) { closeAllSheets(); O.go('today'); O.submitText(p.shared, 'share'); }
    else if (p.voice) { closeAllSheets(); startVoice('task'); }
    else if (p.dump) { closeAllSheets(); startVoice('dump'); }
    else if (p.search) { closeAllSheets(); openSearch(); }
    else if (p.summary) { closeAllSheets(); O.go('summary'); }
    else if (p.write && O.inkPad) { closeAllSheets(); O.inkPad({ mode: 'note' }); }
    if (p.taskId && O.get(p.taskId)) openTask(p.taskId);
  };
  App.voice = function () { startVoice('task'); };
  App.openSearch = openSearch;
  App.submit = function (t) { O.submitText(t, 'type'); };

  // ---------- start ----------
  function start() {
    O.load();
    O.applyTheme();
    O.ui.view = O.S().startView === 'today' ? 'today' : 'home';
    if (location.hash === '#quick') O.ui.quick = true;
    root = $('#app');
    bindGlobal();
    measure();
    if (!O.S().setupDone && !(O.all().length && O.S().groqKey)) { O.ui.setup = true; O.render(); }
    else { shell(); bindMain(); O.render(); }
    refreshQueue();
    var pend = '{}';
    try { pend = A().ready() || '{}'; } catch (e) { }
    try { App.onIntent(JSON.parse(pend)); } catch (e) { }
    setTimeout(function () { O.processQueue(); }, 1500);
    setTimeout(offerClipboard, 1200);
    // Keep "now" and greetings fresh.
    setInterval(function () { if (!G && !V && !openSwipe && !sheetStack.length && !O.ui.setup && document.activeElement.id !== 'cap' && !O.ui.focusOpen) O.render(); }, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
