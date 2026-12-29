/* Orbit 2.3 — Handwriting: write with the stylus, Orbit reads it into tasks or a note. The ink is kept in notes. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var W = 1000;                 // stored ink is in page units: width 1000, height proportional
  I.ink = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 4.5l4 4L9 19H5v-4z"/><path d="M3 21c3-1 5 1 8 0s4-2 7-1"/></svg>';
  I.eraser = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 21h13"/><path d="M4.5 15.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L13 19H8.5z"/><path d="M9 11l5 5"/></svg>';
  I.undo = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>';

  // ---------- strokes ----------
  // A stroke: { t: 'pen' | 'marker' | 'hl', c: colour ('k' = ink colour of the theme), w: base width, p: [x,y, x,y, …], q: pressure per point as digits 0-9 }
  var INK = { k: null };
  function colorOf(st, dark) { var c = st.c || 'k'; return c === 'k' ? (dark ? '#ECEAF6' : '#2C2A3A') : c; }
  function pressAt(st, i) { return st.q ? (+st.q.charAt(i) || 0) / 9 : 0.55; }
  function widthAt(st, i) { var w = st.w || 3; if ((st.t || 'pen') !== 'pen') return w; return w * (0.45 + pressAt(st, i) * 1.1); }
  // Draw one stroke on a 2D context. Pen strokes change width smoothly with pressure; others are even.
  function drawStroke(g, st, opt) {
    opt = opt || {};
    var p = st.p, n = p.length / 2; if (!n) return;
    var t = st.t || 'pen';
    g.save();
    g.lineCap = t === 'hl' ? 'butt' : 'round'; g.lineJoin = 'round';
    g.strokeStyle = opt.mono ? '#111' : colorOf(st, opt.dark);
    if (t === 'hl') { g.globalAlpha = opt.mono ? 0 : 0.38; if (!opt.mono) g.globalCompositeOperation = opt.dark ? 'screen' : 'multiply'; }
    if (n === 1) { g.beginPath(); g.arc(p[0], p[1], widthAt(st, 0) / 2, 0, Math.PI * 2); g.fillStyle = g.strokeStyle; g.fill(); g.restore(); return; }
    if (t !== 'pen') {   // one smooth path
      g.lineWidth = st.w || 3;
      g.beginPath(); g.moveTo(p[0], p[1]);
      for (var i = 1; i < n - 1; i++) g.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * i + 2]) / 2, (p[2 * i + 1] + p[2 * i + 3]) / 2);
      g.lineTo(p[2 * n - 2], p[2 * n - 1]); g.stroke(); g.restore(); return;
    }
    // pen: short curved pieces between midpoints, each with its own width (round caps hide the joins)
    var px = p[0], py = p[1];
    for (var j = 1; j < n; j++) {
      var mx = j < n - 1 ? (p[2 * j] + p[2 * j + 2]) / 2 : p[2 * j], my = j < n - 1 ? (p[2 * j + 1] + p[2 * j + 3]) / 2 : p[2 * j + 1];
      g.lineWidth = (widthAt(st, j - 1) + widthAt(st, j)) / 2;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(p[2 * j], p[2 * j + 1], mx, my); g.stroke();
      px = mx; py = my;
    }
    g.restore();
  }
  O.inkDrawStroke = drawStroke;

  // ---------- drawing ink as SVG (note pages, review card) ----------
  function pathOf(st) {
    var p = st.p; if (!p || p.length < 2) return '';
    if (p.length < 4) return 'M' + p[0] + ' ' + p[1] + 'l0.1 0';
    var d = 'M' + p[0] + ' ' + p[1];
    for (var i = 2; i < p.length - 2; i += 2) { var mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2; d += 'Q' + p[i] + ' ' + p[i + 1] + ' ' + mx.toFixed(0) + ' ' + my.toFixed(0); }
    return d + 'L' + p[p.length - 2] + ' ' + p[p.length - 1];
  }
  function avgWidth(st) { if ((st.t || 'pen') !== 'pen' || !st.q) return st.w || 3; var s = 0, n = st.p.length / 2; for (var i = 0; i < n; i++) s += widthAt(st, i); return +(s / n).toFixed(1); }
  function bounds(page) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    (page.s || []).forEach(function (st) { for (var i = 0; i < st.p.length; i += 2) { x0 = Math.min(x0, st.p[i]); x1 = Math.max(x1, st.p[i]); y0 = Math.min(y0, st.p[i + 1]); y1 = Math.max(y1, st.p[i + 1]); } });
    if (x1 < x0) return null;
    var m = 24; return { x: Math.max(0, x0 - m), y: Math.max(0, y0 - m), w: Math.min(W, x1 + m) - Math.max(0, x0 - m), h: y1 - y0 + 2 * m };
  }
  O.inkSvg = function (page, cls) {
    var b = bounds(page); if (!b) return '';
    var list = page.s.filter(function (s) { return s.t === 'hl'; }).concat(page.s.filter(function (s) { return s.t !== 'hl'; }));
    // keep the page's real width so writing stays its natural size; crop only top and bottom
    return '<svg class="' + (cls || 'inksvg') + '" viewBox="0 ' + b.y + ' ' + W + ' ' + b.h + '" preserveAspectRatio="xMinYMin meet" role="img" aria-label="Handwriting">' +
      list.map(function (st) {
        var c = (st.c || 'k') === 'k' ? 'var(--nink)' : esc(st.c);
        return '<path d="' + pathOf(st) + '" stroke="' + c + '" stroke-width="' + avgWidth(st) + '"' + (st.t === 'hl' ? ' stroke-linecap="butt" opacity="0.38" style="mix-blend-mode:multiply"' : '') + '/>';
      }).join('') + '</svg>';
  };
  O.inkHtml = function (n) {
    if (!n.ink || !n.ink.length) return '';
    return '<div class="inkpages"><div class="label">Your handwriting</div>' + n.ink.map(function (pg) { return O.inkSvg(pg); }).join('') + '</div>';
  };

  // ---------- ink → small JPEG for the AI to read (all ink black, highlights left out) ----------
  function toImage(pages) {
    return pages.map(function (page) {
      var ink = { s: page.s.filter(function (s) { return s.t !== 'hl'; }) };
      var b = bounds(ink); if (!b) return null;
      var k = Math.min(1.6, 1280 / Math.max(b.w, b.h));
      var c = document.createElement('canvas'); c.width = Math.round(b.w * k); c.height = Math.round(b.h * k);
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.setTransform(k, 0, 0, k, -b.x * k, -b.y * k);
      ink.s.forEach(function (st) { drawStroke(g, Object.assign({}, st, { w: Math.max(2.4, st.w || 3) }), { mono: true }); });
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
      try { var res = P.parseGemini(r.body, new Date(), settings, {}); res.ok = true; res.via = r.via; return res; }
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
  var PEN_COLORS = ['k', '#1E5BD8', '#D93A3A', '#0B8574', '#E07B1F', '#7A4CD9', '#8A6A3A'];
  var HL_COLORS = ['#FFE14D', '#7DEBB0', '#FF94C2', '#8FD3FF', '#FFB86B'];
  var SIZES = { pen: [2.2, 3.2, 5], marker: [4, 7, 11], hl: [16, 24, 34], eraser: [14, 28, 48] };
  O.inkPad = function (opts) {
    opts = opts || {};
    if ($('.inkpad')) return;
    var s = O.S();
    var pref = s.inkPrefs || (s.inkPrefs = { tool: 'pen', pen: { c: 'k', z: 1 }, marker: { c: '#1E5BD8', z: 1 }, hl: { c: '#FFE14D', z: 1 }, eraser: { z: 1 }, bg: 'lined' });
    var st = { mode: opts.appendTo ? 'note' : (opts.mode || 'tasks'), pages: [{ s: [] }], page: 0, hist: [], redo: [], erase: null, finger: !!s.inkFinger || !s.penSeen, dirty: false };
    var dark = document.documentElement.classList.contains('dark');
    var el = document.createElement('div');
    el.className = 'inkpad';
    var target = opts.appendTo && O.note(opts.appendTo);
    var toolBtn = function (k, label, icon) { return '<button class="inktool" data-k="t-' + k + '" aria-label="' + label + '" title="' + label + '">' + icon + '</button>'; };
    el.innerHTML = '<div class="inkbar"><button class="btn ghost" data-k="cancel">Cancel</button>' +
      (target ? '<span class="inkto">Adding to <b>' + esc(O.firstWords(target.title)) + '</b></span>' : '<span class="seg inkmode"><button data-k="m-tasks">Tasks</button><button data-k="m-note">Note</button></span>') +
      '<span class="grow"></span>' +
      '<span class="inktools">' + toolBtn('pen', 'Pen', TOOL_ICONS.pen) + toolBtn('marker', 'Marker', TOOL_ICONS.marker) + toolBtn('hl', 'Highlighter', TOOL_ICONS.hl) + toolBtn('eraser', 'Eraser', TOOL_ICONS.eraser) + '</span>' +
      '<button class="iconbtn inkhand" data-k="finger" aria-label="Draw with finger" title="Draw with finger or a plain stylus"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/></svg></button>' +
      '<span class="inkdiv"></span><button class="iconbtn" data-k="undo" aria-label="Undo">' + I.undo + '</button><button class="iconbtn" data-k="redo" aria-label="Redo">' + I.undo.replace('<svg ', '<svg style="transform:scaleX(-1)" ') + '</button>' +
      '<button class="btn accent" data-k="done">Done</button></div>' +
      '<div class="inkprops" id="inkprops"></div>' +
      '<div class="inkstage bg-' + pref.bg + '"><canvas id="inkbase"></canvas><canvas id="inklive"></canvas><div class="inkhint" id="inkhint"></div><div class="inkcursor" id="inkcur"></div></div>' +
      '<div class="inkfoot"><button class="btn small line" data-k="prev" aria-label="Previous page">‹</button><span id="inkpg"></span><button class="btn small line" data-k="next">Next page ›</button></div>';
    document.body.appendChild(el);
    document.documentElement.classList.add('inking');
    var base = $('#inkbase', el), live = $('#inklive', el), stage = $('.inkstage', el), cur = $('#inkcur', el);
    var gb = base.getContext('2d');
    var gl = live.getContext('2d', { desynchronized: true }) || live.getContext('2d');   // low-latency layer for the stroke being written
    var scale = 1, dpr = window.devicePixelRatio || 1, H = 0;
    function $$(q) { return Array.prototype.slice.call(el.querySelectorAll(q)); }
    function size() {
      var w = stage.clientWidth, h = stage.clientHeight;
      [base, live].forEach(function (c) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; });
      scale = w / W; H = h / scale; redrawBase(); clearLive(); natSync();
    }
    function tf(g) { g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0); }
    function clearLive() { gl.setTransform(1, 0, 0, 1, 0, 0); gl.clearRect(0, 0, live.width, live.height); }
    function redrawBase() {
      gb.setTransform(1, 0, 0, 1, 0, 0); gb.clearRect(0, 0, base.width, base.height); tf(gb);
      var list = st.pages[st.page].s;
      list.forEach(function (o) { if (o.t === 'hl') drawStroke(gb, o, { dark: dark }); });
      list.forEach(function (o) { if (o.t !== 'hl') drawStroke(gb, o, { dark: dark }); });
    }
    function props() {
      setTimeout(natSync, 0);
      var t = pref.tool, h = '';
      if (t === 'eraser') h = '<span class="plabel">Eraser size</span>' + sizeBtns('eraser') + '<span class="grow"></span><button class="btn small line" data-k="clear">Clear page</button>';
      else {
        var cols = t === 'hl' ? HL_COLORS : PEN_COLORS;
        h = '<span class="swatches">' + cols.map(function (c) { var on = pref[t].c === c; return '<button class="sw' + (on ? ' on' : '') + '" data-c="' + c + '" style="--sw:' + (c === 'k' ? (dark ? '#ECEAF6' : '#2C2A3A') : c) + '" aria-label="Colour"></button>'; }).join('') + '</span><span class="inkdiv"></span>' + sizeBtns(t);
        h += '<span class="grow"></span><button class="btn small ghost" data-k="bg">' + ({ lined: 'Lined', grid: 'Grid', plain: 'Plain' }[pref.bg]) + ' paper</button>';
      }
      $('#inkprops', el).innerHTML = h;
    }
    function sizeBtns(t) { return '<span class="sizes">' + [0, 1, 2].map(function (z) { var d = Math.min(22, 5 + z * 6); return '<button class="sz' + (pref[t].z === z ? ' on' : '') + '" data-z="' + z + '" aria-label="Size ' + (z + 1) + '"><i style="width:' + d + 'px;height:' + d + 'px"></i></button>'; }).join('') + '</span>'; }
    function chrome() {
      $$('[data-k^="m-"]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === 'm-' + st.mode); });
      $$('[data-k^="t-"]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === 't-' + pref.tool); });
      $('#inkpg', el).textContent = 'Page ' + (st.page + 1) + ' of ' + st.pages.length;
      $('[data-k=prev]', el).disabled = st.page === 0;
      $('[data-k=undo]', el).disabled = !st.hist.length;
      $('[data-k=redo]', el).disabled = !st.redo.length;
      $('[data-k=finger]', el).classList.toggle('on', !!st.finger);
      $('#inkhint', el).textContent = st.pages[st.page].s.length ? '' : st.mode === 'tasks' ? 'Write one task per line, like “Call Bishwa tmrw 3pm #orderq”' : target ? 'Write what to add to this note' : 'Write your note. Orbit reads it and keeps your handwriting.';
      $('#inkhint', el).style.display = st.pages[st.page].s.length ? 'none' : '';
    }
    function pt(e) { var r = base.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; }

    // ---- writing ----
    var active = null, stroke = null, sx = 0, sy = 0, raf = 0, predicted = [], holdT = 0, lastMoveAt = 0, erasing = false;
    function frame() {
      raf = 0; clearLive(); tf(gl);
      if (!stroke) return;
      if (predicted.length && stroke.t !== 'hl') {   // draw a little ahead of the pen so it feels instant
        var pp = Object.assign({}, stroke, { p: stroke.p.concat(predicted), q: stroke.q ? stroke.q + new Array(predicted.length / 2 + 1).join(stroke.q.slice(-1)) : stroke.q });
        drawStroke(gl, pp, { dark: dark });
      } else drawStroke(gl, stroke, { dark: dark });
    }
    function ask() { if (!raf) raf = requestAnimationFrame(frame); }
    function eraseAt(x, y) {
      var list = st.pages[st.page].s, rr = SIZES.eraser[pref.eraser.z] / 2 + 2, keep = [];
      for (var k = 0; k < list.length; k++) {
        var o = list[k], hit = false, pad = rr + (o.w || 3) / 2;
        for (var i = 0; i < o.p.length && !hit; i += 2) { var dx = o.p[i] - x, dy = o.p[i + 1] - y; if (dx * dx + dy * dy < pad * pad) hit = true; }
        if (hit) { if (st.erase) st.erase.push({ o: o, at: k }); } else keep.push(o);
      }
      if (keep.length !== list.length) { st.pages[st.page].s = keep; redrawBase(); chrome(); st.dirty = true; }
    }
    function showCursor(e, on) {
      if (!on || !erasing) { cur.style.display = 'none'; return; }
      var r = stage.getBoundingClientRect(), d = SIZES.eraser[pref.eraser.z] * scale;
      cur.style.display = 'block'; cur.style.width = cur.style.height = d + 'px';
      cur.style.transform = 'translate(' + (e.clientX - r.left - d / 2) + 'px,' + (e.clientY - r.top - d / 2) + 'px)';
    }
    // hold the pen still at the end of a line → it snaps straight (like Mi Notes)
    function maybeStraighten() {
      if (!stroke || stroke.p.length < 8) return;
      var p = stroke.p, x0 = p[0], y0 = p[1], x1 = p[p.length - 2], y1 = p[p.length - 1], L = Math.hypot(x1 - x0, y1 - y0);
      if (L < 50) return;
      var maxd = 0;
      for (var i = 2; i < p.length - 2; i += 2) maxd = Math.max(maxd, Math.abs((y1 - y0) * p[i] - (x1 - x0) * p[i + 1] + x1 * y0 - y1 * x0) / L);
      if (maxd > Math.max(10, L * 0.09)) return;
      var q = stroke.q ? stroke.q.charAt(Math.floor(stroke.q.length / 2)) : null;
      stroke.p = [x0, y0, x1, y1]; if (q) stroke.q = q + q; stroke.straight = true;
      O.haptic('tick'); ask();
    }
    live.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'pen' && !s.penSeen) { s.penSeen = true; O.save(); if (!s.inkFinger) st.finger = false; }
      if (e.pointerType === 'touch' && !st.finger) {   // palm and fingers don't draw
        if (++touchTries === 3 && !st.pages[st.page].s.length) O.toast('Writing with a finger or a plain stylus?', { action: 'Allow touch', onAction: function () { setFinger(true); } });
        return;
      }
      if (active != null && Date.now() - lastEvtAt < 1500) return;   // a stroke is in progress
      active = null; stroke = null;   // a lost pen-up never blocks writing
      e.preventDefault();
      try { live.setPointerCapture(e.pointerId); } catch (x) { }
      active = e.pointerId;
      var p = pt(e);
      erasing = pref.tool === 'eraser' || (e.buttons & 32) === 32 || e.button === 5;
      if (erasing) { st.erase = []; showCursor(e, true); eraseAt(p[0], p[1]); return; }
      var t = pref.tool;
      stroke = { t: t, c: pref[t].c, w: SIZES[t][pref[t].z], p: [Math.round(p[0]), Math.round(p[1])] };
      if (t === 'pen') stroke.q = String(Math.round((e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.55) * 9));
      sx = p[0]; sy = p[1]; predicted = []; lastMoveAt = lastEvtAt = Date.now();
      clearTimeout(holdT); holdT = setTimeout(maybeStraighten, 650);
      ask();
    });
    live.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'pen' || e.pointerType === 'mouse') { if (erasing && active != null) showCursor(e, true); }
      if (active !== e.pointerId) return;
      e.preventDefault(); lastEvtAt = Date.now();
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      if (!evs || !evs.length) evs = [e];
      if (erasing) { evs.forEach(function (ev) { var p = pt(ev); eraseAt(p[0], p[1]); }); return; }
      if (!stroke || stroke.straight) return;
      var moved = false;
      evs.forEach(function (ev) {
        var p = pt(ev);
        // light smoothing: follows the pen closely but takes out the tiny wobble
        var k = stroke.t === 'hl' ? 0.35 : 0.55;
        sx += (p[0] - sx) * k; sy += (p[1] - sy) * k;
        var q = stroke.p, lx = q[q.length - 2], ly = q[q.length - 1];
        if ((sx - lx) * (sx - lx) + (sy - ly) * (sy - ly) < 1.6) return;
        q.push(Math.round(sx), Math.round(sy));
        if (stroke.q != null) { var pr = ev.pointerType === 'pen' && ev.pressure > 0 ? ev.pressure : 0.55; stroke.q += String(Math.min(9, Math.round(pr * 9))); }
        moved = true;
      });
      predicted = [];
      if (e.getPredictedEvents) { var pe = e.getPredictedEvents() || []; pe.slice(0, 2).forEach(function (ev) { var p = pt(ev); predicted.push(Math.round(p[0]), Math.round(p[1])); }); }
      if (moved) { lastMoveAt = Date.now(); clearTimeout(holdT); holdT = setTimeout(maybeStraighten, 650); }
      ask();
    });
    function up(e) {
      if (active !== e.pointerId) return;
      active = null; clearTimeout(holdT); showCursor(e, false);
      if (erasing) { erasing = false; if (st.erase && st.erase.length) { st.hist.push({ erase: st.erase }); st.redo = []; } st.erase = null; chrome(); return; }
      if (!stroke) return;
      var p = pt(e);
      if (e.type === 'pointerup' && !stroke.straight && stroke.p.length >= 2) { /* a cancelled touch reports 0,0 */ var q = stroke.p; if (Math.hypot(p[0] - q[q.length - 2], p[1] - q[q.length - 1]) > 1.5) { q.push(Math.round(p[0]), Math.round(p[1])); if (stroke.q != null) stroke.q += stroke.q.slice(-1); } }
      st.pages[st.page].s.push(stroke); st.dirty = true; st.hist.push({ add: stroke }); st.redo = [];
      if (stroke.t === 'hl') redrawBase(); else { tf(gb); drawStroke(gb, stroke, { dark: dark }); }   // ink is added on top; only highlights need a full redraw
      stroke = null; predicted = []; clearLive(); chrome();
    }
    live.addEventListener('pointerup', up); live.addEventListener('pointercancel', up); live.addEventListener('lostpointercapture', function (e) { if (active === e.pointerId) up(e); });
    var touchTries = 0, lastEvtAt = 0;
    function setFinger(v) { st.finger = v; s.inkFinger = v; O.save(); natSync(); chrome(); O.toast(v ? 'Fingers and plain styluses can write now' : 'Only the stylus writes now (palm can rest)'); }
    // ---- native wet ink (Android): the pen is drawn by Android itself while it touches the screen ----
    var NAT = !!(window.Android && Android.inkNative) && s.nativeInk !== false;
    function natSync() {
      if (!NAT) return;
      var t = pref.tool, r = base.getBoundingClientRect(), on = t !== 'eraser' && !!el.parentNode;
      try { Android.inkNative(JSON.stringify({ on: on, x: r.left, y: r.top, w: r.width, h: r.height, tool: t, color: on ? colorOf({ t: t, c: pref[t].c }, dark) : '#000000', width: on ? SIZES[t][pref[t].z] * scale : 3, alpha: t === 'hl' ? 0.38 : 1, pressure: t === 'pen', finger: !!st.finger })); } catch (x) { }
    }
    O.inkNatSync = natSync;
    document.addEventListener('visibilitychange', function () { if (!document.hidden && el.parentNode) { active = null; stroke = null; setTimeout(natSync, 150); } });
    App.onNativeStroke = function (json) {
      var o; try { o = JSON.parse(json); } catch (x) { return; }
      if (!el.parentNode || !o.p || o.p.length < 3) { try { Android.inkNativeClear(); } catch (x) { } return; }
      if (o.stylus && !s.penSeen) { s.penSeen = true; O.save(); }
      try {
      var t = pref.tool, ns = { t: t, c: pref[t].c, w: SIZES[t][pref[t].z], p: [] };
      if (t === 'pen') ns.q = '';
      for (var i = 0; i + 2 < o.p.length; i += 3) {
        var x = o.p[i] / scale, y = o.p[i + 1] / scale, q = ns.p, n = q.length;
        if (n && (x - q[n - 2]) * (x - q[n - 2]) + (y - q[n - 1]) * (y - q[n - 1]) < 1.6) continue;
        q.push(Math.round(x), Math.round(y));
        if (ns.q != null) ns.q += String(Math.min(9, Math.max(1, Math.round((o.p[i + 2] || 0.55) * 9))));
      }
      if (o.held && ns.p.length >= 8) {   // held still at the end → straight line, as on the page
        var stroke0 = stroke; stroke = ns; maybeStraighten(); ns = stroke; stroke = stroke0;
      }
      st.pages[st.page].s.push(ns); st.dirty = true; st.hist.push({ add: ns }); st.redo = [];
      if (ns.t === 'hl') redrawBase(); else { tf(gb); drawStroke(gb, ns, { dark: dark }); }
      chrome();
      } catch (er) { O.toast('That stroke didn\'t save, try again'); }
      requestAnimationFrame(function () { try { Android.inkNativeClear(); } catch (x) { } });
    };
    var natResize = function () { setTimeout(natSync, 120); };
    window.addEventListener('resize', natResize);
    setTimeout(natSync, 60);
    live.addEventListener('pointerleave', function (e) { if (active == null) showCursor(e, false); });
    live.addEventListener('touchstart', function (e) { if (st.finger) e.preventDefault(); }, { passive: false });

    function close() { window.removeEventListener('resize', size); window.removeEventListener('resize', natResize); if (O.inkNatSync === natSync) O.inkNatSync = null; document.documentElement.classList.remove('inking'); el.remove(); O.inkOpen = null; O.save(); try { if (window.Android && Android.inkNative) Android.inkNative('{"on":false}'); } catch (x) { } }
    O.inkOpen = { close: function () { if (!st.dirty || confirmLeave()) close(); } };
    function confirmLeave() { if (el._sure) return true; el._sure = true; O.toast('Tap Cancel again to throw away your writing'); setTimeout(function () { el._sure = false; }, 3000); return false; }
    el.addEventListener('click', function (e) {
      var sw = e.target.closest('[data-c]');
      if (sw) { pref[pref.tool].c = sw.getAttribute('data-c'); props(); return; }
      var sz = e.target.closest('[data-z]');
      if (sz) { pref[pref.tool].z = +sz.getAttribute('data-z'); props(); return; }
      var b = e.target.closest('[data-k]'); if (!b) return;
      var k = b.getAttribute('data-k');
      if (k === 'cancel') { if (!st.dirty || confirmLeave()) close(); return; }
      if (k === 'finger') { setFinger(!st.finger); return; }
      if (k === 'm-tasks' || k === 'm-note') { st.mode = k.slice(2); chrome(); return; }
      if (k.indexOf('t-') === 0) { pref.tool = k.slice(2); props(); chrome(); return; }
      if (k === 'bg') { pref.bg = { lined: 'grid', grid: 'plain', plain: 'lined' }[pref.bg]; stage.className = 'inkstage bg-' + pref.bg; props(); return; }
      if (k === 'undo' || k === 'redo') {
        var from = k === 'undo' ? st.hist : st.redo, to = k === 'undo' ? st.redo : st.hist, act = from.pop(), list = st.pages[st.page].s;
        if (!act) return;
        var remove = function (o) { var i = list.lastIndexOf(o); if (i >= 0) list.splice(i, 1); };
        if (act.add) { if (k === 'undo') remove(act.add); else list.push(act.add); }
        else if (act.erase) {
          if (k === 'undo') act.erase.slice().reverse().forEach(function (x) { list.splice(Math.min(x.at, list.length), 0, x.o); });
          else act.erase.forEach(function (x) { remove(x.o); });
        } else if (act.clear) { if (k === 'undo') st.pages[st.page].s = act.clear.slice(); else st.pages[st.page].s = []; }
        to.push(act); redrawBase(); chrome(); return;
      }
      if (k === 'clear') { if (!st.pages[st.page].s.length) return; if (!b._sure) { b._sure = true; O.toast('Tap again to clear this page'); setTimeout(function () { b._sure = false; }, 2500); return; } st.hist.push({ clear: st.pages[st.page].s.slice() }); st.pages[st.page].s = []; st.redo = []; redrawBase(); chrome(); return; }
      if (k === 'next') { if (st.page === st.pages.length - 1) { if (!st.pages[st.page].s.length) return; st.pages.push({ s: [] }); } st.page++; st.hist = []; st.redo = []; redrawBase(); chrome(); return; }
      if (k === 'prev') { if (st.page) { st.page--; st.hist = []; st.redo = []; redrawBase(); chrome(); } return; }
      if (k === 'done') {
        var pages = st.pages.filter(function (p) { return p.s.length; }).map(function (p) { return { s: p.s.map(function (o) { var c = { t: o.t, c: o.c, w: o.w, p: o.p }; if (o.q) c.q = o.q; return c; }) }; });
        if (!pages.length) { O.toast('Write something first'); return; }
        close();
        O.haptic('success');
        if (opts.onRead) { var imgs = toImage(pages); if (!imgs.length) return; if (!canRead()) { O.toast('Reading handwriting needs the internet and an AI key'); return; } O.toast('Reading your handwriting…'); transcribe(imgs).then(function (r) { if (r.ok) opts.onRead(r.text, pages); else O.toast('Couldn\'t read it: ' + O.friendlyError(r.kind).toLowerCase()); }); }
        else if (st.mode === 'tasks') inkToTasks(pages); else inkToNote(pages, opts.appendTo);
        if (opts.onDone) opts.onDone();
      }
    });
    window.addEventListener('resize', size);
    setTimeout(function () { size(); props(); chrome(); }, 0);
  };
  var TOOL_ICONS = {
    pen: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 3.5l4 4L8 20H4v-4z"/><path d="M14 6l4 4"/></svg>',
    marker: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l5 5-8 8H7v-5z"/><path d="M7 17l-3 3h5"/></svg>',
    hl: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4l6 6-7 7-6-6z"/><path d="M7 11l-2 5 3 3 5-2"/><path d="M3 21h8" stroke-width="3" stroke="#F5C518"/></svg>',
    eraser: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 21h13"/><path d="M4.5 15.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L13 19H8.5z"/><path d="M9 11l5 5"/></svg>'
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
