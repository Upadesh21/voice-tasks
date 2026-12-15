/* Voice Tasks — interface */
(function () {
  'use strict';
  var P = window.Parser;

  // ---------- icons ----------
  var IC = {
    today: 'M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z',
    clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
    inbox: 'M19 3H4.99c-1.11 0-1.98.89-1.98 2L3 19c0 1.1.88 2 1.99 2H19c1.1 0 2-.9 2-2V5c0-1.11-.9-2-2-2zm0 12h-4c0 1.66-1.35 3-3 3s-3-1.34-3-3H4.99V5H19v10z',
    flag: 'M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z',
    person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
    check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    star: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    starO: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
    repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
    bell: 'M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
    steps: 'M22 7h-9v2h9V7zm0 8h-9v2h9v-2zM5.54 11 2 7.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 11zm0 8L2 15.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 19z',
    folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
    trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    later: 'M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z',
    chat: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z',
    plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    x: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    gear: 'M12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7zm7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.06-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.63.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.06.74 1.69.99l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.63-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.66z',
    sparkle: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
    building: 'M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10z',
    calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM9 14H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2zm-8 4H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2z',
    chart: 'M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z',
    left: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
    right: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    note: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z'
  };
  function svg(n) { return '<svg viewBox="0 0 24 24"><path d="' + IC[n] + '"/></svg>'; }

  var SMART = [
    { id: 'today', name: 'Today', icon: 'today', color: 'var(--blue)' },
    { id: 'upcoming', name: 'Upcoming', icon: 'clock', color: 'var(--red)' },
    { id: 'all', name: 'All', icon: 'inbox', color: 'var(--gray)' },
    { id: 'urgent', name: 'Urgent', icon: 'flag', color: 'var(--orange)' },
    { id: 'waiting', name: 'Waiting on', icon: 'person', color: 'var(--indigo)' },
    { id: 'done', name: 'Done', icon: 'check', color: 'var(--green)' },
    { id: 'calendar', name: 'Calendar', icon: 'calendar', color: 'var(--pink)' },
    { id: 'progress', name: 'Progress', icon: 'chart', color: 'var(--mint)' }
  ];
  var DEPT_COLORS = { 'Mobile App': 'var(--blue)', 'Web': 'var(--teal)', 'Design/UI-UX': 'var(--purple)', 'Marketing': 'var(--orange)', 'Support': 'var(--red)', 'Onboarding': 'var(--green)', 'Business & Admin': 'var(--indigo)', 'Misc': 'var(--gray)' };
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var REPEATS = [['none', 'Never'], ['daily', 'Every day'], ['workdays', 'Workdays'], ['weekly', 'Every week'], ['biweekly', 'Every 2 weeks'], ['monthly', 'Every month'], ['yearly', 'Every year']];

  // ---------- state ----------
  var state = { tasks: [], settings: defaults(), list: 'today', dept: 'all', q: '', selected: null, week: null, calDay: null };
  var sheetCtx = null, reqSeq = 0, pending = {}, toastTimer = null, saveTimer = null, ignoreClick = 0;
  var voice = { active: false, mode: null, start: 0, timer: null, lastPrompt: null };

  function defaults() {
    return {
      ai: false, apiKey: '', model: 'gemini-flash-latest', voiceEngine: 'auto', voiceLang: '', defaultTime: '09:00',
      defaultWorkCompany: 'OrderQ', autoSave: true, appearance: 'auto', weekend: [6], people: [],
      fixes: clone(P.DEFAULT_FIXES), keywords: clone(P.DEFAULT_KEYWORDS), onboarded: false,
      briefing: true, briefingTime: '08:00', autoBackup: true
    };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function $(id) { return document.getElementById(id); }
  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function newId() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function sod(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function dayDiff(a, b) { return Math.round((sod(a) - sod(b)) / 86400000); }
  function call(name) {
    var args = Array.prototype.slice.call(arguments, 1);
    try { if (window.Android && typeof Android[name] === 'function') return Android[name].apply(Android, args); }
    catch (e) { console.log('bridge', name, e); }
    return undefined;
  }
  function S() { return state.settings; }
  function aiReady() { return S().ai && S().apiKey; }
  function isWide() { return window.innerWidth >= 1100; }
  function coColor(c) { return c ? 'var(--c-' + c + ')' : 'var(--gray)'; }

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
      if (!Array.isArray(s.fixes)) s.fixes = clone(P.DEFAULT_FIXES);
      if (!Array.isArray(s.people)) s.people = [];
      if (!Array.isArray(s.weekend)) s.weekend = [6];
      state.settings = s;
    } catch (e) { toast('Couldn’t read saved data'); }
  }
  function reloadTasks() {
    var raw = call('load') || '';
    try { var d = JSON.parse(raw); if (Array.isArray(d.tasks)) state.tasks = d.tasks; } catch (e) {}
  }
  function persist() {
    clearTimeout(saveTimer); saveTimer = null;
    call('save', JSON.stringify({ version: 2, tasks: state.tasks, settings: state.settings }));
  }
  function persistSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 400); }
  function findTask(id) { for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i]; return null; }

  // ---------- formatting ----------
  function fmtTime(d) { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function dayName(d, now, long) {
    var diff = dayDiff(d, now);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    if (diff > 1 && diff < 7) return d.toLocaleDateString([], { weekday: 'long' });
    var o = long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' };
    if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString([], o);
  }
  function fmtDue(due, hasTime) {
    if (!due) return '';
    var d = new Date(due);
    return dayName(d, new Date()) + (hasTime ? ', ' + fmtTime(d) : '');
  }
  function bucket(t, now) {
    if (!t.due) return 'nodate';
    var diff = dayDiff(new Date(t.due), now);
    if (diff < 0) return 'overdue';
    if (diff === 0) return (t.hasTime && t.due < now.getTime()) ? 'overdue' : 'today';
    if (diff === 1) return 'tomorrow';
    if (diff < 7) return 'week';
    return 'later';
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  // ---------- lists ----------
  function listInfo(id) {
    for (var i = 0; i < SMART.length; i++) if (SMART[i].id === id) return SMART[i];
    if (id.indexOf('co:') === 0) return { id: id, name: id.slice(3) === 'none' ? 'Unsorted' : id.slice(3), color: coColor(id.slice(3)) };
    if (id.indexOf('dept:') === 0) return { id: id, name: id.slice(5), color: DEPT_COLORS[id.slice(5)] };
    return SMART[0];
  }
  function matchQ(t) {
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    return (t.title + ' ' + (t.notes || '') + ' ' + (t.company || '') + ' ' + (t.department || '') + ' ' + (t.person || '') + ' ' +
      (t.subtasks || []).map(function (s) { return s.text; }).join(' ')).toLowerCase().indexOf(q) >= 0;
  }
  function inList(t, id, now) {
    if (id === 'done') return !!t.done;
    if (t.done) return false;
    if (id === 'today') { var b = bucket(t, now); return b === 'overdue' || b === 'today' || b === 'nodate' || t.focus; }
    if (id === 'upcoming') return !!t.due && dayDiff(new Date(t.due), now) > 0;
    if (id === 'all') return true;
    if (id === 'urgent') return !!t.priority;
    if (id === 'waiting') return !!t.person;
    if (id.indexOf('co:') === 0) { var c = id.slice(3); return c === 'none' ? !t.company : t.company === c; }
    if (id.indexOf('dept:') === 0) return t.department === id.slice(5);
    return true;
  }
  function count(id) {
    var now = new Date();
    if (id === 'progress') return '';
    if (id === 'calendar') {
      var ws = weekStart(now), we = new Date(ws); we.setDate(we.getDate() + 7);
      return state.tasks.filter(function (t) { return !t.done && t.due && t.due >= ws.getTime() && t.due < we.getTime(); }).length;
    }
    return state.tasks.filter(function (t) {
      if (!inList(t, id, now)) return false;
      if (id === 'today') { var b = bucket(t, now); return b === 'overdue' || b === 'today'; }
      return true;
    }).length;
  }
  function byDue(a, b) {
    return (b.priority || 0) - (a.priority || 0) || (a.due || Infinity) - (b.due || Infinity) || (a.createdAt || 0) - (b.createdAt || 0);
  }
  function sections(id) {
    var now = new Date(), items = state.tasks.filter(function (t) { return inList(t, id, now) && matchQ(t); });
    var deptOK = function (t) { return state.dept === 'all' || t.department === state.dept; };
    if (id.indexOf('co:') === 0 || id === 'all') items = items.filter(deptOK);
    var out = [];
    function add(key, title, list, cls) { if (list.length) out.push({ key: key, title: title, items: list, cls: cls || '' }); }

    if (id === 'done') {
      var groups = {}, order = [];
      items.sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); }).slice(0, 400).forEach(function (t) {
        var k = t.doneAt ? dayName(new Date(t.doneAt), now, true) : 'Earlier';
        if (!groups[k]) { groups[k] = []; order.push(k); }
        groups[k].push(t);
      });
      order.forEach(function (k) { add(k, k, groups[k]); });
      return out;
    }
    if (id === 'waiting') {
      var people = {}, names = [];
      items.forEach(function (t) { var n = t.person; if (!people[n]) { people[n] = []; names.push(n); } people[n].push(t); });
      names.sort().forEach(function (n) { add(n, n, people[n].sort(byDue)); });
      return out;
    }
    if (id === 'upcoming') {
      var g2 = {}, o2 = [];
      items.sort(function (a, b) { return a.due - b.due; }).forEach(function (t) {
        var d = new Date(t.due), diff = dayDiff(d, now);
        var k = diff < 8 ? dayName(d, now, true) : d.toLocaleDateString([], { month: 'long', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
        if (!g2[k]) { g2[k] = []; o2.push(k); }
        g2[k].push(t);
      });
      o2.forEach(function (k) { add(k, k, g2[k]); });
      return out;
    }
    var b = { overdue: [], today: [], tomorrow: [], week: [], later: [], nodate: [] }, focus = [];
    items.forEach(function (t) {
      if (id === 'today' && t.focus) { focus.push(t); return; }
      b[bucket(t, now)].push(t);
    });
    Object.keys(b).forEach(function (k) { b[k].sort(byDue); });
    if (id === 'today') {
      add('focus', 'Top 3', focus.sort(byDue), 'focus');
      add('overdue', 'Overdue', b.overdue, 'red');
      add('today', 'Today', b.today);
      add('nodate', 'Anytime', b.nodate);
      return out;
    }
    add('overdue', 'Overdue', b.overdue, 'red');
    add('today', 'Today', b.today);
    add('tomorrow', 'Tomorrow', b.tomorrow);
    add('week', 'Next 7 days', b.week);
    add('later', 'Later', b.later);
    add('nodate', 'No date', b.nodate);
    return out;
  }

  // ---------- render: sidebar ----------
  function renderSidebar() {
    var html = '<div class="sb-head"><h2>Voice Tasks</h2><button class="nav-icon" data-nav="settings" aria-label="Settings">' + svg('gear') + '</button></div><div class="tiles">';
    SMART.forEach(function (l) {
      var n = count(l.id);
      html += '<button class="tile ' + (state.list === l.id ? 'on' : '') + '" style="--tile-c:' + l.color + '" data-list="' + l.id + '">' +
        '<div class="t-top"><span class="t-ico" style="background:' + l.color + '">' + svg(l.icon) + '</span><span class="t-n">' + (l.id === 'done' || l.id === 'progress' ? '' : n) + '</span></div>' +
        '<span class="t-l">' + l.name + '</span></button>';
    });
    html += '</div><div class="sb-sec">Companies</div><div class="group-list">';
    P.COMPANIES.forEach(function (c) {
      html += '<button class="gl-row ' + (state.list === 'co:' + c ? 'on' : '') + '" data-list="co:' + c + '"><span class="ico" style="background:' + coColor(c) + '">' + (c === 'Personal' ? svg('person') : svg('building')) + '</span><span class="nm">' + c + '</span><span class="ct">' + count('co:' + c) + '</span></button>';
    });
    var unsorted = count('co:none');
    if (unsorted) html += '<button class="gl-row ' + (state.list === 'co:none' ? 'on' : '') + '" data-list="co:none"><span class="ico" style="background:var(--gray)">?</span><span class="nm">Unsorted</span><span class="ct">' + unsorted + '</span></button>';
    html += '</div><div class="sb-sec">Departments</div><div class="group-list">';
    P.DEPTS.forEach(function (d) {
      html += '<button class="gl-row ' + (state.list === 'dept:' + d ? 'on' : '') + '" data-list="dept:' + h(d) + '"><span class="ico" style="background:' + DEPT_COLORS[d] + '">' + svg('folder') + '</span><span class="nm">' + h(d) + '</span><span class="ct">' + count('dept:' + d) + '</span></button>';
    });
    html += '</div>';
    $('sidebar').innerHTML = html;
  }

  // ---------- render: main ----------
  function rowHtml(t, now, mini) {
    var sub = [];
    if (t.due) {
      var b = bucket(t, now), cls = t.done ? '' : (b === 'overdue' ? 'late' : (b === 'today' ? 'today' : ''));
      sub.push('<span class="it ' + cls + '">' + (t.remind && !t.done ? svg('bell') : '') + h(fmtDue(t.due, t.hasTime)) + '</span>');
    }
    if (t.repeat) sub.push('<span class="it">' + svg('repeat') + h(P.repeatLabel(t.repeat)) + '</span>');
    if (t.person) sub.push('<span class="it">' + svg('person') + h(t.person) + '</span>');
    if (t.subtasks && t.subtasks.length) {
      var dn = t.subtasks.filter(function (s) { return s.done; }).length;
      sub.push('<span class="it">' + svg('steps') + dn + '/' + t.subtasks.length + '</span>');
    }
    if (!mini && t.company) sub.push('<span class="tag" style="--c:' + coColor(t.company) + '">' + h(t.company) + (t.department ? ' · ' + h(t.department) : '') + '</span>');
    var star = t.done ? '' : '<button class="r-star ' + (t.focus ? 'on' : '') + '" data-act="focus" aria-label="Top 3">' + svg(t.focus ? 'star' : 'starO') + '</button>';
    return '<div class="row-wrap" data-id="' + h(t.id) + '">' +
      (mini ? '' : '<div class="swipe-left-bg hidden">' + svg('check') + '</div><div class="swipe-actions hidden"><button class="sa-later" data-sa="later">' + svg('later') + 'Tomorrow</button><button class="sa-del" data-sa="del">' + svg('trash') + 'Delete</button></div>') +
      '<div class="row ' + (t.done ? 'done ' : '') + (state.selected === t.id ? 'sel' : '') + '" style="--c:' + (t.company ? coColor(t.company) : 'var(--label-3)') + '">' +
      '<button class="circle" data-act="complete" aria-label="Complete"></button>' +
      '<div class="r-main"><div class="r-title">' + (t.priority ? '<span class="bang">!</span>' : '') + h(t.title) + '</div>' +
      (sub.length ? '<div class="r-sub">' + sub.join('') + '</div>' : '') +
      (!mini && t.notes ? '<div class="r-notes">' + h(t.notes) + '</div>' : '') + '</div>' + star + '</div></div>';
  }

  function renderMain() {
    var info = listInfo(state.list), now = new Date();
    $('title').textContent = info.name;
    $('title').style.color = state.list === 'today' || state.list === 'all' ? '' : info.color;
    $('navTitle').textContent = info.name;
    var fullMain = state.list === 'calendar' || state.list === 'progress';
    document.body.classList.toggle('no-detail', fullMain);
    if (fullMain) {
      renderQuickLists();
      $('chips').innerHTML = '';
      if (state.list === 'calendar') renderCalendar(); else renderDashboard();
      return;
    }
    var secs = sections(state.list), total = 0;
    secs.forEach(function (s) { total += s.items.length; });
    $('subtitle').textContent = state.list === 'today' ? now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + (total ? ' · ' + plural(total, 'task') : '') : plural(total, 'task');

    renderQuickLists();

    var chips = '';
    if ((state.list.indexOf('co:') === 0 && state.list !== 'co:Personal' && state.list !== 'co:none') || state.list === 'all') {
      var base = state.tasks.filter(function (t) { return inList(t, state.list, now); }), counts = {};
      base.forEach(function (t) { if (t.department) counts[t.department] = (counts[t.department] || 0) + 1; });
      var ds = P.DEPTS.filter(function (d) { return counts[d]; });
      if (ds.length > 1 || state.dept !== 'all') {
        chips = '<button class="chip ' + (state.dept === 'all' ? 'on' : '') + '" data-dept="all">All</button>' + ds.map(function (d) {
          return '<button class="chip ' + (state.dept === d ? 'on' : '') + '" data-dept="' + h(d) + '"><span class="dot" style="background:' + DEPT_COLORS[d] + '"></span>' + h(d) + ' <span class="n">' + counts[d] + '</span></button>';
        }).join('');
      }
    }
    $('chips').innerHTML = chips;

    var html = '';
    secs.forEach(function (s) {
      html += '<div class="sec"><div class="sec-h"><h3 class="' + s.cls + '">' + h(s.title) + '</h3><span class="ct">' + s.items.length + '</span></div><div class="card-list">' +
        s.items.map(function (t) { return rowHtml(t, now); }).join('') + '</div></div>';
    });
    if (!html) html = emptyHtml();
    $('list').innerHTML = html;
  }

  function renderQuickLists() {
    var ql = SMART.map(function (l) { return [l.id, l.name, l.color]; }).concat(P.COMPANIES.map(function (c) { return ['co:' + c, c, coColor(c)]; }));
    $('quickLists').innerHTML = ql.map(function (q) {
      var n = q[0] === 'done' || q[0] === 'progress' ? '' : count(q[0]);
      return '<button class="chip ' + (state.list === q[0] ? 'on' : '') + '" data-list="' + h(q[0]) + '">' + (q[0].indexOf('co:') === 0 ? '<span class="dot" style="background:' + q[2] + '"></span>' : '') + h(q[1]) + (n ? ' <span class="n">' + n + '</span>' : '') + '</button>';
    }).join('');
  }

  // ---------- calendar ----------
  function weekStart(d) { var x = sod(d); x.setDate(x.getDate() - x.getDay()); return x; }
  function renderCalendar() {
    var now = new Date();
    if (!state.week) state.week = weekStart(now).getTime();
    var ws = new Date(state.week), we = new Date(ws); we.setDate(we.getDate() + 6);
    var sameMonth = ws.getMonth() === we.getMonth();
    $('subtitle').textContent = ws.getDate() + (sameMonth ? '' : ' ' + ws.toLocaleDateString([], { month: 'long' })) + ' – ' + we.getDate() + ' ' +
      we.toLocaleDateString([], we.getFullYear() !== now.getFullYear() ? { month: 'long', year: 'numeric' } : { month: 'long' });
    var days = [];
    for (var i = 0; i < 7; i++) {
      var d = new Date(ws); d.setDate(ws.getDate() + i);
      var items = state.tasks.filter(function (t) { return t.due && dayDiff(new Date(t.due), d) === 0 && matchQ(t) && !(t.done && t.repeatOf); })
        .sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0) || a.due - b.due; });
      days.push({ d: d, items: items });
    }
    var wide = $('main').clientWidth >= 720;
    var html = '<div class="cal-head"><button class="cal-nav" data-cal="prev" aria-label="Previous week">' + svg('left') + '</button>' +
      '<button class="btn sm" data-cal="today">This week</button><button class="cal-nav" data-cal="next" aria-label="Next week">' + svg('right') + '</button>' +
      (wide ? '<span class="cal-hint">Hold a task, then drag it to another day</span>' : '') + '</div>';
    if (wide) {
      html += '<div class="cal-grid">' + days.map(function (x) {
        var isToday = dayDiff(x.d, now) === 0;
        return '<div class="cal-col ' + (isToday ? 'today' : '') + '" data-day="' + x.d.getTime() + '"><div class="cal-dh"><span class="dow">' + DAYS[x.d.getDay()] + '</span><span class="dnum">' + x.d.getDate() + '</span></div>' +
          '<div class="cal-items">' + x.items.map(calCard).join('') + '</div><button class="cal-add" data-add="' + x.d.getTime() + '" aria-label="Add task">' + svg('plus') + '</button></div>';
      }).join('') + '</div>';
    } else {
      var inWeek = state.calDay && state.calDay >= ws.getTime() && state.calDay < ws.getTime() + 7 * 86400000;
      var nd = dayDiff(now, ws), sel = inWeek ? state.calDay : (nd >= 0 && nd < 7 ? sod(now).getTime() : ws.getTime());
      state.calDay = sel;
      html += '<div class="cal-strip">' + days.map(function (x) {
        var open = x.items.filter(function (t) { return !t.done; }).length;
        return '<button class="cs-day ' + (x.d.getTime() === sel ? 'on ' : '') + (dayDiff(x.d, now) === 0 ? 'today' : '') + '" data-calday="' + x.d.getTime() + '"><span class="dow">' + DAYS[x.d.getDay()].charAt(0) + '</span><span class="dnum">' + x.d.getDate() + '</span><span class="cs-dot' + (open ? '' : ' none') + '"></span></button>';
      }).join('') + '</div>';
      var day = days.filter(function (x) { return x.d.getTime() === sel; })[0] || days[0];
      html += '<div class="sec"><div class="sec-h"><h3>' + h(dayName(day.d, now, true)) + '</h3><button class="link" data-add="' + day.d.getTime() + '">Add</button></div>' +
        (day.items.length ? '<div class="card-list">' + day.items.map(function (t) { return rowHtml(t, now); }).join('') + '</div>' : '<div class="cal-empty">Nothing planned.</div>') + '</div>';
    }
    $('list').innerHTML = html;
  }
  function calCard(t) {
    return '<div class="cal-card ' + (t.done ? 'done' : '') + '" data-id="' + h(t.id) + '" style="--c:' + (t.company ? coColor(t.company) : 'var(--gray)') + '">' +
      '<div class="cc-t">' + (t.priority ? '<span class="bang">!</span>' : '') + h(t.title) + '</div>' +
      '<div class="cc-s">' + (t.hasTime ? h(fmtTime(new Date(t.due))) : 'Any time') + (t.person ? ' · ' + h(t.person) : '') + '</div></div>';
  }
  function moveToDay(id, dayTs) {
    var t = findTask(id); if (!t) return;
    var prev = { due: t.due }, d = new Date(dayTs);
    if (t.due && t.hasTime) { var o = new Date(t.due); d.setHours(o.getHours(), o.getMinutes(), 0, 0); }
    else { var tm = (S().defaultTime || '09:00').split(':'); d.setHours(+tm[0] || 9, +tm[1] || 0, 0, 0); }
    if (prev.due && dayDiff(new Date(prev.due), d) === 0) return;
    t.due = d.getTime(); if (t.remind == null) t.remind = true;
    persist(); renderAll(); call('vibrate', 'success');
    toast('Moved to ' + dayName(d, new Date()), 'Undo', function () { t.due = prev.due; persist(); renderAll(); });
  }
  function addOnDay(dayTs) {
    var d = new Date(+dayTs), tm = (S().defaultTime || '09:00').split(':');
    d.setHours(+tm[0] || 9, +tm[1] || 0, 0, 0);
    openReview([{ title: '', due: d.getTime(), hasTime: false, company: null, department: null, notes: '', priority: 0, repeat: null, person: null, subtasks: [] }], 'text', 'list', false, '');
    setTimeout(function () { var f = $('sheet').querySelector('.title-field'); if (f) f.focus(); }, 350);
  }
  function bindCalDrag(container) {
    var d = null;
    container.addEventListener('pointerdown', function (e) {
      var card = e.target.closest('.cal-card'); if (!card) return;
      d = { card: card, id: card.getAttribute('data-id'), x: e.clientX, y: e.clientY, pid: e.pointerId, active: false };
      d.timer = setTimeout(start, 320);
    });
    function start() {
      if (!d) return;
      d.active = true; call('vibrate', 'light');
      var r = d.card.getBoundingClientRect(), g = d.card.cloneNode(true);
      g.classList.add('cal-ghost'); g.style.width = r.width + 'px'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px';
      document.body.appendChild(g);
      d.ghost = g; d.ox = d.x - r.left; d.oy = d.y - r.top;
      d.card.classList.add('lifting');
      try { d.card.setPointerCapture(d.pid); } catch (er) {}
    }
    container.addEventListener('pointermove', function (e) {
      if (!d) return;
      if (!d.active) { if (Math.abs(e.clientX - d.x) > 8 || Math.abs(e.clientY - d.y) > 8) { clearTimeout(d.timer); d = null; } return; }
      d.ghost.style.left = (e.clientX - d.ox) + 'px'; d.ghost.style.top = (e.clientY - d.oy) + 'px';
      var el = document.elementFromPoint(e.clientX, e.clientY), col = el && el.closest('.cal-col');
      container.querySelectorAll('.cal-col.over').forEach(function (c) { if (c !== col) c.classList.remove('over'); });
      if (col) col.classList.add('over');
      d.col = col;
    });
    function end() {
      if (!d) return;
      clearTimeout(d.timer);
      var s2 = d; d = null;
      if (!s2.active) return;
      ignoreClick = Date.now();
      s2.ghost.remove(); s2.card.classList.remove('lifting');
      container.querySelectorAll('.cal-col.over').forEach(function (c) { c.classList.remove('over'); });
      if (s2.col) moveToDay(s2.id, +s2.col.getAttribute('data-day'));
    }
    container.addEventListener('pointerup', end);
    container.addEventListener('pointercancel', end);
    document.addEventListener('touchmove', function (e) { if (d && d.active) e.preventDefault(); }, { passive: false });
    container.addEventListener('contextmenu', function (e) { if (e.target.closest('.cal-card')) e.preventDefault(); });
  }

  // ---------- progress dashboard ----------
  function renderDashboard() {
    var now = new Date(), today = sod(now);
    var done = state.tasks.filter(function (t) { return t.done && t.doneAt; });
    var ws = weekStart(now), lws = new Date(ws); lws.setDate(lws.getDate() - 7);
    var thisWeek = done.filter(function (t) { return t.doneAt >= ws.getTime(); }).length;
    var lastWeek = done.filter(function (t) { return t.doneAt >= lws.getTime() && t.doneAt < ws.getTime(); }).length;
    var perDay = {};
    done.forEach(function (t) { var k = sod(new Date(t.doneAt)).getTime(); perDay[k] = (perDay[k] || 0) + 1; });
    var streak = 0, cur = new Date(today);
    if (!perDay[cur.getTime()]) cur.setDate(cur.getDate() - 1);
    while (perDay[cur.getTime()]) { streak++; cur.setDate(cur.getDate() - 1); }
    var open = state.tasks.filter(function (t) { return !t.done; });
    var overdue = open.filter(function (t) { return bucket(t, now) === 'overdue'; });
    $('subtitle').textContent = 'How your work is moving';
    var diff = thisWeek - lastWeek;
    var html = '<div class="dash-hero">' +
      '<div class="dh-card"><div class="dh-n">' + thisWeek + '</div><div class="dh-l">Done this week</div><div class="dh-d ' + (diff > 0 ? 'up' : diff < 0 ? 'down' : '') + '">' +
      (diff === 0 ? 'Same as last week' : (diff > 0 ? '▲ ' : '▼ ') + Math.abs(diff) + ' vs last week') + '</div></div>' +
      '<div class="dh-card"><div class="dh-n">' + streak + '</div><div class="dh-l">Day streak</div><div class="dh-d">' + (streak ? 'Days in a row with something done' : 'Finish a task to start one') + '</div></div>' +
      '<div class="dh-card"><div class="dh-n">' + open.length + '</div><div class="dh-l">Open tasks</div><div class="dh-d ' + (overdue.length ? 'down' : '') + '">' + (overdue.length ? overdue.length + ' overdue' : 'Nothing overdue') + '</div></div></div>';

    var cols = [], max = 1;
    for (var i = 13; i >= 0; i--) { var d = new Date(today); d.setDate(d.getDate() - i); var n = perDay[d.getTime()] || 0; cols.push({ d: d, n: n }); if (n > max) max = n; }
    var total14 = cols.reduce(function (a, c) { return a + c.n; }, 0);
    html += '<div class="ov-h">Completed · last 14 days · ' + total14 + ' total</div><div class="ov-card"><div class="bars14">' + cols.map(function (c, i) {
      var isT = i === 13;
      return '<button class="b14 ' + (isT ? 'today' : '') + '" data-tip="' + h(c.d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + plural(c.n, 'task') + ' done') + '">' +
        '<span class="b14-v">' + ((isT || (c.n === max && c.n > 0)) ? c.n : '') + '</span><span class="b14-bar" style="height:' + (c.n ? Math.max(6, Math.round(c.n / max * 96)) : 2) + 'px"></span>' +
        '<span class="b14-d">' + (isT ? 'Today' : (i % 2 === 1 ? c.d.getDate() : '')) + '</span></button>';
    }).join('') + '</div></div>';

    var maxC = 1, rows = P.COMPANIES.map(function (c) {
      var o = open.filter(function (t) { return t.company === c; }).length;
      var od = overdue.filter(function (t) { return t.company === c; }).length;
      var dw = done.filter(function (t) { return t.company === c && t.doneAt >= ws.getTime(); }).length;
      if (o > maxC) maxC = o;
      return { c: c, o: o, od: od, dw: dw };
    });
    html += '<div class="ov-h">Open tasks by company</div><div class="ov-card">' + rows.map(function (r) {
      return '<button class="hb-row" data-list="co:' + r.c + '"><span class="hb-name">' + r.c + '</span><span class="hb-track"><span class="hb-fill" style="width:' + (r.o ? Math.max(3, r.o / maxC * 100) : 0) + '%;background:var(--ch-' + r.c + ')"></span></span>' +
        '<span class="hb-val">' + r.o + ' open' + (r.od ? ' · <b class="red">' + r.od + ' overdue</b>' : '') + '<small>' + r.dw + ' done this week</small></span></button>';
    }).join('') + '</div>';

    var depts = P.DEPTS.map(function (dp) { return { d: dp, o: open.filter(function (t) { return t.department === dp; }).length }; }).filter(function (x) { return x.o; }).sort(function (a, b) { return b.o - a.o; });
    if (depts.length) {
      var maxD = depts[0].o;
      html += '<div class="ov-h">Open tasks by department</div><div class="ov-card">' + depts.map(function (x) {
        return '<button class="hb-row" data-list="dept:' + h(x.d) + '"><span class="hb-name">' + h(x.d) + '</span><span class="hb-track"><span class="hb-fill" style="width:' + Math.max(3, x.o / maxD * 100) + '%;background:var(--tint)"></span></span><span class="hb-val">' + x.o + ' open</span></button>';
      }).join('') + '</div>';
    }
    var ppl = {};
    open.forEach(function (t) { if (t.person) ppl[t.person] = (ppl[t.person] || 0) + 1; });
    var names = Object.keys(ppl).sort(function (a, b) { return ppl[b] - ppl[a]; });
    if (names.length) {
      html += '<div class="ov-h">Waiting on</div><div class="group-list">' + names.map(function (n) {
        return '<button class="gl-row" data-list="waiting"><span class="ico" style="background:var(--indigo)">' + svg('person') + '</span><span class="nm">' + h(n) + '</span><span class="ct">' + ppl[n] + '</span></button>';
      }).join('') + '</div>';
    }
    $('list').innerHTML = '<div class="dash">' + html + '</div>';
  }

  function emptyHtml() {
    var m;
    if (state.q) m = ['inbox', 'No results', 'Nothing matches “' + h(state.q) + '”.'];
    else if (state.list === 'today') m = ['sparkle', 'You’re all set', 'Tap the mic and say something like<br>“Send the ScreenQ demo to Ram tomorrow at 4.”'];
    else if (state.list === 'done') m = ['check', 'Nothing completed yet', 'Finished tasks will collect here.'];
    else if (state.list === 'waiting') m = ['person', 'Not waiting on anyone', 'Say “Ask Nischal to fix the checkout page” to hand off a task.'];
    else if (state.list === 'urgent') m = ['flag', 'Nothing urgent', 'Say “urgent” when you add a task to flag it.'];
    else if (state.list === 'upcoming') m = ['clock', 'Nothing scheduled', 'Tasks with a future date appear here.'];
    else m = ['inbox', 'No tasks', 'Tasks you add here will show up in this list.'];
    return '<div class="empty"><div class="e-ico">' + svg(m[0]) + '</div><b>' + m[1] + '</b>' + m[2] + '</div>';
  }

  function render() { renderSidebar(); renderMain(); renderDetail(); }
  function renderLists() { renderSidebar(); renderMain(); if (isWide() && !state.selected) renderDetail(); }

  // ---------- detail pane / overview ----------
  function renderDetail() {
    if (!isWide()) return;
    var t = state.selected ? findTask(state.selected) : null;
    if (state.selected && !t) state.selected = null;
    var el = $('detail');
    if (t) {
      el.innerHTML = '<div class="detail-inner"><div class="d-nav"><span class="fhead" style="margin:0">Details</span><button class="link" data-detail="close">Close</button></div>' + formHtml(t, { kind: 'edit' }) + '</div>';
      autoGrow(el);
    } else {
      el.innerHTML = '<div class="detail-inner">' + overviewHtml() + '</div>';
    }
  }

  function overviewHtml() {
    var now = new Date(), hr = now.getHours();
    var greet = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    var doneToday = state.tasks.filter(function (t) { return t.done && t.doneAt && dayDiff(new Date(t.doneAt), now) === 0; }).length;
    var openToday = state.tasks.filter(function (t) { if (t.done) return false; var b = bucket(t, now); return b === 'overdue' || b === 'today'; }).length;
    var total = doneToday + openToday, pct = total ? doneToday / total : 0, C = 2 * Math.PI * 33;
    var overdue = state.tasks.filter(function (t) { return !t.done && bucket(t, now) === 'overdue'; }).length;
    var html = '<div class="ov-greet">' + greet + '</div><div class="ov-date">' + now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + '</div>';
    html += '<div class="ov-card ov-prog"><svg class="ring" viewBox="0 0 76 76"><circle class="bg" cx="38" cy="38" r="33"/><circle class="fg" cx="38" cy="38" r="33" transform="rotate(-90 38 38)" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - pct)) + '"/></svg>' +
      '<div><div class="big">' + (total ? doneToday + ' of ' + total + ' done' : 'A clear day') + '</div><div class="small">' +
      (total ? (openToday ? plural(openToday, 'task') + ' left for today' : 'Everything for today is done.') : 'Nothing due today. Add something with the mic.') + '</div></div></div>';
    html += '<div class="ov-stats">' +
      '<button class="ov-stat" data-list="today"><div class="n" style="color:var(--red)">' + overdue + '</div><div class="l">Overdue</div></button>' +
      '<button class="ov-stat" data-list="urgent"><div class="n" style="color:var(--orange)">' + count('urgent') + '</div><div class="l">Urgent</div></button>' +
      '<button class="ov-stat" data-list="waiting"><div class="n" style="color:var(--indigo)">' + count('waiting') + '</div><div class="l">Waiting on</div></button></div>';
    var focus = state.tasks.filter(function (t) { return !t.done && t.focus; }).sort(byDue);
    html += '<div class="ov-h">Top 3</div><div class="ov-card ov-focus">' + (focus.length ? focus.map(function (t) { return rowHtml(t, now, true); }).join('') :
      '<div class="ov-empty">Tap the star on up to three tasks to keep them here.</div>') + '</div>';
    var counts = [], max = 1;
    for (var i = 0; i < 7; i++) {
      var d = new Date(now); d.setDate(d.getDate() + i);
      var n = state.tasks.filter(function (t) { return !t.done && t.due && dayDiff(new Date(t.due), d) === 0; }).length;
      counts.push({ d: d, n: n }); if (n > max) max = n;
    }
    html += '<div class="ov-h">Next 7 days</div><div class="ov-card"><div class="week">' + counts.map(function (c, i) {
      return '<button class="wk ' + (i === 0 ? 'today' : '') + '" data-list="' + (i === 0 ? 'today' : 'upcoming') + '"><span class="c">' + (c.n || '') + '</span><div class="bar" style="height:' + Math.max(4, Math.round(c.n / max * 60)) + 'px"></div><span class="d">' + (i === 0 ? 'Today' : DAYS[c.d.getDay()]) + '</span></button>';
    }).join('') + '</div></div>';
    var waiting = state.tasks.filter(function (t) { return !t.done && t.person; }).sort(byDue).slice(0, 4);
    if (waiting.length) html += '<div class="ov-h">Waiting on</div><div class="ov-card ov-focus">' + waiting.map(function (t) { return rowHtml(t, now, true); }).join('') + '</div>';
    return html;
  }

  // ---------- form (edit + review) ----------
  function repeatKey(r) {
    if (!r) return 'none';
    if (r.freq === 'weekly' && r.interval === 2 && !(r.days && r.days.length)) return 'biweekly';
    return r.freq;
  }
  function formHtml(t, o) {
    o = o || {};
    var due = t.due ? P.localIso(new Date(t.due)) : '';
    var h1 = '';
    if (!o.noTitle) {
      h1 += '<div class="fgroup"><textarea class="title-field grow" data-f="title" rows="1" placeholder="Title">' + h(t.title) + '</textarea>' +
        '<textarea class="notes-field grow" data-f="notes" rows="1" placeholder="Notes">' + h(t.notes || '') + '</textarea></div>';
    } else {
      h1 += '<div class="fgroup"><textarea class="notes-field grow" style="padding-top:12px" data-f="notes" rows="1" placeholder="Notes">' + h(t.notes || '') + '</textarea></div>';
    }
    h1 += '<div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--red)">' + svg('today') + '</span>Date</div>' +
      '<input class="inl" type="datetime-local" data-f="due" value="' + due + '"></div>' +
      '<div class="fblock"><div class="pills">' +
      [['today', 'Today'], ['tom', 'Tomorrow'], ['mon', 'Next Monday'], ['1h', 'In 1 hour'], ['none', 'No date']].map(function (q) {
        return '<button class="pill" data-a="quick" data-v="' + q[0] + '">' + q[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--orange)">' + svg('bell') + '</span>Remind me</div>' +
      '<button class="switch ' + (t.due && t.remind !== false ? 'on' : '') + '" data-a="remind" aria-label="Remind"></button></div>' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--gray)">' + svg('repeat') + '</span>Repeat</div>' +
      '<select class="inl" data-f="repeat">' + REPEATS.map(function (r) { return '<option value="' + r[0] + '"' + (repeatKey(t.repeat) === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select></div>';
    if (t.repeat && t.repeat.freq === 'weekly' && t.repeat.interval === 1) {
      h1 += '<div class="fblock"><div class="pills">' + DAYS.map(function (d, i) {
        return '<button class="pill ' + ((t.repeat.days || []).indexOf(i) >= 0 ? 'on' : '') + '" data-a="rday" data-v="' + i + '">' + d + '</button>';
      }).join('') + '</div></div>';
    }
    h1 += '</div>';
    h1 += '<div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--red)">' + svg('flag') + '</span>Urgent</div><button class="switch ' + (t.priority ? 'on' : '') + '" data-a="priority" aria-label="Urgent"></button></div>' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--yellow)">' + svg('star') + '</span>Top 3 for today</div><button class="switch ' + (t.focus ? 'on' : '') + '" data-a="focus" aria-label="Top 3"></button></div></div>';
    h1 += '<div class="fhead">Company' + (!t.company ? ' · <span style="color:var(--red)">choose one</span>' : '') + '</div><div class="fgroup"><div class="fblock"><div class="pills">' +
      P.COMPANIES.map(function (c) { return '<button class="pill ' + (t.company === c ? 'on' : '') + '" style="--pc:' + coColor(c) + '" data-a="company" data-v="' + c + '"><span class="dot"></span>' + c + '</button>'; }).join('') + '</div></div>';
    if (t.company && t.company !== 'Personal') {
      h1 += '<div class="fblock"><div class="pills">' + P.DEPTS.map(function (d) {
        return '<button class="pill ' + (t.department === d ? 'on' : '') + '" style="--pc:' + DEPT_COLORS[d] + '" data-a="dept" data-v="' + h(d) + '">' + h(d) + '</button>';
      }).join('') + '</div></div>';
    }
    h1 += '</div>';
    var ppl = S().people || [];
    h1 += '<div class="fhead">Waiting on</div><div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--indigo)">' + svg('person') + '</span>' +
      '<input class="inl" style="text-align:left;flex:1;color:var(--label)" data-f="person" list="peopleList" placeholder="No one — it’s yours" value="' + h(t.person || '') + '"></div></div>';
    if (ppl.length) {
      h1 += '<div class="fblock"><div class="pills">' + ppl.filter(function (p) { return p.name; }).map(function (p) {
        return '<button class="pill ' + (t.person === p.name ? 'on' : '') + '" style="--pc:var(--indigo)" data-a="person" data-v="' + h(p.name) + '">' + h(p.name) + '</button>';
      }).join('') + '</div></div>';
    }
    if (o.kind === 'edit') {
      h1 += '<div class="frow"><button class="link" data-a="wa" style="display:flex;align-items:center;gap:8px">' + svg('chat') + (t.person ? 'Send to ' + h(t.person) + ' on WhatsApp' : 'Share on WhatsApp') + '</button></div>';
    }
    h1 += '</div>';
    var steps = t.subtasks || [];
    h1 += '<div class="fhead">Steps' + (steps.length ? ' · ' + steps.filter(function (s) { return s.done; }).length + ' of ' + steps.length : '') + '</div><div class="fgroup">' +
      steps.map(function (s, k) {
        return '<div class="step ' + (s.done ? 'done' : '') + '"><button class="circle" style="--c:var(--tint)" data-a="stepToggle" data-s="' + k + '"></button>' +
          '<input data-f="step" data-s="' + k + '" value="' + h(s.text) + '"><button class="x" data-a="stepDel" data-s="' + k + '" aria-label="Remove">' + svg('x') + '</button></div>';
      }).join('') +
      '<div class="step"><span style="width:22px;display:grid;place-items:center;color:var(--tint)">' + svg('plus') + '</span><input data-f="newstep" placeholder="Add a step" enterkeyhint="done"></div></div>';
    if (o.kind === 'edit') {
      h1 += '<div class="fgroup"><div class="frow"><button class="link" data-a="toggleDone">' + (t.done ? 'Mark as not done' : 'Mark as done') + '</button></div>' +
        '<div class="frow"><button class="link red" data-a="delete">Delete task</button></div></div>';
      var src = { voice: 'by voice', whatsapp: 'from WhatsApp', share: 'from a share', paste: 'from the clipboard', text: 'by typing' }[t.source] || '';
      if (t.createdAt) h1 += '<div class="ffoot" style="margin-top:-6px">Added ' + h(fmtDue(t.createdAt, true)) + (src ? ' ' + src : '') + '</div>';
    }
    return '<datalist id="peopleList">' + ppl.map(function (p) { return '<option value="' + h(p.name) + '">'; }).join('') + '</datalist>' + h1;
  }

  function autoGrow(root) {
    (root || document).querySelectorAll('textarea.grow').forEach(function (ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; });
  }

  function quickDate(it, q) {
    var now = new Date(), tm = (S().defaultTime || '09:00').split(':'), dh = +tm[0] || 9, dm = +tm[1] || 0, d;
    if (q === 'none') { it.due = null; it.hasTime = false; return; }
    if (q === '1h') { d = new Date(now.getTime() + 3600000); d.setSeconds(0, 0); it.hasTime = true; }
    else if (q === 'today') { d = new Date(now); d.setHours(dh, dm, 0, 0); it.hasTime = false; if (d <= now) { d = new Date(now); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); it.hasTime = true; } }
    else if (q === 'tom') { d = sod(now); d.setDate(d.getDate() + 1); d.setHours(dh, dm); it.hasTime = false; }
    else if (q === 'mon') { d = sod(now); d.setDate(d.getDate() + ((1 - now.getDay() + 7) % 7 || 7)); d.setHours(dh, dm); it.hasTime = false; }
    it.due = d.getTime();
    if (it.remind == null) it.remind = true;
  }

  function formAction(it, el, kind) {
    var a = el.getAttribute('data-a'), v = el.getAttribute('data-v'), s = +el.getAttribute('data-s');
    if (a === 'quick') { quickDate(it, v); return true; }
    if (a === 'remind') { if (!it.due) { toast('Pick a date first'); return false; } it.remind = it.remind === false; return true; }
    if (a === 'rday') {
      var days = (it.repeat.days || []).slice(), i = days.indexOf(+v);
      if (i >= 0) days.splice(i, 1); else days.push(+v);
      it.repeat.days = days.sort();
      return true;
    }
    if (a === 'priority') { it.priority = it.priority ? 0 : 1; return true; }
    if (a === 'focus') { if (!it.focus && kind === 'edit' && focusCount() >= 3) { toast('You already have 3. Unstar one first.'); return false; } it.focus = !it.focus; return true; }
    if (a === 'company') {
      it.company = it.company === v ? null : v;
      if (!it.company || it.company === 'Personal') it.department = null; else if (!it.department) it.department = 'Misc';
      return true;
    }
    if (a === 'dept') { it.department = v; return true; }
    if (a === 'person') { it.person = it.person === v ? null : v; return true; }
    if (a === 'stepToggle') { it.subtasks[s].done = !it.subtasks[s].done; call('vibrate', 'light'); return true; }
    if (a === 'stepDel') { it.subtasks.splice(s, 1); return true; }
    if (a === 'wa') { sendWhatsApp(it); return false; }
    return false;
  }
  function formInput(it, el) {
    var f = el.getAttribute('data-f'), s = +el.getAttribute('data-s');
    if (f === 'title') it.title = el.value;
    else if (f === 'notes') it.notes = el.value;
    else if (f === 'person') it.person = el.value.trim() || null;
    else if (f === 'step') it.subtasks[s].text = el.value;
    else if (f === 'due') {
      var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(el.value);
      if (m) { it.due = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime(); it.hasTime = true; if (it.remind == null) it.remind = true; }
      else if (!el.value) it.due = null;
      return 'redraw';
    } else if (f === 'repeat') {
      var v = el.value;
      it.repeat = v === 'none' ? null : v === 'biweekly' ? { freq: 'weekly', interval: 2, days: [] } :
        { freq: v, interval: 1, days: v === 'weekly' && it.due ? [new Date(it.due).getDay()] : [] };
      if (it.repeat && !it.due) quickDate(it, 'tom');
      return 'redraw';
    }
    return false;
  }
  function addStep(it, el) {
    var v = el.value.trim();
    if (!v) return false;
    it.subtasks = it.subtasks || [];
    it.subtasks.push({ id: newId(), text: v, done: false });
    return true;
  }
  function focusCount() { return state.tasks.filter(function (t) { return !t.done && t.focus; }).length; }

  // ---------- task actions ----------
  function completeTask(t, silent) {
    if (!t.done && t.repeat) {
      var rec = Object.assign(clone(t), { id: newId(), done: true, doneAt: Date.now(), repeat: null, repeatOf: t.id, focus: false, remind: false });
      var prev = { due: t.due, subtasks: clone(t.subtasks || []), focus: t.focus };
      state.tasks.push(rec);
      t.due = P.nextDue(t.due, t.repeat, new Date(), S().weekend);
      (t.subtasks || []).forEach(function (s) { s.done = false; });
      t.focus = false;
      persist(); renderAll();
      call('vibrate', 'success');
      if (!silent) toast('Done · next ' + fmtDue(t.due, t.hasTime), 'Undo', function () {
        state.tasks = state.tasks.filter(function (x) { return x.id !== rec.id; });
        t.due = prev.due; t.subtasks = prev.subtasks; t.focus = prev.focus; persist(); renderAll();
      });
      return;
    }
    var was = { done: t.done, doneAt: t.doneAt, focus: t.focus };
    t.done = !t.done; t.doneAt = t.done ? Date.now() : null;
    if (t.done) t.focus = false;
    persist(); renderAll();
    call('vibrate', t.done ? 'success' : 'light');
    if (!silent) toast(t.done ? 'Completed' : 'Marked as not done', 'Undo', function () { t.done = was.done; t.doneAt = was.doneAt; t.focus = was.focus; persist(); renderAll(); });
  }
  function deleteTask(id) {
    var idx = -1;
    state.tasks.forEach(function (t, i) { if (t.id === id) idx = i; });
    if (idx < 0) return;
    var removed = state.tasks.splice(idx, 1)[0];
    if (state.selected === id) state.selected = null;
    persist(); renderAll();
    toast('Task deleted', 'Undo', function () { state.tasks.splice(idx, 0, removed); persist(); renderAll(); });
  }
  function laterTask(id) {
    var t = findTask(id); if (!t) return;
    var prev = { due: t.due, hasTime: t.hasTime };
    var d = sod(new Date()); d.setDate(d.getDate() + 1);
    if (t.due && t.hasTime) { var o = new Date(t.due); d.setHours(o.getHours(), o.getMinutes()); }
    else { var tm = (S().defaultTime || '09:00').split(':'); d.setHours(+tm[0] || 9, +tm[1] || 0); }
    t.due = d.getTime(); if (t.remind == null) t.remind = true;
    persist(); renderAll();
    toast('Moved to tomorrow', 'Undo', function () { t.due = prev.due; t.hasTime = prev.hasTime; persist(); renderAll(); });
  }
  function toggleFocus(id) {
    var t = findTask(id); if (!t) return;
    if (!t.focus && focusCount() >= 3) { toast('You already have 3. Unstar one first.'); return; }
    t.focus = !t.focus; call('vibrate', 'light'); persist(); renderAll();
  }
  function sendWhatsApp(t) {
    var lines = [];
    lines.push((t.person ? 'Hi ' + t.person + ', ' : '') + t.title);
    if (t.due) lines.push('Due: ' + fmtDue(t.due, t.hasTime));
    if (t.notes) lines.push(t.notes);
    (t.subtasks || []).forEach(function (s) { lines.push((s.done ? '✓ ' : '• ') + s.text); });
    var p = (S().people || []).filter(function (x) { return t.person && x.name && x.name.toLowerCase() === t.person.toLowerCase(); })[0];
    call('sendWhatsApp', p && p.phone ? p.phone : '', lines.join('\n'));
  }
  function renderAll() {
    renderSidebar(); renderMain();
    if (isWide()) {
      var ae = document.activeElement;
      var focused = ae && $('detail').contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
      if (!focused) renderDetail();
    }
    if (sheetCtx && sheetCtx.type === 'edit' && !findTask(sheetCtx.id)) closeSheet();
  }

  // ---------- selection / editing ----------
  function openTask(id) {
    if (isWide() && !document.body.classList.contains('no-detail')) { state.selected = state.selected === id ? null : id; renderMain(); renderDetail(); return; }
    var t = findTask(id); if (!t) return;
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Close</button><div class="sh-title">Details</div><button class="nb strong right" data-sh="close">Done</button></div>' +
      '<div class="sh-body" id="editBody">' + formHtml(t, { kind: 'edit' }) + '</div>', 'edit', { id: id });
    autoGrow($('sheet'));
  }
  function redrawEditForm() {
    if (sheetCtx && sheetCtx.type === 'edit') {
      var t = findTask(sheetCtx.id); if (!t) return;
      var b = $('editBody'), st = b.scrollTop; b.innerHTML = formHtml(t, { kind: 'edit' }); b.scrollTop = st; autoGrow(b);
    } else if (isWide() && state.selected) {
      var d = $('detail'), st2 = d.scrollTop; renderDetail(); d.scrollTop = st2;
    }
  }
  function editedTask(redraw) {
    persistSoon();
    renderSidebar(); renderMain();
    if (redraw) redrawEditForm();
  }

  // ---------- sheet ----------
  function openSheet(html, type, extra) {
    var s = $('sheet');
    s.className = 'sheet' + (extra && extra.wide ? ' wide' : '');
    s.innerHTML = html;
    $('scrim').classList.remove('hidden');
    sheetCtx = Object.assign({ type: type }, extra || {});
  }
  function closeSheet() {
    if (!sheetCtx) return;
    if (sheetCtx.timer) clearTimeout(sheetCtx.timer);
    var wasEdit = sheetCtx.type === 'edit' || sheetCtx.type === 'settings';
    sheetCtx = null;
    var s = $('sheet');
    s.classList.add('closing');
    $('scrim').classList.add('hidden');
    setTimeout(function () { if (!sheetCtx) { s.className = 'sheet hidden'; s.innerHTML = ''; } }, 260);
    if (wasEdit) { persist(); renderAll(); }
  }
  function showThinking(text) {
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Cancel</button><div class="sh-title">' + h(text) + '</div></div>' +
      '<div class="sh-body"><div class="spinner"></div><div class="center">Gemini is reading it…</div></div>', 'loading');
  }

  // ----- review new tasks -----
  function metaPills(it) {
    var p = [];
    p.push('<span class="mp">' + svg('today') + (it.due ? h(fmtDue(it.due, it.hasTime)) : 'No date') + '</span>');
    if (it.company) p.push('<span class="mp co" style="--pc:' + coColor(it.company) + '">' + h(it.company) + (it.department ? ' · ' + h(it.department) : '') + '</span>');
    else p.push('<span class="mp warn">Choose a company</span>');
    if (it.priority) p.push('<span class="mp urgent">' + svg('flag') + 'Urgent</span>');
    if (it.repeat) p.push('<span class="mp">' + svg('repeat') + h(P.repeatLabel(it.repeat)) + '</span>');
    if (it.person) p.push('<span class="mp">' + svg('person') + h(it.person) + '</span>');
    if (it.subtasks && it.subtasks.length) p.push('<span class="mp">' + svg('steps') + plural(it.subtasks.length, 'step') + '</span>');
    if (it.notes) p.push('<span class="mp">' + svg('note') + 'Note</span>');
    return p.join('');
  }
  function reviewCardHtml(it, i, many) {
    return '<div class="rcard ' + (it.selected === false ? 'off' : '') + '" data-i="' + i + '">' +
      '<div class="rc-top">' + (many ? '<button class="check-box incl ' + (it.selected !== false ? 'on' : '') + '" data-r="incl" aria-label="Include">' + svg('check') + '</button>' : '') +
      '<textarea class="title-field grow" data-f="title" rows="1">' + h(it.title) + '</textarea></div>' +
      '<div class="rc-meta" data-r="expand">' + metaPills(it) + '</div>' +
      (it.open ? '<div class="rc-form">' + formHtml(it, { kind: 'review', noTitle: true }) + '</div>' : '') +
      '<button class="rc-more" data-r="expand">' + (it.open ? 'Hide details' : 'Edit details') + '</button></div>';
  }
  function openReview(items, source, mode, ai, heard) {
    items = (items || []).map(function (it) {
      it.subtasks = (it.subtasks || []).map(function (s) { return typeof s === 'string' ? { id: newId(), text: s, done: false } : s; });
      if (it.remind == null) it.remind = true;
      if (it.selected == null) it.selected = true;
      return it;
    });
    if (!items.length) { openNoTasks(heard, source); return; }
    var many = items.length > 1;
    if (!many) items[0].open = true;
    var title = many ? items.length + ' Tasks' : 'New Task';
    var top = '';
    if (heard && source === 'voice') top = '<div class="heard">' + (ai ? '✦ ' : '') + 'Heard: <b>“' + h(heard) + '”</b></div>';
    else if (ai) top = '<div class="heard">✦ Sorted by Gemini</div>';
    else if (mode === 'chat') top = '<div class="heard">From the chat. Untick anything you don’t need.</div>';
    var html = '<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Cancel</button><div class="sh-title">' + title + '</div><button class="nb strong right" id="saveBtn" data-sh="saveReview">Add</button></div>' +
      '<div class="countdown hidden" id="cd"></div><div class="sh-body" id="reviewBody">' + top +
      '<div id="reviewCards">' + items.map(function (it, i) { return reviewCardHtml(it, i, many); }).join('') + '</div></div>';
    openSheet(html, 'review', { items: items, source: source });
    autoGrow($('sheet'));
    updateSaveBtn();
    if (S().autoSave && source === 'voice' && !many && items[0].company && items[0].title) startCountdown();
  }
  function redrawReviewCard(i) {
    var cards = $('reviewCards'); if (!cards) return;
    var many = sheetCtx.items.length > 1, old = cards.querySelector('.rcard[data-i="' + i + '"]');
    var tmp = document.createElement('div'); tmp.innerHTML = reviewCardHtml(sheetCtx.items[i], i, many);
    old.replaceWith(tmp.firstChild);
    autoGrow(cards); updateSaveBtn();
  }
  function updateSaveBtn() {
    if (!sheetCtx || sheetCtx.type !== 'review') return;
    var n = sheetCtx.items.filter(function (x) { return x.selected !== false; }).length, b = $('saveBtn');
    if (b) { b.textContent = n > 1 ? 'Add ' + n : 'Add'; b.disabled = !n; }
  }
  function startCountdown() {
    var cd = $('cd'); cd.classList.remove('hidden');
    cd.style.transition = 'none'; cd.style.transform = 'scaleX(1)'; void cd.offsetWidth;
    cd.style.transition = 'transform 3s linear'; cd.style.transform = 'scaleX(0)';
    sheetCtx.timer = setTimeout(function () { if (sheetCtx && sheetCtx.type === 'review') { sheetCtx.timer = null; saveReview(); } }, 3000);
  }
  function stopCountdown() {
    if (!sheetCtx || !sheetCtx.timer) return;
    clearTimeout(sheetCtx.timer); sheetCtx.timer = null;
    var cd = $('cd'); if (cd) cd.classList.add('hidden');
  }
  function saveReview() {
    var items = sheetCtx.items.filter(function (x) { return x.selected !== false && String(x.title || '').trim(); });
    if (!items.length) { toast('Nothing to add'); return; }
    var now = Date.now(), source = sheetCtx.source, focusLeft = 3 - focusCount();
    items.forEach(function (it, k) {
      var f = !!it.focus && focusLeft-- > 0;
      state.tasks.push({
        id: newId(), title: String(it.title).trim(), notes: it.notes || '', company: it.company || null,
        department: it.company && it.company !== 'Personal' ? (it.department || 'Misc') : null,
        due: it.due || null, hasTime: !!it.hasTime, remind: it.due ? it.remind !== false : false,
        priority: it.priority ? 1 : 0, focus: f, repeat: it.repeat || null, person: it.person || null,
        subtasks: (it.subtasks || []).filter(function (s) { return s.text && s.text.trim(); }),
        done: false, doneAt: null, createdAt: now + k, source: source || 'text'
      });
    });
    persist(); closeSheet(); renderAll();
    call('vibrate', 'success');
    var first = items[0];
    toast(items.length > 1 ? 'Added ' + items.length + ' tasks' : 'Added' + (first.due ? ' · ' + fmtDue(first.due, first.hasTime) : ''));
  }
  function openNoTasks(heard, source) {
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Close</button><div class="sh-title">No tasks found</div></div>' +
      '<div class="sh-body"><div class="heard">' + (heard ? 'Heard: <b>“' + h(heard) + '”</b>' : 'Nothing came through.') + '</div>' +
      (heard ? '<button class="btn fill block" data-sh="asone">Add it as one task</button>' : '') + '</div>', 'empty', { heard: heard, source: source });
  }

  // ----- voice edits & questions -----
  function describeEdit(e, t) {
    var p = [];
    if (e.delete) return { text: 'Delete', red: true };
    if (e.done) p.push('Mark as done');
    if ('due' in e) p.push(e.due ? 'Move to ' + fmtDue(e.due, e.hasTime) : 'Remove the date');
    if (e.title && e.title !== t.title) p.push('Rename to “' + e.title + '”');
    if ('priority' in e) p.push(e.priority ? 'Mark urgent' : 'Not urgent');
    if ('person' in e) p.push(e.person ? 'Waiting on ' + e.person : 'Take it back');
    if (e.company) p.push('Move to ' + e.company + (e.department ? ' · ' + e.department : ''));
    else if (e.department) p.push('Department: ' + e.department);
    if ('repeat' in e) p.push(e.repeat ? 'Repeat ' + P.repeatLabel(e.repeat).toLowerCase() : 'Stop repeating');
    if (e.notes) p.push('Add a note');
    return { text: p.join(' · ') || 'Update', red: false };
  }
  function openEdits(edits, heard) {
    var items = edits.map(function (e) { return { e: e, t: findTask(e.id), on: true }; }).filter(function (x) { return x.t; });
    if (!items.length) { if (sheetCtx) closeSheet(); toast('Couldn’t find that task'); return; }
    var body = items.map(function (x, i) {
      var d = describeEdit(x.e, x.t);
      return '<div class="change"><button class="check-box on" data-r="einc" data-i="' + i + '">' + svg('check') + '</button><div class="c-main"><div class="c-t">' + h(x.t.title) + '</div><div class="c-d ' + (d.red ? 'red' : '') + '">' + h(d.text) + '</div></div></div>';
    }).join('');
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Cancel</button><div class="sh-title">' + (items.length > 1 ? 'Update ' + items.length + ' Tasks' : 'Update Task') + '</div><button class="nb strong right" data-sh="applyEdits">Apply</button></div>' +
      '<div class="sh-body">' + (heard ? '<div class="heard">✦ Heard: <b>“' + h(heard) + '”</b></div>' : '') + '<div class="card-list">' + body + '</div></div>', 'edits', { items: items });
  }
  function applyEdits() {
    var snapshot = clone(state.tasks), n = 0;
    sheetCtx.items.forEach(function (x) {
      if (!x.on) return;
      var e = x.e, t = findTask(e.id); if (!t) return;
      n++;
      if (e.delete) { state.tasks = state.tasks.filter(function (y) { return y.id !== t.id; }); return; }
      if ('due' in e) { t.due = e.due; t.hasTime = !!e.hasTime; if (t.due && t.remind == null) t.remind = true; }
      ['title', 'priority', 'person', 'company', 'department', 'repeat'].forEach(function (k) { if (k in e) t[k] = e[k]; });
      if (e.company === 'Personal') t.department = null;
      if (e.notes) t.notes = (t.notes ? t.notes + '\n' : '') + e.notes;
      if (e.done) {
        if (t.repeat) { state.tasks.push(Object.assign(clone(t), { id: newId(), done: true, doneAt: Date.now(), repeat: null, repeatOf: t.id, focus: false })); t.due = P.nextDue(t.due, t.repeat, new Date(), S().weekend); }
        else { t.done = true; t.doneAt = Date.now(); t.focus = false; }
      }
    });
    persist(); closeSheet(); renderAll();
    call('vibrate', 'success');
    toast(n > 1 ? 'Updated ' + n + ' tasks' : 'Task updated', 'Undo', function () { state.tasks = snapshot; persist(); renderAll(); });
  }
  function openAnswer(r, heard) {
    var now = new Date(), list = r.answerIds.map(findTask).filter(Boolean);
    openSheet('<div class="grabber"></div><div class="sh-nav"><div class="sh-title">Answer</div><button class="nb strong right" data-sh="close">Done</button></div>' +
      '<div class="sh-body">' + (heard ? '<div class="heard">✦ You asked: <b>“' + h(heard) + '”</b></div>' : '') +
      '<div class="answer">' + h(r.answer || 'I couldn’t find anything for that.') + '</div>' +
      (list.length ? '<div class="card-list" id="answerList">' + list.map(function (t) { return rowHtml(t, now, true); }).join('') + '</div>' : '') + '</div>', 'answer');
  }

  function openRetry(msg) {
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Cancel</button><div class="sh-title">Couldn’t reach Gemini</div></div>' +
      '<div class="sh-body"><div class="heard">' + h(friendlyErr(msg)) + ' Your recording is kept, so you can try again.</div>' +
      '<button class="btn fill block" data-sh="retryAudio">Try again</button></div>', 'retry');
  }
  function friendlyErr(msg) {
    msg = String(msg || '');
    if (/No connection|Unable to resolve|timed? ?out/i.test(msg)) return 'No internet connection.';
    if (/API key|API_KEY_INVALID|HTTP 403/i.test(msg)) return 'The API key was rejected. Check it in Settings.';
    if (/HTTP 429|quota|RESOURCE_EXHAUSTED/i.test(msg)) return 'The free Gemini limit is used up for now.';
    if (/HTTP 5\d\d/.test(msg)) return 'Gemini is busy right now.';
    return 'Something went wrong (' + msg.slice(0, 80) + ').';
  }

  // ---------- Gemini ----------
  function openCtx() {
    return state.tasks.filter(function (t) { return !t.done; }).sort(byDue).slice(0, 120);
  }
  function geminiCall(kind, payload, cb, retried) {
    var id = 'g' + (++reqSeq);
    var timer = setTimeout(function () { if (pending[id]) { delete pending[id]; cb(false, 'No connection: timed out'); } }, kind === 'audio' ? 90000 : 30000);
    pending[id] = function (ok, text) {
      clearTimeout(timer);
      if (!ok && !retried && /HTTP 404|not found for API|is not supported/i.test(text)) {
        fixModel(function (m) { if (m) geminiCall(kind, payload, cb, true); else cb(false, text); });
        return;
      }
      cb(ok, text);
    };
    if (kind === 'audio') call('geminiAudio', id, S().apiKey, S().model || 'gemini-flash-latest', payload);
    else call('gemini', id, S().apiKey, S().model || 'gemini-flash-latest', JSON.stringify(payload));
  }
  function fixModel(done) {
    var id = 'm' + (++reqSeq);
    pending[id] = function (ok, text) {
      var m = null;
      if (ok) { try { m = P.pickModel(text); } catch (e) {} }
      if (m && m !== S().model) { S().model = m; persist(); done(m); } else done(null);
    };
    call('listModels', id, S().apiKey);
  }
  function postFix(t) {
    if (!t.company && t.department && t.department !== 'Misc' && S().defaultWorkCompany) t.company = S().defaultWorkCompany;
    return t;
  }
  function handleAi(r, source, heard, mode) {
    if (r.action === 'edit' && r.edits.length) { openEdits(r.edits, heard); return true; }
    if (r.action === 'ask') { openAnswer(r, heard); return true; }
    if (r.tasks.length) { openReview(r.tasks.map(postFix), source, mode || 'list', true, heard); return true; }
    return false;
  }

  // ---------- capture ----------
  function process(text, source) {
    text = String(text || '').trim();
    if (!text) return;
    var now = new Date(), fixed = P.applyFixes(text, S().fixes), local = P.parseInput(fixed, now, S());
    if (!aiReady() || navigator.onLine === false) { openReview(local.tasks, source, local.mode, false, fixed); return; }
    showThinking(local.mode === 'chat' ? 'Reading the chat' : 'Understanding');
    geminiCall('text', P.geminiBody(fixed, local.mode === 'chat' ? 'chat' : 'text', now, S(), openCtx()), function (ok, raw) {
      if (!sheetCtx || sheetCtx.type !== 'loading') return;
      if (ok) { try { if (handleAi(P.parseGemini(raw, now, S()), source, fixed, local.mode)) return; } catch (e) { console.log(e); } }
      openReview(local.tasks, source, local.mode, false, fixed);
      if (!ok) toast(friendlyErr(raw) + ' Sorted offline.');
    });
  }

  // ---------- voice ----------
  function startVoice() {
    if (voice.active) return;
    if (sheetCtx) closeSheet();
    closeDrawer();
    var useAi = aiReady() && S().voiceEngine !== 'offline' && navigator.onLine !== false;
    voice.mode = useAi ? 'record' : 'listen';
    App._mode = voice.mode;
    voice.active = true;
    var v = $('voice');
    v.classList.remove('hidden', 'thinking');
    $('vMode').textContent = useAi ? '✦ Listening with Gemini' : 'Listening';
    $('vLive').className = 'v-live hint';
    $('vLive').textContent = 'Take your time. Tap Done when you’re finished.';
    $('vDone').disabled = false;
    $('vTime').textContent = '0:00';
    voice.start = Date.now();
    clearInterval(voice.timer);
    voice.timer = setInterval(function () {
      var s = Math.floor((Date.now() - voice.start) / 1000);
      $('vTime').textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
      if (s >= 300) finishVoice();
    }, 250);
    call('vibrate', 'light');
    call('voiceStart', voice.mode, S().voiceLang || '');
  }
  function finishVoice() {
    if (!voice.active || $('vDone').disabled) return;
    clearInterval(voice.timer);
    $('vDone').disabled = true;
    $('voice').classList.add('thinking');
    $('vOrb').style.setProperty('--lv', 0);
    $('vMode').textContent = voice.mode === 'record' ? '✦ Understanding' : 'Finishing';
    call('voiceStop');
  }
  function hideVoice() {
    voice.active = false;
    clearInterval(voice.timer);
    $('voice').classList.add('hidden');
    $('voice').classList.remove('thinking');
  }
  function cancelVoice() { call('voiceCancel'); hideVoice(); }
  function sendAudio() {
    var now = new Date();
    voice.lastPrompt = P.geminiPrompt('', 'voice', now, S(), openCtx());
    geminiCall('audio', voice.lastPrompt, function (ok, raw) {
      hideVoice();
      if (sheetCtx && sheetCtx.type === 'retry') closeSheet();
      if (!ok) { setTimeout(function () { openRetry(raw); }, sheetCtx ? 0 : 10); return; }
      try {
        var r = P.parseGemini(raw, now, S());
        if (handleAi(r, 'voice', r.transcript, 'list')) return;
        if (r.transcript) { openNoTasks(r.transcript, 'voice'); return; }
        toast('I didn’t catch anything. Try again?');
      } catch (e) { openRetry('Unexpected reply'); }
    });
  }

  // ---------- settings ----------
  function sw(on, key) { return '<button class="switch ' + (on ? 'on' : '') + '" data-s="sw" data-key="' + key + '" aria-label="toggle"></button>'; }
  function settingsHtml() {
    var s = S(), canN = call('canNotify') !== false, exact = call('exactAlarmsAllowed') !== false;
    var html = '<div class="grabber"></div><div class="sh-nav"><div class="sh-title">Settings</div><button class="nb strong right" data-sh="close">Done</button></div><div class="sh-body" id="setBody">';

    html += '<div class="fhead">Appearance</div><div class="fgroup"><div class="fblock"><div class="seg">' +
      [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(function (o) { return '<button class="' + (s.appearance === o[0] ? 'on' : '') + '" data-s="appearance" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div></div>';

    html += '<div class="fhead">Voice & Gemini</div><div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--indigo)">' + svg('sparkle') + '</span><div>Use Gemini<small>' + (s.apiKey ? 'Key saved' : 'Add a free API key below') + '</small></div></div>' + sw(s.ai, 'ai') + '</div>' +
      '<div class="fblock"><input class="txt" type="password" data-set="apiKey" placeholder="Paste your Gemini API key" value="' + h(s.apiKey) + '" autocomplete="off"></div>' +
      '<div class="frow"><div class="k">Model</div><input class="inl" data-set="model" value="' + h(s.model) + '"></div>' +
      '<div class="frow"><div class="k">Voice</div><div class="seg" style="width:230px">' +
      [['auto', 'Gemini first'], ['offline', 'Phone only']].map(function (o) { return '<button class="' + (s.voiceEngine === o[0] ? 'on' : '') + '" data-s="voiceEngine" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="frow"><div class="k">Phone voice language</div><select class="inl" data-set="voiceLang">' +
      [['', 'Phone default'], ['en-IN', 'English (India)'], ['en-US', 'English (US)'], ['ne-NP', 'Nepali']].map(function (o) { return '<option value="' + o[0] + '"' + (s.voiceLang === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="frow"><button class="link" data-s="testAi">Test Gemini</button><span class="v" id="aiResult" style="font-size:14px"></span></div></div>' +
      '<div class="ffoot">With Gemini, the app records you and Gemini writes it down using your work words, so you can pause as long as you like. Offline, it uses the phone’s own speech recognition. On Google’s free tier, what you send may be used to improve Google’s products.</div>';

    html += '<div class="fhead">Word fixes</div><div class="fgroup">' + s.fixes.map(function (f, i) {
      return '<div class="fblock"><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><input class="txt" style="flex:1;font-weight:600" data-fix="to" data-i="' + i + '" value="' + h(f.to) + '" placeholder="Correct word">' +
        '<button class="nav-icon" style="color:var(--red)" data-s="delFix" data-i="' + i + '" aria-label="Remove">' + svg('trash') + '</button></div>' +
        '<textarea class="txt" rows="2" data-fix="from" data-i="' + i + '" placeholder="What it hears instead, separated by commas">' + h((Array.isArray(f.from) ? f.from : []).join(', ')) + '</textarea></div>';
    }).join('') + '<div class="frow"><button class="link" data-s="addFix">Add a word</button></div></div>' +
      '<div class="ffoot">When speech comes out wrong, it’s replaced with the correct word. Gemini is told these words too.</div>';

    html += '<div class="fhead">People</div><div class="fgroup">' + s.people.map(function (p, i) {
      return '<div class="frow"><input class="inl" style="text-align:left;flex:1;color:var(--label)" data-person="name" data-i="' + i + '" value="' + h(p.name) + '" placeholder="Name">' +
        '<input class="inl" style="width:150px" type="tel" data-person="phone" data-i="' + i + '" value="' + h(p.phone || '') + '" placeholder="WhatsApp no.">' +
        '<button class="nav-icon" style="color:var(--red);width:34px" data-s="delPerson" data-i="' + i + '" aria-label="Remove">' + svg('x') + '</button></div>';
    }).join('') + '<div class="frow"><button class="link" data-s="addPerson">Add person</button></div></div>' +
      '<div class="ffoot">Names help voice recognition and hand-offs. Add numbers with the country code (for example 97798…) to send tasks straight to their WhatsApp.</div>';

    html += '<div class="fhead">Reminders</div><div class="fgroup">' +
      '<div class="frow"><div class="k">Notifications</div>' + (canN ? '<span class="v" style="color:var(--green)">On</span>' : '<button class="btn sm" data-s="allowNotify">Turn on</button>') + '</div>' +
      '<div class="frow"><div class="k">Exact-time alarms</div>' + (exact ? '<span class="v" style="color:var(--green)">On</span>' : '<button class="btn sm" data-s="exact">Turn on</button>') + '</div>' +
      '<div class="frow"><div class="k">Default time</div><input class="inl" type="time" data-set="defaultTime" value="' + h(s.defaultTime) + '"></div>' +
      '<div class="frow"><button class="link" data-s="test">Send a test reminder</button></div>' +
      '<div class="frow"><button class="link" data-s="appSettings">Open App info</button></div></div>' +
      '<div class="ffoot">On Xiaomi and Redmi, open App info, turn on Autostart and set Battery saver to No restrictions so reminders always arrive.</div>';

    html += '<div class="fhead">Morning briefing</div><div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--orange)">' + svg('today') + '</span><div>Daily summary<small>Today’s tasks and anything overdue, in one notification</small></div></div>' + sw(s.briefing, 'briefing') + '</div>' +
      '<div class="frow"><div class="k">Time</div><input class="inl" type="time" data-set="briefingTime" value="' + h(s.briefingTime || '08:00') + '"></div></div>';

    html += '<div class="fhead">Sorting</div><div class="fgroup">' +
      '<div class="fblock"><div style="font-size:15px;color:var(--label-2);margin-bottom:8px">Company for work tasks that don’t name one</div><div class="pills">' +
      ['OrderQ', 'ScreenQ', 'eSrijana', ''].map(function (c) { return '<button class="pill ' + (s.defaultWorkCompany === c ? 'on' : '') + '" style="--pc:' + (c ? coColor(c) : 'var(--gray)') + '" data-s="defco" data-v="' + c + '">' + (c || 'Ask me') + '</button>'; }).join('') + '</div></div>' +
      '<div class="fblock"><div style="font-size:15px;color:var(--label-2);margin-bottom:8px">Weekend (skipped by “workdays”)</div><div class="pills">' +
      DAYS.map(function (d, i) { return '<button class="pill ' + (s.weekend.indexOf(i) >= 0 ? 'on' : '') + '" data-s="weekend" data-v="' + i + '">' + d + '</button>'; }).join('') + '</div></div>' +
      '<div class="frow"><div class="k"><div>Auto-add voice tasks<small>Adds after 3 seconds when it’s sure</small></div></div>' + sw(s.autoSave, 'autoSave') + '</div></div>';

    html += '<div class="fhead">Keywords</div><div class="fgroup">';
    P.COMPANIES.forEach(function (c) {
      html += '<details class="kw"><summary><span style="width:10px;height:10px;border-radius:50%;background:' + coColor(c) + '"></span>' + c + '</summary><textarea class="txt" rows="3" data-kw="companies" data-name="' + c + '">' + h((s.keywords.companies[c] || []).join(', ')) + '</textarea></details>';
    });
    P.DEPTS.forEach(function (d) {
      if (d === 'Misc') return;
      html += '<details class="kw"><summary><span style="width:10px;height:10px;border-radius:50%;background:' + DEPT_COLORS[d] + '"></span>' + h(d) + '</summary><textarea class="txt" rows="3" data-kw="departments" data-name="' + h(d) + '">' + h((s.keywords.departments[d] || []).join(', ')) + '</textarea></details>';
    });
    html += '<div class="frow"><button class="link" data-s="resetKw">Reset keywords</button></div></div><div class="ffoot">Words that send a task to a company or department. Add client names and product words.</div>';

    var lb = call('lastBackup') || '';
    html += '<div class="fhead">Backup</div><div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--blue)">' + svg('folder') + '</span><div>Daily auto-backup<small>' + (lb ? 'Last backup: ' + h(lb) : 'Saved to Downloads › VoiceTasks') + '</small></div></div>' + sw(s.autoBackup, 'autoBackup') + '</div>' +
      '<div class="frow"><button class="link" data-s="backupNow">Back up now</button></div>' +
      '<div class="frow"><button class="link" data-s="export">Export a copy…</button></div><div class="frow"><button class="link" data-s="import">Restore from a backup…</button></div></div>' +
      '<div class="ffoot">Tasks live only on this device. Daily backups go to Downloads › VoiceTasks (the last 14 are kept) and never include your API key.</div>';
    html += '<div class="center" style="font-size:13px">Voice Tasks ' + h(call('version') || '') + '</div></div>';
    return html;
  }
  function openSettings() { closeDrawer(); openSheet(settingsHtml(), 'settings', { wide: true }); }
  function redrawSettings() {
    var b = $('setBody'), st = b ? b.scrollTop : 0, open = [];
    if (b) b.querySelectorAll('details.kw').forEach(function (d, i) { if (d.open) open.push(i); });
    $('sheet').innerHTML = settingsHtml();
    b = $('setBody'); if (b) { b.scrollTop = st; b.querySelectorAll('details.kw').forEach(function (d, i) { if (open.indexOf(i) >= 0) d.open = true; }); }
  }
  function settingsClick(el) {
    var a = el.getAttribute('data-s'), v = el.getAttribute('data-v'), i = +el.getAttribute('data-i'), s = S();
    if (a === 'sw') {
      var k = el.getAttribute('data-key');
      if (k === 'ai' && !s.ai && !s.apiKey) { toast('Paste your API key first'); return; }
      s[k] = !s[k]; el.classList.toggle('on', s[k]); persist(); return;
    }
    if (a === 'appearance') { s.appearance = v; applyTheme(); }
    else if (a === 'voiceEngine') s.voiceEngine = v;
    else if (a === 'defco') s.defaultWorkCompany = v;
    else if (a === 'weekend') { var w = s.weekend.indexOf(+v); if (w >= 0) s.weekend.splice(w, 1); else s.weekend.push(+v); }
    else if (a === 'addFix') s.fixes.push({ to: '', from: [] });
    else if (a === 'delFix') s.fixes.splice(i, 1);
    else if (a === 'addPerson') s.people.push({ name: '', phone: '' });
    else if (a === 'delPerson') s.people.splice(i, 1);
    else if (a === 'resetKw') { s.keywords = clone(P.DEFAULT_KEYWORDS); toast('Keywords reset'); }
    else if (a === 'allowNotify') { call('requestNotify'); setTimeout(redrawSettings, 1500); return; }
    else if (a === 'exact') { call('openExactAlarmSettings'); return; }
    else if (a === 'appSettings') { call('openAppSettings'); return; }
    else if (a === 'test') { call('testReminder'); toast('A test reminder will arrive in 10 seconds'); return; }
    else if (a === 'testAi') { testAi(); return; }
    else if (a === 'backupNow') { persist(); var r = call('backupNow'); toast(r === 'ok' ? 'Backup saved to Downloads › VoiceTasks' : 'Backup failed' + (r ? ': ' + r : '')); redrawSettings(); return; }
    else if (a === 'export') {
      var copy = clone(s); copy.apiKey = '';
      call('exportData', JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), tasks: state.tasks, settings: copy }));
      return;
    } else if (a === 'import') { call('importData'); return; }
    else return;
    persist(); redrawSettings();
    if (a === 'addPerson' || a === 'addFix') {
      var els = document.querySelectorAll(a === 'addPerson' ? '[data-person="name"]' : '[data-fix="to"]');
      if (els.length) els[els.length - 1].focus();
    }
  }
  function settingsInput(el) {
    var s = S(), key = el.getAttribute('data-set'), i = +el.getAttribute('data-i');
    if (key) {
      s[key] = el.value.trim();
      if (key === 'apiKey') { if (!s.apiKey) s.ai = false; else if (!el.dataset.touched) { s.ai = true; el.dataset.touched = '1'; } }
    } else if (el.hasAttribute('data-kw')) {
      s.keywords[el.getAttribute('data-kw')][el.getAttribute('data-name')] = el.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    } else if (el.hasAttribute('data-fix')) {
      if (el.getAttribute('data-fix') === 'to') s.fixes[i].to = el.value.trim();
      else s.fixes[i].from = el.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    } else if (el.hasAttribute('data-person')) {
      s.people[i][el.getAttribute('data-person')] = el.value.trim();
    } else return;
    persistSoon();
  }
  function testAi() {
    var out = $('aiResult');
    if (!S().apiKey) { out.textContent = 'Add a key first'; return; }
    out.textContent = 'Testing…'; out.style.color = '';
    geminiCall('text', P.geminiBody('call Ram tomorrow at 3pm about the screen cube demo', 'text', new Date(), S(), []), function (ok, raw) {
      var o = $('aiResult'); if (!o) return;
      if (!ok) { o.textContent = friendlyErr(raw); o.style.color = 'var(--red)'; return; }
      try {
        var t = P.parseGemini(raw, new Date(), S()).tasks[0];
        o.textContent = '✓ Works · “' + t.title + '”'; o.style.color = 'var(--green)';
        var mi = document.querySelector('[data-set="model"]'); if (mi) mi.value = S().model;
      } catch (e) { o.textContent = 'Unexpected reply'; }
    });
  }

  // ---------- theme ----------
  function applyTheme() {
    var a = S().appearance, dark = a === 'dark' || (a === 'auto' && !!call('systemDark'));
    document.documentElement.classList.toggle('dark', dark);
    call('setBars', dark);
  }

  // ---------- toast ----------
  function toast(msg, label, fn, ms) {
    var el = $('toast');
    el.innerHTML = '<span>' + h(msg) + '</span>' + (label ? '<button>' + h(label) + '</button>' : '');
    el.classList.remove('hidden');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    if (label) el.querySelector('button').onclick = function () { el.classList.add('hidden'); fn(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, ms || (label ? 5000 : 2600));
  }

  // ---------- drawer ----------
  function openDrawer() { document.body.classList.add('drawer'); }
  function closeDrawer() { document.body.classList.remove('drawer'); }
  function selectList(id) {
    state.list = id; state.dept = 'all';
    closeDrawer();
    $('scroller').scrollTop = 0;
    renderSidebar(); renderMain();
  }

  // ---------- swipe on rows ----------
  function bindSwipe(container) {
    var st = null;
    function reset(wrap) {
      if (!wrap) return;
      wrap.querySelector('.row').style.transform = '';
      wrap.classList.remove('open');
      setTimeout(function () { if (!wrap.classList.contains('open')) wrap.querySelectorAll('.swipe-left-bg,.swipe-actions').forEach(function (x) { x.classList.add('hidden'); }); }, 300);
    }
    function closeOthers(except) { container.querySelectorAll('.row-wrap.open').forEach(function (w) { if (w !== except) reset(w); }); }
    container.addEventListener('pointerdown', function (e) {
      var row = e.target.closest('.row');
      if (!row || e.target.closest('button') || !row.parentNode.querySelector('.swipe-actions')) { st = null; return; }
      var wrap = row.parentNode;
      st = { x: e.clientX, y: e.clientY, row: row, wrap: wrap, mode: null, base: wrap.classList.contains('open') ? -168 : 0, dx: 0, id: e.pointerId };
    });
    container.addEventListener('pointermove', function (e) {
      if (!st) return;
      var mx = e.clientX - st.x, my = e.clientY - st.y;
      if (!st.mode) {
        if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.4) {
          st.mode = 'h'; st.row.classList.add('dragging'); closeOthers(st.wrap);
          try { st.row.setPointerCapture(st.id); } catch (er) {}
        } else if (Math.abs(my) > 10) { st = null; return; } else return;
      }
      st.dx = Math.max(-220, Math.min(160, st.base + mx));
      st.row.style.transform = 'translateX(' + st.dx + 'px)';
      st.wrap.querySelector('.swipe-left-bg').classList.toggle('hidden', st.dx <= 0);
      st.wrap.querySelector('.swipe-actions').classList.toggle('hidden', st.dx >= 0);
    });
    function end() {
      if (!st) return;
      var s = st; st = null;
      if (s.mode !== 'h') return;
      ignoreClick = Date.now();
      s.row.classList.remove('dragging');
      var id = s.wrap.getAttribute('data-id');
      if (s.dx > 90) { s.row.style.transform = 'translateX(100%)'; setTimeout(function () { var t = findTask(id); if (t) completeTask(t); }, 220); }
      else if (s.dx < -70) { s.row.style.transform = 'translateX(-168px)'; s.wrap.classList.add('open'); }
      else reset(s.wrap);
    }
    container.addEventListener('pointerup', end);
    container.addEventListener('pointercancel', end);
    document.addEventListener('pointerdown', function (e) { if (!e.target.closest('.row-wrap.open')) closeOthers(null); }, true);
  }

  // ---------- events ----------
  function onRowClick(e, inSheet) {
    if (Date.now() - ignoreClick < 350) return true;
    var wrap = e.target.closest('.row-wrap'); if (!wrap) return false;
    var id = wrap.getAttribute('data-id'), t = findTask(id); if (!t) return true;
    var sa = e.target.closest('[data-sa]');
    if (sa) { if (sa.getAttribute('data-sa') === 'del') deleteTask(id); else laterTask(id); return true; }
    if (e.target.closest('[data-act="complete"]')) {
      var row = wrap.querySelector('.row');
      if (!t.done) { row.classList.add('completing'); call('vibrate', 'light'); setTimeout(function () { completeTask(t); }, 420); }
      else completeTask(t);
      return true;
    }
    if (e.target.closest('[data-act="focus"]')) { toggleFocus(id); return true; }
    if (inSheet) closeSheet();
    openTask(id);
    return true;
  }

  function bind() {
    document.addEventListener('click', function (e) {
      var l = e.target.closest('[data-list]');
      if (l && !e.target.closest('#sheet')) { selectList(l.getAttribute('data-list')); return; }
      if (e.target.closest('[data-nav="settings"]')) { openSettings(); }
    });
    $('btnSettingsNarrow').addEventListener('click', openSettings);
    $('btnMenu').addEventListener('click', openDrawer);
    $('drawerScrim').addEventListener('click', closeDrawer);
    $('chips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dept]'); if (!b) return;
      state.dept = b.getAttribute('data-dept'); renderMain();
    });
    $('list').addEventListener('click', function (e) {
      if (Date.now() - ignoreClick < 350) return;
      var c = e.target.closest('[data-cal]');
      if (c) {
        var a = c.getAttribute('data-cal'), w = new Date(state.week || weekStart(new Date()).getTime());
        if (a === 'today') { state.week = weekStart(new Date()).getTime(); state.calDay = null; }
        else { w.setDate(w.getDate() + (a === 'next' ? 7 : -7)); state.week = w.getTime(); state.calDay = null; }
        renderMain(); return;
      }
      var cd = e.target.closest('[data-calday]'); if (cd) { state.calDay = +cd.getAttribute('data-calday'); renderMain(); return; }
      var ad = e.target.closest('[data-add]'); if (ad) { addOnDay(+ad.getAttribute('data-add')); return; }
      var tip = e.target.closest('[data-tip]'); if (tip) { toast(tip.getAttribute('data-tip')); return; }
      var cc = e.target.closest('.cal-card'); if (cc) { openTask(cc.getAttribute('data-id')); return; }
      onRowClick(e, false);
    });
    bindSwipe($('list'));
    bindCalDrag($('list'));
    $('scroller').addEventListener('scroll', function () { $('nav').classList.toggle('scrolled', $('scroller').scrollTop > 46); }, { passive: true });
    $('search').addEventListener('input', function (e) { state.q = e.target.value; renderMain(); });

    var input = $('input');
    function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 150) + 'px'; $('btnMic').classList.toggle('send', !!input.value.trim()); }
    input.addEventListener('input', autosize);
    $('btnMic').addEventListener('click', function () {
      var v = input.value.trim();
      if (v) { input.value = ''; autosize(); input.blur(); process(v, P.isChat(v) ? 'whatsapp' : 'text'); }
      else startVoice();
    });
    $('btnPaste').addEventListener('click', function () {
      var c = call('getClipboard') || '';
      if (!c.trim()) { toast('Copy a message first, then tap here'); return; }
      process(c, P.isChat(c) ? 'whatsapp' : 'paste');
    });

    $('vDone').addEventListener('click', finishVoice);
    $('vCancel').addEventListener('click', cancelVoice);

    $('scrim').addEventListener('click', function () {
      if (!sheetCtx) return;
      if (sheetCtx.type === 'review' || sheetCtx.type === 'loading' || sheetCtx.type === 'edits') { stopCountdown(); return; }
      closeSheet();
    });

    var detail = $('detail');
    detail.addEventListener('click', function (e) {
      if (e.target.closest('[data-detail="close"]')) { state.selected = null; renderMain(); renderDetail(); return; }
      if (e.target.closest('.row-wrap')) { onRowClick(e, false); return; }
      var a = e.target.closest('[data-a]');
      if (a && state.selected) handleEditAction(findTask(state.selected), a);
    });
    detail.addEventListener('input', function (e) { if (state.selected) handleEditInput(findTask(state.selected), e); });
    detail.addEventListener('change', function (e) { if (state.selected) handleEditChange(findTask(state.selected), e); });
    detail.addEventListener('keydown', function (e) { if (state.selected) handleStepKey(findTask(state.selected), e); });

    var sheet = $('sheet');
    sheet.addEventListener('pointerdown', function () { stopCountdown(); });
    sheet.addEventListener('click', function (e) {
      if (!sheetCtx) return;
      var sh = e.target.closest('[data-sh]');
      if (sh) { sheetNav(sh.getAttribute('data-sh')); return; }
      var type = sheetCtx.type;
      if (type === 'settings') { var s = e.target.closest('[data-s]'); if (s && s.tagName !== 'INPUT' && s.tagName !== 'TEXTAREA') { e.preventDefault(); settingsClick(s); } return; }
      if (type === 'answer') { onRowClick(e, true); return; }
      if (type === 'edits') {
        var ei = e.target.closest('[data-r="einc"]');
        if (ei) { var x = sheetCtx.items[+ei.getAttribute('data-i')]; x.on = !x.on; ei.classList.toggle('on', x.on); }
        return;
      }
      if (type === 'edit') { var a = e.target.closest('[data-a]'); if (a) handleEditAction(findTask(sheetCtx.id), a); return; }
      if (type === 'review') {
        var card = e.target.closest('.rcard'); if (!card) return;
        var i = +card.getAttribute('data-i'), it = sheetCtx.items[i];
        var r = e.target.closest('[data-r]');
        if (r) {
          var rr = r.getAttribute('data-r');
          if (rr === 'incl') it.selected = it.selected === false;
          else if (rr === 'expand') it.open = !it.open;
          redrawReviewCard(i); return;
        }
        var fa = e.target.closest('[data-a]');
        if (fa && formAction(it, fa, 'review')) redrawReviewCard(i);
      }
    });
    sheet.addEventListener('input', function (e) {
      if (!sheetCtx) return;
      if (sheetCtx.type === 'settings') { settingsInput(e.target); return; }
      if (sheetCtx.type === 'edit') { handleEditInput(findTask(sheetCtx.id), e); return; }
      if (sheetCtx.type === 'review') {
        var card = e.target.closest('.rcard'); if (!card) return;
        var it = sheetCtx.items[+card.getAttribute('data-i')];
        if (e.target.classList.contains('grow')) autoGrow(card);
        var f = e.target.getAttribute('data-f');
        if (f && f !== 'due' && f !== 'repeat' && f !== 'newstep') formInput(it, e.target);
      }
    });
    sheet.addEventListener('change', function (e) {
      if (!sheetCtx) return;
      if (sheetCtx.type === 'settings') { settingsInput(e.target); return; }
      if (sheetCtx.type === 'edit') { handleEditChange(findTask(sheetCtx.id), e); return; }
      if (sheetCtx.type === 'review') {
        var card = e.target.closest('.rcard'); if (!card) return;
        var i = +card.getAttribute('data-i'), it = sheetCtx.items[i], f = e.target.getAttribute('data-f');
        if (f === 'due' || f === 'repeat' || f === 'person') { formInput(it, e.target); redrawReviewCard(i); }
        else if (f === 'newstep') { if (addStep(it, e.target)) redrawReviewCard(i); }
      }
    });
    sheet.addEventListener('keydown', function (e) {
      if (!sheetCtx) return;
      if (sheetCtx.type === 'edit') { handleStepKey(findTask(sheetCtx.id), e); return; }
      if (sheetCtx.type === 'review' && e.key === 'Enter' && e.target.getAttribute('data-f') === 'newstep') {
        e.preventDefault();
        var card = e.target.closest('.rcard'), i = +card.getAttribute('data-i');
        if (addStep(sheetCtx.items[i], e.target)) { redrawReviewCard(i); var ns = $('reviewCards').querySelector('.rcard[data-i="' + i + '"] [data-f="newstep"]'); if (ns) ns.focus(); }
      }
      if (e.key === 'Enter' && e.target.classList.contains('title-field')) e.preventDefault();
    });

    var rt = null;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(renderAll, 120); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { reloadTasks(); applyTheme(); renderAll(); } });
    setInterval(function () { if (!document.hidden && !sheetCtx) renderLists(); }, 60000);
  }

  function handleEditAction(t, el) {
    if (!t) return;
    var a = el.getAttribute('data-a');
    if (a === 'toggleDone') { if (sheetCtx && sheetCtx.type === 'edit') closeSheet(); completeTask(t); return; }
    if (a === 'delete') { if (sheetCtx && sheetCtx.type === 'edit') closeSheet(); deleteTask(t.id); return; }
    if (formAction(t, el, 'edit')) editedTask(true);
  }
  function handleEditInput(t, e) {
    if (!t) return;
    var f = e.target.getAttribute('data-f');
    if (e.target.classList.contains('grow')) autoGrow(e.target.parentNode);
    if (f && f !== 'due' && f !== 'repeat' && f !== 'newstep') { formInput(t, e.target); editedTask(false); }
  }
  function handleEditChange(t, e) {
    if (!t) return;
    var f = e.target.getAttribute('data-f');
    if (f === 'due' || f === 'repeat') { formInput(t, e.target); editedTask(true); }
    else if (f === 'newstep') { if (addStep(t, e.target)) editedTask(true); }
    else if (f === 'person') editedTask(true);
  }
  function handleStepKey(t, e) {
    if (e.key === 'Enter' && e.target.getAttribute('data-f') === 'newstep') {
      e.preventDefault();
      if (addStep(t, e.target)) {
        editedTask(true);
        var root = sheetCtx && sheetCtx.type === 'edit' ? $('editBody') : $('detail');
        var ns = root && root.querySelector('[data-f="newstep"]'); if (ns) ns.focus();
      }
    }
    if (e.key === 'Enter' && e.target.classList.contains('title-field')) { e.preventDefault(); e.target.blur(); }
  }

  function sheetNav(a) {
    if (a === 'close') { closeSheet(); return; }
    if (a === 'saveReview') { stopCountdown(); saveReview(); return; }
    if (a === 'applyEdits') { applyEdits(); return; }
    if (a === 'retryAudio') {
      $('sheet').querySelector('.sh-body').innerHTML = '<div class="spinner"></div><div class="center">Trying again…</div>';
      sendAudio(); return;
    }
    if (a === 'asone') {
      var heard = sheetCtx.heard, src = sheetCtx.source;
      closeSheet();
      setTimeout(function () {
        var t = P.parseTask(heard, new Date(), S());
        if (!t.title) t.title = heard;
        openReview([postFix(t)], src, 'list', false, heard);
      }, 280);
    }
  }

  // ---------- native callbacks ----------
  window.App = {
    _mode: null,
    onVoiceLevel: function (l) { $('vOrb').style.setProperty('--lv', Math.max(0, Math.min(1, +l || 0))); },
    onVoicePartial: function (text) {
      var el = $('vLive');
      if (text) { el.className = 'v-live'; el.textContent = P.applyFixes(text, S().fixes); }
    },
    onVoiceResult: function (text) { hideVoice(); if (text && text.trim()) process(text, 'voice'); else toast('I didn’t catch that. Try again?'); },
    onAudioReady: function (ok, err) {
      if (!ok) { hideVoice(); toast(err || 'Recording failed'); return; }
      sendAudio();
    },
    onVoiceError: function (msg) { hideVoice(); toast(msg || 'Voice input isn’t available'); },
    onGemini: function (id, ok, text) { var cb = pending[id]; delete pending[id]; if (cb) cb(!!ok, text); },
    onModels: function (id, ok, text) { var cb = pending[id]; delete pending[id]; if (cb) cb(!!ok, text); },
    onShared: function (text) { if (sheetCtx) closeSheet(); process(text, P.isChat(text) ? 'whatsapp' : 'share'); },
    voice: function () { startVoice(); },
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
        if (d.settings) ['keywords', 'fixes', 'people', 'weekend'].forEach(function (k) { if (d.settings[k]) S()[k] = d.settings[k]; });
        persist(); if (sheetCtx) closeSheet(); renderAll();
        toast('Imported ' + added + ' new, ' + updated + ' updated');
      } catch (e) { toast('That file isn’t a Voice Tasks backup'); }
    },
    onSystemTheme: function () { applyTheme(); },
    reload: function () { reloadTasks(); renderAll(); },
    back: function () {
      if (voice.active) { cancelVoice(); return true; }
      if (sheetCtx) { closeSheet(); return true; }
      if (document.body.classList.contains('drawer')) { closeDrawer(); return true; }
      if (state.selected) { state.selected = null; renderMain(); renderDetail(); return true; }
      if (state.q) { state.q = ''; $('search').value = ''; renderMain(); return true; }
      if (state.list !== 'today') { selectList('today'); return true; }
      return false;
    },
    toast: function (m) { toast(m); }
  };

  // ---------- start ----------
  load();
  applyTheme();
  bind();
  render();
  if (!S().onboarded) {
    S().onboarded = true; persist();
    if (call('canNotify') === false) call('requestNotify');
  }
  var r0 = {};
  try { r0 = JSON.parse(call('ready') || '{}'); } catch (e) {}
  if (r0.shared) App.onShared(r0.shared);
  else if (r0.voice) startVoice();
})();
