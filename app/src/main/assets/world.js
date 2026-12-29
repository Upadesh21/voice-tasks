/* Orbit 2.4 — time zones, Google Calendar, send a task to a teammate, WhatsApp requests, files on tasks, select text. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var DAY = O.DAY;
  function has(fn) { try { return typeof A()[fn] === 'function'; } catch (e) { return false; } }
  function trim(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  var ICON = function (p, n) { return '<svg width="' + (n || 16) + '" height="' + (n || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
  I.globe = ICON('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/>');
  I.cal = ICON('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>');
  I.wa = ICON('<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z"/>');
  I.send = ICON('<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M20 4l-8.5 9.5"/>');
  I.clip = ICON('<path d="M20 11.5l-8.3 8.3a5 5 0 0 1-7-7L13 4.5a3.3 3.3 0 0 1 4.7 4.7L9.4 17.5a1.7 1.7 0 0 1-2.4-2.4L14.5 7.6"/>');
  I.file = ICON('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>');
  I.sunS = ICON('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
  I.moonS = ICON('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>');

  // ================= time zones =================
  var ZONES = [{ key: 'ktm', tz: 'Asia/Kathmandu', name: 'Kathmandu', short: 'KTM' }, { key: 'et', tz: 'America/New_York', name: 'New York · ET', short: 'ET' }, { key: 'pt', tz: 'America/Los_Angeles', name: 'Los Angeles · PT', short: 'PT' }];
  function parts(ms, tz) {
    try {
      var f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: false, weekday: 'short' }).formatToParts(new Date(ms));
      var o = {}; f.forEach(function (p) { o[p.type] = p.value; });
      return { y: +o.year, mo: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, wd: o.weekday };
    } catch (e) { var d = new Date(ms); return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), wd: O.WD[d.getDay()].slice(0, 3) }; }
  }
  function offsetMin(ms, tz) { var p = parts(ms, tz); return Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - Math.floor(ms / 60000) * 60000) / 60000); }
  // the instant when it is y-mo-d h:mi in that zone
  function instantIn(tz, y, mo, d, h, mi) { var guess = Date.UTC(y, mo - 1, d, h, mi); var off = offsetMin(guess, tz); var t = guess - off * 60000; var off2 = offsetMin(t, tz); return off2 === off ? t : guess - off2 * 60000; }
  function fmt12(h, mi) { return ((h % 12) || 12) + ':' + ('0' + mi).slice(-2) + ' ' + (h < 12 ? 'AM' : 'PM'); }
  O.zoneTime = function (ms, key) { var z = ZONES.filter(function (x) { return x.key === key; })[0]; var p = parts(ms, z.tz); return fmt12(p.h, p.mi); };
  O.tzStripHtml = function (compact) {
    if (O.S().tzStrip === false) return '';
    var now = Date.now();
    return '<div class="tzstrip' + (compact ? ' compact' : '') + '" role="group" aria-label="Time zones">' + ZONES.map(function (z, i) {
      var p = parts(now, z.tz), night = p.h < 6 || p.h >= 19;
      return '<button class="tz' + (i === 0 ? ' me' : '') + '" data-act="tzConvert"><span class="tzi' + (night ? ' night' : '') + '">' + (night ? I.moonS : I.sunS) + '</span><span><small>' + (compact ? z.short : z.name) + '</small><b>' + fmt12(p.h, p.mi) + '</b></span></button>';
    }).join('') + '</div>';
  };
  setInterval(function () { $$('.tzstrip').forEach(function (el) { var h = O.tzStripHtml(el.classList.contains('compact')); if (h) el.outerHTML = h; }); }, 30000);

  // "10am ET", "3:30 pm pt", "9 EST" in typed or spoken text
  var ZRE = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*(et|est|edt|eastern|pt|pst|pdt|pacific|ct|cst|cdt|central)\b/i;
  function zoneOf(w) { w = w.toLowerCase(); return /^(et|est|edt|eastern)$/.test(w) ? 'America/New_York' : /^(pt|pst|pdt|pacific)$/.test(w) ? 'America/Los_Angeles' : 'America/Chicago'; }
  O.zoneInText = function (text) {
    var m = ZRE.exec(text || ''); if (!m) return null;
    var h = +m[1], mi = +(m[2] || 0), ap = (m[3] || '').replace(/\./g, '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (!ap && h >= 1 && h <= 7) h += 12;   // "call at 3 ET" means the afternoon
    return { h: h, mi: mi, tz: zoneOf(m[4]), raw: m[0] };
  };
  // The parser reads "10am" as local time; move it to the real moment in that US zone.
  O.zoneFix = function (text, t) {
    var z = O.zoneInText(text);
    if (!z || !t || !t.due) return t;
    var d = new Date(t.due);
    if (d.getHours() !== z.h || d.getMinutes() !== z.mi) {
      if (!(t.hasTime === false || (d.getHours() === 9 && d.getMinutes() === 0))) return t;   // AI already moved it
    }
    var inst = instantIn(z.tz, d.getFullYear(), d.getMonth() + 1, d.getDate(), z.h, z.mi);
    t.due = inst; t.hasTime = true;
    var label = (z.tz === 'America/New_York' ? 'ET' : z.tz === 'America/Los_Angeles' ? 'PT' : 'CT');
    t.zone = label;
    return t;
  };
  var parseTask = P.parseTask;
  P.parseTask = function (text) { var r = parseTask.apply(P, arguments); try { O.zoneFix(text, r); } catch (e) { } return r; };
  var organize = O.organize;
  O.organize = function (text) {
    return organize.apply(O, arguments).then(function (res) { try { if (res && res.tasks && O.zoneInText(text)) res.tasks.forEach(function (t) { O.zoneFix(text, t); }); } catch (e) { } return res; });
  };
  function converter() {
    var st = { q: '' };
    var sc = O.sheet('<div id="tzc"></div>');
    function compute() {
      var q = st.q.trim(); if (!q) return null;
      var z = O.zoneInText(q), base = new Date();
      var dayAdd = /tomorrow|tmrw/i.test(q) ? 1 : 0;
      var wd = /\b(mon|tue|wed|thu|fri|sat|sun)/i.exec(q);
      if (z) {
        var bp = parts(Date.now(), z.tz), y = bp.y, mo = bp.mo, d = bp.d + dayAdd;
        if (wd) { var want = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(wd[1].toLowerCase().slice(0, 3)), cur = new Date(Date.UTC(y, mo - 1, d)).getUTCDay(); d += (want - cur + 7) % 7; }
        return instantIn(z.tz, y, mo, d, z.h, z.mi);
      }
      var m = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i.exec(q); if (!m) return null;
      var h = +m[1], mi = +(m[2] || 0); if (/pm/i.test(m[3] || '') && h < 12) h += 12; if (/am/i.test(m[3] || '') && h === 12) h = 0;
      base.setDate(base.getDate() + dayAdd); base.setHours(h, mi, 0, 0); return base.getTime();
    }
    function draw() {
      var t = compute();
      $('#tzc', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Close</button><b>Convert a time</b><span style="width:50px"></span></div>' +
        '<input class="inp" id="tzq" placeholder="10am ET tomorrow, 3pm PT, 8:45pm" value="' + esc(st.q) + '" autocomplete="off">' +
        '<div class="tzrows">' + ZONES.map(function (z) { var p = t ? parts(t, z.tz) : null; return '<div class="tzrow"><span>' + z.name + '</span><b>' + (p ? fmt12(p.h, p.mi) + ' · ' + p.wd : '—') + '</b></div>'; }).join('') + '</div>' +
        '<div class="row2" style="margin-top:12px"><button class="btn line" data-tc="copy"' + (t ? '' : ' disabled') + '>Copy</button><button class="btn accent" data-tc="task" style="flex:1"' + (t ? '' : ' disabled') + '>' + I.plus + ' Make a task at this time</button></div>' +
        '<p style="font-size:12px;color:var(--faint);margin:10px 2px 0">Tip: type “call Ram 10am ET” in the bar, and the task is set to the right Kathmandu time.</p>';
      var q = $('#tzq', sc); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
      sc._t = t;
    }
    draw();
    sc.addEventListener('input', function (e) { if (e.target.id === 'tzq') { st.q = e.target.value; draw(); } });
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      var k = b.getAttribute('data-tc'), t = sc._t; if (!t) return;
      if (k === 'copy') { var txt = ZONES.map(function (z) { var p = parts(t, z.tz); return z.short + ' ' + fmt12(p.h, p.mi) + ' ' + p.wd; }).join(' · '); try { navigator.clipboard.writeText(txt); } catch (x) { } O.toast('Copied'); }
      if (k === 'task') { O.closeSheet(); var id = O.addTasks([{ title: 'Call at ' + st.q.trim(), due: t, hasTime: true }], 'type')[0]; O.render(); O.openTaskById(id); }
    });
  }

  // ================= Google Calendar =================
  var CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
  O.calScope = CAL_SCOPE;
  O.cal = null;   // { at, items: [{ id, title, start, end, allDay, link, where, people }] }
  try { O.cal = JSON.parse(localStorage.getItem('orbit-cal') || 'null'); } catch (e) { }
  function saveCal() { try { localStorage.setItem('orbit-cal', JSON.stringify(O.cal)); } catch (e) { } }
  O.calEventsBetween = function (a, b) { return ((O.cal && O.cal.items) || []).filter(function (e) { return !e.allDay && e.end > a && e.start < b; }); };
  O.calTodayRows = function (fromM, toM) {
    if (!O.S().googleEmail || O.S().calOn === false) return [];
    return O.calEventsBetween(O.today0(), O.today1()).filter(function (e) { var m = O.minutesOf(e.start); return m >= fromM && m < toM; }).map(function (e) {
      var m = O.minutesOf(e.start), mins = Math.round((e.end - e.start) / 60000), past = e.end < Date.now();
      return { m: m, html: '<div class="calrow' + (past ? ' past' : '') + '" data-calid="' + esc(e.id) + '"><span class="calic">' + I.cal + '</span><div class="grow"><b>' + esc(e.title) + '</b><small>' + esc(O.fmtTime(e.start)) + ' · ' + (mins >= 60 ? Math.floor(mins / 60) + ' h' + (mins % 60 ? ' ' + (mins % 60) + ' min' : '') : mins + ' min') + (e.where ? ' · ' + esc(trim(e.where, 40)) : '') + (O.S().tzStrip !== false ? ' · ' + O.zoneTime(e.start, 'et') + ' ET' : '') + '</small></div>' + (e.link ? '<button class="btn small line" data-act="calOpen" data-url="' + esc(e.link) + '">Join</button>' : '') + '</div>' };
    });
  };
  O.fetchCalendar = function (manual) {
    if (!O.S().googleEmail || !O.googleApi || O.S().calOn === false) return Promise.resolve(false);
    var a = new Date(O.today0() - DAY).toISOString(), b = new Date(O.today0() + 8 * DAY).toISOString();
    return O.googleApi('GET', 'https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=120&timeMin=' + encodeURIComponent(a) + '&timeMax=' + encodeURIComponent(b)).then(function (r) {
      if (!r.ok) { O.S().calError = r.status === 403 || r.status === 401 ? 'reconnect' : 'failed'; if (manual) O.toast(r.status === 403 && /has not been used|disabled/i.test(r.body || '') ? 'Turn on the Google Calendar API in your Google project, wait 5 minutes, then try again' : r.status === 403 || r.status === 401 ? 'Reconnect Google to allow Calendar (Settings › Google)' : 'Calendar didn\'t answer', { ms: 7000 }); O.save(); return false; }
      var items = [];
      try {
        (JSON.parse(r.body).items || []).forEach(function (e) {
          if (e.status === 'cancelled') return;
          var allDay = !!(e.start && e.start.date && !e.start.dateTime);
          var st = allDay ? new Date(e.start.date + 'T00:00:00').getTime() : Date.parse(e.start.dateTime), en = allDay ? new Date(e.end.date + 'T00:00:00').getTime() : Date.parse(e.end.dateTime);
          var link = e.hangoutLink || ((e.conferenceData && e.conferenceData.entryPoints || []).filter(function (x) { return x.entryPointType === 'video'; })[0] || {}).uri || (/(https:\/\/[^\s]*zoom\.us\/[^\s"<]+)/.exec((e.location || '') + ' ' + (e.description || '')) || [])[1] || '';
          if ((e.extendedProperties && e.extendedProperties.private && e.extendedProperties.private.orbitTask)) return;   // a block Orbit made for a task; the task shows already
          items.push({ id: e.id, title: e.summary || '(No title)', start: st, end: en, allDay: allDay, link: link, where: e.location || '', people: (e.attendees || []).length });
        });
      } catch (x) { }
      O.cal = { at: Date.now(), items: items }; saveCal();
      O.S().calError = ''; O.save();
      if (manual) O.toast(items.length + ' calendar events this week', { tick: true });
      if (!$('.scrim')) O.render();
      return true;
    });
  };
  // A task gets its own time block on Google Calendar
  function blockOnCalendar(t) {
    var mins = t.minutes || 30, start = t.due && O.hasTime(t) ? t.due : Math.ceil((Date.now() + 15 * 60000) / (15 * 60000)) * 15 * 60000;
    var body = JSON.stringify({ summary: t.title, description: (t.notes || '') + '\n\nFrom Orbit', start: { dateTime: new Date(start).toISOString() }, end: { dateTime: new Date(start + mins * 60000).toISOString() }, extendedProperties: { private: { orbitTask: t.id } }, reminders: { useDefault: false } });
    O.googleApi('POST', 'https://www.googleapis.com/calendar/v3/calendars/primary/events', body).then(function (r) {
      if (!r.ok) { O.toast(r.status === 403 || r.status === 401 ? 'Reconnect Google to allow Calendar (Settings › Google)' : 'Couldn\'t add it to your calendar', { ms: 5000 }); return; }
      var id = ''; try { id = JSON.parse(r.body).id; } catch (e) { }
      O.update(t.id, { calId: id, due: start, hasTime: true, minutes: mins });
      O.render(); O.toast('Blocked ' + mins + ' min on your calendar at ' + O.fmtTime(start), { tick: true });
    });
  }
  // Plan my day works around meetings
  var planBusy = O.planBusy;
  O.planBusy = function () { return O.calEventsBetween(Date.now(), O.today1()).map(function (e) { return [O.minutesOf(e.start), O.minutesOf(e.start) + Math.round((e.end - e.start) / 60000)]; }); };
  setInterval(function () { if (!document.hidden && O.S().googleEmail && Date.now() - ((O.cal && O.cal.at) || 0) > 10 * 60000) O.fetchCalendar(false); }, 60000);
  setTimeout(function () { if (O.S().googleEmail) O.fetchCalendar(false); }, 6000);

  // ================= send a task to a teammate =================
  function contacts() { return O.S().contacts || (O.S().contacts = {}); }
  function teammates() {
    var names = {};
    O.all().forEach(function (t) { if (t.person) names[t.person.trim()] = 1; });
    Object.keys(contacts()).forEach(function (n) { names[n] = 1; });
    return Object.keys(names).sort();
  }
  function messageFor(t, name) {
    var lines = ['Hi ' + name + ',', 'Task: ' + t.title];
    if (t.due) lines.push('Due: ' + O.fmtWhen(t));
    if (t.notes) lines.push('Note: ' + trim(t.notes.replace(/\s+/g, ' '), 200));
    lines.push('Reply "done" when finished. Thanks!');
    return lines.join('\n');
  }
  O.sendToTeammate = function (id) {
    var t = O.get(id); if (!t) return;
    var list = teammates();
    var st = { name: t.person || list[0] || '', text: '', waiting: true, remind: true, tick: true, busy: false };
    st.text = st.name ? messageFor(t, st.name) : '';
    var sc = O.sheet('<div id="snd"></div>');
    function draw() {
      var phone = contacts()[st.name] || '';
      $('#snd', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Send to a teammate</b><span style="width:50px"></span></div>' +
        '<div class="sendppl">' + list.map(function (n) { return '<button class="sendp' + (n === st.name ? ' on' : '') + '" data-sp="' + esc(n) + '"><span>' + esc(n.charAt(0).toUpperCase()) + '</span>' + esc(n.split(' ')[0]) + '</button>'; }).join('') + '<button class="sendp add" data-sp=""><span>' + I.plus + '</span>New</button></div>' +
        (st.adding || !list.length ? '<div class="row2" style="margin:8px 0"><input class="inp" id="snd-n" placeholder="Name, e.g. Prakriti" style="flex:1"><button class="btn line" data-snd="addp">Add</button></div>' : '') +
        (st.name ? '<div class="row2" style="margin:4px 0 10px;font-size:12.5px;color:var(--muted)">' + I.wa + '<span class="grow">' + (phone ? 'WhatsApp ' + esc(phone) : 'No number saved: WhatsApp will ask who to send to') + '</span><button class="btn small ghost" data-snd="phone">' + (phone ? 'Change' : 'Add number') + '</button></div>' : '') +
        '<div class="label" style="margin:6px 2px">Message</div>' +
        '<textarea class="inp sendmsg" id="snd-t" rows="6">' + esc(st.text) + '</textarea>' +
        '<div class="chips" style="margin-top:8px">' + (st.busy ? '<span class="chip shim">✦ Rewriting…</span>' : '<button class="chip" data-snd="short">✦ Shorter</button><button class="chip" data-snd="polite">✦ More polite</button><button class="chip" data-snd="nepali">Nepali</button>') + '</div>' +
        '<div class="sendopts">' + [['waiting', 'Move to Waiting on', 'Shows under People' + (st.name ? ' › ' + esc(st.name) : '')], ['remind', 'Remind me if no reply', 'Tomorrow at 6 PM, with a ready-made nudge'], ['tick', 'Tick off when they say “done”', has('notifAccess') ? 'Uses WhatsApp notifications on this tablet' : 'Works when WhatsApp notifications are on (tablet)']].map(function (o) {
          return '<div class="srow"><div class="sl"><b>' + o[1] + '</b><small>' + o[2] + '</small></div><button class="switch' + (st[o[0]] ? ' on' : '') + '" role="switch" aria-checked="' + st[o[0]] + '" data-sw="' + o[0] + '"></button></div>';
        }).join('') + '</div>' +
        '<div class="row2" style="margin-top:14px"><button class="btn line" data-snd="copy" style="flex:1">Copy</button><button class="btn accent" data-snd="send" style="flex:2"' + (st.name ? '' : ' disabled') + '>' + I.wa + ' Send on WhatsApp</button></div>';
    }
    function read() { var ta = $('#snd-t', sc); if (ta) st.text = ta.value; }
    draw();
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      read();
      if (b.hasAttribute('data-sp')) { var n = b.getAttribute('data-sp'); if (!n) { st.adding = true; draw(); var ni = $('#snd-n', sc); if (ni) ni.focus(); return; } st.name = n; st.text = messageFor(t, n); draw(); return; }
      if (b.hasAttribute('data-sw')) { var k = b.getAttribute('data-sw'); st[k] = !st[k]; draw(); return; }
      var a = b.getAttribute('data-snd');
      if (a === 'addp') { var nv = ($('#snd-n', sc).value || '').trim(); if (!nv) return; if (list.indexOf(nv) < 0) list.push(nv); st.name = nv; st.adding = false; st.text = messageFor(t, nv); draw(); return; }
      if (a === 'phone') { var ph = prompt('WhatsApp number for ' + st.name + ' (with country code, e.g. +9779812345678)', contacts()[st.name] || ''); if (ph != null) { ph = ph.replace(/[^\d+]/g, ''); if (ph) contacts()[st.name] = ph; else delete contacts()[st.name]; O.save(); draw(); } return; }
      if (a === 'short' || a === 'polite' || a === 'nepali') {
        if (!O.hasAI() || !O.online()) { O.toast('Needs the internet and an AI key'); return; }
        st.busy = true; draw();
        var how = a === 'short' ? 'Make it shorter (2-3 short lines) but keep the task, due date and the "reply done" line.' : a === 'polite' ? 'Make it warmer and more polite, still short. Keep the task, due date and the "reply done" line.' : 'Write it in simple Nepali (Devanagari) as Nepali colleagues text, keeping English work words like kiosk, menu, KDS. Keep the "done" instruction (they reply "done").';
        O.ask('Rewrite this WhatsApp message from a project manager to a teammate. ' + how + ' No emoji. JSON only: {"text":"..."}\n\n' + st.text, { timeout: 15000 }).then(function (r) {
          st.busy = false; if (r.ok) { try { st.text = JSON.parse(P.aiText(r.body)).text || st.text; } catch (x) { } } else O.toast(O.friendlyError(r.kind));
          if (document.body.contains(sc)) draw();
        });
        return;
      }
      if (a === 'copy') { try { navigator.clipboard.writeText(st.text); } catch (x) { } O.toast('Copied'); return; }
      if (a === 'send') {
        var phone = (contacts()[st.name] || '').replace(/[^\d]/g, '');
        var patch = { person: st.name };
        if (st.waiting) patch.waiting = true;
        if (st.tick) patch.doneOnReply = true;
        patch.sentAt = Date.now();
        if (st.remind) patch.followUp = O.atMinutes(O.addDays(O.today0(), 1), 18 * 60);
        O.update(t.id, patch);
        O.closeSheet(); O.render();
        try { A().openUrl('https://wa.me/' + phone + '?text=' + encodeURIComponent(st.text)); } catch (x) { }
        O.toast('Sent to ' + st.name + (st.waiting ? ' · in Waiting on' : ''), { tick: true });
      }
    });
  };
  // follow-up reminders for tasks sent to teammates
  setInterval(function () {
    var now = Date.now();
    O.open().forEach(function (t) {
      if (t.followUp && t.followUp <= now && !t.followUpShown) {
        O.update(t.id, { followUpShown: true });
        O.toast('No reply yet from ' + t.person + ' on “' + trim(t.title, 40) + '”', { ms: 8000, action: 'Nudge', onAction: function () { O.extraAct('nudge', { getAttribute: function () { return t.person; } }); } });
      }
    });
  }, 60000);

  // ================= files on tasks (stored on this device, copied to the other over Wi-Fi) =================
  function fileIcon(f) { return /^image\//.test(f.mime) ? I.img : /^audio\//.test(f.mime) ? I.mic : I.file; }
  function fsize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  O.taskFiles = function (t) { return (t.files || []).filter(function (f) { return !f.deleted; }); };
  App.onFileAttached = function (taskId, json) {
    var t = O.get(taskId); if (!t) return;
    var add = []; try { add = JSON.parse(json); } catch (e) { }
    if (!add.length) return;
    O.update(taskId, { files: (t.files || []).concat(add.map(function (f) { f.at = Date.now(); f.dev = O.S().deviceName || ''; return f; })) });
    O.toast(add.length === 1 ? 'Attached ' + add[0].name : 'Attached ' + add.length + ' files', { tick: true });
    if (O.refreshTaskSheet) O.refreshTaskSheet(taskId);
    if (O.requestMissingFiles) setTimeout(O.requestMissingFiles, 800);
  };

  // ================= task sheet extras =================
  O.taskSheetExtra = function (t) {
    var files = O.taskFiles(t), local = {};
    try { local = JSON.parse(A().fileStatus(JSON.stringify(files.map(function (f) { return f.id; }))) || '{}'); } catch (e) { local = {}; }
    var h = '<div class="field"><div class="flabel">Files' + (files.length ? ' · ' + files.length : '') + '</div>';
    if (files.length) h += '<div class="tfiles">' + files.map(function (f) {
      var here = local[f.id];
      return '<div class="tfile"><span class="tfi">' + fileIcon(f) + '</span><div class="grow"><b>' + esc(f.name) + '</b><small>' + fsize(f.size || 0) + (here ? '' : ' · on your other device, coming over Wi-Fi') + '</small></div>' + (here ? '<button class="btn small ghost" data-tx="fopen:' + esc(f.id) + '">Open</button>' : '') + '<button class="btn small ghost" data-tx="fdel:' + esc(f.id) + '" aria-label="Remove ' + esc(f.name) + '">' + I.close + '</button></div>';
    }).join('') + '</div>';
    if (has('attachFiles')) h += '<div class="chips" style="margin-top:6px"><button class="chip" data-tx="att:image">' + I.img + ' Photo</button><button class="chip" data-tx="att:any">' + I.file + ' File</button>' + (O.S().groqKey || O.S().apiKey ? '<button class="chip" data-tx="att:voice">' + I.mic + ' Voice memo</button>' : '') + '</div><div style="font-size:11.5px;color:var(--faint);margin-top:6px">Kept on this device and copied to your other device over Wi-Fi. Nothing goes to Google Drive.</div>';
    h += '</div>';
    var acts = '';
    if (!t.done) acts += '<button class="chip" data-tx="send">' + I.wa + ' Send to a teammate</button>';
    if (!t.done && O.S().googleEmail && O.S().calOn !== false) acts += '<button class="chip" data-tx="block">' + I.cal + (t.calId ? ' On your calendar' : ' Block on calendar') + '</button>';
    if (t.due && O.hasTime(t) && O.S().tzStrip !== false) acts += '<span class="chip" style="cursor:default">' + I.globe + ' ' + O.zoneTime(t.due, 'et') + ' ET · ' + O.zoneTime(t.due, 'pt') + ' PT</span>';
    if (acts) h = '<div class="field"><div class="chips">' + acts + '</div></div>' + h;
    return h;
  };
  O.taskSheetClick = function (k, t, b, sc) {
    if (k === 'send') { O.closeSheet(); O.sendToTeammate(t.id); return; }
    if (k === 'block') { if (t.calId) { O.toast('Already on your calendar'); return; } blockOnCalendar(t); return; }
    if (k.indexOf('att:') === 0) {
      var kind = k.slice(4);
      if (kind === 'voice') { O.ui.memoFor = t.id; O.closeSheet(); O.startVoice('memo'); return; }
      try { A().attachFiles(t.id, kind); } catch (e) { O.toast('Couldn\'t open files'); }
      return;
    }
    if (k.indexOf('fopen:') === 0) { try { A().fileOpen(k.slice(6), (O.taskFiles(t).filter(function (f) { return f.id === k.slice(6); })[0] || {}).mime || ''); } catch (e) { } return; }
    if (k.indexOf('fdel:') === 0) {
      var id = k.slice(5);
      O.update(t.id, { files: (t.files || []).map(function (f) { return f.id === id ? Object.assign({}, f, { deleted: true }) : f; }) });
      try { A().fileDelete(id); } catch (e) { }
      O.closeSheet(); O.openTaskById(t.id); return;
    }
  };
  O.refreshTaskSheet = function (id) { var open = $('.scrim #dt-title'); if (open) { O.closeSheet(true); O.openTaskById(id); } };
  // voice memo attached to a task: keep the recording and the transcript
  var voiceMemoDone = function (text) {
    var id = O.ui.memoFor; O.ui.memoFor = null; var t = O.get(id); if (!t) return;
    var res = ''; try { res = A().attachLastRecording(id); } catch (e) { }
    if (res && res.charAt(0) === '[') App.onFileAttached(id, res);
    if (text) O.update(id, { notes: (t.notes ? t.notes.replace(/\s+$/, '') + '\n' : '') + 'Voice memo: ' + text });
    O.openTaskById(id);
  };
  O.voiceMemo = voiceMemoDone;

  // ================= WhatsApp requests from notifications (Android) =================
  O.notifSupported = function () { return has('notifAccess'); };
  O.waChats = function () { try { return JSON.parse(A().notifChats() || '[]'); } catch (e) { return []; } };
  function waSettings() { return O.S().wa || (O.S().wa = { on: false, chats: {}, onlyMine: true, review: true, tickDone: true }); }
  function pushWaPrefs() { try { A().notifSetPrefs(JSON.stringify({ on: !!waSettings().on, chats: waSettings().chats })); } catch (e) { } }
  O.pullNotifs = function () {
    if (!O.notifSupported() || !waSettings().on) return;
    var list = []; try { list = JSON.parse(A().notifPull() || '[]'); } catch (e) { list = []; }
    if (!list.length) return;
    handleMessages(list);
  };
  App.onNotifs = function () { O.pullNotifs(); };
  var waBusy = false, waQueue = [];
  function handleMessages(list) {
    var ws = waSettings();
    list = list.filter(function (m) { return m && m.text && ws.chats[m.chat] !== false && (ws.chats[m.chat] || false); });
    if (!list.length) return;
    // "done" replies tick off tasks sent to that person
    if (ws.tickDone) list = list.filter(function (m) {
      if (!/^\s*(done|done\.|done!|completed|finished|sakiyo|sakkyo|bhayo|✅|👍 done)\b/i.test(m.text)) return true;
      var who = (m.sender || m.chat || '').toLowerCase();
      var tk = O.open().filter(function (t) { return t.doneOnReply && t.person && who.indexOf(t.person.toLowerCase().split(' ')[0]) >= 0; }).sort(function (a, b) { return (b.sentAt || 0) - (a.sentAt || 0); })[0];
      if (!tk) return true;
      var snap = O.snapshot([tk.id], 'done'); O.complete(tk.id); O.render();
      O.toast(tk.person + ' said done · ticked “' + trim(tk.title, 36) + '”', { tick: true, undo: snap, ms: 7000 });
      return false;
    });
    if (!list.length) return;
    waQueue = waQueue.concat(list);
    if (!waBusy) setTimeout(runWa, 1500);
  }
  function runWa() {
    if (!waQueue.length || waBusy) return;
    if (!O.hasAI() || !O.online()) { setTimeout(runWa, 60000); return; }
    waBusy = true;
    var batch = waQueue.splice(0, 25), ws = waSettings(), me = (O.S().name || 'Upadesh').split(' ')[0];
    var lines = batch.map(function (m, i) { return i + '. [' + m.chat + (m.sender && m.sender !== m.chat ? ' · ' + m.sender : '') + '] ' + m.text.slice(0, 500); }).join('\n');
    var prompt = P.geminiPrompt('(WhatsApp messages below.)', 'share', new Date(), O.aiSettings(), O.open().sort(O.byDue).slice(0, 40)) +
      '\n\nThe input is a batch of WhatsApp messages the user (' + me + ') received, as "index. [chat · sender] text". ' + (ws.onlyMine ? 'Make a task ONLY for messages that ask ' + me + ' (or "you", or the whole team including him) to do something. Skip greetings, chit-chat, FYI updates, and requests clearly meant for someone else. ' : 'Make a task for every message that asks for an action. ') +
      'For each task add "msg": the index of the message it came from, put the chat and sender in notes, add the restaurant or client as a tag, and set person to the sender when they are waiting for it. If nothing needs doing, return no tasks.\n\nMESSAGES:\n' + lines;
    O.ask(prompt, { timeout: 30000 }).then(function (r) {
      waBusy = false;
      if (!r.ok) { waQueue = batch.concat(waQueue); setTimeout(runWa, 120000); return; }
      var res; try { res = P.parseGemini(r.body, new Date(), O.aiSettings()); } catch (e) { res = { tasks: [] }; }
      var raw = []; try { raw = JSON.parse(P.aiText(r.body)).tasks || []; } catch (e) { }
      (res.tasks || []).forEach(function (t, i) {
        var mi = raw[i] && raw[i].msg != null ? +raw[i].msg : -1, m = batch[mi] || batch[0];
        var item = { id: 'rvw' + Date.now().toString(36) + i, kind: 'wa', title: m.chat + (m.sender && m.sender !== m.chat ? ' · ' + m.sender : ''), meta: '“' + trim(m.text, 90) + '”', at: Date.now(), tasks: [t], via: r.via, quote: m.text, chat: m.chat, sender: m.sender };
        if (ws.review === false) { O.addTasks([Object.assign({}, t, { notes: (t.notes || '') + (t.notes ? '\n' : '') + 'WhatsApp · ' + item.title + ': ' + m.text })], 'share'); }
        else O.data.review.push(item);
      });
      O.save();
      if ((res.tasks || []).length) { O.render(); O.toast((res.tasks.length === 1 ? '1 request' : res.tasks.length + ' requests') + ' from WhatsApp' + (ws.review === false ? ' added' : ' to review'), { ms: 5000, action: ws.review === false ? null : 'Review', onAction: function () { O.go('waReview'); } }); }
      if (waQueue.length) setTimeout(runWa, 3000);
    });
  }
  O.views = O.views || {};
  O.views.waReview = function () {
    var items = (O.data.review || []).filter(function (r) { return !r.done && r.kind === 'wa'; });
    var h = '<div class="headrow"><div class="grow"><h1 class="title">From WhatsApp</h1><p class="sub">Requests read from WhatsApp notifications on this tablet. Tick what you want, then add.</p></div></div>';
    if (!items.length) return h + '<div class="empty rise"><b>Nothing to review</b><p>When someone asks you for something on a watched chat, it shows here.</p></div>';
    h += '<div class="stack" style="margin-top:14px">' + items.map(function (it) {
      var t = it.tasks[0] || {};
      return '<div class="wacard rise"><div class="wahead">' + I.wa + '<b>' + esc(it.title) + '</b><span>' + esc(O.fmtTime(it.at)) + '</span></div><div class="waquote">“' + esc(trim(it.quote || '', 300)) + '”</div>' +
        '<div class="wat"><div class="grow"><b>' + esc(t.title || '') + '</b><small>' + esc([t.due ? O.fmtWhen({ due: t.due, hasTime: t.hasTime }) : 'No date', t.company, (t.tags || []).map(function (x) { return '#' + x; }).join(' ')].filter(Boolean).join(' · ')) + '</small></div>' +
        '<button class="btn small line" data-act="waSkip" data-id="' + esc(it.id) + '">Skip</button><button class="btn small accent" data-act="waAdd" data-id="' + esc(it.id) + '">Add</button></div></div>';
    }).join('') + '</div>';
    if (items.length > 1) h += '<div class="row2" style="margin-top:14px"><button class="btn line" data-act="waSkipAll" style="flex:1">Skip all</button><button class="btn accent" data-act="waAddAll" style="flex:2">' + I.check + ' Add ' + items.length + ' tasks</button></div>';
    return h;
  };
  function waAdd(it) {
    var t = Object.assign({}, it.tasks[0] || {});
    t.notes = (t.notes || '') + (t.notes ? '\n' : '') + 'WhatsApp · ' + it.title + ': ' + (it.quote || '');
    O.addTasks([t], 'share'); it.done = true; it.updated = Date.now();
  }
  O.renderWaSettings = function () {
    if (!O.notifSupported()) return '';
    var ws = waSettings(), access = false; try { access = !!A().notifAccess(); } catch (e) { }
    var chats = O.waChats();
    Object.keys(ws.chats).forEach(function (c) { if (chats.indexOf(c) < 0) chats.push(c); });
    var h = '<div class="sec"><h3>WhatsApp requests</h3>' +
      '<div class="srow"><span class="gic">' + I.wa + '</span><div class="sl"><b>Read WhatsApp notifications</b><small>' + (access ? 'Allowed. Orbit never logs in to WhatsApp and never sends messages.' : 'Orbit needs notification access on this tablet') + '</small></div>' +
      (access ? '<button class="switch' + (ws.on ? ' on' : '') + '" role="switch" aria-checked="' + !!ws.on + '" data-act="waToggle"></button>' : '<button class="btn small accent" data-act="waAccess">Allow</button>') + '</div>';
    if (access && ws.on) {
      h += '<div class="label" style="margin:10px 2px 4px">Chats to watch</div>' + (chats.length ? chats.map(function (c) { return '<div class="srow"><span class="cav">' + esc(c.charAt(0).toUpperCase()) + '</span><div class="sl"><b>' + esc(c) + '</b></div><button class="switch' + (ws.chats[c] ? ' on' : '') + '" role="switch" aria-checked="' + !!ws.chats[c] + '" data-act="waChat" data-name="' + esc(c) + '"></button></div>'; }).join('') : '<div class="srow"><div class="sl"><small>Chats appear here after their next message arrives.</small></div></div>') +
        [['onlyMine', 'Only requests for me', 'Skip chit-chat and messages for others'], ['review', 'Review before adding', 'Tasks wait in Home › Needs your attention'], ['tickDone', 'Tick off when they reply “done”', 'For tasks you sent to a teammate']].map(function (o) {
          return '<div class="srow"><div class="sl"><b>' + o[1] + '</b><small>' + o[2] + '</small></div><button class="switch' + (ws[o[0]] !== false ? ' on' : '') + '" role="switch" aria-checked="' + (ws[o[0]] !== false) + '" data-act="waOpt" data-key="' + o[0] + '"></button></div>';
        }).join('') +
        '<div style="font-size:11.5px;color:var(--faint);margin:8px 2px">Muted chats, and chats you have open, are not seen. Message text is sent to your AI service to find tasks.</div>';
    }
    return h + '</div>';
  };
  // review items from WhatsApp also show on Home
  var prevReviewItems = O.reviewItems;
  O.reviewItems = function () { return prevReviewItems ? prevReviewItems() : []; };

  // ================= actions =================
  var prev = O.extraAct;
  O.extraAct = function (act, el, e) {
    var id = el.getAttribute && el.getAttribute('data-id');
    switch (act) {
      case 'tzConvert': converter(); return true;
      case 'calOpen': try { A().openUrl(el.getAttribute('data-url')); } catch (x) { } return true;
      case 'calRefresh': O.fetchCalendar(true); return true;
      case 'calToggle': O.S().calOn = O.S().calOn === false; O.save(); O.render(); if (O.S().calOn) O.fetchCalendar(true); return true;
      case 'tzToggle': O.S().tzStrip = O.S().tzStrip === false; O.save(); O.render(); return true;
      case 'waAccess': try { A().notifOpenSettings(); } catch (x) { } return true;
      case 'waToggle': { var ws = waSettings(); ws.on = !ws.on; O.save(); pushWaPrefs(); O.render(); return true; }
      case 'waChat': { var ws2 = waSettings(), n = el.getAttribute('data-name'); ws2.chats[n] = !ws2.chats[n]; O.save(); pushWaPrefs(); O.render(); return true; }
      case 'waOpt': { var ws3 = waSettings(), k = el.getAttribute('data-key'); ws3[k] = ws3[k] === false; O.save(); O.render(); return true; }
      case 'waAdd': { var it = (O.data.review || []).filter(function (r) { return r.id === id; })[0]; if (it) { waAdd(it); O.save(); O.render(); O.toast('Task added', { tick: true }); } return true; }
      case 'waSkip': { var it2 = (O.data.review || []).filter(function (r) { return r.id === id; })[0]; if (it2) { it2.done = true; it2.updated = Date.now(); O.save(); O.render(); } return true; }
      case 'waAddAll': { var n2 = 0; (O.data.review || []).forEach(function (r) { if (!r.done && r.kind === 'wa') { waAdd(r); n2++; } }); O.save(); O.render(); O.toast(n2 + ' tasks added', { tick: true }); return true; }
      case 'waSkipAll': (O.data.review || []).forEach(function (r) { if (!r.done && r.kind === 'wa') { r.done = true; r.updated = Date.now(); } }); O.save(); O.render(); return true;
      case 'openReview': { var r0 = (O.data.review || []).filter(function (r) { return r.id === id; })[0]; if (r0 && r0.kind === 'wa') { O.go('waReview'); return true; } break; }
    }
    return prev ? prev(act, el, e) : false;
  };
  // app opened or came back: read new WhatsApp messages and refresh the calendar
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { setTimeout(O.pullNotifs, 500); } });
  setTimeout(function () { pushWaPrefs(); O.pullNotifs(); }, 2500);
  setInterval(function () { if (!document.hidden) O.pullNotifs(); }, 30000);

  // ================= "Add to Orbit" from selected text (Android) =================
  // arrives like a share: App.onIntent({ shared: text }) — handled by the quick popup and share flow already.
})();
