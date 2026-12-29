/* Orbit Reading — the always-loaded part (small): reading data on this device, sync hooks,
   the sidebar entry, and loading the reader itself (reading.js) only when you open Reading. */
(function () {
  'use strict';
  var O = window.O, I = O.I, App = window.App;
  function A() { return window.Android || {}; }
  var FILE = 'reading.json';
  var mem = {};   // browser fallback (tests / preview)
  O.rdFile = {
    put: function (n, t) { try { if (A().rdPut) return A().rdPut(n, t); } catch (e) { } try { localStorage.setItem('orbit-rd-' + n, t); } catch (e) { mem[n] = t; } return true; },
    get: function (n) { try { if (A().rdGet) return A().rdGet(n); } catch (e) { } try { var v = localStorage.getItem('orbit-rd-' + n); return v != null ? v : (mem[n] || null); } catch (e) { return mem[n] || null; } },
    del: function (n) { try { if (A().rdDel) return A().rdDel(n); } catch (e) { } try { localStorage.removeItem('orbit-rd-' + n); } catch (e) { } delete mem[n]; }
  };
  var R = null, saveT = null;
  function blank() { return { v: 1, books: {}, hl: [], words: [], ink: [], stats: { days: {}, goal: 30 }, people: {}, review: {} }; }
  O.rd = function () {
    if (R) return R;
    try { R = JSON.parse(O.rdFile.get(FILE) || 'null'); } catch (e) { R = null; }
    if (!R || typeof R !== 'object') R = blank();
    var b = blank(); Object.keys(b).forEach(function (k) { if (R[k] == null) R[k] = b[k]; });
    return R;
  };
  O.rdSave = function (now) {
    clearTimeout(saveT);
    var go = function () { O.rdFile.put(FILE, JSON.stringify(R)); };
    if (now) go(); else saveT = setTimeout(go, 400);
  };
  window.addEventListener('pagehide', function () { if (R) O.rdSave(true); });
  O.rdId = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };

  // ---- sync: only reading data (highlights, words, margin notes, places in books), never the book files ----
  function mergeList(mine, theirs) {
    var by = {}, n = 0; mine.forEach(function (x) { by[x.id] = x; });
    (theirs || []).forEach(function (x) {
      var m = by[x.id];
      if (!m) { mine.push(x); by[x.id] = x; n++; }
      else if ((x.updated || x.at || 0) > (m.updated || m.at || 0)) { Object.keys(x).forEach(function (k) { m[k] = x[k]; }); n++; }
    });
    return n;
  }
  O.rdSyncPayload = function () {
    var r = O.rd();
    var books = {}; Object.keys(r.books).forEach(function (k) { var b = r.books[k]; books[k] = { id: b.id, src: b.src, title: b.title, author: b.author, year: b.year, gid: b.gid, url: b.url, handle: b.handle, kind: b.kind, shelf: b.shelf, pos: b.pos, pct: b.pct, updated: b.updated || 0, added: b.added, split2: b.split2 }; });
    return { books: books, hl: r.hl, words: r.words, ink: r.ink, stats: r.stats };
  };
  O.rdMerge = function (p) {
    if (!p || typeof p !== 'object') return 0;
    var r = O.rd(), n = 0;
    Object.keys(p.books || {}).forEach(function (k) {
      var x = p.books[k], m = r.books[k];
      if (!m) { r.books[k] = x; n++; }
      else if ((x.updated || 0) > (m.updated || 0)) { ['shelf', 'pos', 'pct', 'updated', 'title', 'split2'].forEach(function (f) { if (x[f] != null) m[f] = x[f]; }); n++; }
    });
    n += mergeList(r.hl, p.hl) + mergeList(r.words, p.words) + mergeList(r.ink, p.ink);
    if (p.stats && p.stats.days) Object.keys(p.stats.days).forEach(function (d) { if ((p.stats.days[d] || 0) > (r.stats.days[d] || 0)) { r.stats.days[d] = p.stats.days[d]; n++; } });
    if (n) { O.rdSave(); if (O.rdOnMerge) O.rdOnMerge(); }
    return n;
  };

  // ---- the reader is loaded only when needed ----
  var loading = null;
  O.rdLoad = function () {
    if (O.rdReady) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var sc = document.createElement('script'); sc.src = 'reading.js'; sc.onload = function () { res(); }; sc.onerror = function () { loading = null; rej(new Error('reading')); };
      document.head.appendChild(sc);
    });
    return loading;
  };
  var VIEWS = ['reading', 'reader', 'rhl', 'rwords', 'rmargin', 'rask', 'rpdf'];
  VIEWS.forEach(function (v) {
    O.views[v] = function () {
      if (O.rdReady && O.rdViews && O.rdViews[v]) return O.rdViews[v]();
      O.rdLoad().then(function () { if (O.ui.view === v) O.render(); }, function () { O.toast('Couldn\'t open Reading'); });
      return '<div class="empty"><b>Opening Reading…</b></div>';
    };
  });
  O.isReadView = function (v) { return VIEWS.indexOf(v || O.ui.view) >= 0; };
  // open a Gutenberg book from anywhere (e.g. Book of the day)
  O.rdOpenGutenberg = function (gid, meta) { O.rdLoad().then(function () { O.rdOpenBook({ src: 'gb', gid: gid, title: meta && meta.t, author: meta && meta.a, year: meta && meta.y }); }); };

  // sidebar: Reading with its own sections when you are in it
  O.rdNav = function (nav) {
    var on = O.isReadView(), r = on ? O.rd() : null;
    var h = nav('reading', I.book, 'Reading');
    if (on) h += '<div class="navsubs rdsubs">' + [['reading', 'Library'], ['rhl', 'Highlights', r.hl.filter(function (x) { return !x.del; }).length], ['rwords', 'Words', r.words.filter(function (x) { return !x.del; }).length], ['rmargin', 'Margin notes']].map(function (x) {
      return '<button class="navsub' + (O.ui.view === x[0] || (x[0] === 'reading' && (O.ui.view === 'reader' || O.ui.view === 'rpdf' || O.ui.view === 'rask')) ? ' on' : '') + '" data-act="go" data-view="' + x[0] + '"><span>' + x[1] + '</span>' + (x[2] ? '<span class="n">' + x[2] + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    return h;
  };

  // Home widget: continue reading + today's minutes (uses only reading.json, reading.js stays unloaded)
  if (O.homeWidgets) O.homeWidgets.reading = { n: 'Reading', i: 'book', d: 'Continue your book, reading goal', c: 'me', s: 2, r: function () {
    var r = O.rd(), I = O.I, esc = O.esc, bs = Object.keys(r.books).map(function (k) { return r.books[k]; }).filter(function (b) { return b.shelf === 'now'; }).sort(function (a, b) { return (b.lastOpen || b.added || 0) - (a.lastOpen || a.added || 0); });
    var m = Math.round((r.stats.days[O.dayKey(O.today0())] || 0) / 60), g = r.stats.goal || 30, b = bs[0];
    var h = '<div class="wh"><span class="whi">' + I.book + '</span><b>Reading</b><span class="whr">' + m + ' / ' + g + ' min</span></div>';
    if (!b) return h + '<div class="wempty">Free classics and history books.</div><button class="btn small violet" data-act="go" data-view="reading">' + I.book + ' Open library</button>';
    return h + '<div class="rdw"><b>' + esc(b.title) + '</b><small>' + esc(b.author || '') + '</small>' + (b.recap && b.recap.text ? '<p>' + esc(b.recap.text) + '</p>' : '') +
      '<span class="rdbar"><i style="width:' + Math.round((b.pct || 0) * 100) + '%"></i></span></div><button class="btn small violet" data-act="rdHome" data-id="' + b.id + '">' + I.book + ' Continue · ' + Math.round((b.pct || 0) * 100) + '%</button>';
  } };
  var prevAct = O.extraAct;
  O.extraAct = function (act, el, e) {
    if (act === 'rdHome') { var id = el.getAttribute('data-id'); O.rdLoad().then(function () { O.ui.rdBook = id; var b = O.rd().books[id]; O.go(b && b.kind === 'pdf' ? 'rpdf' : 'reader'); }); return true; }
    return prevAct ? prevAct(act, el, e) : false;
  };
})();
