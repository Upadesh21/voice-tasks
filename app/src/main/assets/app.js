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
    money: 'M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z',
    arrowIn: 'M20 5.41 18.59 4 7 15.59V9H5v10h10v-2H8.41z',
    arrowOut: 'M9 5v2h6.59L4 18.59 5.41 20 17 8.41V15h2V5z',
    doc: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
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
    { id: 'progress', name: 'Progress', icon: 'chart', color: 'var(--mint)' },
    { id: 'money', name: 'Payments', icon: 'money', color: 'var(--money)' }
  ];
  var DEPT_COLORS = { 'Mobile App': 'var(--blue)', 'Web': 'var(--teal)', 'Design/UI-UX': 'var(--purple)', 'Marketing': 'var(--orange)', 'Support': 'var(--red)', 'Onboarding': 'var(--green)', 'Business & Admin': 'var(--indigo)', 'Misc': 'var(--gray)' };
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var EARLY = [[-1, 'Default'], [0, 'None'], [15, '15 min before'], [60, '1 hour before'], [1440, '1 day before']];
  var REPEATS = [['none', 'Never'], ['daily', 'Every day'], ['workdays', 'Workdays'], ['weekly', 'Every week'], ['biweekly', 'Every 2 weeks'], ['monthly', 'Every month'], ['yearly', 'Every year']];

  // ---------- state ----------
  var state = { tasks: [], settings: defaults(), list: 'today', dept: 'all', q: '', selected: null, week: null, calDay: null, money: [], moneyTab: 'clients', moneyFilter: 'all', flash: {} };
  var sheetDraft = null, sheetCtx = null, reqSeq = 0, pending = {}, toastTimer = null, saveTimer = null, ignoreClick = 0;
  var voice = { active: false, mode: null, start: 0, timer: null, lastPrompt: null };

  function defaults() {
    return {
      ai: false, apiKey: '', model: 'gemini-flash-latest', voiceEngine: 'live', voiceLang: '', defaultTime: '09:00',
      defaultWorkCompany: 'OrderQ', autoSave: true, appearance: 'auto', weekend: [6], people: [],
      fixes: clone(P.DEFAULT_FIXES), keywords: clone(P.DEFAULT_KEYWORDS), onboarded: false,
      briefing: true, briefingTime: '08:00', autoBackup: true, accent: 'blue', density: 'comfortable', defaultEarly: 0, calSync: false, calId: 0, calName: '', noThinkingCfg: false, learned: true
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
      state.money = Array.isArray(d.money) ? d.money : [];
      var s = Object.assign(defaults(), d.settings || {});
      var def = P.DEFAULT_KEYWORDS, kw = s.keywords || {};
      kw.companies = Object.assign({}, def.companies, kw.companies || {});
      kw.departments = Object.assign({}, def.departments, kw.departments || {});
      s.keywords = kw;
      if (!Array.isArray(s.fixes)) s.fixes = clone(P.DEFAULT_FIXES);
      if (!Array.isArray(s.people)) s.people = [];
      if (!Array.isArray(s.weekend)) s.weekend = [6];
      if (s.voiceEngine === 'auto') s.voiceEngine = 'live';
      state.settings = s;
    } catch (e) { toast('Couldn’t read saved data'); }
  }
  function reloadTasks() {
    var raw = call('load') || '';
    try { var d = JSON.parse(raw); if (Array.isArray(d.tasks)) state.tasks = d.tasks; if (Array.isArray(d.money)) state.money = d.money; } catch (e) {}
  }
  function persist() {
    clearTimeout(saveTimer); saveTimer = null;
    call('save', JSON.stringify({ version: 3, tasks: state.tasks, money: state.money, settings: state.settings }));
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
    if (id === 'money') return state.money.filter(function (m) { return m.type === 'invoice' && m.status !== 'paid'; }).length || '';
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
      '<div class="row ' + (t.done ? 'done ' : '') + (state.selected === t.id ? 'sel ' : '') + (state.flash[t.id] ? 'flash' : '') + '" style="--c:' + (t.company ? coColor(t.company) : 'var(--label-3)') + '">' +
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
    var fullMain = state.list === 'calendar' || state.list === 'progress' || state.list === 'money';
    updateComposerHint();
    document.body.classList.toggle('no-detail', fullMain);
    if (fullMain) {
      renderQuickLists();
      $('chips').innerHTML = '';
      if (state.list === 'calendar') renderCalendar(); else if (state.list === 'money') renderMoney(); else renderDashboard();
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

  // ---------- payments ----------
  var MONEY_TYPES = [['in', 'Received'], ['out', 'Paid out'], ['invoice', 'Invoice']];
  var METHOD_LIST = ['Bank', 'Fonepay', 'Stripe', 'Card', 'Cash', 'PayPal', 'Zelle', 'Other'];
  function usd(cents, sign) {
    var v = (cents || 0) / 100, abs = Math.abs(v);
    var s = abs.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: abs % 1 ? 2 : 0, maximumFractionDigits: 2 });
    if (sign === '+') return '+' + s;
    if (sign === '-') return '−' + s;
    return (v < 0 ? '−' : '') + s;
  }
  function initials(name) {
    var p = String(name || '?').replace(/[^A-Za-z0-9& ]/g, ' ').trim().split(/\s+/);
    return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : (p[0] || '').charAt(1) || '')).toUpperCase();
  }
  function partyKey(n) { return String(n || '').trim().toLowerCase(); }
  function knownParties() {
    var seen = {}, out = [];
    state.money.slice().sort(function (a, b) { return (b.date || 0) - (a.date || 0); }).forEach(function (m) {
      var k = partyKey(m.party); if (k && !seen[k]) { seen[k] = 1; out.push(m.party.trim()); }
    });
    return out;
  }
  function companyForParty(name) {
    var k = partyKey(name), hit = state.money.filter(function (m) { return partyKey(m.party) === k && m.company; }).sort(function (a, b) { return b.date - a.date; })[0];
    return hit ? hit.company : null;
  }
  function clientStats() {
    var map = {};
    state.money.forEach(function (m) {
      var k = partyKey(m.party) || '(no name)';
      var c = map[k] || (map[k] = { name: m.party ? m.party.trim() : 'No name', received: 0, paidOut: 0, invoiced: 0, owed: 0, last: 0, lastIn: 0, count: 0, company: null, unpaid: 0 });
      c.count++;
      if (m.date > c.last) { c.last = m.date; if (m.company) c.company = m.company; }
      if (!c.company && m.company) c.company = m.company;
      if (m.type === 'in') { c.received += m.amount; if (m.date > c.lastIn) c.lastIn = m.date; }
      else if (m.type === 'out') c.paidOut += m.amount;
      else if (m.type === 'invoice') { c.invoiced += m.amount; if (m.status !== 'paid') { c.owed += m.amount; c.unpaid++; } }
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.owed - a.owed || b.last - a.last; });
  }
  function monthKey(ts) { var d = new Date(ts); return d.getFullYear() * 12 + d.getMonth(); }

  function renderMoney() {
    var now = new Date(), mk = monthKey(now.getTime());
    var month = state.money.filter(function (m) { return monthKey(m.date) === mk; });
    var inM = sumOf(month, 'in'), outM = sumOf(month, 'out');
    var owed = state.money.filter(function (m) { return m.type === 'invoice' && m.status !== 'paid'; }).reduce(function (a, m) { return a + m.amount; }, 0);
    var allIn = sumOf(state.money, 'in');
    $('subtitle').textContent = state.money.length ? usd(inM) + ' received in ' + now.toLocaleDateString([], { month: 'long' }) : 'Track invoices and payments';
    var html = '<div class="money-hero">' +
      '<div class="mh-card"><div class="mh-l">Received · ' + now.toLocaleDateString([], { month: 'short' }) + '</div><div class="mh-n in">' + usd(inM) + '</div></div>' +
      '<div class="mh-card"><div class="mh-l">Paid out · ' + now.toLocaleDateString([], { month: 'short' }) + '</div><div class="mh-n">' + usd(outM) + '</div></div>' +
      '<div class="mh-card"><div class="mh-l">Still owed</div><div class="mh-n ' + (owed ? 'owed' : '') + '">' + usd(owed) + '</div></div>' +
      '<div class="mh-card"><div class="mh-l">Received · all time</div><div class="mh-n">' + usd(allIn) + '</div></div></div>';
    html += '<div class="money-bar"><div class="seg money-seg">' +
      [['clients', 'Clients'], ['activity', 'Activity']].map(function (o) { return '<button class="' + (state.moneyTab === o[0] ? 'on' : '') + '" data-mtab="' + o[0] + '">' + o[1] + '</button>'; }).join('') +
      '</div><button class="btn sm fill" data-mnew="1">' + svg('plus') + ' New</button>' +
      (state.money.length ? '<button class="btn sm" data-mexport="1">Export</button>' : '') + '</div>';
    if (!state.money.length) {
      html += '<div class="empty"><div class="e-ico">' + svg('money') + '</div><b>No payments yet</b>Tap the mic and say<br>“Received $1,200 from Taaza for December”<br>or “Invoiced Yak & Spice $800 for setup”.</div>';
    } else if (state.moneyTab === 'clients') {
      var q = state.q.trim().toLowerCase();
      var clients = clientStats().filter(function (c) { return !q || c.name.toLowerCase().indexOf(q) >= 0; });
      html += '<div class="client-grid">' + clients.map(function (c) {
        var vendor = !c.received && !c.invoiced && c.paidOut;
        return '<button class="client-card" data-client="' + h(c.name) + '">' +
          '<div class="cc-top"><span class="cc-av" style="background:' + coColor(c.company) + '">' + h(initials(c.name)) + '</span>' +
          '<div class="cc-id"><div class="cc-name">' + h(c.name) + '</div><div class="cc-co">' + h(c.company || (vendor ? 'Vendor' : 'Client')) + '</div></div>' +
          (c.unpaid ? '<span class="cc-badge">' + c.unpaid + ' unpaid</span>' : '') + '</div>' +
          '<div class="cc-amt-l">' + (vendor ? 'Paid out' : 'Received') + '</div><div class="cc-amt">' + usd(vendor ? c.paidOut : c.received) + '</div>' +
          '<div class="cc-row"><span>Invoiced <b>' + usd(c.invoiced) + '</b></span><span class="' + (c.owed ? 'owed' : '') + '">Owed <b>' + usd(c.owed) + '</b></span></div>' +
          '<div class="cc-last">' + (c.lastIn ? 'Last payment ' + h(dayName(new Date(c.lastIn), now)) : 'No payments yet') + '</div></button>';
      }).join('') + '</div>';
    } else {
      var f = state.moneyFilter;
      html += '<div class="chips mchips">' + [['all', 'All'], ['in', 'Received'], ['out', 'Paid out'], ['invoice', 'Invoices'], ['unpaid', 'Unpaid']].map(function (o) {
        return '<button class="chip ' + (f === o[0] ? 'on' : '') + '" data-mfilter="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div>';
      var list = state.money.filter(function (m) {
        if (f === 'unpaid') return m.type === 'invoice' && m.status !== 'paid';
        if (f !== 'all' && m.type !== f) return false;
        var q2 = state.q.trim().toLowerCase();
        return !q2 || (m.party + ' ' + m.note + ' ' + (m.tags || []).join(' ') + ' ' + m.invoiceNo).toLowerCase().indexOf(q2) >= 0;
      }).sort(function (a, b) { return b.date - a.date || b.createdAt - a.createdAt; });
      var groups = {}, order = [];
      list.forEach(function (m) { var k = monthKey(m.date); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(m); });
      html += order.map(function (k) {
        var g = groups[k], d = new Date(g[0].date);
        return '<div class="sec"><div class="sec-h"><h3>' + h(d.toLocaleDateString([], { month: 'long', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined })) + '</h3><span class="ct">' +
          (sumOf(g, 'in') ? '<span class="in">' + usd(sumOf(g, 'in'), '+') + '</span>' : '') + (sumOf(g, 'out') ? ' · ' + usd(sumOf(g, 'out'), '-') : '') + '</span></div><div class="card-list">' +
          g.map(moneyRow).join('') + '</div></div>';
      }).join('') || '<div class="cal-empty">Nothing here.</div>';
    }
    $('list').innerHTML = '<div class="money">' + html + '</div>';
  }
  function sumOf(list, type) { return list.filter(function (m) { return m.type === type; }).reduce(function (a, m) { return a + (m.amount || 0); }, 0); }
  function moneyRow(m) {
    var icon = m.type === 'in' ? 'arrowIn' : m.type === 'out' ? 'arrowOut' : 'doc';
    var sub = [h(dayName(new Date(m.date), new Date()))];
    if (m.invoiceNo) sub.push('#' + h(m.invoiceNo));
    if (m.method) sub.push(h(m.method));
    if (m.note) sub.push(h(m.note));
    var tags = (m.tags || []).map(function (t) { return '<span class="mtag">#' + h(t) + '</span>'; }).join('');
    var amt = m.type === 'in' ? '<span class="m-amt in">' + usd(m.amount, '+') + '</span>' :
      m.type === 'out' ? '<span class="m-amt">' + usd(m.amount, '-') + '</span>' :
      '<span class="m-amt inv">' + usd(m.amount) + '</span><span class="m-status ' + (m.status === 'paid' ? 'paid' : 'unpaid') + '">' + (m.status === 'paid' ? 'Paid' : 'Unpaid') + '</span>';
    return '<button class="m-row" data-mid="' + h(m.id) + '"><span class="m-ico ' + m.type + '">' + svg(icon) + '</span>' +
      '<span class="m-main"><span class="m-party">' + h(m.party || (m.type === 'out' ? 'Expense' : 'Payment')) + '</span><span class="m-sub">' + sub.join(' · ') + '</span>' + (tags ? '<span class="m-tags">' + tags + '</span>' : '') + '</span>' +
      '<span class="m-right">' + amt + '</span></button>';
  }

  function moneyFormHtml(m) {
    var date = new Date(m.date || Date.now()), ds = date.getFullYear() + '-' + ('0' + (date.getMonth() + 1)).slice(-2) + '-' + ('0' + date.getDate()).slice(-2);
    var parties = knownParties();
    var allTags = {}; state.money.forEach(function (x) { (x.tags || []).forEach(function (t) { allTags[t] = 1; }); });
    var html = '<datalist id="partyList">' + parties.map(function (p) { return '<option value="' + h(p) + '">'; }).join('') + '</datalist>';
    html += '<div class="fgroup"><div class="fblock"><div class="seg">' + MONEY_TYPES.map(function (t) {
      return '<button class="' + (m.type === t[0] ? 'on' : '') + '" data-ma="type" data-v="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div></div>' +
      '<div class="amount-row"><span class="cur">$</span><input class="amount-in" data-mf="amount" inputmode="decimal" placeholder="0" value="' + (m.amount != null ? (m.amount / 100).toFixed(m.amount % 100 ? 2 : 0) : '') + '"></div></div>';
    html += '<div class="fgroup">' +
      '<div class="frow"><div class="k">' + (m.type === 'out' ? 'Paid to' : m.type === 'invoice' ? 'Client' : 'From') + '</div><input class="inl" data-mf="party" list="partyList" placeholder="Name" value="' + h(m.party || '') + '" style="color:var(--label)"></div>' +
      '<div class="frow"><div class="k">Date</div><input class="inl" type="date" data-mf="date" value="' + ds + '"></div>';
    if (m.type === 'invoice') {
      html += '<div class="frow"><div class="k">Invoice #</div><input class="inl" data-mf="invoiceNo" placeholder="Optional" value="' + h(m.invoiceNo || '') + '"></div>' +
        '<div class="frow"><div class="k">Status</div><div class="seg" style="width:180px">' + [['unpaid', 'Unpaid'], ['paid', 'Paid']].map(function (s) {
          return '<button class="' + ((m.status || 'unpaid') === s[0] ? 'on' : '') + '" data-ma="status" data-v="' + s[0] + '">' + s[1] + '</button>';
        }).join('') + '</div></div>';
    }
    html += '</div>';
    html += '<div class="fhead">Company</div><div class="fgroup"><div class="fblock"><div class="pills">' + P.WORK.map(function (c) {
      return '<button class="pill ' + (m.company === c ? 'on' : '') + '" style="--pc:' + coColor(c) + '" data-ma="company" data-v="' + c + '"><span class="dot"></span>' + c + '</button>';
    }).join('') + '</div></div></div>';
    if (m.type !== 'invoice') {
      html += '<div class="fhead">Method</div><div class="fgroup"><div class="fblock"><div class="pills">' + METHOD_LIST.map(function (x) {
        return '<button class="pill ' + (m.method === x ? 'on' : '') + '" data-ma="method" data-v="' + x + '">' + x + '</button>';
      }).join('') + '</div></div></div>';
    }
    var tagList = Object.keys(allTags).filter(function (t) { return (m.tags || []).indexOf(t) < 0; }).slice(0, 12);
    html += '<div class="fhead">Tags & note</div><div class="fgroup">' +
      '<div class="fblock"><div class="pills">' + (m.tags || []).map(function (t) { return '<button class="pill on" data-ma="untag" data-v="' + h(t) + '">#' + h(t) + ' ✕</button>'; }).join('') +
      tagList.map(function (t) { return '<button class="pill" data-ma="tag" data-v="' + h(t) + '">#' + h(t) + '</button>'; }).join('') +
      '<input class="tag-in" data-mf="newtag" placeholder="Add tag" enterkeyhint="done"></div></div>' +
      '<div class="fblock"><textarea class="txt" rows="2" data-mf="note" placeholder="Note (what it was for)">' + h(m.note || '') + '</textarea></div></div>';
    if (m.id) {
      html += '<div class="fgroup">' + (m.type === 'invoice' && m.status !== 'paid' ? '<div class="frow"><button class="link" data-ma="markPaid">Mark as paid and record payment</button></div>' : '') +
        '<div class="frow"><button class="link red" data-ma="delete">Delete entry</button></div></div>';
    }
    return html;
  }
  function openMoneyForm(m, opts) {
    opts = opts || {};
    var editing = !!m.id;
    sheetDraft = clone(m);
    if (!sheetDraft.tags) sheetDraft.tags = [];
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Cancel</button><div class="sh-title">' + (editing ? 'Edit Entry' : 'New Entry') + '</div><button class="nb strong right" data-sh="saveMoney">' + (editing ? 'Save' : 'Add') + '</button></div>' +
      '<div class="sh-body" id="moneyBody">' + (opts.heard ? '<div class="heard">Heard: <b>“' + h(opts.heard) + '”</b></div>' : '') + moneyFormHtml(sheetDraft) + '</div>', 'money', { id: m.id || null, heard: opts.heard });
    if (!editing && sheetDraft.amount == null) setTimeout(function () { var a = $('sheet').querySelector('.amount-in'); if (a) a.focus(); }, 350);
  }
  function redrawMoneyForm() {
    var b = $('moneyBody'); if (!b) return;
    var st = b.scrollTop, heard = sheetCtx.heard;
    b.innerHTML = (heard ? '<div class="heard">Heard: <b>“' + h(heard) + '”</b></div>' : '') + moneyFormHtml(sheetDraft);
    b.scrollTop = st;
  }
  function moneyAction(el) {
    var a = el.getAttribute('data-ma'), v = el.getAttribute('data-v'), m = sheetDraft;
    if (a === 'type') { m.type = v; if (v === 'invoice' && !m.status) m.status = 'unpaid'; }
    else if (a === 'status') m.status = v;
    else if (a === 'company') m.company = m.company === v ? null : v;
    else if (a === 'method') m.method = m.method === v ? '' : v;
    else if (a === 'tag') m.tags.push(v);
    else if (a === 'untag') m.tags = m.tags.filter(function (t) { return t !== v; });
    else if (a === 'delete') { var id = sheetCtx.id; closeSheet(); deleteMoney(id); return; }
    else if (a === 'markPaid') { var mid = sheetCtx.id; closeSheet(); markInvoicePaid(mid); return; }
    redrawMoneyForm();
  }
  function moneyInput(el) {
    var f = el.getAttribute('data-mf'), m = sheetDraft;
    if (f === 'amount') { var v = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); m.amount = isNaN(v) ? null : Math.round(v * 100); }
    else if (f === 'party') { m.party = el.value; if (!m.company) { var c = companyForParty(el.value); if (c) { m.company = c; } } }
    else if (f === 'date') { var p = /^(\d{4})-(\d{2})-(\d{2})/.exec(el.value); if (p) m.date = new Date(+p[1], +p[2] - 1, +p[3]).getTime(); }
    else if (f === 'invoiceNo') m.invoiceNo = el.value.trim();
    else if (f === 'note') m.note = el.value;
  }
  function addTagFromInput(el) {
    var t = el.value.replace(/^#/, '').trim().toLowerCase();
    if (t && sheetDraft.tags.indexOf(t) < 0) sheetDraft.tags.push(t);
    el.value = '';
    redrawMoneyForm();
    var ti = $('sheet').querySelector('.tag-in'); if (ti) ti.focus();
  }
  function saveMoney() {
    var m = sheetDraft;
    if (!m.amount) { toast('Enter an amount'); return; }
    m.party = String(m.party || '').trim();
    var rec = {
      id: m.id || newId(), type: m.type, amount: m.amount, party: m.party, company: m.company || null, date: m.date || sod(new Date()).getTime(),
      method: m.type === 'invoice' ? '' : (m.method || ''), note: String(m.note || '').trim(), tags: m.tags || [], invoiceNo: m.type === 'invoice' ? (m.invoiceNo || '') : (m.invoiceNo || ''),
      status: m.type === 'invoice' ? (m.status || 'unpaid') : null, paidEntryId: m.paidEntryId || null, createdAt: m.createdAt || Date.now()
    };
    var idx = -1;
    state.money.forEach(function (x, i) { if (x.id === rec.id) idx = i; });
    if (idx >= 0) state.money[idx] = rec; else state.money.push(rec);
    persist(); closeSheet(); renderAll(); call('vibrate', 'success');
    toast((idx >= 0 ? 'Saved · ' : (rec.type === 'in' ? 'Received ' : rec.type === 'out' ? 'Paid out ' : 'Invoice ')) + usd(rec.amount) + (rec.party ? (rec.type === 'out' ? ' to ' : rec.type === 'invoice' ? ' · ' : ' from ') + rec.party : ''));
  }
  function deleteMoney(id) {
    var idx = -1;
    state.money.forEach(function (x, i) { if (x.id === id) idx = i; });
    if (idx < 0) return;
    var removed = state.money.splice(idx, 1)[0];
    persist(); renderAll();
    toast('Entry deleted', 'Undo', function () { state.money.splice(idx, 0, removed); persist(); renderAll(); });
  }
  function markInvoicePaid(id) {
    var inv = state.money.filter(function (x) { return x.id === id; })[0]; if (!inv) return;
    var pay = { id: newId(), type: 'in', amount: inv.amount, party: inv.party, company: inv.company, date: sod(new Date()).getTime(), method: '', note: (inv.note ? inv.note + ' · ' : '') + (inv.invoiceNo ? 'Invoice #' + inv.invoiceNo : 'Invoice paid'), tags: (inv.tags || []).slice(), invoiceNo: inv.invoiceNo, status: null, createdAt: Date.now(), forInvoice: inv.id };
    state.money.push(pay); inv.status = 'paid'; inv.paidEntryId = pay.id;
    persist(); renderAll(); call('vibrate', 'success');
    toast('Paid · ' + usd(inv.amount) + ' recorded', 'Undo', function () {
      state.money = state.money.filter(function (x) { return x.id !== pay.id; }); inv.status = 'unpaid'; inv.paidEntryId = null; persist(); renderAll();
    });
  }
  function openClient(name) {
    var k = partyKey(name), now = new Date();
    var entries = state.money.filter(function (m) { return (partyKey(m.party) || '(no name)') === k; }).sort(function (a, b) { return b.date - a.date; });
    var c = clientStats().filter(function (x) { return partyKey(x.name) === k || (k === '(no name)' && x.name === 'No name'); })[0];
    if (!c) return;
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Close</button><div class="sh-title">' + h(c.name) + '</div><button class="nb strong right" data-sh="clientAdd">Add</button></div>' +
      '<div class="sh-body"><div class="client-head"><span class="cc-av big" style="background:' + coColor(c.company) + '">' + h(initials(c.name)) + '</span><div><div class="ch-name">' + h(c.name) + '</div><div class="cc-co">' + h(c.company || 'Client') + ' · ' + plural(c.count, 'entry').replace('entrys', 'entries') + '</div></div></div>' +
      '<div class="money-hero three"><div class="mh-card"><div class="mh-l">Received</div><div class="mh-n in">' + usd(c.received) + '</div></div>' +
      '<div class="mh-card"><div class="mh-l">Invoiced</div><div class="mh-n">' + usd(c.invoiced) + '</div></div>' +
      '<div class="mh-card"><div class="mh-l">Owed</div><div class="mh-n ' + (c.owed ? 'owed' : '') + '">' + usd(c.owed) + '</div></div></div>' +
      (c.paidOut ? '<div class="ffoot" style="margin:-6px 4px 14px">Paid out to them: ' + usd(c.paidOut) + '</div>' : '') +
      '<div class="card-list" id="clientList">' + entries.map(moneyRow).join('') + '</div></div>', 'client', { client: c.name, company: c.company });
  }
  function processMoney(text, source) {
    text = String(text || '').trim(); if (!text) return;
    var m = P.parseMoney(text, new Date(), S());
    if (!m.company && m.party) m.company = companyForParty(m.party);
    if (m.party) { var known = knownParties().filter(function (p) { return partyKey(p) === partyKey(m.party); })[0]; if (known) m.party = known; }
    delete m.original;
    openMoneyForm(m, { heard: source === 'voice' ? text : '' });
  }
  function exportMoneyCsv() {
    var rows = [['Date', 'Type', 'Amount (USD)', 'Client / Payee', 'Company', 'Method', 'Invoice #', 'Status', 'Tags', 'Note']];
    state.money.slice().sort(function (a, b) { return a.date - b.date; }).forEach(function (m) {
      var d = new Date(m.date);
      rows.push([d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), { in: 'Received', out: 'Paid out', invoice: 'Invoice' }[m.type],
        ((m.type === 'out' ? -1 : 1) * m.amount / 100).toFixed(2), m.party, m.company || '', m.method || '', m.invoiceNo || '', m.status || '', (m.tags || []).join(' '), m.note || '']);
    });
    var csv = rows.map(function (r) { return r.map(function (x) { x = String(x == null ? '' : x); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(','); }).join('\n');
    call('exportFile', 'voice-tasks-payments.csv', 'text/csv', csv);
  }

  // ---------- 1.3 polish helpers ----------
  var ACCENTS = {
    blue: ['#007aff', '#0a84ff'], indigo: ['#5856d6', '#5e5ce6'], purple: ['#af52de', '#bf5af2'], pink: ['#ff2d55', '#ff375f'],
    red: ['#ff3b30', '#ff453a'], orange: ['#ff9500', '#ff9f0a'], green: ['#34c759', '#30d158'], teal: ['#30b0c7', '#40c8e0'], graphite: ['#48484a', '#98989d']
  };
  function hexA(hex, a) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex); if (!m) return hex;
    return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')';
  }
  function updateComposerHint() {
    var inp = $('input'); if (!inp) return;
    inp.placeholder = state.list === 'money' ? 'Received $500 from Taaza for December…' : 'New task, or paste a chat';
    updatePreview(inp.value);
  }
  function updatePreview(text) {
    var el = $('preview'); if (!el) return;
    text = String(text || '');
    if (!text.trim()) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    var chips = [];
    if (state.list === 'money') {
      var m = P.parseMoney(text, new Date(), S());
      chips.push('<span class="pv ' + (m.type === 'in' ? 'pv-in' : '') + '">' + svg(m.type === 'in' ? 'arrowIn' : m.type === 'out' ? 'arrowOut' : 'doc') + { in: 'Received', out: 'Paid out', invoice: 'Invoice' }[m.type] + '</span>');
      if (m.amount) chips.push('<span class="pv strong">' + usd(m.amount) + '</span>');
      if (m.party) chips.push('<span class="pv">' + svg('person') + h(m.party) + '</span>');
      chips.push('<span class="pv">' + svg('today') + h(dayName(new Date(m.date), new Date())) + '</span>');
      (m.tags || []).forEach(function (t) { chips.push('<span class="pv">#' + h(t) + '</span>'); });
    } else if (P.isChat(text)) {
      chips.push('<span class="pv">' + svg('chat') + 'WhatsApp chat · I’ll pick out the tasks</span>');
    } else {
      var lines = P.splitTasks(text), t = P.parseTask(lines[0] || text, new Date(), S());
      if (lines.length > 1) chips.push('<span class="pv strong">' + lines.length + ' tasks</span>');
      if (t.due) chips.push('<span class="pv">' + svg('today') + h(fmtDue(t.due, t.hasTime)) + '</span>');
      if (t.company) chips.push('<span class="pv co" style="--pc:' + coColor(t.company) + '">' + h(t.company) + (t.department && t.department !== 'Misc' ? ' · ' + h(t.department) : '') + '</span>');
      if (t.person) chips.push('<span class="pv">' + svg('person') + h(t.person) + '</span>');
      if (t.priority) chips.push('<span class="pv urgent">' + svg('flag') + 'Urgent</span>');
      if (t.repeat) chips.push('<span class="pv">' + svg('repeat') + h(P.repeatLabel(t.repeat)) + '</span>');
    }
    if (!chips.length) { el.classList.add('hidden'); return; }
    el.innerHTML = chips.join('');
    el.classList.remove('hidden');
  }
  function learnFromEdit(before, after) {
    var a = String(before).trim().split(/\s+/), b = String(after).trim().split(/\s+/);
    var i = 0; while (i < a.length && i < b.length && a[i].toLowerCase() === b[i].toLowerCase()) i++;
    var j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j].toLowerCase() === b[b.length - 1 - j].toLowerCase()) j++;
    var oldP = a.slice(i, a.length - j).join(' ').replace(/[^\w\s'&-]/g, '').trim();
    var newP = b.slice(i, b.length - j).join(' ').replace(/[^\w\s'&-]/g, '').trim();
    if (!oldP || !newP || oldP.split(' ').length > 3 || newP.split(' ').length > 3) return;
    if (oldP.toLowerCase() === newP.toLowerCase() || /\d/.test(oldP + newP) || oldP.length < 3) return;
    var fixes = S().fixes, hit = fixes.filter(function (f) { return String(f.to).toLowerCase() === newP.toLowerCase(); })[0];
    var low = oldP.toLowerCase();
    if (hit) { if (hit.from.map(function (x) { return x.toLowerCase(); }).indexOf(low) >= 0) return; hit.from.push(low); }
    else { hit = { to: newP, from: [low] }; fixes.push(hit); }
    persist();
    setTimeout(function () {
      toast('Learned: “' + oldP + '” → ' + newP, 'Undo', function () {
        hit.from = hit.from.filter(function (x) { return x !== low; });
        if (!hit.from.length) S().fixes = S().fixes.filter(function (f) { return f !== hit; });
        persist();
      });
    }, 2800);
  }
  function maybeCelebrate() {
    var now = new Date();
    var left = state.tasks.filter(function (t) { if (t.done) return false; var b = bucket(t, now); return b === 'overdue' || b === 'today'; }).length;
    var doneToday = state.tasks.filter(function (t) { return t.done && t.doneAt && dayDiff(new Date(t.doneAt), now) === 0; }).length;
    if (left || !doneToday) return;
    confetti();
    setTimeout(function () { toast('Today is clear. Nice work!'); }, 450);
  }
  function confetti() {
    var colors = ['#ff9500', '#30b0c7', '#af52de', '#34c759', '#ff2d55', '#007aff', '#ffcc00'];
    var box = document.createElement('div'); box.className = 'confetti';
    for (var i = 0; i < 40; i++) {
      var p = document.createElement('i');
      p.style.left = (5 + Math.random() * 90) + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 0.25) + 's';
      p.style.animationDuration = (1.1 + Math.random() * 0.8) + 's';
      p.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
      p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      if (i % 3 === 0) p.style.borderRadius = '50%';
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 2400);
  }
  function loadCalendars() {
    var el = $('calPick'); if (!el) return;
    var list = [];
    try { list = JSON.parse(call('listCalendars') || '[]'); } catch (e) {}
    if (!list.length) { el.innerHTML = '<div style="font-size:15px;color:var(--label-2)">No calendars found. Make sure your Google account syncs Calendar on this tablet.</div>'; return; }
    var s = S();
    if (!s.calId || !list.some(function (c) { return c.id === s.calId; })) {
      var pick = list.filter(function (c) { return c.primary && /google/.test(c.type); })[0] || list.filter(function (c) { return /google/.test(c.type); })[0] || list[0];
      s.calId = pick.id; s.calName = pick.name; persist();
    }
    el.innerHTML = '<div style="font-size:15px;color:var(--label-2);margin-bottom:8px">Calendar</div><div class="pills">' + list.map(function (c) {
      return '<button class="pill ' + (c.id === s.calId ? 'on' : '') + '" data-s="calPick" data-v="' + c.id + '" data-name="' + h(c.name) + '">' + h(c.name) + (c.account && c.account !== c.name ? ' <span style="opacity:.6">· ' + h(c.account) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function runAction(a) {
    if (a === 'paste') {
      setTimeout(function () {
        var c = call('getClipboard') || '';
        if (!c.trim()) { toast('Copy a message first, then use Paste a chat'); return; }
        process(c, P.isChat(c) ? 'whatsapp' : 'paste');
      }, 700);
    } else if (a === 'money') {
      selectList('money');
      openMoneyForm({ type: 'in', amount: null, party: '', company: null, date: sod(new Date()).getTime(), method: '', note: '', tags: [], invoiceNo: '', status: 'unpaid' });
    } else if (a === 'today') selectList('today');
  }
  function openOnboarding() {
    if (sheetCtx) return;
    var rows = [
      ['var(--tint)', 'today', 'Just say it', 'Tap the mic and talk naturally. Pause as long as you need, then tap Done.'],
      ['var(--purple)', 'sparkle', 'It sorts itself', 'Dates, companies, departments, people and urgency are picked up for you.'],
      ['var(--orange)', 'bell', 'Never forget', 'Reminders, a morning briefing and a Today widget keep you on track.'],
      ['var(--money)', 'money', 'Payments too', 'Log invoices and money received, and see what each client owes.']
    ];
    openSheet('<div class="grabber"></div><div class="sh-body onboard"><div class="ob-icon">' + svg('check') + '</div><h2>Welcome to Voice Tasks</h2>' +
      '<div class="ob-rows">' + rows.map(function (r) {
        return '<div class="ob-row"><span class="ob-ico" style="background:' + r[0] + '">' + svg(r[1]) + '</span><div><b>' + r[2] + '</b><span>' + r[3] + '</span></div></div>';
      }).join('') + '</div>' +
      '<button class="btn fill block" data-ob="start">Get started</button><button class="btn block" style="margin-top:10px;background:transparent" data-ob="gemini">Add a Gemini key for smarter voice</button></div>', 'onboard');
  }
  function onboardAction(a) {
    S().welcomed = true; persist();
    closeSheet();
    if (a === 'gemini') setTimeout(openSettings, 300);
  }
  function bindPolish() {
    function net() { var off = navigator.onLine === false; $('offline').classList.toggle('hidden', !off); }
    window.addEventListener('online', net); window.addEventListener('offline', net); net();
    // swipe a sheet down to close it (phones)
    var sheet = $('sheet'), drag = null;
    sheet.addEventListener('pointerdown', function (e) {
      if (window.innerWidth >= 760 || !sheetCtx) return;
      if (!e.target.closest('.grabber, .sh-nav') || e.target.closest('button, input')) return;
      drag = { y: e.clientY, dy: 0, id: e.pointerId };
      sheet.style.transition = 'none';
      try { sheet.setPointerCapture(e.pointerId); } catch (er) {}
    });
    sheet.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.dy = Math.max(0, e.clientY - drag.y);
      sheet.style.transform = 'translateY(' + drag.dy + 'px)';
    });
    function end() {
      if (!drag) return;
      var d = drag; drag = null;
      sheet.style.transition = 'transform 0.3s cubic-bezier(0.32,0.72,0,1)';
      if (d.dy > 110) { sheet.style.transform = 'translateY(100%)'; setTimeout(function () { sheet.style.transform = ''; sheet.style.transition = ''; closeSheet(); }, 230); }
      else { sheet.style.transform = ''; setTimeout(function () { sheet.style.transition = ''; }, 300); }
    }
    sheet.addEventListener('pointerup', end);
    sheet.addEventListener('pointercancel', end);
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
      '<select class="inl" data-f="repeat">' + REPEATS.map(function (r) { return '<option value="' + r[0] + '"' + (repeatKey(t.repeat) === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select></div>' +
      (t.due ? '<div class="frow"><div class="k"><span class="ico" style="background:var(--indigo)">' + svg('clock') + '</span>Early reminder</div><select class="inl" data-f="early">' +
        EARLY.map(function (e) { var cur = t.early == null ? -1 : t.early; return '<option value="' + e[0] + '"' + (cur === e[0] ? ' selected' : '') + '>' + e[1] + '</option>'; }).join('') + '</select></div>' : '') +
      (t.due && S().calSync ? '<div class="frow"><div class="k"><span class="ico" style="background:var(--blue)">' + svg('calendar') + '</span>Show in Google Calendar</div><button class="switch ' + (t.cal !== false ? 'on' : '') + '" data-a="cal" aria-label="Calendar"></button></div>' : '');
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
    if (a === 'cal') { it.cal = it.cal === false; return true; }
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
    } else if (f === 'early') {
      var ev = +el.value; if (ev < 0) delete it.early; else it.early = ev;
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
    if (t.done) maybeCelebrate();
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
  function showThinking(text, heard) {
    openSheet('<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Cancel</button><div class="sh-title">' + h(text) + '</div></div>' +
      '<div class="sh-body">' + (heard ? '<div class="heard-big">“' + h(heard) + '”</div>' : '') + '<div class="spinner"></div><div class="center">' + (heard ? 'Fixing words and sorting…' : 'Gemini is reading it…') + '</div></div>', 'loading');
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
  function openReview(items, source, mode, ai, heard, opts) {
    opts = opts || {};
    items = (items || []).map(function (it) {
      it.subtasks = (it.subtasks || []).map(function (s) { return typeof s === 'string' ? { id: newId(), text: s, done: false } : s; });
      if (it.remind == null) it.remind = true;
      if (it.selected == null) it.selected = true;
      if (source === 'voice' && it.heardTitle == null) it.heardTitle = it.title;
      return it;
    });
    if (!items.length) { openNoTasks(heard, source); return; }
    var many = items.length > 1;
    if (!many) items[0].open = true;
    var title = many ? items.length + ' Tasks' : 'New Task';
    var top = '';
    if (heard && source === 'voice') top = '<div class="heard" id="heardLine">' + (ai ? '✦ ' : '') + 'Heard: <b>“' + h(heard) + '”</b></div>';
    else if (ai) top = '<div class="heard">✦ Sorted by Gemini</div>';
    else if (mode === 'chat') top = '<div class="heard">From the chat. Untick anything you don’t need.</div>';
    var html = '<div class="grabber"></div><div class="sh-nav"><button class="nb" data-sh="close">Cancel</button><div class="sh-title">' + title + '</div><button class="nb strong right" id="saveBtn" data-sh="saveReview">Add</button></div>' +
      '<div class="countdown hidden" id="cd"></div><div class="sh-body" id="reviewBody">' + (opts.aiPending ? '<div class="ai-banner" id="aiBanner"><span class="mini-spin"></span><span>Gemini is tidying this up…</span></div>' : '') + top +
      '<div id="reviewCards">' + items.map(function (it, i) { return reviewCardHtml(it, i, many); }).join('') + '</div></div>';
    openSheet(html, 'review', { items: items, source: source, token: opts.token, aiPending: !!opts.aiPending, dirty: false });
    autoGrow($('sheet'));
    updateSaveBtn();
    if (!opts.aiPending && S().autoSave && source === 'voice' && !many && items[0].company && items[0].title) startCountdown();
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
        priority: it.priority ? 1 : 0, focus: f, repeat: it.repeat || null, person: it.person || null, early: it.early, cal: it.cal,
        subtasks: (it.subtasks || []).filter(function (s) { return s.text && s.text.trim(); }),
        done: false, doneAt: null, createdAt: now + k, source: source || 'text'
      });
    });
    if (source === 'voice' && S().learned !== false) items.forEach(function (it) { if (it.heardTitle && it.heardTitle !== it.title) learnFromEdit(it.heardTitle, it.title); });
    state.flash = {}; state.tasks.slice(-items.length).forEach(function (t) { state.flash[t.id] = 1; });
    setTimeout(function () { state.flash = {}; }, 1600);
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
  // Calls Gemini with automatic retry and fallback to other models when one is busy.
  function geminiCall(kind, payload, cb, att) {
    att = att || { tried: [], retries: 0 };
    var model = att.model || S().model || 'gemini-flash-latest';
    var cfgSettings = Object.assign({}, S(), { model: model });
    if (kind === 'text' && payload.generationConfig) payload.generationConfig = P.genConfig(cfgSettings);
    var id = 'g' + (++reqSeq);
    var timer = setTimeout(function () { if (pending[id]) { var f = pending[id]; delete pending[id]; f(false, 'No connection: timed out'); } }, kind === 'audio' ? 45000 : 15000);
    pending[id] = function (ok, text) {
      clearTimeout(timer);
      if (ok) {
        if (model !== S().model) { S().model = model; persist(); }
        cb(true, text); return;
      }
      text = String(text || '');
      if (!S().noThinkingCfg && /HTTP 400/.test(text) && /thinking/i.test(text)) {
        S().noThinkingCfg = true; persist(); geminiCall(kind, payload, cb, att); return;
      }
      var hardNet = /No connection|Unable to resolve/i.test(text) && !/timed out/i.test(text);
      var transient = /HTTP (5\d\d|429)|timed out|overloaded|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(text);
      var notFound = /HTTP 404|not found for API|is not supported/i.test(text);
      if (hardNet || /API key|API_KEY_INVALID|HTTP 403/i.test(text)) { cb(false, text); return; }
      if (transient && att.retries < 1 && !/timed out/i.test(text)) {
        att.retries++; setTimeout(function () { geminiCall(kind, payload, cb, att); }, 800); return;
      }
      if (transient || notFound) {
        att.tried.push(model);
        nextModel(att.tried, function (m) {
          if (m && att.tried.length < 4) { att.model = m; att.retries = 0; geminiCall(kind, payload, cb, att); }
          else cb(false, text);
        });
        return;
      }
      cb(false, text);
    };
    if (kind === 'audio') call('geminiAudio', id, S().apiKey, model, payload, JSON.stringify(P.genConfig(cfgSettings)));
    else call('gemini', id, S().apiKey, model, JSON.stringify(payload));
  }
  function nextModel(tried, done) {
    function pick() { done((S().modelList || []).filter(function (x) { return tried.indexOf(x) < 0; })[0] || null); }
    if (Array.isArray(S().modelList) && S().modelList.length && Date.now() - (S().modelListAt || 0) < 3 * 86400000) { pick(); return; }
    var id = 'm' + (++reqSeq);
    var t = setTimeout(function () { if (pending[id]) { delete pending[id]; pick(); } }, 8000);
    pending[id] = function (ok, text) {
      clearTimeout(t);
      if (ok) { try { S().modelList = P.rankModels(text); S().modelListAt = Date.now(); persist(); } catch (e) {} }
      pick();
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
    var mode = local.mode === 'chat' ? 'chat' : 'text';
    var command = mode !== 'chat' && P.looksLikeCommand(fixed);
    var token = { id: Date.now() };
    // Show the on-device result straight away; Gemini improves it when it answers.
    var optimistic = !command && local.tasks.length > 0;
    if (optimistic) openReview(local.tasks, source, local.mode, false, fixed, { aiPending: true, token: token });
    else showThinking(mode === 'chat' ? 'Reading the chat' : (source === 'voice' ? 'Tidying up' : 'Understanding'), source === 'voice' ? fixed : '');
    function go(ctx, second) {
      geminiCall('text', P.geminiBody(fixed, mode, now, S(), ctx), function (ok, raw) {
        var r = null;
        if (ok) { try { r = P.parseGemini(raw, now, S()); } catch (e) { r = null; } }
        if (r && !second && !r.tasks.length && /NEED_TASKS/.test(r.answer)) { go(openCtx(), true); return; }
        if (!optimistic) {
          if (!sheetCtx || sheetCtx.type !== 'loading') return;
          if (r && handleAi(r, source, fixed, local.mode)) return;
          openReview(local.tasks, source, local.mode, false, fixed);
          if (!r) toast(friendlyErr(raw) + ' Sorted on this device.');
          return;
        }
        if (!sheetCtx || sheetCtx.type !== 'review' || sheetCtx.token !== token) return;
        if (!r) { setAiBanner('Sorted on this device · ' + friendlyErr(raw).replace(/\.$/, ''), 'muted'); afterAi(); return; }
        var changes = r.action === 'edit' && r.edits.length, ask = r.action === 'ask';
        if (changes || ask) {
          if (!sheetCtx.dirty) { closeSheet(); setTimeout(function () { handleAi(r, source, fixed, local.mode); }, 280); }
          else setAiBanner('Gemini thinks you meant to ' + (ask ? 'ask a question' : 'change existing tasks'), 'action', 'Show', function () { closeSheet(); setTimeout(function () { handleAi(r, source, fixed, local.mode); }, 280); });
          return;
        }
        if (r.tasks.length) {
          if (!sheetCtx.dirty) { replaceReviewItems(r.tasks.map(postFix), r.transcript || fixed); setAiBanner('✦ Tidied by Gemini', 'done'); }
          else setAiBanner('✦ Gemini has a tidier version', 'action', 'Use it', function () { replaceReviewItems(r.tasks.map(postFix), r.transcript || fixed); setAiBanner('✦ Tidied by Gemini', 'done'); });
        } else setAiBanner('✦ Checked by Gemini', 'done');
        afterAi();
      });
    }
    function afterAi() {
      if (!sheetCtx || sheetCtx.type !== 'review') return;
      sheetCtx.aiPending = false;
      var it = sheetCtx.items;
      if (S().autoSave && source === 'voice' && it.length === 1 && it[0].company && it[0].title && !sheetCtx.dirty) startCountdown();
    }
    go(command ? openCtx() : [], command);
  }
  function setAiBanner(text, kind, label, fn) {
    var el = $('aiBanner'); if (!el) return;
    el.className = 'ai-banner ' + (kind || '');
    el.innerHTML = '<span>' + h(text) + '</span>' + (label ? '<button class="link" id="aiBannerBtn">' + h(label) + '</button>' : '');
    if (label) $('aiBannerBtn').onclick = function (e) { e.stopPropagation(); fn(); };
  }
  function replaceReviewItems(items, heard) {
    if (!sheetCtx || sheetCtx.type !== 'review') return;
    items = items.map(function (it) {
      it.subtasks = (it.subtasks || []).map(function (s) { return typeof s === 'string' ? { id: newId(), text: s, done: false } : s; });
      if (it.remind == null) it.remind = true;
      it.selected = true;
      if (sheetCtx.source === 'voice') it.heardTitle = it.title;
      return it;
    });
    var many = items.length > 1;
    if (!many) items[0].open = true;
    sheetCtx.items = items;
    var t = $('sheet').querySelector('.sh-title'); if (t) t.textContent = many ? items.length + ' Tasks' : 'New Task';
    var hd = $('heardLine'); if (hd && heard && sheetCtx.source === 'voice') hd.innerHTML = 'Heard: <b>“' + h(heard) + '”</b>';
    $('reviewCards').innerHTML = items.map(function (it, i) { return reviewCardHtml(it, i, many); }).join('');
    autoGrow($('sheet')); updateSaveBtn();
  }

  // ---------- voice ----------
  function startVoice() {
    if (voice.active) return;
    if (sheetCtx) closeSheet();
    closeDrawer();
    var online = navigator.onLine !== false;
    var useAi = aiReady() && S().voiceEngine !== 'offline' && online && state.list !== 'money';
    voice.mode = (useAi && (S().voiceEngine === 'record' || voice.forceRecord)) ? 'record' : 'listen';
    voice.forMoney = state.list === 'money';
    App._mode = voice.mode;
    voice.active = true;
    var v = $('voice');
    v.classList.remove('hidden', 'thinking');
    $('vMode').textContent = voice.mode === 'record' ? '✦ Gemini is listening' : (useAi ? 'Listening · Gemini will tidy it up' : (voice.forMoney ? 'Listening for a payment' : 'Listening'));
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
      [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(function (o) { return '<button class="' + (s.appearance === o[0] ? 'on' : '') + '" data-s="appearance" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="fblock"><div style="font-size:15px;color:var(--label-2);margin-bottom:10px">Accent color</div><div class="accents">' + Object.keys(ACCENTS).map(function (k) {
        return '<button class="accent-dot ' + (s.accent === k ? 'on' : '') + '" style="--ac:' + ACCENTS[k][0] + '" data-s="accent" data-v="' + k + '" aria-label="' + k + '"></button>';
      }).join('') + '</div></div>' +
      '<div class="frow"><div class="k"><div>Compact list<small>Fits more tasks on screen</small></div></div>' + sw(s.density === 'compact', 'compact') + '</div></div>';

    html += '<div class="fhead">Voice & Gemini</div><div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--indigo)">' + svg('sparkle') + '</span><div>Use Gemini<small>' + (s.apiKey ? 'Key saved' : 'Add a free API key below') + '</small></div></div>' + sw(s.ai, 'ai') + '</div>' +
      '<div class="fblock"><input class="txt" type="password" data-set="apiKey" placeholder="Paste your Gemini API key" value="' + h(s.apiKey) + '" autocomplete="off"></div>' +
      '<div class="frow"><div class="k">Model</div><input class="inl" data-set="model" value="' + h(s.model) + '"></div>' +
      '<div class="fblock"><div style="font-size:15px;color:var(--label-2);margin-bottom:8px">How voice works</div><div class="seg">' +
      [['live', 'Live words (fast)'], ['record', 'Gemini listens'], ['offline', 'Phone only']].map(function (o) { return '<button class="' + (s.voiceEngine === o[0] ? 'on' : '') + '" data-s="voiceEngine" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="frow"><div class="k"><div>Learn from my corrections<small>Fixing a misheard word teaches the app</small></div></div>' + sw(s.learned !== false, 'learned') + '</div>' +
      '<div class="frow"><div class="k">Phone voice language</div><select class="inl" data-set="voiceLang">' +
      [['', 'Phone default'], ['en-IN', 'English (India)'], ['en-US', 'English (US)'], ['ne-NP', 'Nepali']].map(function (o) { return '<option value="' + o[0] + '"' + (s.voiceLang === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="frow"><button class="link" data-s="testAi">Test Gemini</button><span class="v" id="aiResult" style="font-size:14px"></span></div></div>' +
      '<div class="ffoot">Live words: you see the text as you speak, and Gemini quickly fixes words like ScreenQ and sorts it (fastest). Gemini listens: Gemini hears the recording itself (best for mixed Nepali-English, a little slower). Phone only: nothing is sent to Google. On Google’s free tier, what you send may be used to improve Google’s products.</div>';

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
      '<div class="frow"><div class="k">Early reminder</div><select class="inl" data-set="defaultEarly">' + EARLY.slice(1).map(function (e) { return '<option value="' + e[0] + '"' + (+s.defaultEarly === e[0] ? ' selected' : '') + '>' + e[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="frow"><button class="link" data-s="test">Send a test reminder</button></div>' +
      '<div class="frow"><button class="link" data-s="appSettings">Open App info</button></div></div>' +
      '<div class="ffoot">On Xiaomi and Redmi, open App info, turn on Autostart and set Battery saver to No restrictions so reminders always arrive.</div>';

    html += '<div class="fhead">Google Calendar</div><div class="fgroup">' +
      '<div class="frow"><div class="k"><span class="ico" style="background:var(--blue)">' + svg('calendar') + '</span><div>Add dated tasks to my calendar<small>' + (s.calSync && s.calName ? 'Syncing to ' + h(s.calName) : 'Shows tasks in Google Calendar on all your devices') + '</small></div></div>' + sw(s.calSync, 'calSync') + '</div>' +
      (s.calSync ? '<div class="fblock" id="calPick"><div class="center" style="padding:6px 0;text-align:left">Loading calendars…</div></div>' : '') + '</div>';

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
  function openSettings() { closeDrawer(); openSheet(settingsHtml(), 'settings', { wide: true }); if (S().calSync) loadCalendars(); }
  function redrawSettings() {
    var b = $('setBody'), st = b ? b.scrollTop : 0, open = [];
    if (b) b.querySelectorAll('details.kw').forEach(function (d, i) { if (d.open) open.push(i); });
    $('sheet').innerHTML = settingsHtml();
    if (S().calSync) loadCalendars();
    b = $('setBody'); if (b) { b.scrollTop = st; b.querySelectorAll('details.kw').forEach(function (d, i) { if (open.indexOf(i) >= 0) d.open = true; }); }
  }
  function settingsClick(el) {
    var a = el.getAttribute('data-s'), v = el.getAttribute('data-v'), i = +el.getAttribute('data-i'), s = S();
    if (a === 'sw') {
      var k = el.getAttribute('data-key');
      if (k === 'ai' && !s.ai && !s.apiKey) { toast('Paste your API key first'); return; }
      if (k === 'compact') { s.density = s.density === 'compact' ? 'comfortable' : 'compact'; el.classList.toggle('on', s.density === 'compact'); applyTheme(); persist(); return; }
      if (k === 'calSync') {
        if (!s.calSync) { if (call('calendarPermission') === false) { call('requestCalendarPermission'); return; } s.calSync = true; persist(); redrawSettings(); loadCalendars(); return; }
        s.calSync = false; persist(); redrawSettings(); toast('Removed Voice Tasks events from your calendar'); return;
      }
      s[k] = !s[k]; el.classList.toggle('on', s[k]); persist(); return;
    }
    if (a === 'appearance') { s.appearance = v; applyTheme(); }
    else if (a === 'accent') { s.accent = v; applyTheme(); }
    else if (a === 'calPick') { s.calId = +v; s.calName = el.getAttribute('data-name') || ''; persist(); redrawSettings(); loadCalendars(); toast('Syncing to ' + s.calName); return; }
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
      s[key] = key === 'defaultEarly' ? +el.value : el.value.trim();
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
        o.textContent = '✓ Works (' + S().model + ')'; o.style.color = 'var(--green)';
        var mi = document.querySelector('[data-set="model"]'); if (mi) mi.value = S().model;
      } catch (e) { o.textContent = 'Unexpected reply'; }
    });
  }

  // ---------- theme ----------
  function applyTheme() {
    var a = S().appearance, dark = a === 'dark' || (a === 'auto' && !!call('systemDark'));
    document.documentElement.classList.toggle('dark', dark);
    var ac = ACCENTS[S().accent] || ACCENTS.blue, col = dark ? ac[1] : ac[0];
    document.documentElement.style.setProperty('--tint', col);
    document.documentElement.style.setProperty('--tint-soft', hexA(col, dark ? 0.22 : 0.12));
    document.body.classList.toggle('compact', S().density === 'compact');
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
      var mt = e.target.closest('[data-mtab]'); if (mt) { state.moneyTab = mt.getAttribute('data-mtab'); renderMain(); return; }
      var mf = e.target.closest('[data-mfilter]'); if (mf) { state.moneyFilter = mf.getAttribute('data-mfilter'); renderMain(); return; }
      if (e.target.closest('[data-mnew]')) { openMoneyForm({ type: 'in', amount: null, party: '', company: null, date: sod(new Date()).getTime(), method: '', note: '', tags: [], invoiceNo: '', status: 'unpaid' }); return; }
      if (e.target.closest('[data-mexport]')) { exportMoneyCsv(); return; }
      var cl = e.target.closest('[data-client]'); if (cl) { openClient(cl.getAttribute('data-client')); return; }
      var mr = e.target.closest('[data-mid]'); if (mr) { var me = state.money.filter(function (x) { return x.id === mr.getAttribute('data-mid'); })[0]; if (me) openMoneyForm(me); return; }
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
    function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 150) + 'px'; $('btnMic').classList.toggle('send', !!input.value.trim()); updatePreview(input.value); }
    input.addEventListener('input', autosize);
    $('btnMic').addEventListener('click', function () {
      var v = input.value.trim();
      if (v) { input.value = ''; autosize(); input.blur(); if (state.list === 'money') processMoney(v, 'text'); else process(v, P.isChat(v) ? 'whatsapp' : 'text'); }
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
      if (sheetCtx.type === 'review' || sheetCtx.type === 'loading' || sheetCtx.type === 'edits' || sheetCtx.type === 'money') { stopCountdown(); return; }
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
      if (type === 'money') { var ma = e.target.closest('[data-ma]'); if (ma) moneyAction(ma); return; }
      if (type === 'client') { var cr = e.target.closest('[data-mid]'); if (cr) { var ce = state.money.filter(function (x) { return x.id === cr.getAttribute('data-mid'); })[0]; closeSheet(); if (ce) setTimeout(function () { openMoneyForm(ce); }, 280); } return; }
      if (type === 'onboard') { var ob = e.target.closest('[data-ob]'); if (ob) onboardAction(ob.getAttribute('data-ob')); return; }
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
          if (rr === 'incl') { it.selected = it.selected === false; sheetCtx.dirty = true; }
          else if (rr === 'expand') it.open = !it.open;
          redrawReviewCard(i); return;
        }
        var fa = e.target.closest('[data-a]');
        if (fa && formAction(it, fa, 'review')) { sheetCtx.dirty = true; redrawReviewCard(i); }
      }
    });
    sheet.addEventListener('input', function (e) {
      if (!sheetCtx) return;
      if (sheetCtx.type === 'settings') { settingsInput(e.target); return; }
      if (sheetCtx.type === 'money') { if (e.target.getAttribute('data-mf') !== 'newtag') moneyInput(e.target); return; }
      if (sheetCtx.type === 'edit') { handleEditInput(findTask(sheetCtx.id), e); return; }
      if (sheetCtx.type === 'review') {
        var card = e.target.closest('.rcard'); if (!card) return;
        var it = sheetCtx.items[+card.getAttribute('data-i')];
        sheetCtx.dirty = true;
        if (e.target.classList.contains('grow')) autoGrow(card);
        var f = e.target.getAttribute('data-f');
        if (f && f !== 'due' && f !== 'repeat' && f !== 'newstep' && f !== 'early') formInput(it, e.target);
      }
    });
    sheet.addEventListener('change', function (e) {
      if (!sheetCtx) return;
      if (sheetCtx.type === 'settings') { settingsInput(e.target); return; }
      if (sheetCtx.type === 'money') { if (e.target.getAttribute('data-mf') === 'newtag') addTagFromInput(e.target); else moneyInput(e.target); return; }
      if (sheetCtx.type === 'edit') { handleEditChange(findTask(sheetCtx.id), e); return; }
      if (sheetCtx.type === 'review') {
        var card = e.target.closest('.rcard'); if (!card) return;
        var i = +card.getAttribute('data-i'), it = sheetCtx.items[i], f = e.target.getAttribute('data-f');
        if (f === 'due' || f === 'repeat' || f === 'person' || f === 'early') { formInput(it, e.target); redrawReviewCard(i); }
        else if (f === 'newstep') { if (addStep(it, e.target)) redrawReviewCard(i); }
      }
    });
    sheet.addEventListener('keydown', function (e) {
      if (!sheetCtx) return;
      if (sheetCtx.type === 'money' && e.key === 'Enter' && e.target.getAttribute('data-mf') === 'newtag') { e.preventDefault(); addTagFromInput(e.target); return; }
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
    if (f && f !== 'due' && f !== 'repeat' && f !== 'newstep' && f !== 'early') { formInput(t, e.target); editedTask(false); }
  }
  function handleEditChange(t, e) {
    if (!t) return;
    var f = e.target.getAttribute('data-f');
    if (f === 'due' || f === 'repeat' || f === 'early') { formInput(t, e.target); editedTask(true); }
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
    if (a === 'saveMoney') { saveMoney(); return; }
    if (a === 'clientAdd') { var cn = sheetCtx.client, cc = sheetCtx.company; closeSheet(); setTimeout(function () { openMoneyForm({ type: 'in', amount: null, party: cn === 'No name' ? '' : cn, company: cc, date: sod(new Date()).getTime(), method: '', note: '', tags: [], invoiceNo: '', status: 'unpaid' }); }, 280); return; }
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
    onVoiceResult: function (text) {
      hideVoice();
      if (!(text && text.trim())) { toast('I didn’t catch that. Try again?'); return; }
      if (voice.forMoney) processMoney(text, 'voice'); else process(text, 'voice');
    },
    onAudioReady: function (ok, err) {
      if (!ok) { hideVoice(); toast(err || 'Recording failed'); return; }
      sendAudio();
    },
    onVoiceError: function (msg) {
      var wasListen = voice.mode === 'listen';
      hideVoice();
      if (wasListen && aiReady() && /isn.t available|stopped working/i.test(msg || '') && !voice.forMoney) { voice.forceRecord = true; toast('Switching to Gemini listening'); setTimeout(startVoice, 400); return; }
      toast(msg || 'Voice input isn’t available');
    },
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
    onCalendarPermission: function (ok) {
      if (!ok) { toast('Calendar access is needed to sync'); return; }
      S().calSync = true; persist(); if (sheetCtx && sheetCtx.type === 'settings') { redrawSettings(); }
    },
    action: function (a) { runAction(a); },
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
  else if (r0.action) runAction(r0.action);
  else if (!S().welcomed) setTimeout(openOnboarding, 400);
  bindPolish();
})();
