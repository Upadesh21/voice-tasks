/* Orbit — views: sidebar, Today timeline, lists, summary, dictionary, settings. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc;

  // ---------- icons ----------
  function svg(d, size, extra) { return '<svg width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>'; }
  var I = O.I = {
    inbox: svg('<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>'),
    today: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    upcoming: svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    summary: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>'),
    dict: svg('<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2"/><path d="M8 7h7M8 11h5"/>'),
    devices: svg('<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h0"/>'),
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 16, ' stroke-width="2"'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h10"/>'),
    back: svg('<path d="m15 6-6 6 6 6"/>', 18, ' stroke-width="2"'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>', 18, ' stroke-width="2"'),
    mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', 20, ' stroke-width="2"'),
    bell: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>', 14),
    repeat: svg('<path d="M17 2l3 3-3 3"/><path d="M3 11V9a4 4 0 0 1 4-4h13M7 22l-3-3 3-3"/><path d="M21 13v2a4 4 0 0 1-4 4H4"/>', 13),
    check: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', 14, ' stroke-width="2"'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1 1M17.4 17.4l1 1M5.6 18.4l1-1M17.4 6.6l1-1"/>', 14, ' stroke-width="2"'),
    note: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>'),
    msg: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
    done: svg('<circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
    task: svg('<circle cx="12" cy="12" r="8"/>'),
    spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', 14),
    wifi: svg('<path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0M12 19h0M3 3l18 18"/>', 16, ' stroke-width="2"'),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 16, ' stroke-width="2"'),
    dots: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
    dotsh: svg('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 16),
    chev: svg('<path d="m6 9 6 6 6-6"/>', 14, ' stroke-width="2"'),
    grip: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
    paste: svg('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h4"/>', 19, ' stroke-width="1.9"'),
    focus: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/>', 16, ' stroke-width="2"'),
    pen: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', 16, ' stroke-width="1.9"'),
    pin: svg('<path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/>', 14, ' stroke-width="1.9"'),
    notes: svg('<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/>'),
    pause: svg('<path d="M9 5v14M15 5v14"/>', 18, ' stroke-width="2.2"'),
    play: svg('<path d="M7 5v14l11-7z"/>', 18, ' stroke-width="2"'),
    archive: svg('<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10h14V9M10 13h4"/>', 18),
    sync: svg('<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16m0 4v-4h-4"/>', 18),
    book: svg('<path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z"/><path d="M5 16a4 4 0 0 1 4-4h10"/>', 18),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', 18),
    home: svg('<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', 18),
    people: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5 6-5s5.4 1.6 6 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 15c2.6.2 4.4 1.7 5 4.6"/>', 18),
    flame: svg('<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.3-4.8C10 10 10.5 11 11.5 11 11 8 11 5.5 12 3z"/>', 18),
    cam: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 19, ' stroke-width="1.9"'),
    img: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>', 18),
    maillabel: svg('<path d="M20 11V8a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h6"/><path d="m3.5 7.5 8.5 6 8.5-6"/><path d="M15 15h4.5l2 2.5-2 2.5H15z"/>', 18),
    cloud: svg('<path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.2 4.5 4.5 0 0 0 7 18z"/><path d="M12 11v5M9.8 13.8 12 16l2.2-2.2"/>', 18),
    wand: svg('<path d="M4 20 15 9M14 4v3M19 9h-3M17.5 5.5l-2 2M18 14v2M20 15h-4"/>', 17),
    listck: svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/>', 18),
    tag: svg('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>', 16),
    meet: svg('<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3"/>', 18),
    stop: svg('<rect x="7" y="7" width="10" height="10" rx="2.5"/>', 18, ' fill="currentColor"'),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 16)
  };
  // Night Aurora logo: night-sky squircle, aurora planet, lime ring of light, warm moon.
  var logoN = 0;
  O.logo = function (size) {
    var p = 'ol' + (logoN++);
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 120 120" aria-hidden="true" style="flex:none"><defs>' +
      '<linearGradient id="' + p + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B2370"/><stop offset="1" stop-color="#0F0C2E"/></linearGradient>' +
      '<radialGradient id="' + p + 's" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="#E9FFF6"/><stop offset=".35" stop-color="#3EE0C0"/><stop offset=".72" stop-color="#2A6BFF"/><stop offset="1" stop-color="#1A1460"/></radialGradient>' +
      '<clipPath id="' + p + 'c"><circle cx="60" cy="62" r="24"/></clipPath>' +
      '<linearGradient id="' + p + 'r" x1="0" x2="1"><stop offset="0" stop-color="#CBEF4A" stop-opacity=".35"/><stop offset=".5" stop-color="#CBEF4A"/><stop offset="1" stop-color="#3EE0C0" stop-opacity=".45"/></linearGradient></defs>' +
      '<rect x="2" y="2" width="116" height="116" rx="36" fill="url(#' + p + 'b)"/>' +
      '<g fill="#fff"><circle cx="24" cy="28" r="1.4"/><circle cx="97" cy="92" r="1.2"/><circle cx="30" cy="94" r="1.4" opacity=".7"/><circle cx="90" cy="20" r="1.1" opacity=".8"/></g>' +
      '<g transform="rotate(-18 60 62)"><path d="M16 62a44 12 0 0 1 88 0" fill="none" stroke="url(#' + p + 'r)" stroke-width="3.4"/></g>' +
      '<circle cx="60" cy="62" r="24" fill="url(#' + p + 's)"/>' +
      '<g clip-path="url(#' + p + 'c)" opacity=".55"><path d="M34 55c10 4 20-3 30 0s17 5 26 1" stroke="#CBEF4A" stroke-width="3.6" fill="none"/><path d="M34 66c10 4 20-3 30 0s17 5 26 1" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/><path d="M34 75c10 3 20-2 30 0s17 4 26 1" stroke="#7B5CFF" stroke-width="4.5" fill="none"/></g>' +
      '<ellipse cx="52" cy="52" rx="7" ry="4" fill="#fff" opacity=".6" transform="rotate(-30 52 52)"/>' +
      '<g transform="rotate(-18 60 62)"><path d="M104 62a44 12 0 0 1-88 0" fill="none" stroke="url(#' + p + 'r)" stroke-width="4" stroke-linecap="round"/></g>' +
      '<circle cx="94" cy="43" r="5" fill="#FFD27A"/><circle cx="94" cy="43" r="9" fill="#FFD27A" opacity=".2"/></svg>';
  };
  O.ring = function (done, total, size) {
    size = size || 44;
    var r = 21, len = 2 * Math.PI * r, frac = total ? done / total : 0;
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 52 52" role="img" aria-label="' + done + ' of ' + total + ' done"><circle cx="26" cy="26" r="21" fill="none" stroke="var(--line2)" stroke-width="6"/>' +
      '<circle class="fg" cx="26" cy="26" r="21" fill="none" stroke="var(--violet)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + len.toFixed(1) + '" stroke-dashoffset="' + (len * (1 - frac)).toFixed(1) + '" transform="rotate(-90 26 26)" style="--len:' + len.toFixed(1) + '"/></svg>';
  };

  // ---------- sidebar ----------
  O.renderSide = function () {
    var u = O.ui, c = O.counts(), ac = O.areaCounts(), s = O.S();
    function nav(view, icon, label, n, extra) {
      var on = u.view === view && !u.area;
      return '<button class="nav' + (on ? ' on' : '') + '" data-act="go" data-view="' + view + '">' + icon + '<span class="lab">' + label + '</span>' + (extra || (n != null && n !== 0 ? '<span class="n">' + n + '</span>' : '')) + '</button>';
    }
    var h = '<div class="brand">' + O.logo(30, 'var(--ink)') + '<b>Orbit</b></div>';
    var people = O.peopleCounts ? O.peopleCounts() : 0;
    h += nav('home', I.home, 'Home') + nav('today', I.today, 'Today', c.today) + nav('inbox', I.inbox, 'Inbox', c.inbox) + nav('upcoming', I.upcoming, 'Upcoming', c.upcoming);
    h += nav('notes', I.notes, 'Notes', O.notes ? O.notes().length || null : null) + nav('people', I.people, 'People', people || null) + nav('ask', I.spark.replace(/14/g, '18'), 'Ask Orbit');
    // Everything else sits under More. It opens by itself while you're on one of its pages.
    var peers = s.syncPeers && s.syncPeers.length, win = window.Android && Android.platform && Android.platform() === 'windows';
    var wa = (O.data.review || []).filter(function (r) { return !r.done && r.kind === 'wa'; }).length;
    var inside = !u.area && (['habits', 'checklists', 'devices', 'scratch', 'keyboard', 'waReview', 'summary', 'weekly', 'dictionary'].indexOf(u.view) >= 0 || (O.isReadView && O.isReadView()));
    var more = s.navMore === true || (inside && !u.moreShut);
    h += '<button class="nav navmore' + (inside && !more ? ' on' : '') + '" data-act="navMore" data-open="' + (more ? 1 : 0) + '" aria-expanded="' + more + '">' + I.dotsh + '<span class="lab">More</span>' + (wa && !more ? '<span class="n">' + wa + '</span>' : '') + '<i class="' + (more ? 'open' : '') + '">' + I.chev + '</i></button>';
    if (more) {
      h += '<div class="navsubs navmorebox">' + nav('habits', I.flame, 'Habits', O.habitsLeft ? O.habitsLeft() || null : null) + nav('checklists', I.listck, 'Checklists') + (O.rdNav ? O.rdNav(nav) : '') +
        nav('summary', I.summary, 'Summary', null, s.summaryOn ? '<span class="pill">' + esc(O.fmtShortTime(O.atMinutes(Date.now(), hm(s.summaryTime)))) + '</span>' : '') + nav('weekly', I.sync, 'Weekly review') +
        (wa ? nav('waReview', I.wa || I.inbox, 'From WhatsApp', wa) : '') + nav('devices', I.tablet || I.sync, 'Devices') +
        (peers ? nav('scratch', I.scratch || I.notes, 'Scratchpad') + (win ? '' : nav('keyboard', I.kb || I.notes, 'Laptop keyboard')) : '') + nav('dictionary', I.dict, 'Dictionary') + '</div>';
    }
    var cl = O.clientCounts ? O.clientCounts() : [];
    if (cl.length) {
      h += '<div class="sidelabel">Clients</div>';
      cl.slice(0, 8).forEach(function (x) { h += '<button class="nav navclient' + (u.view === 'client' && u.client === x.name ? ' on' : '') + '" data-act="client" data-name="' + esc(x.name) + '"><span class="cdot" style="background:' + esc(x.color) + '"></span><span class="lab">' + esc(x.name) + '</span>' + (x.n ? '<span class="n">' + x.n + '</span>' : '') + '</button>'; });
    }
    h += '<div class="sidelabel sidelabel2"><span>Areas</span>' + (s.areas.some(function (a) { return a.subs.length && ((s.areasOpen || {})[a.name] === true || ((s.areasOpen || {})[a.name] !== false && u.area === a.name)); }) ? '<button data-act="areasCollapseAll">Collapse all</button>' : '') + '</div>';
    // Areas collapse and expand with the arrow. Closed by default (except the one you're in); Orbit remembers.
    var openMap = s.areasOpen || {};
    s.areas.forEach(function (a) {
      var on = u.area === a.name && !u.sub, cnt = ac[a.name] ? ac[a.name].n : 0;
      var isOpen = openMap[a.name] === true || (openMap[a.name] !== false && u.area === a.name);
      h += '<div class="navarea"><button class="nav' + (on ? ' on' : '') + '" data-act="area" data-area="' + esc(a.name) + '"><span class="dot" style="background:' + esc(a.color) + '"></span><span class="lab" style="font-weight:' + (isOpen ? 600 : 500) + '">' + esc(a.name) + '</span>' + (cnt ? '<span class="n">' + cnt + '</span>' : '') + '</button>' +
        (a.subs.length ? '<button class="subtog' + (isOpen ? ' open' : '') + '" data-act="subsToggle" data-area="' + esc(a.name) + '" aria-expanded="' + isOpen + '" aria-label="' + (isOpen ? 'Collapse ' : 'Expand ') + esc(a.name) + '">' + I.chev + '</button>' : '') + '</div>';
      if (isOpen && a.subs.length) {
        h += '<div class="navsubs">' + a.subs.map(function (sub) {
          var n = ac[a.name] && ac[a.name].subs[sub], sel = u.area === a.name && u.sub === sub;
          return '<button class="nav navsub' + (sel ? ' on' : '') + (n ? '' : ' empty') + '" data-act="area" data-area="' + esc(a.name) + '" data-sub="' + esc(sub) + '"><span class="lab">' + esc(sub) + '</span>' + (n ? '<span class="n">' + n + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      }
    });
    h += '<div style="flex:1;min-height:20px"></div><div class="sidefoot">' + nav('settings', I.settings, 'Settings') + '</div>';
    return h;
  };
  function hm(s) { var p = String(s || '20:00').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
  O.hm = hm;

  // ---------- task card ----------
  O.card = function (t, opts) {
    opts = opts || {};
    var color = t.company ? O.color(t.company) : 'var(--faint)';
    var carried = O.isCarried(t), meta = [];
    var whenTxt = opts.timeOnly ? (O.hasTime(t) ? O.fmtTime(t.due) : '') : O.fmtWhen(t);
    if (carried && !opts.timeOnly) whenTxt = O.fmtDay(t.due) + (O.hasTime(t) ? ' ' + O.fmtTime(t.due) : '');
    if (whenTxt || !t.done) meta.push('<button class="time' + (carried ? ' over' : '') + '" data-act="time">' + esc(whenTxt || (opts.timeOnly ? 'Set time' : 'Set date')) + '</button>');
    if (t.company) meta.push('<span class="marea"><i style="background:' + esc(color) + '"></i>' + esc(O.areaLabel(t)) + '</span>');
    if (t.person) meta.push(t.waiting && !t.done ? '<span class="badge wait">Waiting on ' + esc(t.person) + '</span>' : '<span>@' + esc(t.person) + '</span>');
    (t.tags || []).forEach(function (g) { meta.push('<span class="ctag">#' + esc(g) + '</span>'); });
    if (t.mailId) meta.push('<span class="badge src">' + I.maillabel.replace(/18/g, '12') + ' email</span>');
    if (t.repeat) meta.push('<span title="Repeats">' + I.repeat + ' ' + esc(P.repeatLabel ? P.repeatLabel(t.repeat) : 'Repeats') + '</span>');
    if (carried) meta.push('<span class="badge carried">' + (O.carriedDays(t) > 1 ? 'Carried over ' + O.carriedDays(t) + ' days' : 'Carried over') + '</span>');
    if (t.priority && !t.done) meta.push('<span class="badge urgent">Urgent</span>');
    if (O.ui.sorting[t.id]) meta.push('<span class="badge ai">Sorting…</span>');
    var bell = !t.done && O.hasTime(t) && t.remind !== false ? '<span title="Reminder on">' + I.bell + '</span>' : '';
    return '<div class="task' + (t.done ? ' done' : '') + (O.ui.sorting[t.id] ? ' sorting shim' : '') + '" data-id="' + esc(t.id) + '" style="--c:' + esc(color) + '">' +
      '<button class="check" data-act="done" aria-label="' + (t.done ? 'Mark not done' : 'Mark done') + '">' + (t.done ? I.check : '') + '</button>' +
      '<div class="body" data-act="open"><div class="t">' + esc(t.title) + '</div><div class="meta">' + meta.join('') + '</div></div>' +
      '<div class="icons">' + bell + (opts.drag ? '<span class="grip" data-grip="1" aria-label="Drag to change time">' + I.dots + '</span>' : '') + '</div></div>';
  };

  // ---------- Today ----------
  var BANDS = [
    { key: 'morning', name: 'Morning', range: '6 AM – 12 PM', from: 0, to: 720, start: 360 },
    { key: 'afternoon', name: 'Afternoon', range: '12 – 5 PM', from: 720, to: 1020, start: 720 },
    { key: 'evening', name: 'Evening', range: '5 – 9 PM', from: 1020, to: 1260, start: 1020 },
    { key: 'night', name: 'Night', range: '9 PM – 12 AM', from: 1260, to: 1440, start: 1260 }
  ];
  O.BANDS = BANDS;

  O.renderToday = function () {
    var c = O.counts(), list = O.todayList(), nowM = O.minutesOf(Date.now()), narrow = O.ui.narrow, s = O.S();
    var d = new Date(), h = '';
    if (narrow) {
      h += '<div class="headrow" style="margin-top:6px"><div class="grow"><div style="font-size:13px;color:var(--faint);font-weight:500;display:flex;align-items:center;gap:6px">' + O.WD[d.getDay()] + ', ' + d.getDate() + ' ' + O.MO[d.getMonth()] + (O.weatherChip ? O.weatherChip(true) : '') + '</div><h1 class="title" style="margin-top:2px">Today</h1></div>' +
        '<div class="ringcard">' + O.ring(c.done, c.total, 34) + '<b style="font-size:13px">' + c.done + ' of ' + c.total + '</b></div></div>';
      h += tabs('today', c);
      if (O.tzStripHtml) h += O.tzStripHtml(true);
    } else {
      h += '<div class="datepill"><span class="ic">' + (d.getHours() >= 18 || d.getHours() < 5 ? I.moon : I.sun) + '</span><b>' + O.WD[d.getDay()] + '</b><span>' + d.getDate() + ' ' + O.MO[d.getMonth()] + '</span></div>';
      h += '<div class="headrow"><div class="grow"><h1 class="hello">' + O.greeting() + (s.name ? ', ' + esc(s.name) : '') + '.</h1><p class="sub">' + todayLine(c) + '</p></div>' +
        '<div class="ringcard rise">' + O.ring(c.done, c.total, 44) + '<div><b>' + c.done + ' of ' + c.total + ' done</b><small>' + weekDone() + ' this week</small></div></div></div>';
      if (O.tzStripHtml) h += O.tzStripHtml(false);
    }
    h += O.renderBanners();
    h += '<div class="sechead"><h2>Your day</h2><span class="hint">' + (narrow ? 'Hold a task and drag to change its time' : 'Hold and drag a task to change its time · snaps to 15 min') + '</span></div>';
    if (!list.length && !(O.calTodayRows && O.calTodayRows(0, 1440).length)) {
      h += '<div class="empty rise"><b>' + (c.upcoming ? 'Nothing left for today' : 'A clear day') + '</b>Tap the mic and say what you need to do, or type it below.<br>Orbit sorts it into the right place.</div>';
      return h;
    }
    // Late tasks from earlier days fold into one row, finished ones into another; the timeline shows only today.
    var timed = {}, anytime = [], late = [], finished = [];
    BANDS.forEach(function (b) { timed[b.key] = []; });
    list.forEach(function (t) {
      if (t.done) { finished.push(t); return; }
      if (O.isCarried(t)) { late.push(t); return; }
      if (!O.hasTime(t)) { anytime.push(t); return; }
      var m = O.minutesOf(t.due);
      var b = BANDS.filter(function (x) { return m >= x.from && m < x.to; })[0] || BANDS[0];
      timed[b.key].push(t);
    });
    function byTime(a, b) { return O.minutesOf(a.due) - O.minutesOf(b.due) || (a.due - b.due); }
    if (late.length) h += lateFold(late.sort(O.byDue));
    h += '<div class="timeline rise" id="timeline">';
    BANDS.forEach(function (b) {
      var items = timed[b.key].sort(byTime);
      var state = nowM >= b.to ? ' past' : nowM >= b.from ? ' current' : '';
      var body = '';
      var nowPlaced = false;
      var rows = items.map(function (t) { return { m: O.minutesOf(t.due), html: O.card(t, { timeOnly: true, drag: true }) }; });
      if (O.calTodayRows) O.calTodayRows(b.from, b.to).forEach(function (r) { rows.push(r); });
      rows.sort(function (x, y) { return x.m - y.m; });
      rows.forEach(function (r) {
        if (state === ' current' && !nowPlaced && r.m > nowM) { body += nowLine(nowM); nowPlaced = true; }
        body += r.html;
      });
      items = rows;
      if (state === ' current' && !nowPlaced) body += nowLine(nowM);
      if (!items.length && state !== ' current') body += '<div class="free">Free · drag a task here</div>';
      h += '<div class="band' + state + '" data-band="' + b.key + '" data-from="' + b.from + '" data-to="' + b.to + '" data-start="' + b.start + '"><div class="band-head"><b>' + b.name + '</b><small>' + (narrow ? '· ' : '') + b.range + '</small><span class="bdot"></span></div><div class="band-body">' + body + '</div></div>';
    });
    if (anytime.length) {
      var ab = anytime.sort(function (a, b) { return (a.created || 0) - (b.created || 0); }).map(function (t) { return O.card(t, { timeOnly: true, drag: true }); }).join('');
      h += '<div class="band" data-band="anytime"><div class="band-head"><b>Anytime</b><small>' + (narrow ? '· ' : '') + 'no set time</small><span class="bdot"></span></div><div class="band-body">' + ab + '</div></div>';
    } else {
      h += '<div class="band" data-band="anytime"><div class="band-head"><b>Anytime</b><small>' + (narrow ? '· ' : '') + 'no set time</small><span class="bdot"></span></div><div class="band-body"><div class="free">Drop here to remove the time</div></div></div>';
    }
    h += '</div>';
    if (finished.length) h += doneFold(finished.sort(function (a, b) { return b.doneAt - a.doneAt; }));
    return h;
  };
  function nowLine(m) { return '<div class="nowline"><i></i><b>Now ' + esc(O.fmtMins(m).replace(' AM', '').replace(' PM', '')) + '</b><span></span></div>'; }
  function foldRow(key, cls, inner, action) {
    var open = !!O.ui.openFolds[key];
    return '<button class="foldrow ' + cls + '" data-act="fold" data-key="' + key + '" aria-expanded="' + open + '">' + inner + '<span class="foldact">' + (open ? 'Hide' : action) + '<i' + (open ? ' class="open"' : '') + '>' + I.chev + '</i></span></button>';
  }
  function lateFold(list) {
    var days = O.carriedDays(list[0]);
    return '<div class="fold rise" id="late">' + foldRow('late', 'late', '<span class="foldn">' + list.length + '</span><b>carried over</b><span class="foldsub">oldest ' + days + (days === 1 ? ' day' : ' days') + ' late</span>', 'Review') +
      (O.ui.openFolds.late ? '<div class="stack">' + list.map(function (t) { return O.card(t, { drag: true }); }).join('') + '</div>' : '') + '</div>';
  }
  function doneFold(list) {
    return '<div class="fold rise" id="donetoday">' + foldRow('doneToday', 'done', '<span class="tick">' + I.check + '</span><b>Done today</b><span class="foldsub">' + list.length + '</span>', 'Show') +
      (O.ui.openFolds.doneToday ? '<div class="stack">' + list.map(function (t) { return O.card(t); }).join('') + '</div>' : '') + '</div>';
  }
  function todayLine(c) {
    if (!c.total) return 'Nothing planned yet. Tap the mic and say what\'s on your mind.';
    if (!c.today) return '<b>All done</b> for today. Nice work.';
    return 'You have <b>' + c.today + (c.today === 1 ? ' task' : ' tasks') + '</b> left today' + (c.carried ? ', ' + c.carried + ' carried over from earlier.' : '.');
  }
  function weekDone() {
    var from = O.weekStart();
    return O.all().filter(function (t) { return t.done && t.doneAt >= from; }).length;
  }
  function tabs(on, c) {
    return '<div class="tabs"><button class="tab' + (on === 'home' ? ' on' : '') + '" data-act="go" data-view="home">Home</button><button class="tab' + (on === 'today' ? ' on' : '') + '" data-act="go" data-view="today">Today · ' + c.today + '</button>' +
      '<button class="tab' + (on === 'inbox' ? ' on' : '') + '" data-act="go" data-view="inbox">Inbox' + (c.inbox ? ' · ' + c.inbox : '') + '</button>' +
      '<button class="tab' + (on === 'notes' ? ' on' : '') + '" data-act="go" data-view="notes">Notes' + (O.notes && O.notes().length ? ' · ' + O.notes().length : '') + '</button></div>';
  }
  O.phoneTabs = function (on) { return tabs(on, O.counts()); };

  // Reminders that can't be seen or heard: say so while there's still time to fix it.
  O.reminderProblem = function () {
    var k = 'ok', A = window.Android;
    try { k = typeof A.reminderHealth === 'function' ? A.reminderHealth() : A.canNotify() ? 'ok' : 'noperm'; } catch (e) { }
    return k === 'noperm' ? { k: k, t: 'Notifications are off, so your reminders can\'t appear.', act: 'allowNotify', b: 'Allow' } :
      k === 'off' ? { k: k, t: 'Orbit\'s reminders are turned off in Android settings.', act: 'appSettings', b: 'Open settings' } :
      k === 'dnd' ? { k: k, t: 'Do Not Disturb is on, so reminders may not ring.', act: 'soundSettings', b: 'Open settings' } :
      k === 'silent' ? { k: k, t: 'Your sound is off, so reminders won\'t ring.', act: 'soundSettings', b: 'Open settings' } : null;
  };
  O.reminderBanner = function () {
    var now = Date.now(), soon = O.open().filter(function (t) { return t.due && O.hasTime(t) && t.remind !== false && t.due > now; }).sort(O.byDue)[0];
    if (!soon) return '';
    var p = O.reminderProblem(); if (!p) return '';
    var quiet = p.k === 'dnd' || p.k === 'silent';   // often on purpose, so only when a reminder is close, and it can be put away for the day
    if (quiet && soon.due > now + 12 * 3600000) return '';
    try { if (localStorage.getItem('orbit-remind-hush') === O.dayKey() + p.k) return ''; } catch (e) { }   // per device, not synced
    return '<div class="banner amber" data-remind="' + p.k + '">' + I.bell + '<span class="grow">' + p.t + ' Next: “' + esc(soon.title) + '”, ' + esc(O.fmtWhen(soon)) + '.</span><button data-act="' + p.act + '">' + p.b + '</button><button data-act="remindHush" data-k="' + p.k + '" style="font-weight:500">Not today</button></div>';
  };

  O.renderBanners = function () {
    var h = O.reminderBanner(), s = O.S(), d = O.data;
    if (d.money && d.money.length && !s.paymentsNoticeDone) {
      h += '<div class="banner amber"><span class="grow">Payments were removed in Orbit 2.0. Save your ' + d.money.length + ' payment' + (d.money.length === 1 ? '' : 's') + ' as a spreadsheet file first.</span><button data-act="exportPayments">Save CSV</button><button data-act="paymentsLater" style="font-weight:500">Later</button></div>';
    }
    if (O.ui.queueCount) h += '<div class="banner amber">' + I.wifi + '<span class="grow">' + O.ui.queueCount + ' voice note' + (O.ui.queueCount === 1 ? '' : 's') + ' saved. Orbit will sort ' + (O.ui.queueCount === 1 ? 'it' : 'them') + ' when you\'re back online.</span><button data-act="retryQueue">Try now</button></div>';
    if (O.ui.dup) {
      var dup = O.get(O.ui.dup.existing), nw = O.get(O.ui.dup.added);
      if (dup && nw) h += '<div class="banner amber" style="flex-wrap:wrap"><span class="grow"><b style="color:var(--ink)">Looks like one you already have:</b> “' + esc(dup.title) + '”' + (dup.due ? ' · ' + esc(O.fmtWhen(dup)) : '') + '</span><button data-act="dupMerge">Merge</button><button data-act="dupKeep" style="font-weight:500">Keep both</button></div>';
    }
    var sortingIds = Object.keys(O.ui.sorting).filter(function (id) { var t = O.get(id); return t && !(O.ui.view === 'today' && !O.ui.area && t.due && t.due < O.today1()) && !(O.ui.view === 'inbox' && !t.due); });
    if (sortingIds.length) h += '<div class="banner violet shim">' + I.spark + '<span class="grow">Sorting “' + esc(O.get(sortingIds[0]).title) + '”' + (sortingIds.length > 1 ? ' and ' + (sortingIds.length - 1) + ' more' : '') + '…</span></div>';
    if (O.ui.aiNote) h += '<div class="banner violet">' + I.spark + '<span class="grow">' + esc(O.ui.aiNote) + '</span><button data-act="closeNote" aria-label="Dismiss">' + I.close + '</button></div>';
    return h;
  };

  // ---------- Inbox / Upcoming / Area ----------
  O.renderInbox = function () {
    var list = O.inboxList(), h = header('Inbox', list.length ? 'Tasks without a date, and ones Orbit wasn\'t sure about. Give them a day or an area.' : '', 'inbox');
    h += O.renderBanners();
    if (!list.length) return h + '<div class="empty rise"><b>Inbox zero</b>Anything without a date lands here.</div>';
    return h + '<div class="stack rise" style="margin-top:16px">' + list.map(function (t) { return O.card(t); }).join('') + '</div>';
  };
  O.renderUpcoming = function () {
    var list = O.upcomingList(), h = header('Upcoming', list.length ? list.length + ' task' + (list.length === 1 ? '' : 's') + ' coming up.' : '', 'upcoming');
    h += O.renderBanners();
    if (!list.length) return h + '<div class="empty rise"><b>Nothing scheduled</b>Say something like “send the report on Friday at 10”.</div>';
    var groups = {}, keys = [];
    list.forEach(function (t) { var k = O.sod(t.due); if (!groups[k]) { groups[k] = []; keys.push(k); } groups[k].push(t); });
    keys.slice(0, 60).forEach(function (k) {
      h += '<div class="group rise"><div class="label"><span>' + esc(O.fmtDay(+k, true)) + '</span><span>' + groups[k].length + '</span></div><div class="stack">' + groups[k].map(function (t) { return O.card(t); }).join('') + '</div></div>';
    });
    return h;
  };
  O.renderArea = function () {
    var a = O.area(O.ui.area);
    if (!a) { O.ui.area = null; return O.renderToday(); }
    var list = O.open().filter(function (t) { return t.company === a.name && (!O.ui.sub || t.department === O.ui.sub); }).sort(function (x, y) { return (x.due || 9e15) - (y.due || 9e15); });
    var h = '<div class="headrow"><div class="grow"><div class="label" style="display:flex;align-items:center;gap:8px"><span class="dot" style="width:9px;height:9px;border-radius:50%;background:' + esc(a.color) + ';display:inline-block"></span>Area</div><h1 class="title" style="margin-top:6px">' + esc(a.name) + (O.ui.sub ? ' <span style="color:var(--faint)">›</span> ' + esc(O.ui.sub) : '') + '</h1><p class="sub">' + list.length + ' open task' + (list.length === 1 ? '' : 's') + '</p></div></div>';
    h += '<div class="tabs"><button class="tab' + (!O.ui.sub ? ' on' : '') + '" data-act="area" data-area="' + esc(a.name) + '">All</button>' + a.subs.map(function (s) { return '<button class="tab' + (O.ui.sub === s ? ' on' : '') + '" data-act="area" data-area="' + esc(a.name) + '" data-sub="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>';
    if (!list.length) return h + '<div class="empty rise"><b>Nothing open here</b>New tasks for ' + esc(a.name) + ' will show up here.</div>';
    var groups = {}, keys = [], s1 = O.today1();
    list.forEach(function (t) { var k = !t.due ? 'none' : t.due < s1 ? 'today' : String(O.sod(t.due)); if (!groups[k]) { groups[k] = []; keys.push(k); } groups[k].push(t); });
    keys.forEach(function (k) {
      var lab = k === 'none' ? 'No date' : k === 'today' ? 'Today' : O.fmtDay(+k, true);
      h += '<div class="group rise"><div class="label"><span>' + esc(lab) + '</span><span>' + groups[k].length + '</span></div><div class="stack">' + groups[k].map(function (t) { return O.card(t); }).join('') + '</div></div>';
    });
    return h;
  };
  function header(title, sub, tab) {
    var h = '';
    if (O.ui.narrow) { h += '<h1 class="title" style="margin-top:6px">' + title + '</h1>'; h += tabs(tab, O.counts()); if (sub) h += '<p class="sub" style="margin-top:12px">' + sub + '</p>'; }
    else h += '<h1 class="title">' + title + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '');
    return h;
  }

  // ---------- Summary ----------
  O.renderSummary = function () {
    var s = O.S(), key = O.dayKey(), facts = O.dayFacts(Date.now()), saved = O.data.summaries[key];
    var done = facts.done.length, open = facts.still_open.length, total = done + open;
    var h = '<div style="display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--link);background:var(--violetbg);border-radius:999px;padding:5px 12px;font-weight:600">' + I.spark + (saved ? 'Written by ' + esc(saved.via || 'AI') + ' · ' + esc(O.fmtTime(saved.at)) : 'Today so far') + '</div>';
    h += '<h1 class="title" style="margin-top:12px">Your day, wrapped.</h1><p class="sub">' + (total ? done + ' done, ' + open + ' still open.' : 'Nothing was planned for today.') + '</p>';
    var text = saved && saved.text ? mdBold(saved.text) : '';
    var write = O.ui.summaryBusy ? '<div class="sumtext shim" style="color:var(--muted)">Writing your summary…</div>' :
      text ? '<div class="sumtext rise">' + text + '</div>' :
      '<div class="sumtext rise" style="color:var(--muted)">' + (O.hasAI() ? 'Your summary is written automatically when you open this page in the evening.' : 'Add a Gemini or Groq key in Settings to get a written summary.') + (O.hasAI() ? ' <button class="btn small line" data-act="writeSummary" style="margin-left:6px">Write it now</button>' : '') + '</div>';
    var doneList = O.all().filter(function (t) { return t.done && t.doneAt >= O.today0(); });
    var openList = O.open().filter(function (t) { return t.due && t.due < O.today1(); }).sort(O.byDue);
    var dl = doneList.map(function (t) { return '<div class="lrow"><span class="tick">' + I.check + '</span><div style="min-width:0"><div>' + esc(t.title) + '</div><div style="font-size:13px;color:var(--faint)">' + esc(O.areaLabel(t)) + '</div></div></div>'; }).join('') || '<div class="lrow" style="color:var(--faint)">Nothing finished yet</div>';
    var ol = openList.map(function (t) {
      var cd = O.carriedDays(t);
      return '<div class="lrow" data-id="' + esc(t.id) + '"><span class="ringo" style="border-color:' + esc(O.color(t.company)) + '"></span><div style="flex:1;min-width:0"><div>' + esc(t.title) + '</div><div style="font-size:13px;color:' + (cd ? 'var(--orange)' : 'var(--faint)') + '">' + (cd > 1 ? 'Carried over ' + cd + ' days' : cd === 1 ? 'Carried over' : O.hasTime(t) ? O.fmtTime(t.due) : 'No time set') + '</div></div><button class="btn small ghost" style="color:var(--link);font-weight:600" data-act="toTomorrow">Tomorrow ›</button></div>';
    }).join('') || '<div class="lrow" style="color:var(--faint)">Nothing left. Well done.</div>';
    var byArea = {};
    doneList.forEach(function (t) { var k = t.company || 'Other'; byArea[k] = (byArea[k] || 0) + 1; });
    var max = Math.max.apply(null, [1].concat(Object.keys(byArea).map(function (k) { return byArea[k]; })));
    var bars = Object.keys(byArea).sort(function (a, b) { return byArea[b] - byArea[a]; }).map(function (k) { return '<div class="bar"><span>' + esc(k) + '</span><span class="track"><i style="width:' + Math.round(byArea[k] / max * 100) + '%;background:' + esc(O.color(k)) + '"></i></span><span style="width:24px;text-align:right;color:var(--muted)">' + byArea[k] + '</span></div>'; }).join('') || '<div style="font-size:13px;color:var(--faint)">Finish a task to see this.</div>';
    var past = Object.keys(O.data.summaries).filter(function (k) { return k !== key; }).sort().reverse().slice(0, 6).map(function (k) {
      var x = O.data.summaries[k], dt = new Date(k + 'T12:00:00');
      return '<button class="lrow" data-act="pastSummary" data-key="' + esc(k) + '" style="width:100%;justify-content:space-between;text-align:left"><span>' + O.WD[dt.getDay()].slice(0, 3) + ', ' + dt.getDate() + ' ' + O.MO[dt.getMonth()].slice(0, 3) + '</span><span style="color:var(--muted)">' + (x.done || 0) + ' of ' + ((x.done || 0) + (x.open || 0)) + ' done</span></button>';
    }).join('');
    var left = write + '<div style="display:flex;flex-direction:column;gap:14px;margin-top:14px"><div class="sec rise" style="padding-bottom:8px"><div class="label" style="margin:4px 0 6px">Done · ' + done + '</div>' + dl + '</div>' +
      '<div class="sec rise" style="padding-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 6px"><span class="label">Still open · ' + open + '</span>' + (open ? '<button class="btn small dark" data-act="allTomorrow">Move all to tomorrow</button>' : '') + '</div>' + ol + '</div></div>';
    var right = '<div class="sec rise" style="display:flex;align-items:center;gap:16px;padding:14px 18px">' + O.ring(done, total, 64) + '<div><div style="font-size:24px;font-weight:600">' + done + ' of ' + total + '</div><div style="font-size:13px;color:var(--muted)">done today</div></div></div>' +
      '<div class="sec rise" style="margin-top:14px;padding:14px 18px;display:flex;flex-direction:column;gap:10px"><div class="label">Where your day went</div>' + bars + '</div>' +
      (past ? '<div class="sec rise" style="margin-top:14px;padding:12px 18px 6px"><div class="label" style="margin-bottom:4px">Earlier days</div>' + past + '</div>' : '');
    if (O.ui.narrow) h += '<div style="margin-top:16px">' + left + '<div style="margin-top:14px">' + right + '</div></div>';
    else h += '<div style="display:grid;grid-template-columns:1.55fr 1fr;gap:18px;margin-top:20px;align-items:start"><div>' + left + '</div><div>' + right + '</div></div>';
    h += '<p style="font-size:13px;color:var(--faint);margin-top:16px">' + (s.summaryOn ? 'Arrives every evening at ' + esc(O.fmtTime(O.atMinutes(Date.now(), hm(s.summaryTime)))) + ' as a notification. Change the time in Settings.' : 'The evening notification is off. Turn it on in Settings.') + '</p>';
    return h;
  };
  function mdBold(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
  O.mdBold = mdBold;

  // ---------- Dictionary ----------
  O.renderDictionary = function () {
    var s = O.S(), f = O.ui.dictFilter || 'all', q = (O.ui.dictQuery || '').toLowerCase();
    var list = s.fixes.filter(function (x) { return f === 'all' || (x.src || 'added') === f; }).filter(function (x) { return !q || x.to.toLowerCase().indexOf(q) >= 0 || x.from.join(' ').toLowerCase().indexOf(q) >= 0; });
    var nL = s.fixes.filter(function (x) { return x.src === 'learned'; }).length;
    var h = '<div class="headrow"><div class="grow"><h1 class="title">Dictionary</h1><p class="sub">Names and words Orbit always spells your way. Fix a misheard word once and it\'s learned.</p></div><button class="btn dark" data-act="addWord">' + I.plus + ' Add a word</button></div>';
    var recent = s.fixes.filter(function (x) { return x.src === 'learned' && x.at && Date.now() - x.at < 3 * O.DAY; }).sort(function (a, b) { return b.at - a.at; })[0];
    if (recent) h += '<div class="banner violet"><span class="grow"><b style="color:var(--ink)">Just learned:</b> <s>' + esc(recent.from[recent.from.length - 1]) + '</s> → <b>' + esc(recent.to) + '</b>. Orbit will spell it right from now on.</span><button data-act="unlearn" data-to="' + esc(recent.to) + '">Undo</button></div>';
    h += '<div class="card dict rise" style="margin-top:16px;overflow:hidden"><div style="display:flex;gap:8px;align-items:center;padding:12px 18px;flex-wrap:wrap">' +
      '<input class="inp" id="dictq" placeholder="Search words" value="' + esc(O.ui.dictQuery || '') + '" style="flex:1;min-width:160px;height:36px;background:var(--bg)">' +
      ['all', 'learned', 'added'].map(function (k) { var n = k === 'all' ? s.fixes.length : k === 'learned' ? nL : s.fixes.length - nL; return '<button class="chip' + (f === k ? ' on' : '') + '" data-act="dictFilter" data-f="' + k + '">' + k.charAt(0).toUpperCase() + k.slice(1) + ' ' + n + '</button>'; }).join('') + '</div>';
    if (!list.length) h += '<div class="empty" style="padding:24px">No words yet.</div>';
    list.forEach(function (x) {
      var i = s.fixes.indexOf(x);
      h += '<div class="drow"><b>' + esc(x.to) + '</b><span class="heard">' + esc(x.from.join(', ')) + '</span><span><span class="status ' + (x.src === 'learned' ? 'ok' : 'no') + '" style="' + (x.src === 'learned' ? 'background:var(--violetbg);color:var(--link)' : '') + '">' + (x.src === 'learned' ? 'Learned' : 'Added') + '</span></span><button class="iconbtn" style="width:28px;height:28px;border:0;background:none" data-act="editWord" data-i="' + i + '" aria-label="Edit">' + I.dots.replace('14', '12') + '</button></div>';
    });
    h += '</div><p style="font-size:13px;color:var(--muted);margin-top:14px;line-height:1.55">These words are sent to Groq as hints while you speak, and Gemini uses them when it tidies a task. Names from your context file are added automatically.</p>';
    return h;
  };

  // ---------- Settings ----------
  function sw(on, act, extra) { return '<button class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" data-act="' + act + '"' + (extra || '') + '></button>'; }
  function row(label, small, right, act) { return '<div class="srow' + (act ? ' link' : '') + '"' + (act ? ' data-act="' + act + '"' : '') + '><div class="sl"><b>' + label + '</b>' + (small ? '<small>' + small + '</small>' : '') + '</div>' + (right || '') + '</div>'; }
  function val(t) { return '<span class="val">' + esc(t) + '</span>'; }
  function status(ok, t) { return '<span class="status ' + (ok === true ? 'ok' : ok === 'warn' ? 'warn' : 'no') + '">' + esc(t) + '</span>'; }
  O.renderSettings = function () {
    var s = O.S(), A = window.Android, ver = '';
    try { ver = A.version(); } catch (e) { }
    var exact = true, last = '';
    try { exact = A.exactAlarmsAllowed(); last = A.lastBackup(); } catch (e) { }
    var earlyLbl = s.defaultEarly ? s.defaultEarly + ' min before' : 'At the time';
    var langLbl = { auto: 'English + Nepali', en: 'English only', ne: 'Mostly Nepali' }[s.lang] || 'English + Nepali';
    var ai = '<div class="sec rise"><h3>AI &amp; voice</h3>' +
      row('Groq key', 'Turns your voice into text, fast', status(!!s.groqKey, s.groqKey ? 'Added' : 'Not added'), 'keyGroq') +
      row('Gemini key', 'Sorts, dates and tidies tasks', status(!!s.apiKey, s.apiKey ? 'Added' : 'Not added'), 'keyGemini') +
      row('Speaking language', 'Nepali words come out as clean English', '<select class="sel" data-set="lang">' + opt('auto', 'English + Nepali', s.lang) + opt('en', 'English only', s.lang) + opt('ne', 'Mostly Nepali', s.lang) + '</select>') +
      row('Your name', 'Used in the greeting', '<input class="inp" data-set="name" value="' + esc(s.name) + '" placeholder="Name" style="width:140px;height:34px;font-size:13px">') + '</div>';
    var areas = '<div class="sec rise"><h3>Areas &amp; subcategories</h3><p style="font-size:13px;color:var(--faint);margin:-4px 0 6px">Drag ⋮⋮ to change the order. The sidebar follows it.</p><div class="arealist">' + s.areas.map(function (a, i) {
      return '<div class="srow link" data-act="editArea" data-i="' + i + '" data-arearow><span class="handle" data-areahandle aria-label="Drag to reorder ' + esc(a.name) + '">' + I.grip + '</span><span style="width:10px;height:10px;border-radius:50%;background:' + esc(a.color) + ';flex:none"></span><div class="sl"><b>' + esc(a.name) + (a.personal ? ' <span style="font-weight:400;color:var(--faint)">· personal</span>' : '') + '</b><small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(a.subs.join(', ') || 'No subcategories') + '</small></div><span style="color:var(--faint)">›</span></div>';
    }).join('') + '</div><div class="srow link" data-act="addArea"><div class="sl"><b style="color:var(--link)">+ New area</b></div></div></div>';
    var ctx = '<div class="sec rise"><h3>Context file</h3>' + row(s.context ? esc(s.contextName || 'My context') : 'Add your work context', s.context ? Math.ceil(s.context.length / 2500) + ' page' + (s.context.length > 2500 ? 's' : '') + ' · ' + s.contextTerms.length + ' names picked out for voice' : 'Paste or import a .md/.txt file about your products, clients and team. The AI reads it every time.', '<span class="val">' + (s.context ? 'Edit' : 'Add') + '</span>', 'editContext') + '</div>';
    var rem = '<div class="sec rise"><h3>Reminders &amp; summary</h3>' +
      row('Default reminder', 'For tasks with a time', '<select class="sel" data-set="defaultEarly" data-num="1">' + [0, 5, 10, 15, 30, 60].map(function (m) { return opt(m, m ? m + ' min before' : 'At the time', s.defaultEarly); }).join('') + '</select>') +
      row('Evening summary', 'AI wrap-up of your day', '<span style="display:flex;gap:10px;align-items:center"><input type="time" class="sel" data-set="summaryTime" value="' + esc(s.summaryTime) + '">' + sw(s.summaryOn, 'toggle', ' data-key="summaryOn"') + '</span>') +
      row('Carry unfinished tasks', 'Show them in Today until done', sw(s.carryOver, 'toggle', ' data-key="carryOver"')) +
      row('Quiet hours', 'Reminders arrive silently', '<span style="display:flex;gap:6px;align-items:center"><input type="time" class="sel" data-set="quietStart" value="' + esc(s.quietStart) + '" style="width:108px">–<input type="time" class="sel" data-set="quietEnd" value="' + esc(s.quietEnd) + '" style="width:108px">' + sw(s.quietOn, 'toggle', ' data-key="quietOn"') + '</span>') +
      row('Default time', 'When you say a day but no time', '<input type="time" class="sel" data-set="defaultTime" value="' + esc(s.defaultTime) + '">') +
      (function (p) { return p ? row(p.k === 'dnd' ? 'Do Not Disturb is on' : p.k === 'silent' ? 'Sound is off' : 'Notifications are off', p.t, '<button class="btn small violet" data-act="' + p.act + '">' + p.b + '</button>') : ''; })(O.reminderProblem()) +
      (exact ? '' : row('Exact reminder times', 'Allow “Alarms & reminders” so reminders ring on time', '<button class="btn small violet" data-act="exactAlarms">Allow</button>')) +
      row('Test a reminder', 'Rings in 10 seconds', '<button class="btn small line" data-act="testReminder">Test</button>') + '</div>';
    var dev = O.renderDevices ? O.renderDevices() : '';
    var app = '<div class="sec rise"><h3>App</h3>' +
      row('Appearance', '', '<span class="seg">' + ['light', 'dark', 'auto'].map(function (k) { return '<button class="' + (s.theme === k ? 'on' : '') + '" data-act="theme" data-k="' + k + '">' + k.charAt(0).toUpperCase() + k.slice(1) + '</button>'; }).join('') + '</span>') +
      row('Daily backup', last ? 'Last: ' + esc(last) + ' · saved in Downloads/Orbit' : 'Saved in Downloads/Orbit, keys left out', sw(s.autoBackup, 'toggle', ' data-key="autoBackup"')) +
      row('Back up now', '', '<span style="display:flex;gap:6px"><button class="btn small line" data-act="backupNow">Back up</button><button class="btn small line" data-act="exportData">Export</button><button class="btn small line" data-act="importData">Import</button></span>') +
      (O.data.money && O.data.money.length ? row('Old payments (' + O.data.money.length + ')', 'From Voice Tasks 1.x', '<span style="display:flex;gap:6px"><button class="btn small line" data-act="exportPayments">Save CSV</button><button class="btn small danger" data-act="deletePayments">Delete</button></span>') : '') +
      row('Battery', 'If reminders arrive late, let Orbit run in the background', '<button class="btn small line" data-act="battery">Open</button>') +
      row('Welcome screen', 'Run the setup again', '<button class="btn small line" data-act="rerunSetup">Open</button>') +
      (O.updateRowHtml ? O.updateRowHtml() : row('Version', '', val('Orbit ' + ver))) + '</div>';
    var nw = O.renderNotesSettings ? O.renderNotesSettings() : '';
    var provs = ['groq', 'gemini', 'cerebras', 'mistral'].filter(function (k) { return O.provKey && O.provKey(k); }).length;
    var gconn = O.googleSummary ? O.googleSummary() : '';
    var groups = [
      ['ai', I.spark, 'AI &amp; connections', provs + ' of 4 AI services connected' + (gconn ? ' · ' + gconn : ''), (O.renderAISettings ? O.renderAISettings() : ai) + (O.renderGoogleSettings ? O.renderGoogleSettings() : '' ) + (O.renderWaSettings ? O.renderWaSettings() : '')],
      ['areas', I.grip, 'Areas &amp; clients', s.areas.length + ' areas · ' + s.areas.reduce(function (n, a) { return n + a.subs.length; }, 0) + ' subcategories' + ((s.clients || []).length ? ' · ' + s.clients.length + ' clients' : ''), areas + (O.renderClientSettings ? O.renderClientSettings() : '')],
      ['rem', I.bell || I.clock || '', 'Reminders &amp; summary', earlyLbl + (s.quietOn ? ' · quiet ' + esc(s.quietStart) + '–' + esc(s.quietEnd) : '') + (s.summaryOn ? ' · summary ' + esc(s.summaryTime) : ''), rem],
      ['habits', I.focus, 'Habits, journal &amp; focus', (O.habitSummary ? O.habitSummary() : '') || (s.focusMins || 25) + ' min focus rounds', (O.renderHabitSettings ? O.renderHabitSettings() : '')],
      ['notes', I.pen, 'Notes &amp; weather', ({ hand: 'Handwritten', elegant: 'Elegant', clean: 'Clean' }[s.notesFont] || 'Handwritten') + ' · ' + (s.notesPaper || 'lined') + ' · ' + esc(s.city || 'no city') + ', °' + (s.units === 'f' ? 'F' : 'C'), nw],
      ['dev', I.sync || I.spark, 'Devices &amp; sync', (s.syncPeers || []).length ? 'Paired with ' + s.syncPeers.map(function (p) { return esc(p.name); }).join(', ') : 'Not paired yet', dev + (O.renderDeviceSettings ? O.renderDeviceSettings() : '')],
      ['hist', I.archive || I.clock || '', 'History &amp; backups', (O.historySummary ? O.historySummary() : 'Daily backup ' + (s.autoBackup ? 'on' : 'off')), (O.renderHistorySettings ? O.renderHistorySettings() : '') + app.replace(/^[\s\S]*?(<div class="srow"><div class="sl"><b>Daily backup)/, '<div class="sec">$1').replace(/<div class="srow"><div class="sl"><b>Battery[\s\S]*$/, '</div>')],
      ['dict', I.book || I.pen, 'Dictionary &amp; context', (s.fixes || []).length + ' words' + (s.context ? ' · ' + esc(s.contextName || 'context file') : ''), ctx + '<div class="sec"><div class="srow link" data-act="go" data-view="dictionary"><div class="sl"><b>Open the dictionary</b><small>Words Orbit learned to spell your way</small></div><span style="color:var(--faint)">›</span></div></div>'],
      ['app', I.menu, 'App', (s.startView === 'today' ? 'Today first' : 'Home first') + ' · ' + (s.theme || 'light') + ' · ' + esc(ver || ''), (O.renderAppSettings ? O.renderAppSettings() : '') + app]
    ];
    var open = O.ui.setOpen || (O.ui.setOpen = {});
    var q = (O.ui.setQuery || '').toLowerCase().trim();
    var h = '<div class="headrow"><div class="grow"><h1 class="title">Settings</h1><p class="sub">Everything here stays on your devices.</p></div></div>' +
      '<div class="setsearch">' + I.search + '<input id="setq" placeholder="Search settings" value="' + esc(O.ui.setQuery || '') + '" aria-label="Search settings" autocomplete="off"><button class="clearq" data-act="setqClear" aria-label="Clear search"' + (O.ui.setQuery ? '' : ' hidden') + '>' + I.close + '</button></div>';
    var cards = groups.map(function (g) {
      var isOpen = !!open[g[0]];
      return '<div class="acc' + (isOpen ? ' open' : '') + '" data-acc="' + g[0] + '"><button class="acchead" data-act="accToggle" data-k="' + g[0] + '" aria-expanded="' + isOpen + '"><span class="accic">' + g[1] + '</span><span class="acct"><b>' + g[2] + '</b><small>' + g[3] + '</small></span><span class="accchev">' + I.chev + '</span></button>' +
        '<div class="accbody"' + (isOpen ? '' : ' hidden') + '>' + g[4] + '</div></div>';
    });
    cards.push('<div class="setnone" hidden style="padding:30px 4px;color:var(--muted)"></div>');
    if (O.ui.narrow) h += '<div class="accs">' + cards.join('') + '</div>';
    else {
      var left = [], right = [];
      cards.forEach(function (c, i) { (i < 3 || (i === 7) ? left : right).push(c); });
      h += '<div class="grid2 accgrid"><div class="accs">' + left.join('') + '</div><div class="accs">' + right.join('') + '</div></div>';
    }
    return h;
  };
  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(label) + '</option>'; }

  // ---------- setup ----------
  O.renderSetup = function () {
    var s = O.S(), st = O.ui.setupStep || 0, h = '<div class="setup"><div class="steps"><i class="' + (st >= 0 ? 'on' : '') + '"></i><i class="' + (st >= 1 ? 'on' : '') + '"></i><i class="' + (st >= 2 ? 'on' : '') + '"></i></div>';
    if (st === 0) {
      h += '<div style="margin-top:30px">' + O.logo(56, 'var(--ink)') + '</div><h1 class="title" style="margin-top:14px">Welcome to Orbit.</h1>' +
        '<p class="sub" style="font-size:14.5px">Three quick steps. Your keys stay on your own devices and are left out of backups.</p>' +
        '<div class="label" style="margin-top:24px">Step 1 · AI keys (both free)</div>' +
        keyField('groq', 'Groq key · voice to text', s.groqKey, 'gsk_…') + keyField('gemini', 'Gemini key · sorting and tidying', s.apiKey, 'AIza…') +
        '<div style="display:flex;gap:14px;margin-top:10px;font-size:13px;font-weight:600"><button style="color:var(--link)" data-act="openUrl" data-url="https://console.groq.com/keys">Get a free Groq key ›</button><button style="color:var(--link)" data-act="openUrl" data-url="https://aistudio.google.com/apikey">Get a free Gemini key ›</button></div>' +
        '<p style="font-size:13px;color:var(--muted);line-height:1.5;margin-top:14px">With both keys Orbit is fastest and most reliable: if one is busy, the other takes over. With none, Orbit still works by typing.</p>' +
        '<div class="banner violet" style="margin-top:12px">' + I.spark + '<span class="grow">Already use Orbit on another device? Tap <b>Skip</b>, then Settings → Devices → Pair. Your tasks, notes and keys come across over Wi-Fi.</span></div>';
    } else if (st === 1) {
      h += '<h1 class="title" style="margin-top:30px">Your areas</h1><p class="sub">Tasks are sorted into these. You can change them any time in Settings.</p><div style="display:flex;flex-direction:column;gap:8px;margin-top:18px">' +
        s.areas.map(function (a) { return '<div class="card" style="padding:12px 14px"><div style="display:flex;align-items:center;gap:8px;font-weight:600"><span style="width:10px;height:10px;border-radius:50%;background:' + esc(a.color) + '"></span>' + esc(a.name) + '</div><div style="font-size:13px;color:var(--muted);margin-top:4px">' + esc(a.subs.join(' · ')) + '</div></div>'; }).join('') + '</div>' +
        '<div class="field"><label for="setname">What should Orbit call you?</label><input class="inp" id="setname" value="' + esc(s.name) + '" placeholder="Your first name"></div>';
    } else {
      h += '<h1 class="title" style="margin-top:30px">Reminders</h1><p class="sub">Allow notifications so reminders and your evening summary can reach you.</p>' +
        '<div class="card" style="padding:4px 16px;margin-top:18px">' + row('Notifications', 'Reminders with Done, +1 hour and Tomorrow buttons', '<button class="btn small violet" data-act="allowNotify">Allow</button>') +
        row('Exact times', 'So reminders ring on the minute', '<button class="btn small line" data-act="exactAlarms">Check</button>') + '</div>' +
        '<p style="font-size:13px;color:var(--muted);line-height:1.55;margin-top:14px">Tip: hold the mic for a brain dump, swipe a task right to finish it or left to snooze it, and type “/” for quick commands.</p>';
    }
    h += '</div><div class="setupfoot"><div>' + (st > 0 ? '<button class="btn line" data-act="setupBack">Back</button>' : '<button class="btn line" data-act="setupSkip">Skip</button>') + '<button class="btn dark" style="flex:1" data-act="setupNext">' + (st === 2 ? 'Start using Orbit' : 'Continue') + '</button></div></div>';
    return h;
  };
  function keyField(kind, label, value, ph) {
    var st = O.ui.keyTest && O.ui.keyTest[kind];
    var badge = st === 'testing' ? '<span class="btn small line" style="height:44px">Testing…</span>' : st && st.ok ? '<span class="btn small" style="height:44px;background:var(--greenbg);color:var(--greenink)">✓ ' + esc(st.ms) + ' ms</span>' : st && !st.ok ? '<button class="btn small" style="height:44px;background:var(--redbg);color:var(--red)" data-act="testKey" data-k="' + kind + '">Retry</button>' : '<button class="btn small dark" style="height:44px" data-act="testKey" data-k="' + kind + '">Test</button>';
    return '<div class="field"><label for="key-' + kind + '">' + label + '</label><div class="row2"><input class="inp mono" id="key-' + kind + '" data-key-input="' + kind + '" value="' + esc(value) + '" placeholder="' + ph + '" autocomplete="off" autocapitalize="off" spellcheck="false">' + badge + '</div>' + (st && !st.ok ? '<div style="font-size:13px;color:var(--red);margin-top:6px">' + esc(st.msg) + '</div>' : '') + '</div>';
  }
  O.keyField = keyField;
})();
