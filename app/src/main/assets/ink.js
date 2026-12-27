/* Orbit 2.3 — Handwriting: write with the stylus, Orbit reads it into tasks or a note. The ink is kept in notes. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var W = 1000;                 // stored ink is in page units: width 1000, height proportional
  I.ink = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 4.5l4 4L9 19H5v-4z"/><path d="M3 21c3-1 5 1 8 0s4-2 7-1"/></svg>';
  I.eraser = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 21h13"/><path d="M4.5 15.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L13 19H8.5z"/><path d="M9 11l5 5"/></svg>';
  I.undo = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>';

  // ---------- drawing ink as SVG (note pages, review card) ----------
  function pathOf(st) {
    var p = st.p; if (!p || p.length < 2) return '';
    if (p.length < 4) return 'M' + p[0] + ' ' + p[1] + 'l0.1 0';
    var d = 'M' + p[0] + ' ' + p[1];
    for (var i = 2; i < p.length - 2; i += 2) { var mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2; d += 'Q' + p[i] + ' ' + p[i + 1] + ' ' + mx.toFixed(0) + ' ' + my.toFixed(0); }
    return d + 'L' + p[p.length - 2] + ' ' + p[p.length - 1];
  }
  function bounds(page) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    (page.s || []).forEach(function (st) { for (var i = 0; i < st.p.length; i += 2) { x0 = Math.min(x0, st.p[i]); x1 = Math.max(x1, st.p[i]); y0 = Math.min(y0, st.p[i + 1]); y1 = Math.max(y1, st.p[i + 1]); } });
    if (x1 < x0) return null;
    var m = 24; return { x: Math.max(0, x0 - m), y: Math.max(0, y0 - m), w: Math.min(W, x1 + m) - Math.max(0, x0 - m), h: y1 - y0 + 2 * m };
  }
  O.inkSvg = function (page, cls) {
    var b = bounds(page); if (!b) return '';
    // keep the page's real width so writing stays its natural size; crop only top and bottom
    return '<svg class="' + (cls || 'inksvg') + '" viewBox="0 ' + b.y + ' ' + W + ' ' + b.h + '" preserveAspectRatio="xMinYMin meet" role="img" aria-label="Handwriting">' +
      page.s.map(function (st) { return '<path d="' + pathOf(st) + '" stroke-width="' + (st.w || 3) + '"/>'; }).join('') + '</svg>';
  };
  O.inkHtml = function (n) {
    if (!n.ink || !n.ink.length) return '';
    return '<div class="inkpages"><div class="label">Your handwriting</div>' + n.ink.map(function (pg) { return O.inkSvg(pg); }).join('') + '</div>';
  };

  // ---------- ink → small JPEG for the AI to read ----------
  function toImage(pages) {
    return pages.map(function (page) {
      var b = bounds(page); if (!b) return null;
      var k = Math.min(1.6, 1280 / Math.max(b.w, b.h));
      var c = document.createElement('canvas'); c.width = Math.round(b.w * k); c.height = Math.round(b.h * k);
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#111'; g.lineCap = 'round'; g.lineJoin = 'round';
      page.s.forEach(function (st) {
        g.lineWidth = Math.max(2, (st.w || 3) * k);
        g.beginPath();
        for (var i = 0; i < st.p.length; i += 2) { var x = (st.p[i] - b.x) * k, y = (st.p[i + 1] - b.y) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
        if (st.p.length === 2) g.lineTo((st.p[0] - b.x) * k + 0.5, (st.p[1] - b.y) * k);
        g.stroke();
      });
      return { mime: 'image/jpeg', b64: c.toDataURL('image/jpeg', 0.85).split(',')[1] };
    }).filter(Boolean);
  }
  O.inkToImages = toImage;

  // ---------- reading ----------
  function readTasksPrompt() {
    var open = O.open().sort(O.byDue).slice(0, 50);
    return P.geminiPrompt('(See the attached handwriting.)', 'share', new Date(), O.aiSettings(), open) +
      '\n\nThe input is the user\'s OWN HANDWRITING (English, written with a stylus). Usually each line is one task; a line that continues the one above belongs to it. Read carefully: fix obvious spelling, keep names, client names (#tags) and @people as written, read short forms like "tmrw", "mon", "3p", "w/" naturally. Ignore crossed-out words and doodles. Also give "transcript": what you read, one line per written line.';
  }
  function transcribe(images) {
    var prompt = 'Read this HANDWRITTEN note (English, written with a stylus) and write it out as plain text. Keep the user\'s words and line breaks; turn a dash or dot at the start of a line into "- ". Fix only obvious spelling slips. Skip crossed-out words and doodles. If a word is unreadable write [?]. Respond with JSON only: {"text":"..."}';
    return O.groqModels().then(function () { return O.askVision(prompt, images); }).then(function (r) {
      if (!r.ok) return { ok: false, kind: r.kind };
      try { var t = JSON.parse(P.aiText(r.body)).text; return t && String(t).trim() ? { ok: true, text: String(t).trim(), via: r.via } : { ok: false, kind: 'empty' }; }
      catch (e) { var raw = P.aiText(r.body); return raw && raw.trim() && raw.indexOf('{') < 0 ? { ok: true, text: raw.trim(), via: r.via } : { ok: false, kind: 'bad' }; }
    });
  }
  function canRead() { var s = O.S(); return O.online() && !!(s.apiKey || s.groqKey || s.mistralKey); }

  function inkToTasks(pages) {
    var images = toImage(pages); if (!images.length) return;
    if (!canRead()) {   // keep it safe as a note; it can be read later
      var n0 = O.addNote({ title: 'Handwritten tasks', body: '', raw: '', source: 'ink' });
      O.updateNote(n0.id, { ink: pages, inkPending: 'tasks' });
      O.render();
      O.toast(O.online() ? 'Saved as a note · add a Gemini, Groq or Mistral key to read handwriting' : 'Saved as a note · it will be read when you\'re online', { ms: 5000, action: 'Open', onAction: function () { O.openNote(n0.id); } });
      return;
    }
    var settings = O.aiSettings();
    var preset = O.groqModels().then(function () { return O.askVision(readTasksPrompt(), images); }).then(function (r) {
      if (!r.ok) { O.toast(O.friendlyError(r.kind) + '. Your writing is saved in Notes.', { ms: 5000 }); keepAsNote(pages, 'tasks'); return { ok: true, tasks: [] }; }
      try { var res = P.parseGemini(r.body, new Date(), settings); res.ok = true; res.via = r.via; return res; }
      catch (e) { keepAsNote(pages, 'tasks'); return { ok: true, tasks: [] }; }
    });
    O.reviewTasks('handwriting', {
      title: 'From your handwriting', source: 'ink',
      headHtml: '<div class="inkhead">' + pages.map(function (p) { return O.inkSvg(p, 'inksvg sm'); }).join('') + '</div><div class="label" style="margin:8px 0 2px">Read by AI · fix or untick anything</div>',
      preset: preset
    });
  }
  function keepAsNote(pages, pending) {
    var n = O.addNote({ title: 'Handwritten ' + (pending === 'tasks' ? 'tasks' : 'note'), body: '', raw: '', source: 'ink' });
    O.updateNote(n.id, { ink: pages, inkPending: pending });
    return n;
  }
  function inkToNote(pages, appendTo) {
    var images = toImage(pages); if (!images.length) return;
    if (appendTo && O.note(appendTo)) {
      var cur = O.note(appendTo);
      O.updateNote(appendTo, { ink: (cur.ink || []).concat(pages) });
      if (!canRead()) { O.updateNote(appendTo, { inkPending: 'note' }); O.render(); O.toast('Handwriting added · it will be read when you\'re online'); return; }
      O.toast('Reading your handwriting…');
      transcribe(images).then(function (r) {
        if (r.ok) { O.appendToNote(appendTo, r.text); O.toast('Added to the note', { tick: true }); }
        else { O.updateNote(appendTo, { inkPending: 'note' }); O.toast('Saved your writing, but couldn\'t read it: ' + O.friendlyError(r.kind).toLowerCase()); }
        O.render();
      });
      return;
    }
    if (!canRead()) { var n0 = keepAsNote(pages, 'note'); O.render(); O.toast('Note saved · your writing will be read when you\'re online', { action: 'Open', onAction: function () { O.openNote(n0.id); } }); return; }
    O.toast('Reading your handwriting…');
    transcribe(images).then(function (r) {
      if (!r.ok) { var n1 = keepAsNote(pages, 'note'); O.render(); O.toast('Saved your writing, but couldn\'t read it: ' + O.friendlyError(r.kind).toLowerCase(), { action: 'Open', onAction: function () { O.openNote(n1.id); } }); return; }
      var n = O.createNote(r.text, 'ink');
      if (n) O.updateNote(n.id, { ink: pages });
      O.render();
    });
  }
  // Read handwriting that was saved while offline (or when reading failed)
  O.readPendingInk = function (id) {
    var n = O.note(id); if (!n || !n.ink || !n.inkPending) return;
    if (!canRead()) { O.toast(O.online() ? 'Add a Gemini, Groq or Mistral key first' : 'Connect to the internet first'); return; }
    var mode = n.inkPending;
    if (mode === 'tasks') {
      O.updateNote(id, { inkPending: '' });
      var images = toImage(n.ink), settings = O.aiSettings();
      O.reviewTasks('handwriting', {
        title: 'From your handwriting', source: 'ink', noteId: id,
        headHtml: '<div class="inkhead">' + n.ink.map(function (p) { return O.inkSvg(p, 'inksvg sm'); }).join('') + '</div>',
        preset: O.groqModels().then(function () { return O.askVision(readTasksPrompt(), images); }).then(function (r) {
          if (!r.ok) { O.updateNote(id, { inkPending: 'tasks' }); O.toast(O.friendlyError(r.kind)); return { ok: true, tasks: [] }; }
          try { var res = P.parseGemini(r.body, new Date(), settings); res.ok = true; res.via = r.via; if (res.transcript) O.updateNote(id, { body: res.transcript, raw: res.transcript }); return res; } catch (e) { return { ok: true, tasks: [] }; }
        }),
        onAdded: function (ids) { var c = O.note(id); if (c) O.updateNote(id, { tasks: (c.tasks || []).concat(ids) }); }
      });
      return;
    }
    O.ui.tidying = id; O.render();
    transcribe(toImage(n.ink)).then(function (r) {
      O.ui.tidying = null;
      if (r.ok) {
        var body = n.body && n.body.trim() ? n.body.replace(/\s+$/, '') + '\n' + r.text : r.text;
        O.updateNote(id, { body: body, raw: (n.raw ? n.raw + '\n' : '') + r.text, title: /^Handwritten/.test(n.title) ? O.firstWords(r.text) : n.title, inkPending: '' });
        if (O.tidyNote && O.S().notesTidy !== 'off' && !n.edited) O.tidyNote(id, false).then(function () { O.render(); });
      } else O.toast('Couldn\'t read it: ' + O.friendlyError(r.kind).toLowerCase());
      O.render();
    });
  };
  window.addEventListener('online', function () {
    setTimeout(function () { (O.notes() || []).forEach(function (n) { if (n.inkPending === 'note' && canRead()) O.readPendingInk(n.id); }); }, 3000);
  });

  // ---------- the writing pad ----------
  O.inkPad = function (opts) {
    opts = opts || {};
    if ($('.inkpad')) return;
    var s = O.S();
    var st = { mode: opts.appendTo ? 'note' : (opts.mode || 'tasks'), tool: 'pen', pages: [{ s: [] }], page: 0, cur: null, finger: !!s.inkFinger || !s.penSeen, dirty: false };
    var el = document.createElement('div');
    el.className = 'inkpad';
    var target = opts.appendTo && O.note(opts.appendTo);
    el.innerHTML = '<div class="inkbar"><button class="btn ghost" data-k="cancel">Cancel</button>' +
      (target ? '<span class="inkto">Adding to <b>' + esc(O.firstWords(target.title)) + '</b></span>' : '<span class="seg inkmode"><button data-k="m-tasks">Tasks</button><button data-k="m-note">Note</button></span>') +
      '<span class="grow"></span>' +
      '<span class="inktools"><button class="iconbtn" data-k="t-pen" aria-label="Pen">' + I.ink + '</button><button class="iconbtn" data-k="t-eraser" aria-label="Eraser">' + I.eraser + '</button><button class="iconbtn" data-k="undo" aria-label="Undo">' + I.undo + '</button><button class="iconbtn" data-k="finger" aria-label="Draw with finger" title="Draw with finger">✋</button><button class="iconbtn" data-k="clear" aria-label="Clear page">' + I.trash + '</button></span>' +
      '<button class="btn accent" data-k="done">Done</button></div>' +
      '<div class="inkhint" id="inkhint"></div>' +
      '<div class="inkstage"><canvas id="inkc"></canvas></div>' +
      '<div class="inkfoot"><button class="btn small line" data-k="prev" aria-label="Previous page">‹</button><span id="inkpg"></span><button class="btn small line" data-k="next">Next page ›</button></div>';
    document.body.appendChild(el);
    document.documentElement.classList.add('inking');
    var cv = $('#inkc', el), g = cv.getContext('2d'), stage = $('.inkstage', el), scale = 1, dpr = window.devicePixelRatio || 1;
    function size() {
      var w = stage.clientWidth, h = stage.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      scale = w / W; redraw();
    }
    function chrome() {
      $$('[data-k^="m-"]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === 'm-' + st.mode); });
      $$('[data-k^="t-"]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === 't-' + st.tool); });
      var fb = $('[data-k=finger]', el); fb.classList.toggle('on', st.finger);
      $('#inkpg', el).textContent = 'Page ' + (st.page + 1) + ' of ' + st.pages.length;
      $('[data-k=prev]', el).disabled = st.page === 0;
      $('#inkhint', el).textContent = st.pages[st.page].s.length ? '' : st.mode === 'tasks' ? 'Write one task per line, like “Call Bishwa tmrw 3pm #orderq”' : target ? 'Write what to add to this note' : 'Write your note. Orbit reads it and keeps your handwriting.';
    }
    function $$(q) { return Array.prototype.slice.call(el.querySelectorAll(q)); }
    function redraw() {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      // ruled lines every 64 units
      g.strokeStyle = getComputedStyle(el).getPropertyValue('--rule') || '#EEE7D8'; g.lineWidth = 1 / scale;
      for (var y = 96; y < cv.height / dpr / scale; y += 64) { g.beginPath(); g.moveTo(24, y); g.lineTo(W - 24, y); g.stroke(); }
      g.strokeStyle = getComputedStyle(el).getPropertyValue('--nink') || '#2C2A3A'; g.lineCap = 'round'; g.lineJoin = 'round';
      st.pages[st.page].s.forEach(drawStroke);
    }
    function drawStroke(o) {
      var p = o.p; g.lineWidth = o.w || 3; g.beginPath(); g.moveTo(p[0], p[1]);
      if (p.length === 2) g.lineTo(p[0] + 0.1, p[1]);
      for (var i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
      if (p.length > 2) g.lineTo(p[p.length - 2], p[p.length - 1]);
      g.stroke();
    }
    function pt(e) { var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / scale), Math.round((e.clientY - r.top) / scale)]; }
    function eraseAt(x, y) {
      var list = st.pages[st.page].s, rr = 18, n0 = list.length;
      st.pages[st.page].s = list.filter(function (o) { for (var i = 0; i < o.p.length; i += 2) { var dx = o.p[i] - x, dy = o.p[i + 1] - y; if (dx * dx + dy * dy < rr * rr) return false; } return true; });
      if (st.pages[st.page].s.length !== n0) { redraw(); chrome(); }
    }
    var active = null;
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'pen' && !s.penSeen) { s.penSeen = true; O.save(); if (!s.inkFinger) { st.finger = false; chrome(); } }
      if (e.pointerType === 'touch' && !st.finger) return;   // palm and fingers don't draw (they scroll)
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      active = e.pointerId;
      var p = pt(e), erasing = st.tool === 'eraser' || (e.buttons & 32) || e.button === 5;
      if (erasing) { st.cur = { erase: true }; eraseAt(p[0], p[1]); return; }
      var w = e.pointerType === 'pen' && e.pressure > 0 ? 2 + e.pressure * 3.2 : 3.2;
      st.cur = { w: Math.round(w * 10) / 10, p: [p[0], p[1]] };
      st.pages[st.page].s.push(st.cur); st.dirty = true;
      redraw(); chrome();
    });
    cv.addEventListener('pointermove', function (e) {
      if (active !== e.pointerId || !st.cur) return;
      e.preventDefault();
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      if (!evs || !evs.length) evs = [e];
      evs.forEach(function (ev) {
        var p = pt(ev);
        if (st.cur.erase) { eraseAt(p[0], p[1]); return; }
        var q = st.cur.p, lx = q[q.length - 2], ly = q[q.length - 1];
        if ((p[0] - lx) * (p[0] - lx) + (p[1] - ly) * (p[1] - ly) < 4) return;   // drop tiny moves: keeps stored ink small
        q.push(p[0], p[1]);
      });
      if (!st.cur.erase) { g.lineWidth = st.cur.w; var q2 = st.cur.p, n = q2.length; if (n >= 4) { g.beginPath(); g.moveTo(q2[n - 4], q2[n - 3]); g.lineTo(q2[n - 2], q2[n - 1]); g.stroke(); } }
    });
    function up(e) { if (active !== e.pointerId) return; active = null; st.cur = null; redraw(); }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    // stylus touching the page never scrolls or zooms
    cv.addEventListener('touchstart', function (e) { if (!st.finger) return; e.preventDefault(); }, { passive: false });
    function close() { window.removeEventListener('resize', size); document.documentElement.classList.remove('inking'); el.remove(); O.inkOpen = null; }
    O.inkOpen = { close: function () { if (!st.dirty || confirmLeave()) close(); } };
    function confirmLeave() { if (el._sure) return true; el._sure = true; O.toast('Tap Cancel again to throw away your writing'); setTimeout(function () { el._sure = false; }, 3000); return false; }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'); if (!b) return;
      var k = b.getAttribute('data-k');
      if (k === 'cancel') { if (!st.dirty || confirmLeave()) close(); return; }
      if (k === 'm-tasks' || k === 'm-note') { st.mode = k.slice(2); chrome(); return; }
      if (k === 't-pen' || k === 't-eraser') { st.tool = k.slice(2); chrome(); return; }
      if (k === 'finger') { st.finger = !st.finger; s.inkFinger = st.finger; O.save(); chrome(); O.toast(st.finger ? 'Fingers draw too' : 'Only the stylus draws'); return; }
      if (k === 'undo') { st.pages[st.page].s.pop(); redraw(); chrome(); return; }
      if (k === 'clear') { if (!st.pages[st.page].s.length) return; if (!b._sure) { b._sure = true; O.toast('Tap again to clear this page'); setTimeout(function () { b._sure = false; }, 2500); return; } st.pages[st.page].s = []; redraw(); chrome(); return; }
      if (k === 'next') { if (st.page === st.pages.length - 1) { if (!st.pages[st.page].s.length) return; st.pages.push({ s: [] }); } st.page++; redraw(); chrome(); return; }
      if (k === 'prev') { if (st.page) { st.page--; redraw(); chrome(); } return; }
      if (k === 'done') {
        var pages = st.pages.filter(function (p) { return p.s.length; });
        if (!pages.length) { O.toast('Write something first'); return; }
        close();
        O.haptic('success');
        if (st.mode === 'tasks') inkToTasks(pages); else inkToNote(pages, opts.appendTo);
        if (opts.onDone) opts.onDone();
      }
    });
    window.addEventListener('resize', size);
    setTimeout(function () { size(); chrome(); }, 0);
  };

  // ---------- entry points ----------
  // pen button in the capture bar; a stylus touching the bar opens the pad straight away
  function addBarButton() {
    var paste = $('#pastebtn');
    if (!paste || $('#inkbtn')) return;
    paste.insertAdjacentHTML('beforebegin', '<button type="button" class="pastebtn" id="inkbtn" aria-label="Write with your stylus" title="Write with your stylus">' + I.ink + '</button>');
  }
  var mo = new MutationObserver(addBarButton);
  document.addEventListener('DOMContentLoaded', function () { addBarButton(); var cap = $('#capture'); if (cap) mo.observe(cap, { childList: true, subtree: true }); });
  setTimeout(function () { addBarButton(); var cap = $('#capture'); if (cap) mo.observe(cap, { childList: true, subtree: true }); }, 300);
  document.addEventListener('click', function (e) {
    if (e.target.closest('#inkbtn')) { e.preventDefault(); O.inkPad({ mode: O.ui.capMode === 'note' ? 'note' : 'tasks' }); }
  }, true);
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'pen' || O.S().inkOnBar === false) return;
    if (e.target.closest('#cap') || e.target.closest('#qtext')) { e.preventDefault(); O.inkPad({ mode: O.ui.capMode === 'note' ? 'note' : 'tasks' }); }
  }, true);
  // back button / Escape closes the pad
  var back = window.App && App.back;
  if (window.App) App.back = function () { if (O.inkOpen) { O.inkOpen.close(); return true; } return back ? back.apply(App, arguments) : false; };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && O.inkOpen) { e.preventDefault(); O.inkOpen.close(); } }, true);

  var prev = O.extraAct;
  O.extraAct = function (act, el, e) {
    if (act === 'inkNote') { O.inkPad({ mode: 'note' }); return true; }
    if (act === 'inkTasks') { O.inkPad({ mode: 'tasks' }); return true; }
    return prev ? prev(act, el, e) : false;
  };
})();
