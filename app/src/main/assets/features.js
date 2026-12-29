/* Orbit 2.2 — Home, People, Clients, Habits & journal, Checklists, Weekly review, Plan my day, Rescheduling,
   Meeting mode and Screenshots → tasks. Loaded after extras.js. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var DAY = O.DAY;
  function trim(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function pad(n) { return ('0' + n).slice(-2); }
  function has(fn) { try { return typeof A()[fn] === 'function'; } catch (e) { return false; } }
  O.views = O.views || {};

  // ================= shared bits =================
  function dot(c) { return '<i class="cdot" style="background:' + esc(c) + '"></i>'; }
  function section(title, right, body, cls) { return '<div class="hcard ' + (cls || '') + '"><div class="hhead"><b>' + title + '</b>' + (right || '') + '</div>' + body + '</div>'; }
  function countUp(root) {
    $$('[data-count]', root).forEach(function (el) {
      var to = parseFloat(el.getAttribute('data-count')) || 0, suf = el.getAttribute('data-suf') || '', t0 = performance.now();
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to + suf; return; }
      (function step(t) { var k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e) + suf; if (k < 1) requestAnimationFrame(step); })(t0);
    });
  }
  O.afterRender = O.afterRender || [];
  O.afterRender.push(function () { if (O.ui.view === 'home' || O.ui.view === 'weekly') countUp($('#page')); });

  // ================= people =================
  function people() {
    var map = {};
    O.open().forEach(function (t) {
      if (!t.person) return;
      var k = t.person.trim(), key = k.toLowerCase();
      var p = map[key] || (map[key] = { name: k, waiting: [], owe: [] });
      (t.waiting ? p.waiting : p.owe).push(t);
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return (b.waiting.length * 2 + b.owe.length) - (a.waiting.length * 2 + a.owe.length); });
  }
  O.peopleCounts = function () { return people().reduce(function (n, p) { return n + p.waiting.length; }, 0); };
  function lateLabel(t) {
    if (!t.due) return { text: 'no date', late: false };
    var d = Math.round((O.today0() - O.sod(t.due)) / DAY);
    if (d > 0) return { text: d === 1 ? '1 day late' : d + ' days late', late: true };
    if (d === 0) return { text: 'today', late: false, today: true };
    return { text: O.fmtDay(t.due), late: false };
  }
  function initial(n) { return esc(String(n).trim().charAt(0).toUpperCase() || '?'); }
  O.views.people = function () {
    var ps = people(), tab = O.ui.peopleTab || 'waiting';
    var h = '<div class="headrow"><div class="grow"><h1 class="title">People</h1><p class="sub">What you\'re waiting on from each person, and what you owe them. Mention someone with @name, or say “Nischal will…”.</p></div></div>';
    h += '<div class="chips" style="margin-top:14px">' + [['waiting', 'Waiting on ' + ps.reduce(function (n, p) { return n + p.waiting.length; }, 0)], ['owe', 'I owe ' + ps.reduce(function (n, p) { return n + p.owe.length; }, 0)]].map(function (x) { return '<button class="chip' + (tab === x[0] ? ' on' : '') + '" data-act="peopleTab" data-k="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var list = ps.filter(function (p) { return (tab === 'waiting' ? p.waiting : p.owe).length; });
    var hist = peopleHistory();
    if (!list.length) return h + '<div class="empty rise"><b>' + (tab === 'waiting' ? 'Nobody to chase.' : 'You owe nobody anything.') + '</b><p>' + (tab === 'waiting' ? 'Say “Nischal will send the menu by Friday” and Orbit tracks it here.' : 'Tasks with @name that you need to do for someone show up here.') + '</p></div>' + hist;
    h += '<div class="pgrid">' + list.map(function (p) {
      var items = tab === 'waiting' ? p.waiting : p.owe;
      return '<div class="pcard rise"><div class="phead"><span class="avatar">' + initial(p.name) + '</span><div class="grow"><b>' + esc(p.name) + '</b><small>' + items.length + ' ' + (tab === 'waiting' ? 'waiting' : 'to do for them') + '</small></div>' +
        (tab === 'waiting' ? '<button class="btn small line" data-act="nudge" data-name="' + esc(p.name) + '">' + I.arrow + ' Nudge</button>' : '') + '</div>' +
        items.sort(O.byDue).map(function (t) { var l = lateLabel(t); return '<div class="prow" data-act="openTask" data-id="' + esc(t.id) + '"><span class="ringo" style="border-color:' + esc(O.color(t.company)) + '"></span><span class="grow">' + esc(t.title) + '</span><span class="pwhen' + (l.late ? ' late' : l.today ? ' today' : '') + '">' + esc(l.text) + '</span></div>'; }).join('') + '</div>';
    }).join('') + '</div>' + hist;
    return h;
  };
  // What's already finished with each person, newest first.
  O.peopleDone = function () {
    var map = {};
    O.all().forEach(function (t) {
      if (!t.person || !t.done) return;
      var k = t.person.trim(), p = map[k.toLowerCase()] || (map[k.toLowerCase()] = { name: k, done: [] }); p.done.push(t);
    });
    return Object.keys(map).map(function (k) { map[k].done.sort(function (a, b) { return b.doneAt - a.doneAt; }); return map[k]; }).sort(function (a, b) { return b.done[0].doneAt - a.done[0].doneAt; });
  };
  function peopleHistory() {
    var l = O.peopleDone(); if (!l.length) return '';
    return '<div class="label" style="margin:26px 2px 8px">History</div><div class="card phist rise">' + l.map(function (p, i) {
      var key = 'person' + i, open = !!O.ui.openFolds[key], n = p.done.length;
      return '<button class="phrow" data-act="fold" data-key="' + key + '" aria-expanded="' + open + '"><span class="avatar">' + initial(p.name) + '</span><span class="grow"><b>' + esc(p.name) + '</b><small>' + n + ' finished · last ' + esc(O.fmtDay(p.done[0].doneAt)) + '</small></span><i class="' + (open ? 'open' : '') + '">' + I.chev + '</i></button>' +
        (open ? '<div class="phlist">' + p.done.slice(0, 10).map(function (t) { return '<div class="prow" data-act="openTask" data-id="' + esc(t.id) + '"><span class="ringo" style="border-color:' + esc(O.color(t.company)) + '"></span><span class="grow">' + esc(t.title) + '</span><span class="pwhen">' + (t.waiting ? 'from them · ' : '') + esc(O.fmtDay(t.doneAt)) + '</span></div>'; }).join('') + (n > 10 ? '<div class="wsmall">+' + (n - 10) + ' more</div>' : '') + '</div>' : '');
    }).join('') + '</div>';
  }
  function nudge(name) {
    var p = people().filter(function (x) { return x.name === name; })[0];
    if (!p) return;
    var items = p.waiting.map(function (t) { var l = lateLabel(t); return t.title + (l.late ? ' (' + l.text + ')' : t.due ? ' (due ' + O.fmtWhen(t) + ')' : ''); });
    var fallback = 'Hi ' + name + ', any update on ' + (items.length === 1 ? items[0].replace(/ \(.*\)$/, '') : 'these:\n- ' + items.join('\n- ')) + '? Thanks 🙏';
    var st = { text: fallback, busy: true };
    var sc = O.sheet('<div id="ndg"></div>');
    function draw() {
      $('#ndg', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Nudge ' + esc(name) + '</b><span style="width:50px"></span></div>' +
        (st.busy ? '<div class="banner violet shim" style="margin:0 0 10px">' + I.spark + '<span class="grow">Writing a friendly message…</span></div>' : '') +
        '<textarea class="inp" id="ndg-t" style="min-height:120px;line-height:1.5">' + esc(st.text) + '</textarea>' +
        '<div style="font-size:13px;color:var(--muted);margin-top:8px">You send it yourself. Edit anything first.</div>' +
        '<div class="row2" style="margin-top:14px"><button class="btn line" data-copy style="flex:1">Copy</button><button class="btn accent" data-send style="flex:1.4">Send on WhatsApp</button></div>';
    }
    draw();
    if (O.hasAI() && O.online()) {
      O.ask('Write a short, friendly WhatsApp follow-up from a project manager in Kathmandu to a colleague named ' + name + ', asking for an update on: ' + items.join('; ') + '. Plain, warm, 1-3 short lines, no greeting fluff, at most one emoji, sound like a real person. Respond with JSON only: {"text":"..."}', { timeout: 12000, groqFirst: true }).then(function (r) {
        st.busy = false;
        if (r.ok) { try { st.text = JSON.parse(P.aiText(r.body)).text || st.text; } catch (e) { } }
        if (document.body.contains(sc)) draw();
      });
    } else st.busy = false;
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      var txt = $('#ndg-t', sc).value;
      if (b.hasAttribute('data-copy')) { try { navigator.clipboard.writeText(txt); O.toast('Copied'); } catch (x) { } return; }
      if (b.hasAttribute('data-send')) { O.closeSheet(); try { A().openUrl('https://wa.me/?text=' + encodeURIComponent(txt)); } catch (x) { } }
    });
  }

  // ================= clients =================
  O.clientCounts = function () {
    var counts = {};
    O.open().forEach(function (t) { (t.tags || []).forEach(function (g) { counts[g] = (counts[g] || 0) + 1; }); });
    return (O.S().clients || []).map(function (c) { return { name: c.name, color: c.color, n: counts[c.name] || 0 }; })
      .filter(function (c) { return c.n || !c.hidden; }).sort(function (a, b) { return b.n - a.n; });
  };
  O.views.client = function () {
    var name = O.ui.client, all = O.all().filter(function (t) { return (t.tags || []).indexOf(name) >= 0; });
    var open = all.filter(function (t) { return !t.done; }).sort(O.byDue), done = all.filter(function (t) { return t.done; }).sort(function (a, b) { return b.doneAt - a.doneAt; }).slice(0, 15);
    var h = '<div class="headrow"><div class="grow"><div style="display:flex;align-items:center;gap:10px">' + dot(O.clientColor(name)) + '<h1 class="title" style="margin:0">' + esc(name) + '</h1></div><p class="sub">' + open.length + ' open · ' + all.filter(function (t) { return t.done; }).length + ' done · tag tasks with #' + esc(name.split(' ')[0].toLowerCase()) + '</p></div></div>';
    h += '<div class="stack" style="margin-top:16px">' + (open.map(function (t) { return O.card(t); }).join('') || '<div class="empty"><b>Nothing open for ' + esc(name) + '.</b></div>') + '</div>';
    if (done.length) h += '<div class="label" style="margin:20px 2px 8px">Recently done</div><div class="stack">' + done.map(function (t) { return O.card(t); }).join('') + '</div>';
    return h;
  };
  O.renderClientSettings = function () {
    var cl = O.S().clients || [];
    return '<div class="sec"><h3>Clients</h3><p style="font-size:13px;color:var(--faint);margin:0 0 6px">Tag a task with #name. Orbit remembers clients so #taa finds “Taaza Bistro”.</p>' +
      cl.map(function (c, i) { return '<div class="srow"><span class="cdot" style="background:' + esc(c.color) + '"></span><div class="sl"><b>' + esc(c.name) + '</b></div><button class="btn small ghost" data-act="renameClient" data-i="' + i + '">Rename</button><button class="btn small ghost" data-act="delClient" data-i="' + i + '" aria-label="Remove ' + esc(c.name) + '">' + I.trash + '</button></div>'; }).join('') +
      '<div class="srow link" data-act="addClient"><div class="sl"><b style="color:var(--link)">+ Add client</b></div></div></div>';
  };

  // ================= habits & journal =================
  function todayKey() { return O.dayKey(O.today0()); }
  function habits() { return (O.data.habits || []).filter(function (h) { return !h.archived && !h.deleted; }); }
  function hdone(h, key) { return (h.log && h.log[key || todayKey()] || 0) >= (h.target || 1); }
  function streak(h) {
    var n = 0, d = O.today0();
    if (!hdone(h)) d = O.addDays(d, -1);
    for (var i = 0; i < 400; i++) { if (hdone(h, O.dayKey(d))) { n++; d = O.addDays(d, -1); } else break; }
    return n;
  }
  O.habitsLeft = function () { return habits().filter(function (h) { return !hdone(h); }).length; };
  O.habitStats = function () { var hs = habits(); return { total: hs.length, done: hs.filter(function (h) { return hdone(h); }).length, best: hs.reduce(function (m, h) { var s = streak(h); return s > m.n ? { n: s, name: h.name } : m; }, { n: 0, name: '' }) }; };
  O.habitSummary = function () { var s = O.habitStats(); return s.total ? s.total + ' habit' + (s.total > 1 ? 's' : '') + (O.S().journalOn !== false ? ' · journal at ' + O.fmtTime(O.atMinutes(Date.now(), O.hm(O.S().journalTime || '21:00'))) : '') : ''; };
  function bump(id, delta) {
    var h = (O.data.habits || []).filter(function (x) { return x.id === id; })[0]; if (!h) return;
    h.log = h.log || {};
    var k = todayKey(), cur = h.log[k] || 0, tgt = h.target || 1;
    var next = delta == null ? (cur >= tgt ? 0 : tgt === 1 ? 1 : cur + 1) : Math.max(0, cur + delta);
    if (next) h.log[k] = next; else delete h.log[k];
    // keep a year of history
    var old = O.dayKey(O.addDays(O.today0(), -370));
    Object.keys(h.log).forEach(function (d) { if (d < old) delete h.log[d]; });
    h.updated = Date.now();
    O.save();
    if (hdone(h) && cur < tgt) { O.haptic('success'); var s = streak(h); if (s > 1 && (s % 7 === 0 || s === 3 || s === 30 || s === 100)) O.toast('🔥 ' + s + '-day streak on ' + h.name + '!', { tick: true }); }
    else O.haptic('tick');
  }
  O.views.habits = function () {
    var tab = O.ui.habitTab || 'habits';
    var h = '<div class="headrow"><div class="grow"><h1 class="title">' + (tab === 'journal' ? 'Journal' : 'Habits') + '</h1><p class="sub">' + (tab === 'journal' ? 'A few lines each evening. They feed your summary and weekly review.' : 'Small things you do every day. Tap to tick.') + '</p></div>' +
      (tab === 'habits' ? '<button class="btn accent" data-act="habitNew">' + I.plus + ' New habit</button>' : '') + '</div>';
    h += '<div class="chips" style="margin-top:12px">' + [['habits', 'Habits'], ['journal', 'Journal']].map(function (x) { return '<button class="chip' + (tab === x[0] ? ' on' : '') + '" data-act="habitTab" data-k="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'journal') return h + journalView();
    // week strip
    var days = []; for (var i = 6; i >= 0; i--) days.push(O.addDays(O.today0(), -i));
    var hs = habits();
    h += '<div class="weekstrip rise">' + days.map(function (d) {
      var k = O.dayKey(d), all = hs.length && hs.every(function (x) { return hdone(x, k); }), some = hs.some(function (x) { return hdone(x, k); });
      return '<div class="wsd' + (d === O.today0() ? ' on' : '') + '"><small>' + O.WD[new Date(d).getDay()].slice(0, 3) + '</small><b>' + new Date(d).getDate() + '</b><i class="' + (all ? 'all' : some ? 'some' : '') + '"></i></div>';
    }).join('') + '</div>';
    if (!hs.length) return h + '<div class="empty rise"><b>Start with one small habit.</b><p>A 20-minute walk, 10 pages, 8 glasses of water. Orbit tracks the streak.</p><div class="chips" style="justify-content:center;margin-top:12px">' + [['🏃', 'Morning walk'], ['📖', 'Read 10 pages'], ['💧', 'Drink water', 8], ['🧘', 'Prayer']].map(function (x) { return '<button class="chip" data-act="habitQuick" data-e="' + x[0] + '" data-n="' + esc(x[1]) + '" data-t="' + (x[2] || 1) + '">' + x[0] + ' ' + esc(x[1]) + '</button>'; }).join('') + '</div></div>';
    h += '<div class="stack" style="margin-top:14px">' + hs.map(function (x) {
      var k = todayKey(), cur = (x.log && x.log[k]) || 0, tgt = x.target || 1, done = cur >= tgt, s = streak(x);
      var grid = ''; for (var j = 20; j >= 0; j--) { var dk = O.dayKey(O.addDays(O.today0(), -j)); grid += '<i class="' + (hdone(x, dk) ? 'on' : (x.log && x.log[dk]) ? 'part' : '') + '"></i>'; }
      return '<div class="hrow rise' + (done ? ' done' : '') + '"><button class="hhex" data-act="habitTick" data-id="' + esc(x.id) + '" aria-label="' + (done ? 'Undo ' : 'Tick ') + esc(x.name) + '">' + esc(x.emoji || '✓') + '</button>' +
        '<div class="grow" data-act="habitEdit" data-id="' + esc(x.id) + '"><b>' + esc(x.name) + '</b><small>' + (tgt > 1 ? cur + ' / ' + tgt + (x.unit ? ' ' + esc(x.unit) : '') + ' today' : done ? 'Done today' : 'Not yet today') + ' · best streak ' + O.habitBest(x) + ' · ' + O.habitRate([x], 30).pct + '% of the last ' + O.habitRate([x], 30).days + (O.habitRate([x], 30).days === 1 ? ' day' : ' days') + '</small><div class="habdots">' + grid + '</div></div>' +
        (tgt > 1 && !done ? '<button class="btn small line" data-act="habitPlus" data-id="' + esc(x.id) + '">+1</button>' : '') +
        '<div class="hstreak"><b>' + (s ? '🔥 ' + s : '–') + '</b><small>' + (s === 1 ? 'day' : 'days') + '</small></div></div>';
    }).join('') + '</div>' + habitHistory(hs);
    return h;
  };
  // A habit counts from the day it was made (or first ticked), so earlier days never look like misses.
  function habitStart(h) { var k = Object.keys(h.log || {}).sort()[0], a = h.created ? O.sod(h.created) : O.today0(), b = k ? O.sod(new Date(k + 'T12:00:00').getTime()) : a; return Math.min(a, b); }
  O.habitBest = function (h) {
    var best = 0, n = 0;
    for (var d = habitStart(h); d <= O.today0(); d = O.addDays(d, 1)) { if (hdone(h, O.dayKey(d))) { n++; if (n > best) best = n; } else n = 0; }
    return best;
  };
  function habitDay(hs, d) { var k = O.dayKey(d), on = hs.filter(function (h) { return habitStart(h) <= d; }); return { of: on.length, done: on.filter(function (h) { return hdone(h, k); }).length }; }
  // Share done over the last n days. Today joins in only once it's complete, because it isn't over yet.
  O.habitRate = function (hs, n) {
    var of = 0, done = 0, days = 0, perfect = 0, t = habitDay(hs, O.today0()), skip = t.done < t.of && habitDay(hs, O.addDays(O.today0(), -1)).of ? 1 : 0;
    for (var i = skip; i < n + skip; i++) { var x = habitDay(hs, O.addDays(O.today0(), -i)); if (x.of) { days++; of += x.of; done += x.done; if (x.done === x.of) perfect++; } }
    return { pct: of ? Math.round(done / of * 100) : 0, days: days, perfect: perfect };
  };
  function habitHistory(hs) {
    var WEEKS = 12, from = O.addDays(O.weekStart(), -7 * (WEEKS - 1)), r = O.habitRate(hs, 30), cells = '', best = hs.map(function (h) { return { n: O.habitBest(h), name: h.name }; }).sort(function (a, b) { return b.n - a.n; })[0];
    for (var i = 0; i < WEEKS * 7; i++) {
      var d = O.addDays(from, i), x = habitDay(hs, d), k = x.of ? x.done / x.of : 0;
      cells += d > O.today0() ? '<i class="off"></i>' : '<i class="' + (!x.of ? 'off' : !x.done ? '' : k < .5 ? 'l1' : k < 1 ? 'l2' : 'l3') + '" title="' + esc(O.fmtDay(d)) + ' · ' + x.done + ' of ' + x.of + '"></i>';
    }
    function st(b, t) { return '<div><b>' + b + '</b><small>' + t + '</small></div>'; }
    return '<div class="card habhist rise"><div class="label">History</div><div class="habstats">' + st(r.pct + '%', 'done in the last ' + r.days + (r.days === 1 ? ' day' : ' days')) + st(r.perfect, 'full days') + st(best.n + (best.n === 1 ? ' day' : ' days'), 'best streak' + (best.n ? ' · ' + esc(best.name) : '')) + '</div>' +
      '<div class="habmap" role="img" aria-label="Last 12 weeks: ' + r.pct + '% done in the last ' + r.days + ' days">' + cells + '</div><div class="habkey"><span>Last 12 weeks</span><span class="grow"></span><span>None</span><i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><span>All</span></div></div>';
  }
  function habitSheet(id) {
    var x = id ? (O.data.habits || []).filter(function (h) { return h.id === id; })[0] : null;
    var st = x ? { name: x.name, emoji: x.emoji || '✓', target: x.target || 1, unit: x.unit || '' } : { name: '', emoji: '✓', target: 1, unit: '' };
    var EM = ['🏃', '📖', '💧', '🧘', '🙏', '💪', '🥗', '😴', '✍️', '🎸', '🧹', '💊', '☀️', '📵'];
    var sc = O.sheet('<div id="hbs"></div>');
    function draw() {
      $('#hbs', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>' + (x ? 'Edit habit' : 'New habit') + '</b><button class="btn dark small" data-save>Save</button></div>' +
        '<div class="field"><label for="hb-n">Name</label><input class="inp" id="hb-n" value="' + esc(st.name) + '" placeholder="Morning walk"></div>' +
        '<div class="field"><div class="flabel">Icon</div><div class="chips">' + EM.map(function (e) { return '<button class="chip' + (st.emoji === e ? ' on' : '') + '" data-em="' + e + '" style="font-size:18px;height:38px;min-width:42px;justify-content:center">' + e + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><div class="flabel">Times per day</div><div class="row2"><span class="seg">' + [1, 2, 3, 5, 8].map(function (n) { return '<button class="' + (st.target === n ? 'on' : '') + '" data-tg="' + n + '">' + n + '</button>'; }).join('') + '</span><input class="inp" id="hb-u" value="' + esc(st.unit) + '" placeholder="unit, e.g. glasses" style="flex:1"></div></div>' +
        (x ? '<button class="btn danger" data-del style="margin-top:10px">' + I.trash + ' Delete habit</button>' : '');
    }
    function read() { st.name = $('#hb-n', sc).value.trim(); st.unit = $('#hb-u', sc).value.trim(); }
    draw();
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-em')) { read(); st.emoji = b.getAttribute('data-em'); draw(); return; }
      if (b.hasAttribute('data-tg')) { read(); st.target = +b.getAttribute('data-tg'); draw(); return; }
      if (b.hasAttribute('data-del')) { x.deleted = true; x.updated = Date.now(); O.save(); O.closeSheet(); O.render(); O.toast('Habit deleted'); return; }
      if (b.hasAttribute('data-save')) {
        read(); if (!st.name) { $('#hb-n', sc).focus(); return; }
        if (x) Object.assign(x, st, { updated: Date.now() });
        else O.data.habits.push(Object.assign({ id: 'h' + Date.now().toString(36), created: Date.now(), updated: Date.now(), log: {} }, st));
        O.save(); O.closeSheet(); O.render();
      }
    });
  }
  O.renderHabitSettings = function () {
    var s = O.S();
    return '<div class="sec"><h3>Journal</h3><div class="srow"><div class="sl"><b>Evening journal prompt</b><small>A gentle nudge to write a few lines</small></div><span style="display:flex;gap:10px;align-items:center"><input type="time" class="sel" data-set="journalTime" value="' + esc(s.journalTime || '21:00') + '"><button class="switch' + (s.journalOn !== false ? ' on' : '') + '" role="switch" aria-checked="' + (s.journalOn !== false) + '" data-act="toggle" data-key="journalOn"></button></span></div></div>' +
      '<div class="sec"><h3>Habits</h3>' + (habits().map(function (h) { return '<div class="srow link" data-act="habitEdit" data-id="' + esc(h.id) + '"><span style="font-size:18px">' + esc(h.emoji) + '</span><div class="sl"><b>' + esc(h.name) + '</b><small>' + (h.target > 1 ? h.target + ' a day' : 'Once a day') + ' · 🔥 ' + streak(h) + '</small></div><span style="color:var(--faint)">›</span></div>'; }).join('') || '') + '<div class="srow link" data-act="habitNew"><div class="sl"><b style="color:var(--link)">+ New habit</b></div></div></div>' +
      '<div class="sec"><h3>Focus</h3><div class="srow"><div class="sl"><b>Focus round</b><small>Default length</small></div><span class="seg">' + [25, 50, 90].map(function (m) { return '<button class="' + ((s.focusMins || 25) === m ? 'on' : '') + '" data-act="setv" data-key="focusMins" data-v="' + m + '">' + m + '</button>'; }).join('') + '</span></div><div class="srow"><div class="sl"><b>Daily focus goal</b><small>Shown on Home</small></div><span class="seg">' + [60, 120, 180, 240].map(function (m) { return '<button class="' + ((s.focusGoal || 180) === m ? 'on' : '') + '" data-act="setv" data-key="focusGoal" data-v="' + m + '">' + (m / 60) + ' h</button>'; }).join('') + '</span></div></div>';
  };
  var MOODS = ['😞', '😕', '😐', '🙂', '😄'];
  function journalView() {
    var k = todayKey(), j = O.data.journal[k] || {};
    var facts = O.dayStats ? O.dayStats(O.today0()) : null, hstat = O.habitStats();
    var h = '<div class="jpaper rise"><div class="jdate">' + esc(O.WD[new Date().getDay()].slice(0, 3) + ' ' + new Date().getDate() + ' ' + O.MO[new Date().getMonth()].slice(0, 3)) + (window.BS && O.S().bsDate !== false ? ' · ' + esc(BS.short(new Date())) : '') + '</div>' +
      '<div class="jmoods">' + MOODS.map(function (m, i) { return '<button class="jm' + (j.mood === i ? ' on' : '') + '" data-act="jmood" data-i="' + i + '" aria-label="Mood ' + (i + 1) + ' of 5">' + m + '</button>'; }).join('') + '</div>' +
      '<textarea id="jtext" class="jtext" placeholder="What went well today? What\'s on your mind?">' + esc(j.text || '') + '</textarea>' +
      '<div class="jfoot">' + (facts ? '<span class="jchip">' + facts.done + ' done</span>' : '') + (facts && facts.focus ? '<span class="jchip">' + O.fmtDur(facts.focus) + ' focus</span>' : '') + (hstat.total ? '<span class="jchip">' + hstat.done + '/' + hstat.total + ' habits</span>' : '') + '<span class="grow"></span><button class="btn small line" data-act="jvoice">' + I.mic.replace(/20/g, '15') + ' Speak</button><button class="btn small accent" data-act="jsave">Save</button></div></div>';
    var keys = Object.keys(O.data.journal).filter(function (x) { return x !== k && O.data.journal[x].text; }).sort().reverse().slice(0, 30);
    if (keys.length) h += '<div class="label" style="margin:18px 2px 8px">Earlier</div><div class="stack">' + keys.map(function (x) {
      var e = O.data.journal[x], d = new Date(x + 'T12:00:00');
      return '<div class="jrow"><span class="jem">' + (e.mood != null ? MOODS[e.mood] : '·') + '</span><div class="grow"><b>' + esc(O.WD[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + O.MO[d.getMonth()].slice(0, 3)) + '</b><div class="jsn">' + esc(trim(e.text, 140)) + '</div></div></div>';
    }).join('') + '</div>';
    return h;
  }
  function saveJournal(patch) {
    var k = todayKey(), j = O.data.journal[k] || (O.data.journal[k] = {});
    Object.assign(j, patch, { updated: Date.now() });
    O.save();
  }
  O.journalAppend = function (text) { var k = todayKey(), j = O.data.journal[k] || {}; saveJournal({ text: (j.text ? j.text.replace(/\s+$/, '') + '\n' : '') + text }); O.render(); };

  // ================= checklists =================
  var STARTERS = [
    { name: 'New restaurant onboarding', emoji: '🍽️', area: 'OrderQ', department: 'Onboarding', steps: [['Sign the contract', 0], ['Collect menu and photos', 1], ['Import the menu into OrderQ', 3], ['Set up kiosk and printer', 5], ['Connect payments', 5], ['Add the ordering link to Google Business Profile', 6], ['Train the staff', 7], ['Go-live check', 8]] },
    { name: 'Website migration', emoji: '🌐', area: 'OrderQ', department: 'Web', steps: [['Get domain access from the owner', 0], ['Move DNS to Cloudflare', 1], ['Point the domain to the OrderQ site', 2], ['Check SSL and redirects', 2], ['Update Google Business Profile link', 3], ['Tell the client it is live', 3]] },
    { name: 'Monthly client report', emoji: '📊', area: 'OrderQ', department: 'Business & Admin', steps: [['Export last month\'s orders', 0], ['Make the charts', 0], ['Write the summary', 1], ['Send to the client', 1]] }
  ];
  function templates() { var l = (O.data.checklists || []).filter(function (c) { return !c.deleted; }); return l; }
  function runs() { return (O.data.runs || []).filter(function (r) { return !r.deleted; }); }
  O.views.checklists = function () {
    var ts = templates();
    var h = '<div class="headrow"><div class="grow"><h1 class="title">Checklists</h1><p class="sub">One tap makes all the tasks, with dates spread out.</p></div><button class="btn accent" data-act="tplNew">' + I.plus + ' New checklist</button></div>';
    if (!ts.length) h += '<div class="empty rise"><b>Start from a ready one</b><p>Edit the steps to fit how you work.</p><div class="stack" style="margin-top:12px;text-align:left">' + STARTERS.map(function (t, i) { return '<button class="tplrow" data-act="tplStarter" data-i="' + i + '"><span class="tplic">' + t.emoji + '</span><span class="grow"><b>' + esc(t.name) + '</b><small>' + t.steps.length + ' steps</small></span><span class="btn small line">Add</span></button>'; }).join('') + '</div></div>';
    else h += '<div class="stack" style="margin-top:14px">' + ts.map(function (t) { return '<div class="tplrow rise"><span class="tplic">' + esc(t.emoji || '✓') + '</span><span class="grow" data-act="tplEdit" data-id="' + esc(t.id) + '"><b>' + esc(t.name) + '</b><small>' + t.steps.length + ' steps' + (t.area ? ' · ' + esc(t.area) + (t.department ? ' › ' + esc(t.department) : '') : '') + '</small></span><button class="btn small accent" data-act="tplUse" data-id="' + esc(t.id) + '">Use</button></div>'; }).join('') + '</div>';
    var rs = runs().map(function (r) { var tasks = (r.taskIds || []).map(O.get).filter(function (t) { return t && !t.deleted; }); return { r: r, tasks: tasks, done: tasks.filter(function (t) { return t.done; }).length }; }).filter(function (x) { return x.tasks.length && x.done < x.tasks.length; });
    if (rs.length) {
      h += '<div class="label" style="margin:20px 2px 8px">In progress</div><div class="stack">' + rs.map(function (x) {
        var pct = Math.round(x.done / x.tasks.length * 100), last = x.tasks.reduce(function (m, t) { return t.due > m ? t.due : m; }, 0);
        return '<div class="runcard rise"><div style="display:flex;justify-content:space-between;align-items:center"><b>' + esc(x.r.name) + '</b>' + (x.r.client ? '<span class="ctag">#' + esc(x.r.client) + '</span>' : '') + '</div><div class="bar0"><i style="width:' + pct + '%"></i></div><small>' + x.done + ' of ' + x.tasks.length + ' done' + (last ? ' · finishes ' + esc(O.fmtDay(last)) : '') + '</small>' +
          '<div class="stack" style="gap:2px;margin-top:8px">' + x.tasks.map(function (t) { return '<div class="prow' + (t.done ? ' pdone' : '') + '" data-act="openTask" data-id="' + esc(t.id) + '"><span class="pchk' + (t.done ? ' on' : '') + '"></span><span class="grow">' + esc(t.title) + '</span><span class="pwhen">' + esc(t.due ? O.fmtDay(t.due) : '') + '</span></div>'; }).join('') + '</div></div>';
      }).join('') + '</div>';
    }
    return h;
  };
  function tplSheet(id, starter) {
    var x = id ? templates().filter(function (t) { return t.id === id; })[0] : null;
    var base = x || starter || { name: '', emoji: '✓', area: null, department: null, steps: [['', 0]] };
    var st = { name: base.name, emoji: base.emoji || '✓', area: base.area, department: base.department, steps: base.steps.map(function (s) { return Array.isArray(s) ? { title: s[0], offset: s[1] } : { title: s.title, offset: s.offset || 0 }; }) };
    var sc = O.sheet('<div id="tps"></div>');
    function draw() {
      var a = O.area(st.area);
      $('#tps', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>' + (x ? 'Edit checklist' : 'New checklist') + '</b><button class="btn dark small" data-save>Save</button></div>' +
        '<div class="field"><label for="tp-n">Name</label><input class="inp" id="tp-n" value="' + esc(st.name) + '" placeholder="New restaurant onboarding"></div>' +
        '<div class="field"><div class="flabel">Area</div><div class="chips">' + O.S().areas.map(function (ar) { return '<button class="chip' + (st.area === ar.name ? ' on' : '') + '" data-ta="' + esc(ar.name) + '">' + esc(ar.name) + '</button>'; }).join('') + '</div>' +
        (a && a.subs.length ? '<div class="chips" style="margin-top:6px">' + a.subs.map(function (sb) { return '<button class="chip' + (st.department === sb ? ' on' : '') + '" data-ts="' + esc(sb) + '">' + esc(sb) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
        '<div class="field"><div class="flabel">Steps · day after start</div><div class="stack" style="gap:6px">' + st.steps.map(function (s, i) { return '<div class="row2"><input class="inp" data-stt="' + i + '" value="' + esc(s.title) + '" placeholder="Step ' + (i + 1) + '" style="flex:1"><input class="inp" type="number" min="0" max="60" data-sto="' + i + '" value="' + s.offset + '" style="width:64px" aria-label="Days after start"><button class="btn small ghost" data-rm="' + i + '" aria-label="Remove step">' + I.close + '</button></div>'; }).join('') + '</div><button class="btn small line" data-addstep style="margin-top:8px">+ Step</button></div>' +
        (x ? '<button class="btn danger" data-del style="margin-top:6px">' + I.trash + ' Delete checklist</button>' : '');
    }
    function read() {
      st.name = $('#tp-n', sc).value.trim();
      $$('[data-stt]', sc).forEach(function (el) { st.steps[+el.getAttribute('data-stt')].title = el.value; });
      $$('[data-sto]', sc).forEach(function (el) { st.steps[+el.getAttribute('data-sto')].offset = Math.max(0, parseInt(el.value, 10) || 0); });
    }
    draw();
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      read();
      if (b.hasAttribute('data-ta')) { var n = b.getAttribute('data-ta'); st.area = st.area === n ? null : n; st.department = null; draw(); return; }
      if (b.hasAttribute('data-ts')) { var sb = b.getAttribute('data-ts'); st.department = st.department === sb ? null : sb; draw(); return; }
      if (b.hasAttribute('data-addstep')) { var lo = st.steps.length ? st.steps[st.steps.length - 1].offset : 0; st.steps.push({ title: '', offset: lo }); draw(); var ins = $$('[data-stt]', sc); ins[ins.length - 1].focus(); return; }
      if (b.hasAttribute('data-rm')) { st.steps.splice(+b.getAttribute('data-rm'), 1); draw(); return; }
      if (b.hasAttribute('data-del')) { x.deleted = true; x.updated = Date.now(); O.save(); O.closeSheet(); O.render(); return; }
      if (b.hasAttribute('data-save')) {
        st.steps = st.steps.filter(function (s) { return s.title.trim(); });
        if (!st.name || !st.steps.length) { O.toast('Add a name and at least one step'); return; }
        if (x) Object.assign(x, st, { updated: Date.now() });
        else O.data.checklists.push(Object.assign({ id: 'c' + Date.now().toString(36), created: Date.now(), updated: Date.now() }, st));
        O.save(); O.closeSheet(); O.render();
      }
    });
  }
  function useTemplate(id) {
    var t = templates().filter(function (x) { return x.id === id; })[0]; if (!t) return;
    var st = { start: O.dayKey(O.today0()), client: '', skipSat: true };
    var sc = O.sheet('<div id="tpu"></div>');
    function draw() {
      $('#tpu', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>' + esc(t.name) + '</b><button class="btn accent small" data-go>Make ' + t.steps.length + ' tasks</button></div>' +
        '<div class="field"><label for="tu-c">For which client?</label><input class="inp" id="tu-c" value="' + esc(st.client) + '" placeholder="e.g. Bajeko Sekuwa (optional)" list="tu-cl"><datalist id="tu-cl">' + (O.S().clients || []).map(function (c) { return '<option value="' + esc(c.name) + '">'; }).join('') + '</datalist></div>' +
        '<div class="field"><label for="tu-s">Start</label><input class="inp" type="date" id="tu-s" value="' + st.start + '"></div>' +
        '<div class="srow" style="border:0"><div class="sl"><b>Skip Saturdays</b><small>Steps never land on the weekend</small></div><button class="switch' + (st.skipSat ? ' on' : '') + '" data-sat></button></div>' +
        '<div class="label" style="margin:10px 0 6px">Preview</div><div class="stack" style="gap:2px">' + plan().map(function (p) { return '<div class="prow"><span class="pchk"></span><span class="grow">' + esc(p.title) + '</span><span class="pwhen">' + esc(O.fmtDay(p.due)) + '</span></div>'; }).join('') + '</div>';
    }
    function plan() {
      var p = st.start.split('-'), d0 = new Date(+p[0], +p[1] - 1, +p[2]).getTime(), def = O.hm(O.S().defaultTime || '09:00');
      return t.steps.map(function (s) {
        var d = O.addDays(d0, s.offset || 0);
        if (st.skipSat) { while (new Date(d).getDay() === 6) d = O.addDays(d, 1); }
        return { title: s.title + (st.client ? ' · ' + st.client : ''), due: O.atMinutes(d, def) };
      });
    }
    draw();
    sc.addEventListener('input', function (e) { if (e.target.id === 'tu-c') st.client = e.target.value.trim(); if (e.target.id === 'tu-s') { st.start = e.target.value || st.start; draw(); } });
    sc.addEventListener('change', function (e) { if (e.target.id === 'tu-c') { st.client = e.target.value.trim(); draw(); } });
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-sat')) { st.skipSat = !st.skipSat; draw(); return; }
      if (b.hasAttribute('data-go')) {
        var client = st.client ? P.clientName(st.client) : '';
        var runId = 'r' + Date.now().toString(36);
        var ids = O.addTasks(plan().map(function (p) { return { title: p.title, due: p.due, hasTime: false, company: t.area, department: t.department, tags: client ? [client] : [], checklist: runId }; }), 'checklist');
        O.data.runs.push({ id: runId, templateId: t.id, name: t.name + (client ? ' · ' + client : ''), client: client, created: Date.now(), updated: Date.now(), taskIds: ids });
        O.save(); O.closeSheet(); O.render();
        O.toast(ids.length + ' tasks added from ' + t.name, { tick: true, undo: { items: [], extra: ids } });
      }
    });
  }

  // ================= rescheduling help =================
  function rescheduleSheet() {
    var over = O.open().filter(function (t) { return t.due && t.due < O.today0(); }).sort(O.byDue);
    if (!over.length) { O.toast('Nothing overdue. Nice.'); return; }
    var maxDay = O.S().maxPerDay || 5;
    // count what's already planned for the next 14 days
    var load = {}; O.open().forEach(function (t) { if (t.due && t.due >= O.today0()) { var k = O.dayKey(t.due); load[k] = (load[k] || 0) + 1; } });
    var plan = over.map(function (t) {
      var d = O.today0();
      for (var i = 0; i < 30; i++) {
        var k = O.dayKey(d), dow = new Date(d).getDay();
        if (dow !== 6 && (load[k] || 0) < maxDay) break;
        d = O.addDays(d, 1);
      }
      var k2 = O.dayKey(d); load[k2] = (load[k2] || 0) + 1;
      var due = O.hasTime(t) ? O.atMinutes(d, new Date(t.due).getHours() * 60 + new Date(t.due).getMinutes()) : O.atMinutes(d, O.hm(O.S().defaultTime || '09:00'));
      // urgent things first: today
      if (t.priority && d !== O.today0()) due = O.atMinutes(O.today0(), O.hasTime(t) ? new Date(t.due).getHours() * 60 + new Date(t.due).getMinutes() : O.hm(O.S().defaultTime || '09:00'));
      return { id: t.id, due: due, keep: true };
    });
    var sc = O.sheet('<div id="rsc"></div>');
    function draw() {
      var n = plan.filter(function (p) { return p.keep; }).length;
      $('#rsc', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>' + over.length + ' overdue</b><button class="btn accent small" data-go' + (n ? '' : ' disabled') + '>Reschedule ' + n + '</button></div>' +
        '<p style="font-size:13px;color:var(--muted);margin:0 0 10px">Spread over your week: at most ' + maxDay + ' a day, Saturdays kept free, urgent ones today. Tap a date to change it.</p>' +
        '<div class="stack" style="gap:6px">' + plan.map(function (p, i) {
          var t = O.get(p.id);
          return '<div class="rsrow' + (p.keep ? '' : ' off') + '" style="--c:' + esc(O.color(t.company)) + '"><div class="grow"><b>' + esc(t.title) + '</b><small>was ' + esc(O.fmtDay(t.due)) + ' · ' + O.carriedDays(t) + ' day' + (O.carriedDays(t) === 1 ? '' : 's') + ' late</small></div><input type="date" class="rsdate" data-rd="' + i + '" value="' + O.dayKey(p.due) + '" aria-label="New date"><button class="btn small ghost" data-rk="' + i + '" aria-label="' + (p.keep ? 'Leave this one' : 'Include') + '">' + (p.keep ? I.close : I.plus) + '</button></div>';
        }).join('') + '</div>';
    }
    draw();
    sc.addEventListener('change', function (e) {
      var i = e.target.getAttribute('data-rd'); if (i == null) return;
      var p = plan[+i], v = e.target.value.split('-'), t = O.get(p.id);
      var d = new Date(+v[0], +v[1] - 1, +v[2]).getTime();
      p.due = O.atMinutes(d, O.hasTime(t) ? new Date(p.due).getHours() * 60 + new Date(p.due).getMinutes() : O.hm(O.S().defaultTime || '09:00'));
    });
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-rk')) { var p = plan[+b.getAttribute('data-rk')]; p.keep = !p.keep; draw(); return; }
      if (b.hasAttribute('data-go')) {
        var ids = plan.filter(function (p) { return p.keep; }).map(function (p) { return p.id; });
        var snap = O.snapshot(ids, 'reschedule');
        plan.forEach(function (p) { if (p.keep) O.update(p.id, { due: p.due }); });
        O.closeSheet(); O.render();
        O.toast(ids.length + ' tasks rescheduled', { undo: snap, tick: true });
      }
    });
  }
  O.rescheduleSheet = rescheduleSheet;

  // ================= plan my day =================
  function planDay() {
    var now = Date.now(), t0 = O.today0(), t1 = O.today1();
    var open = O.open().filter(function (t) { return !t.waiting && (!t.due || t.due < t1) && !t.repeat; });
    var fixed = open.filter(function (t) { return t.due && O.hasTime(t) && t.due >= now; });
    var flexible = open.filter(function (t) { return fixed.indexOf(t) < 0; }).sort(function (a, b) { return (b.priority - a.priority) || ((a.due || 9e15) - (b.due || 9e15)); }).slice(0, 14);
    if (!open.length) { O.toast('Nothing left to plan today. Enjoy!'); return; }
    var st = { busy: true, plan: null, note: '', via: '' };
    var sc = O.sheet('<div id="pmd"></div>');
    var startMin = Math.max(Math.ceil((new Date().getHours() * 60 + new Date().getMinutes() + 10) / 15) * 15, 9 * 60), endMin = O.hm(O.S().dayEnd || '19:00');
    function localPlan() {
      // fill free 15-minute slots between fixed tasks, urgent first; anything that doesn't fit goes to tomorrow
      var busy = fixed.map(function (t) { var m = new Date(t.due).getHours() * 60 + new Date(t.due).getMinutes(); return [m, m + (t.minutes || 30)]; }).concat(O.planBusy ? O.planBusy() : []);
      var cur = startMin, out = [], later = [];
      flexible.forEach(function (t) {
        var len = Math.min(120, t.minutes || 30);
        for (var guard = 0; guard < 60; guard++) {
          var clash = busy.filter(function (b) { return cur < b[1] && cur + len > b[0]; })[0];
          if (!clash) break; cur = Math.ceil(clash[1] / 15) * 15;
        }
        if (cur + len <= endMin) { out.push({ id: t.id, min: cur, len: len }); busy.push([cur, cur + len]); cur = Math.ceil((cur + len + 5) / 15) * 15; }
        else later.push(t.id);
      });
      return { slots: out, tomorrow: later, note: 'Urgent work first, then the rest in your free time.' };
    }
    function draw() {
      var h = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Plan my day</b><button class="btn accent small" data-go' + (st.busy ? ' disabled' : '') + '>Use this plan</button></div>';
      if (st.busy) h += '<div class="banner violet shim" style="margin:0">' + I.wand + '<span class="grow">Fitting ' + flexible.length + ' tasks around ' + fixed.length + ' fixed one' + (fixed.length === 1 ? '' : 's') + '…</span></div>';
      else {
        h += '<div class="planbanner">' + I.wand + '<span>' + esc(st.plan.note) + (st.via ? ' <small>· ' + esc(st.via) + '</small>' : '') + '</span></div>';
        var rows = st.plan.slots.map(function (s) { return { min: s.min, len: s.len, t: O.get(s.id), placed: true }; }).concat(fixed.map(function (t) { return { min: new Date(t.due).getHours() * 60 + new Date(t.due).getMinutes(), len: t.minutes || 30, t: t, placed: false }; })).filter(function (r) { return r.t; }).sort(function (a, b) { return a.min - b.min; });
        h += '<div class="stack" style="gap:6px;margin-top:10px">' + rows.map(function (r) {
          return '<div class="slotrow' + (r.placed ? ' placed' : '') + '" style="--c:' + esc(O.color(r.t.company)) + '"><span class="slt">' + esc(O.fmtTime(O.atMinutes(t0, r.min))) + '</span><div class="grow"><b>' + esc(r.t.title) + '</b><small>' + (r.placed ? '✦ placed by Orbit · ' + r.len + ' min' : 'fixed · ' + r.len + ' min') + '</small></div></div>';
        }).join('') + '</div>';
        if (st.plan.tomorrow.length) h += '<div style="font-size:13px;color:var(--muted);margin-top:12px">Moved to tomorrow: ' + st.plan.tomorrow.map(function (id) { var t = O.get(id); return t ? '<b>' + esc(t.title) + '</b>' : ''; }).filter(Boolean).join(', ') + '</div>';
      }
      $('#pmd', sc).innerHTML = h;
    }
    draw();
    var s = O.S();
    var done = function (p, via) { st.plan = p; st.via = via || ''; st.busy = false; if (document.body.contains(sc)) draw(); };
    if (O.hasAI() && O.online() && flexible.length) {
      var fixedL = fixed.map(function (t) { return { id: t.id, title: t.title, time: O.fmtTime(t.due), minutes: t.minutes || 30 }; });
      var flexL = flexible.map(function (t) { return { id: t.id, title: t.title, area: t.company, urgent: !!t.priority, overdue_days: t.due ? Math.max(0, O.carriedDays(t)) : 0, minutes: t.minutes || null, has_date: !!t.due }; });
      var prompt = ['You plan the rest of today for a busy project manager in Kathmandu. Current time ' + O.fmtTime(now) + '; plan between ' + O.fmtTime(O.atMinutes(t0, startMin)) + ' and ' + O.fmtTime(O.atMinutes(t0, endMin)) + '.',
        'Keep FIXED tasks where they are. Place FLEXIBLE tasks into free time: urgent and overdue client work first, a 45-90 minute focus block for the biggest job, small tasks batched together, short breaks between. Estimate minutes when missing (5-90). Leave 10% slack. Anything that does not fit goes to tomorrow.',
        'Respond with JSON only: {"slots":[{"id":"...","start":"HH:MM","minutes":30}],"tomorrow":["id"],"note":"one friendly sentence explaining the plan"}',
        'FIXED: ' + JSON.stringify(fixedL), 'MEETINGS (busy, do not overlap): ' + JSON.stringify((O.calEventsBetween ? O.calEventsBetween(Date.now(), t1) : []).map(function (e) { return { title: e.title, from: O.fmtTime(e.start), to: O.fmtTime(e.end) }; })), 'FLEXIBLE: ' + JSON.stringify(flexL)].join('\n');
      O.ask(prompt, { timeout: 20000 }).then(function (r) {
        if (!r.ok) return done(localPlan());
        try {
          var o = JSON.parse(P.aiText(r.body)), ids = flexible.map(function (t) { return t.id; });
          var slots = (o.slots || []).filter(function (x) { return ids.indexOf(String(x.id)) >= 0 && /^\d{1,2}:\d{2}$/.test(x.start); }).map(function (x) { var p = x.start.split(':'); return { id: String(x.id), min: Math.max(startMin, Math.min(23 * 60, +p[0] * 60 + +p[1])), len: Math.max(5, Math.min(180, parseInt(x.minutes, 10) || 30)) }; });
          var placed = slots.map(function (x) { return x.id; });
          var tomorrow = (o.tomorrow || []).map(String).filter(function (id) { return ids.indexOf(id) >= 0 && placed.indexOf(id) < 0; });
          ids.forEach(function (id) { if (placed.indexOf(id) < 0 && tomorrow.indexOf(id) < 0) tomorrow.push(id); });
          if (!slots.length) return done(localPlan());
          done({ slots: slots, tomorrow: tomorrow, note: String(o.note || 'Here\'s a plan for the rest of your day.') }, r.via);
        } catch (e) { done(localPlan()); }
      });
    } else done(localPlan());
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-go') && st.plan) {
        var ids = st.plan.slots.map(function (x) { return x.id; }).concat(st.plan.tomorrow);
        var snap = O.snapshot(ids, 'plan');
        st.plan.slots.forEach(function (x) { O.update(x.id, { due: O.atMinutes(t0, x.min), hasTime: true, minutes: x.len, inbox: false }); });
        st.plan.tomorrow.forEach(function (id) { var t = O.get(id); O.update(id, { due: O.atMinutes(O.addDays(t0, 1), t && O.hasTime(t) ? new Date(t.due).getHours() * 60 + new Date(t.due).getMinutes() : O.hm(O.S().defaultTime || '09:00')), inbox: false }); });
        O.closeSheet(); O.go('today');
        O.toast('Plan set · ' + st.plan.slots.length + ' tasks placed', { undo: snap, tick: true });
      }
    });
  }
  O.planDay = planDay;

  // ================= weekly review =================
  var weekStart = O.weekStart; // Sunday
  O.views.weekly = function () {
    var ws = weekStart(Date.now()), we = O.addDays(ws, 7), prevS = O.addDays(ws, -7);
    var all = O.all(), doneW = all.filter(function (t) { return t.done && t.doneAt >= ws && t.doneAt < we; }), doneP = all.filter(function (t) { return t.done && t.doneAt >= prevS && t.doneAt < ws; });
    var focus = O.focusMinutes ? O.focusMinutes(ws, we) : 0;
    var hs = habits(), habitPct = 0;
    if (hs.length) { var hit = 0, tot = 0; for (var d = ws; d < Math.min(we, O.today1()); d = O.addDays(d, 1)) { hs.forEach(function (h) { tot++; if (hdone(h, O.dayKey(d))) hit++; }); } habitPct = tot ? Math.round(hit / tot * 100) : 0; }
    var days = []; for (var i = 0; i < 7; i++) days.push(O.addDays(ws, i));
    var perDay = days.map(function (d) { return doneW.filter(function (t) { return t.doneAt >= d && t.doneAt < O.addDays(d, 1); }).length; });
    var maxD = Math.max.apply(null, [1].concat(perDay));
    var slippedAll = O.open().filter(function (t) { return t.due && t.due < O.today0(); }).sort(function (a, b) { return O.carriedDays(b) - O.carriedDays(a); }), slipped = slippedAll.slice(0, 5);
    var next = O.open().filter(function (t) { return t.due && t.due >= we && t.due < O.addDays(we, 7); }).sort(O.byDue).slice(0, 6);
    var key = O.dayKey(ws), saved = (O.data.weekly || {})[key];
    var dd = function (t) { var d = new Date(t); return d.getDate() + ' ' + O.MO[d.getMonth()].slice(0, 3); };
    var h = '<div class="sumpill">' + I.sync + esc(dd(ws)) + ' – ' + esc(dd(O.addDays(we, -1))) + '</div>' +
      '<h1 class="title" style="margin-top:12px">' + (doneW.length && doneW.length >= doneP.length && doneW.length > slippedAll.length ? 'A strong week. ' : 'Your week. ') + '<span data-count="' + doneW.length + '">' + doneW.length + '</span> ' + (doneW.length === 1 ? 'thing' : 'things') + ' done.</h1>';
    h += '<div class="kpis"><div class="kpi dark"><small>Done</small><b data-count="' + doneW.length + '">' + doneW.length + '</b><em>' + (doneW.length - doneP.length >= 0 ? '+' : '') + (doneW.length - doneP.length) + ' vs last week</em></div><div class="kpi"><small>Focus</small><b>' + O.fmtDur(focus) + '</b><em>' + (O.focusList ? O.focusList(ws, we).length : 0) + ' sessions</em></div><div class="kpi"><small>Habits</small>' + (hs.length ? '<b data-count="' + habitPct + '" data-suf="%">' + habitPct + '%</b>' : '<b>—</b>') + '<em>' + (hs.length ? 'of days ticked' : 'no habits yet') + '</em></div><div class="kpi"><small>Slipped</small><b>' + slippedAll.length + '</b><em>still overdue</em></div></div>';
    h += '<div class="' + (O.ui.narrow ? 'stack' : 'sumgrid') + '" style="gap:14px"><div class="stack" style="gap:14px">';
    if (saved && saved.text) h += '<div class="sumtext rise">' + esc(saved.text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + '<div class="sumlines">' + (saved.wins ? '<div><span class="tag g">Wins</span>' + esc(saved.wins) + '</div>' : '') + (saved.slipped ? '<div><span class="tag o">Slipped</span>' + esc(saved.slipped) + '</div>' : '') + (saved.next ? '<div><span class="tag v">Next week</span>' + esc(saved.next) + '</div>' : '') + '</div><button class="btn small ghost" data-act="weeklyWrite" style="margin-top:8px;color:var(--link)">Write again</button></div>';
    else h += '<div class="sumtext rise" style="color:var(--muted)">' + (O.ui.weeklyBusy ? '<span class="shim">Looking back at your week…</span>' : 'Let Orbit write your week in a few lines. <button class="btn small line" data-act="weeklyWrite" style="margin-left:6px">Write it</button>') + '</div>';
    h += '<div class="jpaper rise" style="padding:14px 18px"><div class="jdate">3 questions</div><div style="font-family:var(--hand);font-size:17px;line-height:1.5;color:var(--nink)">What made this week good? · What will you drop? · One thing for next week?</div><textarea id="wkq" class="jtext" style="min-height:80px" placeholder="Your answers…">' + esc((O.data.weekly || {})[key] && O.data.weekly[key].answers || '') + '</textarea><div class="jfoot"><span class="grow"></span><button class="btn small accent" data-act="weeklySaveQ">Save</button></div></div>';
    h += '</div><div class="stack" style="gap:14px">';
    h += '<div class="sec rise chartcard"><div class="label chartlabel"><span>This week</span><span style="color:var(--ink)">' + doneW.length + ' done</span></div><div class="weekbars">' + perDay.map(function (n, k) { return '<div class="wb' + (days[k] === O.today0() ? ' on' : '') + '"><span class="wbv">' + (n || '') + '</span><span class="wbbar"><i style="height:' + Math.max(n ? 6 : 2, Math.round(n / maxD * 100)) + '%"></i></span><span class="wbd">' + O.WD[new Date(days[k]).getDay()].slice(0, 3) + '</span></div>'; }).join('') + '</div></div>';
    if (slipped.length) h += '<div class="sec rise" style="padding-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 6px"><span class="label">Slipped</span><button class="btn small line" data-act="reschedule">Reschedule</button></div>' + slipped.map(function (t) { return '<div class="lrow" data-act="openTask" data-id="' + esc(t.id) + '"><span class="ringo" style="border-color:' + esc(O.color(t.company)) + '"></span><div style="flex:1;min-width:0"><div>' + esc(t.title) + '</div><div style="font-size:13px;color:var(--coralink)">' + O.carriedDays(t) + ' days late</div></div></div>'; }).join('') + (slippedAll.length > 5 ? '<div class="lrow" style="color:var(--faint)">+' + (slippedAll.length - 5) + ' more</div>' : '') + '</div>';
    h += '<div class="sec rise" style="padding-bottom:8px"><div class="label" style="margin:4px 0 6px">Next week</div>' + (next.map(function (t) { return '<div class="lrow"><span class="ringo" style="border-color:' + esc(O.color(t.company)) + '"></span><div style="flex:1;min-width:0"><div>' + esc(t.title) + '</div><div style="font-size:13px;color:var(--faint)">' + esc(O.fmtWhen(t)) + '</div></div></div>'; }).join('') || '<div class="lrow" style="color:var(--faint)">Nothing planned yet</div>') + '</div>';
    h += '</div></div>';
    return h;
  };
  function writeWeekly() {
    var ws = weekStart(Date.now()), we = O.addDays(ws, 7), key = O.dayKey(ws);
    var all = O.all(), done = all.filter(function (t) { return t.done && t.doneAt >= ws && t.doneAt < we; });
    var facts = { done: done.slice(0, 60).map(function (t) { return { title: t.title, area: O.areaLabel(t) }; }), focus_minutes: O.focusMinutes ? O.focusMinutes(ws, we) : 0,
      slipped: O.open().filter(function (t) { return t.due && t.due < O.today0(); }).slice(0, 15).map(function (t) { return { title: t.title, days_late: O.carriedDays(t) }; }),
      next_week: O.open().filter(function (t) { return t.due && t.due >= we && t.due < O.addDays(we, 7); }).slice(0, 15).map(function (t) { return { title: t.title, when: O.fmtWhen(t) }; }),
      habits: habits().map(function (h) { return { name: h.name, streak: streak(h) }; }),
      journal: Object.keys(O.data.journal).filter(function (k) { return k >= O.dayKey(ws) && k < O.dayKey(we); }).map(function (k) { return trim(O.data.journal[k].text, 200); }) };
    O.ui.weeklyBusy = true; O.render();
    O.ask('Write the weekly review for a project manager\'s to-do app. "text": 2-4 short warm sentences about the week (what moved, how focus and habits went, what slipped). Then three short lines, items separated by " · ": "wins", "slipped" ("" if nothing), "next" (first priorities next week). Only use the facts. JSON only: {"text":"","wins":"","slipped":"","next":""}\nFACTS: ' + JSON.stringify(facts), { timeout: 25000 }).then(function (r) {
      O.ui.weeklyBusy = false;
      if (r.ok) { try { var o = JSON.parse(P.aiText(r.body)); O.data.weekly = O.data.weekly || {}; O.data.weekly[key] = Object.assign(O.data.weekly[key] || {}, { text: o.text, wins: o.wins, slipped: o.slipped, next: o.next, at: Date.now(), via: r.via }); O.save(); } catch (e) { O.toast('Couldn\'t read the AI\'s answer'); } }
      else O.toast(O.friendlyError(r.kind));
      O.render();
    });
  }

  // ================= Home =================
  O.views.home = function () {
    var s = O.S(), now = new Date(), hr = now.getHours(), narrow = O.ui.narrow;
    var greet = hr < 5 ? 'Still up' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    var st = O.dayStats ? O.dayStats(O.today0()) : { done: 0, planned: 0, focus: 0 };
    var t1 = O.today1();
    var todayOpen = O.open().filter(function (t) { return t.due && t.due < t1; }).sort(O.byDue);
    var overdue = O.open().filter(function (t) { return t.due && t.due < O.today0() && !t.waiting; });
    var next = O.open().filter(function (t) { return t.due && O.hasTime(t) && t.due >= Date.now() - 10 * 60000 && t.due < O.addDays(t1, 1); }).sort(O.byDue)[0] || todayOpen.filter(function (t) { return !t.waiting; })[0];
    var ps = people(), lateP = [];
    ps.forEach(function (p) { p.waiting.forEach(function (t) { if (lateLabel(t).late) lateP.push(t); }); });
    var review = O.reviewItems ? O.reviewItems() : [];
    var hstat = O.habitStats();
    var parts = [st.done + ' of ' + Math.max(st.planned, st.done) + ' done'];
    if (overdue.length) parts.push(overdue.length + ' overdue');
    if (lateP.length) parts.push(lateP.length + ' to follow up');
    var date = O.WD[now.getDay()] + ', ' + now.getDate() + ' ' + O.MO[now.getMonth()] + (window.BS && s.bsDate !== false ? ' · ' + BS.long(now) : '');
    var h = '<div class="homehead"><div class="grow"><div class="hdate">' + esc(date) + (O.weatherChip ? ' ' + O.weatherChip(true) : '') + '</div><h1 class="title">' + greet + (s.name ? ', ' + esc(s.name.split(' ')[0]) : '') + '.</h1><p class="sub">' + esc(parts.join(' · ')) + '</p></div>' +
      (narrow ? '' : '<div class="hbtns"><button class="btn line" data-act="pickImages" title="Screenshot to tasks (or paste / drop an image)">' + I.cam + '</button><button class="btn line" data-act="meeting">' + I.meet + ' Meeting</button><button class="btn accent" data-act="planDay">' + I.wand + ' Plan my day</button></div>') + '</div>';
    if (narrow) h += O.phoneTabs('home') + '<div class="hacts"><button class="chip" data-act="planDay">' + I.wand + ' Plan my day</button><button class="chip" data-act="inkTasks">' + (I.ink || I.pen) + ' Write</button><button class="chip" data-act="pickImages">' + I.cam + ' Screenshot</button><button class="chip" data-act="meeting">' + I.meet + ' Meeting</button></div>';
    // export reminder
    if (s.exportRemind !== false && Date.now() - (s.lastExport || s.firstRun || Date.now()) > 182 * DAY) h += '<div class="banner violet">' + I.archive + '<span class="grow">It\'s been 6 months: export your history to keep a copy.</span><button data-act="exportHistory">Export</button><button data-act="snoozeExport" aria-label="Later">Later</button></div>';
    // next up
    var hero;
    if (next) {
      var mins = next.due ? Math.round((next.due - Date.now()) / 60000) : null;
      var when = next.due && O.hasTime(next) ? O.fmtTime(next.due) + (mins > 0 ? ' · in ' + (mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' m' : mins + ' min') : mins > -10 ? ' · now' : '') : next.due ? (O.carriedDays(next) ? O.carriedDays(next) + ' days overdue' : 'Today') : 'Anytime';
      hero = '<div class="hero rise"><div class="grow"><div class="hlabel">NEXT · ' + esc(when.toUpperCase()) + '</div><div class="htitle" data-act="openTask" data-id="' + esc(next.id) + '">' + esc(next.title) + '</div><div class="hmeta">' + (next.company ? dot(O.color(next.company)) + esc(O.areaLabel(next)) : '') + (next.tags && next.tags.length ? ' · #' + esc(next.tags[0]) : '') + (next.minutes ? ' · ' + next.minutes + ' min' : '') + '</div></div>' +
        '<div class="hheroBtns"><button class="btn accent" data-act="focusTask" data-id="' + esc(next.id) + '">' + I.focus + ' Start focus</button><button class="btn heroghost" data-act="homeSnooze" data-id="' + esc(next.id) + '">Snooze</button></div></div>';
    } else hero = '<div class="hero rise"><div class="grow"><div class="hlabel">NOTHING SCHEDULED</div><div class="htitle">A clear day. Add something, or plan from your Inbox.</div></div><div class="hheroBtns"><button class="btn accent" data-act="planDay">' + I.wand + ' Plan my day</button></div></div>';
    // needs attention
    var att = [];
    overdue.sort(function (a, b) { return O.carriedDays(b) - O.carriedDays(a); }).slice(0, 3).forEach(function (t) { att.push({ icon: I.clock, urgent: true, title: t.title, meta: 'Overdue · ' + O.carriedDays(t) + ' day' + (O.carriedDays(t) === 1 ? '' : 's'), act: 'homeToday', id: t.id, label: 'Do today' }); });
    if (overdue.length > 3) att.push({ icon: I.sync, urgent: true, title: (overdue.length - 3) + ' more overdue', meta: 'Spread them over your week', act: 'reschedule', label: 'Reschedule' });
    lateP.slice(0, 3).forEach(function (t) { att.push({ icon: I.people, urgent: true, title: t.person + ': ' + t.title, meta: 'Waiting · ' + lateLabel(t).text, act: 'nudge', name: t.person, label: 'Nudge' }); });
    review.forEach(function (r) { att.push({ icon: r.kind === 'mail' ? I.maillabel : r.kind === 'image' ? I.img : I.paste, title: r.title, meta: r.meta, act: 'openReview', id: r.id, label: 'Review' }); });
    var jt = O.hm(s.journalTime || '21:00'), jToday = (O.data.journal || {})[O.dayKey(O.today0())];
    if (s.journalOn !== false && now.getHours() * 60 + now.getMinutes() >= jt && !(jToday && jToday.text)) att.push({ icon: I.book, title: 'Write a few lines in your journal', meta: 'How did today go?', act: 'openJournal', label: 'Write' });
    if (now.getDay() === 0 && !((O.data.weekly || {})[O.dayKey(O.addDays(O.today0(), 0))] || {}).text) att.push({ icon: I.sync, title: 'Sunday weekly review', meta: 'Look back, then plan next week', act: 'go', view: 'weekly', label: 'Open' });
    if (habits().length && O.habitsLeft() && hr >= 18) att.push({ icon: I.flame, title: O.habitsLeft() + ' habit' + (O.habitsLeft() > 1 ? 's' : '') + ' left today', meta: hstat.best.n ? 'Keep your ' + hstat.best.n + '-day streak' : 'Tick them off', act: 'go', view: 'habits', label: 'Open' });
    var attH = att.length ? att.map(function (a, i) {
      return '<div class="arow' + (i === att.length - 1 ? ' last' : '') + '"><span class="aic' + (a.urgent ? ' urgent' : '') + '">' + a.icon + '</span><div class="grow"><b>' + esc(a.title) + '</b><small class="' + (a.urgent ? 'urgent' : '') + '">' + esc(a.meta) + '</small></div><button class="btn small line" data-act="' + a.act + '"' + (a.id ? ' data-id="' + esc(a.id) + '"' : '') + (a.name ? ' data-name="' + esc(a.name) + '"' : '') + (a.view ? ' data-view="' + a.view + '"' : '') + '>' + a.label + '</button></div>';
    }).join('') : '<div class="aempty">' + I.check + ' Nothing needs you right now.</div>';
    var attention = section('Needs your attention', att.length ? '<span class="hsub">' + att.length + '</span>' : '', attH, 'rise');
    // your day
    var pct = st.planned ? Math.min(1, st.done / Math.max(st.planned, st.done)) : 0, C = 2 * Math.PI * 40;
    var ring = '<div class="dring"><svg width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="40" fill="none" stroke="var(--line)" stroke-width="9"/><circle class="fg" cx="48" cy="48" r="40" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - pct)) + '" style="--len:' + C + '" transform="rotate(-90 48 48)"/></svg><div class="dnum"><b><span data-count="' + st.done + '">' + st.done + '</span>/' + Math.max(st.planned, st.done) + '</b><small>done</small></div></div>';
    var metric = function (k, v, sub) { return '<div class="dm"><small>' + k + '</small><b>' + v + '</b><em>' + sub + '</em></div>'; };
    var dayCard = section('Your day', '', '<div class="dayrow">' + ring + '<div class="dms">' + metric('Focus', O.fmtDur ? O.fmtDur(st.focus || 0) : '0 m', 'of ' + O.fmtDur(s.focusGoal || 180)) + metric('On time', st.onTime == null ? '—' : st.onTime + '%', st.timed ? st.onTimeN + ' of ' + st.timed + ' timed' : 'no timed tasks') +
      metric('Habits', hstat.total ? hstat.done + ' / ' + hstat.total : '—', hstat.best.n ? esc(hstat.best.name) + ' ' + hstat.best.n + ' days' : hstat.total ? 'tick them today' : '<a data-act="go" data-view="habits">add one</a>') + metric('Captured', '<span data-count="' + (st.captured || 0) + '">' + (st.captured || 0) + '</span>', st.voice ? st.voice + ' by voice' : 'new tasks') + '</div></div>', 'rise');
    // rest of today
    var rest = todayOpen.filter(function (t) { return !t.waiting && (!next || t.id !== next.id); }).slice(0, 6);
    var restH = rest.length ? rest.map(function (t) {
      return '<div class="trow" data-id="' + esc(t.id) + '"><span class="ttime">' + esc(O.hasTime(t) ? O.fmtTime(t.due).replace(' ', '\u00a0') : O.carriedDays(t) ? O.carriedDays(t) + 'd late' : 'Anytime') + '</span><button class="tchk" data-act="homeDone" data-id="' + esc(t.id) + '" aria-label="Mark ' + esc(t.title) + ' done"></button><span class="grow" data-act="openTask" data-id="' + esc(t.id) + '">' + esc(t.title) + '</span>' + (t.company ? '<span class="tarea">' + dot(O.color(t.company)) + esc(t.company) + '</span>' : '') + '</div>';
    }).join('') : '<div class="aempty">' + I.check + ' Nothing else today.</div>';
    var restCard = section('Rest of today', '<button class="hlink" data-act="go" data-view="today">' + todayOpen.length + ' open · timeline ›</button>', restH, 'rise');
    // lower: habits, week, coming up
    var hs = habits();
    var habitCard = hs.length ? section('Habits', '<span class="hsub">' + hstat.done + ' of ' + hstat.total + '</span>', hs.map(function (x) { var done = hdone(x); return '<div class="hbrow"><button class="hbchk' + (done ? ' on' : '') + '" data-act="habitTick" data-id="' + esc(x.id) + '" aria-label="' + esc(x.name) + '">' + (done ? I.check : '') + '</button><span class="grow' + (done ? ' muted' : '') + '">' + esc(x.emoji || '') + ' ' + esc(x.name) + '</span><small>' + (streak(x) ? '🔥 ' + streak(x) : '') + '</small></div>'; }).join(''), 'rise') : '';
    var days7 = []; for (var i = 6; i >= 0; i--) days7.push(O.addDays(O.today0(), -i));
    var counts7 = days7.map(function (d) { return O.all().filter(function (t) { return t.done && t.doneAt >= d && t.doneAt < O.addDays(d, 1); }).length; }), max7 = Math.max.apply(null, [1].concat(counts7)), sum7 = counts7.reduce(function (a, b) { return a + b; }, 0);
    var weekCard = section('Last 7 days', '<span class="hsub">' + sum7 + ' done</span>', '<div class="wk7">' + counts7.map(function (n, k) { return '<div><i style="height:' + Math.max(n ? 8 : 3, Math.round(n / max7 * 64)) + 'px" class="' + (k === 6 ? 'on' : '') + '"></i><small>' + O.WD[new Date(days7[k]).getDay()].charAt(0) + '</small></div>'; }).join('') + '</div>', 'rise');
    var upDays = [];
    for (var j = 1; j <= 7 && upDays.length < 3; j++) { var d0 = O.addDays(O.today0(), j), ts = O.open().filter(function (t) { return t.due >= d0 && t.due < O.addDays(d0, 1); }).sort(O.byDue); if (ts.length) upDays.push({ d: d0, ts: ts }); }
    var upCard = section('Coming up', '', upDays.length ? upDays.map(function (u) { return '<div class="upd"><small>' + (u.d === O.addDays(O.today0(), 1) ? 'Tomorrow' : O.WD[new Date(u.d).getDay()]) + '</small>' + u.ts.slice(0, 3).map(function (t) { return '<div class="upr" data-act="openTask" data-id="' + esc(t.id) + '">' + dot(O.color(t.company)) + '<span class="grow">' + esc(t.title) + '</span><em>' + (O.hasTime(t) ? esc(O.fmtTime(t.due)) : '') + '</em></div>'; }).join('') + (u.ts.length > 3 ? '<div class="upmore">+' + (u.ts.length - 3) + ' more</div>' : '') + '</div>'; }).join('') : '<div class="aempty">Nothing planned for the next days.</div>', 'rise');
    var waitN = ps.reduce(function (n, p) { return n + p.waiting.length; }, 0);
    var peopleCard = waitN ? '<div class="hcard rise hpeople"><span class="aic">' + I.people + '</span><div class="grow"><b>Waiting on ' + waitN + ' thing' + (waitN > 1 ? 's' : '') + '</b><small>' + ps.filter(function (p) { return p.waiting.length; }).slice(0, 4).map(function (p) { return esc(p.name) + (p.waiting.length > 1 ? ' (' + p.waiting.length + ')' : ''); }).join(', ') + '</small></div><button class="btn small line" data-act="go" data-view="people">Open People</button></div>' : '';
    if (narrow) h += hero + attention + dayCard + restCard + habitCard + upCard + peopleCard + '<div style="height:12px"></div>';
    else h += '<div class="homegrid"><div class="hcol">' + hero + attention + '</div><div class="hcol">' + dayCard + restCard + '</div></div><div class="homegrid3">' + (habitCard || '') + weekCard + upCard + '</div>' + peopleCard;
    return h;
  };

  // ================= screenshots & photos → tasks =================
  var TASK_IMG_PROMPT = function () {
    var open = O.open().sort(O.byDue).slice(0, 60);
    var base = P.geminiPrompt('(See the attached screenshot(s).)', 'share', new Date(), O.aiSettings ? O.aiSettings() : {}, open);
    return base + '\n\nThe input is one or more SCREENSHOTS or PHOTOS (often WhatsApp chats, emails, whiteboards or handwritten lists), mostly English or Nepali written in English letters. Read all the text in them. Make one task per real action item for the user (ignore greetings, chit-chat and things already done). Put who asked and the key details in notes. If a message is from a client or restaurant, add it to tags. Use the message timestamps only to understand "today/tomorrow". Also give "transcript": a short plain-text copy of the important messages you read.';
  };
  O.imagesToTasks = function (images, opts) {
    opts = opts || {};
    images = (images || []).filter(function (x) { return x && x.b64; }).slice(0, 5);
    if (!images.length) return;
    var s = O.S();
    if (!s.apiKey && !s.groqKey && !s.mistralKey) { O.toast('Reading screenshots needs a Gemini, Groq or Mistral key', { ms: 4500 }); return; }
    if (!O.online()) { O.toast('Connect to the internet to read screenshots'); return; }
    var thumbs = '<div class="thumbs">' + images.map(function (im) { return '<img src="data:' + (im.mime || 'image/jpeg') + ';base64,' + im.b64 + '" alt="Screenshot">'; }).join('') + '</div>';
    var settings = O.aiSettings ? O.aiSettings() : {};
    var promise = O.groqModels().then(function () { return O.askVision(TASK_IMG_PROMPT() + (opts.hint ? '\nThe user added: ' + opts.hint : ''), images); }).then(function (r) {
      if (!r.ok) return { ok: false, kind: r.kind, tasks: [] };
      try { var res = P.parseGemini(r.body, new Date(), settings); res.ok = true; res.via = r.via; return res; }
      catch (e) { return { ok: false, kind: 'bad', tasks: [] }; }
    });
    var note = images.length + ' screenshot' + (images.length > 1 ? 's' : '');
    O.reviewTasks(note, {
      title: 'From your screenshot' + (images.length > 1 ? 's' : ''), source: 'share', headHtml: thumbs + '<div class="label" style="margin:10px 0 2px">Read by AI · untick anything you don\'t want</div>',
      preset: promise.then(function (res) {
        if (!res.ok) { O.toast(res.kind ? O.friendlyError(res.kind) + '. Try again in a moment.' : 'Couldn\'t read the screenshot', { ms: 4500 }); return { ok: true, tasks: [], via: '' }; }
        return res;
      }),
      extra: function (t) { return { notes: t.notes || '' }; }
    });
  };
  // Pick screenshots (Android gallery / Windows file dialog / browser file input)
  O.pickImages = function () {
    if (has('pickImages')) { try { A().pickImages(); return; } catch (e) { } }
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    inp.onchange = function () { readFiles(Array.prototype.slice.call(inp.files)); };
    inp.click();
  };
  function readFiles(files) {
    files = files.filter(function (f) { return /^image\//.test(f.type); }).slice(0, 5);
    if (!files.length) return;
    Promise.all(files.map(function (f) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { shrink(r.result).then(res); }; r.onerror = function () { res(null); }; r.readAsDataURL(f); }); })).then(function (l) { O.imagesToTasks(l.filter(Boolean)); });
  }
  O.readImageFiles = readFiles;
  // Downscale to at most 1280 px so it's light on data and quota, but text stays readable.
  function shrink(dataUrl) {
    return new Promise(function (res) {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, 1280 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        var out = c.toDataURL('image/jpeg', 0.82);
        res({ mime: 'image/jpeg', b64: out.split(',')[1] });
      };
      img.onerror = function () { var m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl); res(m ? { mime: m[1], b64: m[2] } : null); };
      img.src = dataUrl;
    });
  }
  O.shrinkImage = shrink;
  App.onImages = function (list) {
    // from Android share sheet / picker, or Windows clipboard: [{mime,b64}] already shrunk natively
    try { if (typeof list === 'string') list = JSON.parse(list); } catch (e) { list = []; }
    if (list && list.length) setTimeout(function () { O.imagesToTasks(list); }, 50);
  };
  // paste or drop images into the app (Windows / tablet keyboard)
  document.addEventListener('paste', function (e) {
    var items = (e.clipboardData && e.clipboardData.items) || [], files = [];
    for (var i = 0; i < items.length; i++) if (items[i].kind === 'file' && /^image\//.test(items[i].type)) files.push(items[i].getAsFile());
    if (files.length) { e.preventDefault(); readFiles(files); }
  });
  document.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.some.call(e.dataTransfer.types || [], function (t) { return t === 'Files'; })) { e.preventDefault(); document.body.classList.add('dropping'); } });
  document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
  document.addEventListener('drop', function (e) { document.body.classList.remove('dropping'); var f = e.dataTransfer && e.dataTransfer.files; if (f && f.length) { e.preventDefault(); readFiles(Array.prototype.slice.call(f)); } });

  // ================= meeting mode =================
  function startMeeting() {
    var s = O.S();
    if (!s.groqKey) { O.toast('Meeting mode needs a free Groq key (it listens live)', { ms: 4500 }); return; }
    if (!O.online()) { O.toast('Meeting mode needs the internet'); return; }
    var st = { title: '', area: null };
    var sc = O.sheet('<div id="mts"></div>');
    function draw() {
      $('#mts', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Meeting mode</b><span style="width:50px"></span></div>' +
        '<p style="font-size:13px;color:var(--muted);margin:0 0 12px">Put the phone on the table. Orbit listens, writes a summary and pulls out the action items. Up to 90 minutes.</p>' +
        '<div class="field"><label for="mt-t">What is the meeting?</label><input class="inp" id="mt-t" placeholder="Weekly sync with Nischal and Prakriti" value="' + esc(st.title) + '"></div>' +
        '<div class="field"><div class="flabel">Area</div><div class="chips">' + O.S().areas.map(function (a) { return '<button class="chip' + (st.area === a.name ? ' on' : '') + '" data-ma="' + esc(a.name) + '">' + esc(a.name) + '</button>'; }).join('') + '</div></div>' +
        '<button class="btn accent big" data-go style="width:100%;margin-top:14px">' + I.mic.replace(/20/g, '18') + ' Start listening</button>';
    }
    draw();
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.title = $('#mt-t', sc).value.trim();
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-ma')) { var n = b.getAttribute('data-ma'); st.area = st.area === n ? null : n; draw(); return; }
      if (b.hasAttribute('data-go')) { O.closeSheet(); record(st.title || 'Meeting', st.area); }
    });
  }
  function record(title, area) {
    var M = O.mtg = { title: title, area: area, start: 0, text: '', levels: [], stopping: false };
    var el = document.createElement('div');
    el.className = 'meetscreen';
    el.innerHTML = '<div class="fhead"><span class="mrec"><i></i><span id="mt-time">Starting…</span></span><span class="grow"></span><button class="iconbtn" data-m="cancel" aria-label="Cancel meeting">' + I.close + '</button></div>' +
      '<div class="mbody"><div class="mlabel">MEETING MODE</div><h1 class="mtitle">' + esc(title) + '</h1><div class="mwave" id="mt-wave">' + new Array(30).join('<i></i>') + '</div>' +
      '<div class="mlive"><div class="mlabel2">LIVE TRANSCRIPT</div><div id="mt-text" class="mtext"><span class="soft">Listening… the transcript appears every few seconds.</span></div></div></div>' +
      '<div class="mfoot"><button class="btn mend" data-m="end">' + I.stop + ' End &amp; summarise</button></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      var a = b.getAttribute('data-m');
      if (a === 'cancel') { if (M.start && Date.now() - M.start > 60000 && !b._sure) { b._sure = true; O.toast('Tap × again to throw away this meeting'); setTimeout(function () { b._sure = false; }, 3000); return; } try { A().voiceCancel(); } catch (x) { } close(); }
      if (a === 'end' && !M.stopping) { M.stopping = true; b.innerHTML = '<span class="spin"></span> Finishing…'; try { A().voiceStop(); } catch (x) { } }
    });
    var tick = null;
    function close() { clearInterval(tick); el.remove(); O.mtg = null; }
    M.onStarted = function () {
      M.start = Date.now();
      tick = setInterval(function () { var s = Math.floor((Date.now() - M.start) / 1000), t = $('#mt-time'); if (t) t.textContent = (M.stopping ? 'Finishing' : 'REC') + ' ' + Math.floor(s / 60) + ':' + pad(s % 60); }, 500);
    };
    M.onLevel = function (l) {
      M.levels.push(l); if (M.levels.length > 29) M.levels.shift();
      $$('#mt-wave i').forEach(function (b, i) { var v = M.levels[i] || 0; b.style.height = Math.max(4, Math.min(56, 4 + v * 120)) + 'px'; });
    };
    M.onPartial = function (text) { M.text = text; var t = $('#mt-text'); if (t) { t.textContent = text.length > 900 ? '…' + text.slice(-900) : text; t.scrollTop = t.scrollHeight; } };
    M.onDone = function (ok, text, error) {
      var seconds = M.start ? Math.round((Date.now() - M.start) / 1000) : 0;
      close();
      text = String(text || M.text || '').trim();
      if (!text) { O.toast(error && error !== 'nokey' ? error : 'Didn\'t catch anything in the meeting', { ms: 4000 }); return; }
      summarise(title, area, text, seconds);
    };
    try { if (typeof A().voiceStartLong === 'function') A().voiceStartLong(O.S().groqKey, O.speechHint(), O.speechLang(), 5400); else A().voiceStart(O.S().groqKey, O.speechHint(), O.speechLang(), 5400); }
    catch (e) { close(); O.toast('Couldn\'t start the microphone'); }
  }
  function summarise(title, area, transcript, seconds) {
    var n = O.addNote({ raw: transcript, body: transcript, title: title, area: area, source: 'meeting', seconds: seconds });
    O.updateNote(n.id, { areaSet: !!area, kind: 'meeting' });
    O.toast('Meeting saved · writing the summary…');
    var settings = O.aiSettings ? O.aiSettings() : {};
    var prompt = ['You summarise a work meeting for a project manager in Kathmandu (OrderQ, ScreenQ, eSrijana). The transcript may mix English and Nepali.',
      settings.context ? 'About their work: ' + String(settings.context).slice(0, 30000) : '',
      'Give "title" (short, specific), "summary" as lines: first 2-3 plain sentences, then lines starting with "- " for **Decided:** items, **Risk:** items and other key points (bold the label), and "actions": one per action item.',
      'Each action: {"title":"short imperative","person":"who will do it or null if the user","waiting_on":true if someone else does it,"due":"YYYY-MM-DD" or null,"area":"one of: ' + O.S().areas.map(function (a) { return a.name; }).join(', ') + '" or null,"tags":[client names],"notes":"1 sentence of context"}.',
      'Today is ' + O.dayKey(O.today0()) + '. JSON only: {"title":"","summary":"","actions":[]}', 'TRANSCRIPT:', transcript.slice(0, 60000)].filter(Boolean).join('\n');
    O.ask(prompt, { timeout: 45000 }).then(function (r) {
      if (!r.ok) { O.toast('Saved the transcript. Summary failed: ' + O.friendlyError(r.kind).toLowerCase(), { ms: 5000, action: 'Open', onAction: function () { O.openNote(n.id); } }); return; }
      try {
        var o = JSON.parse(P.aiText(r.body));
        O.updateNote(n.id, { title: o.title || title, body: String(o.summary || '').trim() || transcript, tidied: true });
        var acts = (o.actions || []).map(function (a) {
          var due = a.due && /^\d{4}-\d{2}-\d{2}/.test(a.due) ? O.atMinutes(new Date(a.due.slice(0, 10) + 'T12:00:00').getTime(), O.hm(O.S().defaultTime || '09:00')) : null;
          var company = O.S().areas.some(function (x) { return x.name === a.area; }) ? a.area : area;
          return { title: String(a.title || '').trim(), person: a.person || null, waiting: !!a.waiting_on && !!a.person, due: due, hasTime: false, company: company, department: null, notes: a.notes || '', tags: (a.tags || []).map(function (x) { return P.clientName(x); }), confident: true };
        }).filter(function (a) { return a.title; });
        O.render();
        if (!acts.length) { O.toast('Meeting summary ready', { action: 'Open', onAction: function () { O.openNote(n.id); } }); return; }
        O.reviewTasks(transcript, {
          title: 'Action items · ' + acts.length, source: 'meeting', noteId: n.id, preset: { ok: true, tasks: acts, via: r.via },
          headHtml: '<div class="jpaper" style="padding:12px 16px;margin-bottom:6px"><div class="jdate">' + esc(o.title || title) + ' · ' + Math.round(seconds / 60) + ' min</div><div style="font-family:var(--hand);font-size:15.5px;line-height:1.5;color:var(--nink)">' + esc(trim(String(o.summary || '').split('\n')[0], 260)) + '</div></div>',
          onAdded: function (ids) { var cur = O.note(n.id); if (cur) O.updateNote(n.id, { tasks: (cur.tasks || []).concat(ids) }); }
        });
      } catch (e) { O.toast('Saved the transcript, but couldn\'t read the summary', { action: 'Open', onAction: function () { O.openNote(n.id); } }); }
    });
  }
  O.startMeeting = startMeeting;

  // ================= actions =================
  var prev = O.extraAct;
  O.extraAct = function (act, el, e) {
    var id = el.getAttribute('data-id');
    switch (act) {
      case 'peopleTab': O.ui.peopleTab = el.getAttribute('data-k'); O.render(); return true;
      case 'nudge': nudge(el.getAttribute('data-name')); return true;
      case 'openTask': O.openTaskById(id); return true;
      case 'client': O.ui.view = 'client'; O.ui.client = el.getAttribute('data-name'); O.ui.area = null; O.ui.sub = null; if (O.closeDrawer) O.closeDrawer(); O.render(); return true;
      case 'habitTab': O.ui.habitTab = el.getAttribute('data-k'); O.render(); return true;
      case 'habitNew': habitSheet(null); return true;
      case 'habitEdit': habitSheet(id); return true;
      case 'habitTick': bump(id); O.render(); return true;
      case 'habitPlus': bump(id, 1); O.render(); return true;
      case 'habitQuick': O.data.habits.push({ id: 'h' + Date.now().toString(36), name: el.getAttribute('data-n'), emoji: el.getAttribute('data-e'), target: +el.getAttribute('data-t') || 1, unit: +el.getAttribute('data-t') > 1 ? 'glasses' : '', created: Date.now(), updated: Date.now(), log: {} }); O.save(); O.render(); return true;
      case 'jmood': saveJournal({ mood: +el.getAttribute('data-i'), text: ($('#jtext') || {}).value || (O.data.journal[todayKey()] || {}).text || '' }); O.render(); return true;
      case 'jsave': saveJournal({ text: $('#jtext').value }); O.toast('Journal saved', { tick: true }); return true;
      case 'jvoice': O.ui.journalVoice = true; O.startVoice('journal'); return true;
      case 'tplNew': tplSheet(null); return true;
      case 'tplEdit': tplSheet(id); return true;
      case 'tplStarter': { var st = STARTERS[+el.getAttribute('data-i')]; O.data.checklists.push({ id: 'c' + Date.now().toString(36), name: st.name, emoji: st.emoji, area: st.area, department: st.department, steps: st.steps.map(function (s) { return { title: s[0], offset: s[1] }; }), created: Date.now(), updated: Date.now() }); O.save(); O.render(); O.toast('Checklist added · tap Use when you need it'); return true; }
      case 'tplUse': useTemplate(id); return true;
      case 'reschedule': rescheduleSheet(); return true;
      case 'planDay': planDay(); return true;
      case 'weeklyWrite': writeWeekly(); return true;
      case 'weeklySaveQ': { var ws = O.dayKey(weekStart(Date.now())); O.data.weekly = O.data.weekly || {}; O.data.weekly[ws] = Object.assign(O.data.weekly[ws] || {}, { answers: $('#wkq').value, updated: Date.now() }); O.save(); O.toast('Saved', { tick: true }); return true; }
      case 'homeDone': { var snap = O.snapshot([id], 'done'); O.complete(id); O.haptic('success'); var row = el.closest('.trow'); if (row) { row.classList.add('leaving'); setTimeout(O.render, 260); } else O.render(); O.toast('Done', { undo: snap, tick: true }); return true; }
      case 'homeToday': { var t = O.get(id); var snap2 = O.snapshot([id], 'move'); O.update(id, { due: O.atMinutes(O.today0(), t && O.hasTime(t) ? new Date(t.due).getHours() * 60 + new Date(t.due).getMinutes() : O.hm(O.S().defaultTime || '09:00')) }); O.render(); O.toast('Moved to today', { undo: snap2 }); return true; }
      case 'homeSnooze': { var snap3 = O.snapshot([id], 'snooze'); O.snooze(id, 'hour'); O.render(); O.toast('Snoozed to ' + O.fmtWhen(O.get(id)), { undo: snap3 }); return true; }
      case 'focusTask': O.focusSheet(id); return true;
      case 'snoozeExport': O.S().lastExport = Date.now() - 150 * DAY; O.save(); O.render(); return true;
      case 'meeting': startMeeting(); return true;
      case 'openJournal': O.ui.habitTab = 'journal'; O.go('habits'); return true;
      case 'pickImages': O.pickImages(); return true;
      case 'addClient': { var nm = prompt('Client name'); if (nm && nm.trim()) { O.ensureClients([nm.trim()]); O.save(); O.render(); } return true; }
      case 'renameClient': { var cl = O.S().clients[+el.getAttribute('data-i')], nn = prompt('Rename client', cl.name); if (nn && nn.trim() && nn.trim() !== cl.name) { var old = cl.name; cl.name = nn.trim(); O.all().forEach(function (t) { if (t.tags && t.tags.indexOf(old) >= 0) { t.tags = t.tags.map(function (g) { return g === old ? cl.name : g; }); t.updated = Date.now(); } }); P.setClients(O.S().clients); O.save(); O.render(); } return true; }
      case 'delClient': O.S().clients.splice(+el.getAttribute('data-i'), 1); P.setClients(O.S().clients); O.save(); O.render(); return true;
    }
    return prev ? prev(act, el, e) : false;
  };
  // journal by voice
  var prevAppend = O.voiceAppend;
  O.voiceJournal = function (text) { O.journalAppend(text); };
})();

/* ================= quick capture popup (Android share/tile/widget, Windows Ctrl+Shift+Space) ================= */
(function () {
  'use strict';
  var O = window.O, I = O.I, esc = O.esc, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  if (location.hash !== '#quick') return;
  document.documentElement.classList.add('quick');
  try { if (window.Android && Android.platform && Android.platform() === 'windows') document.documentElement.classList.add('win'); } catch (e) { }
  var inflight = 0, acted = false, idleSince = 0, card = null, closing = false;
  var ask = O.ask;
  O.ask = function () { inflight++; return ask.apply(O, arguments).then(function (r) { inflight--; return r; }, function (e) { inflight--; throw e; }); };
  var askV = O.askVision;
  O.askVision = function () { inflight++; return askV.apply(O, arguments).then(function (r) { inflight--; return r; }); };
  var add = O.addTasks;
  O.addTasks = function () { acted = true; return add.apply(O, arguments); };
  var addN = O.addNote;
  O.addNote = function () { acted = true; return addN.apply(O, arguments); };
  function finish() {
    if (closing) return; closing = true;
    if (O.flush) try { O.flush(); } catch (e) { }
    document.documentElement.classList.add('quickbye');
    setTimeout(function () { try { A().finishQuick(); } catch (e) { } closing = false; document.documentElement.classList.remove('quickbye'); reset(); }, 220);
  }
  O.finishQuick = finish;
  function busyUi() { return !!($('.scrim') || $('.voice') || $('.meetscreen') || $('.inkpad') || $('.heardcard') || O.mtg); }
  function reset() { acted = false; if (card) { card.remove(); card = null; } showCard(); }
  function showCard(state) {
    if (card) card.remove();
    card = document.createElement('div');
    card.className = 'quickwrap';
    card.innerHTML = '<div class="quickcard" role="dialog" aria-label="Add to Orbit"><div class="qhead">' + O.logo(22) + '<b>Add to Orbit</b><span class="grow"></span><button class="iconbtn" data-q="close" aria-label="Close">' + I.close + '</button></div>' +
      (state && state.loading ? '<div class="banner violet shim" style="margin:6px 0 0">' + I.img + '<span class="grow">Reading ' + state.loading + ' screenshot' + (state.loading > 1 ? 's' : '') + '…</span></div>' :
      '<div class="qbar"><textarea id="qtext" rows="1" placeholder="Type or paste a task"></textarea><button class="qbtn" data-q="ink" aria-label="Write with your stylus">' + (I.ink || I.pen) + '</button><button class="qbtn" data-q="shot" aria-label="Screenshot to tasks">' + I.cam + '</button><button class="mic qmic" data-q="mic" aria-label="Speak"><i class="ripple"></i><i class="ripple r2"></i>' + I.mic + '</button></div>' +
      '<div class="qhint">Enter to add · several lines become several tasks · ' + (A() && A().platform && A().platform() === 'windows' ? 'Ctrl+Shift+V reads a copied screenshot' : 'Share a screenshot here to read it') + '</div>') + '</div>';
    document.body.appendChild(card);
    var ta = $('#qtext', card);
    if (ta) {
      setTimeout(function () { ta.focus(); }, 80);
      ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; });
      ta.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
        if (e.key === 'Escape') finish();
      });
    }
    card.addEventListener('click', function (e) {
      if (e.target === card) return finish();
      var b = e.target.closest('[data-q]'); if (!b) return;
      var q = b.getAttribute('data-q');
      if (q === 'close') finish();
      if (q === 'mic') { hide(); O.startVoice('task'); }
      if (q === 'shot') { O.pickImages(); }
      if (q === 'ink') { hide(); O.inkPad({ mode: 'tasks' }); }
    });
  }
  function hide() { if (card) { card.remove(); card = null; } }
  function submit() {
    var ta = $('#qtext'); if (!ta) return;
    var t = ta.value.trim(); if (!t) return;
    hide();
    var lines = t.split(/\n+/).filter(function (x) { return x.trim(); });
    O.submitText(t, lines.length > 2 || t.length > 220 ? 'share' : 'type');
  }
  App.onImagesLoading = function (n) { showCard({ loading: n }); };
  App.onPttCancel = function () { if (O.cancelVoice) O.cancelVoice(); O.ui.ptt = false; if (!acted) finish(); };
  App.onImagesCancelled = function () { if (!acted) showCard(); };
  var prevImages = App.onImages;
  App.onImages = function (list) { hide(); prevImages(list); };
  var prevIntent = App.onIntent;
  App.onIntent = function (p) {
    if (!p) return;
    if (p.images) { hide(); App.onImages(p.images); return; }
    if (p.imagesLoading) { showCard({ loading: p.imagesLoading }); return; }
    if (p.shot) { O.pickImages(); return; }
    if (p.type) { showCard(); return; }
    if (p.ptt) {   // Windows: holding Right Ctrl. If it was already let go, do nothing.
      if (window.__pttUp) { window.__pttUp = false; return; }
      hide(); O.ui.ptt = true; O.startVoice('task'); O.toast('Speak now · let go of Right Ctrl when you\'re done', { ms: 2500 }); return;
    }
    if (p.write) {   // "Orbit Write" tile / shortcut: just the pen pad; close when done (works over the lock screen)
      hide(); O.ui.writeOnly = true; O.ui.locked = p.write === 'locked';
      if (O.inkPad) O.inkPad({ mode: 'note' });
      return;
    }
    if (p.voice || p.dump || p.shared) hide();
    prevIntent(p);
  };
  App.back = function () { if ($('.scrim')) { O.closeSheet(); return true; } finish(); return true; };
  // close by itself once the work is done (task saved and AI finished), or when the user backed out of everything
  setInterval(function () {
    if (closing) return;
    if (busyUi() || inflight > 0) { idleSince = 0; if (card && ($('.scrim') || $('.voice'))) hide(); return; }
    if (!idleSince) idleSince = Date.now();
    if (O.ui.writeOnly && Date.now() - idleSince > 1200) { O.ui.writeOnly = false; finish(); return; }
    if (acted && Date.now() - idleSince > 900) { finish(); return; }
    if (!acted && !card && Date.now() - idleSince > 300) showCard();
  }, 250);
  setTimeout(function () { if (!busyUi()) showCard(); }, 60);
})();
