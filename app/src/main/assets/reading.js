/* Orbit Reading — loaded only when you open Reading.
   Library (Project Gutenberg via Gutendex + OAPEN), a text reader with highlights, word and sentence help,
   margin notes with the pen, read aloud, Ask the book, people & timeline, a PDF reader, Highlights, Words. */
(function () {
  'use strict';
  var O = window.O, I = O.I, App = window.App;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = O.esc;
  function A() { return window.Android || {}; }
  function R() { return O.rd(); }
  var SV = function (p) { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
  var IC = {
    hl: SV('<path d="M9 11l-6 6v3h9l3-3"/><path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>'),
    words: SV('<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>'),
    margin: SV('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/><path d="M18 8l-1 1M18 12l-1 1"/>'),
    ask: SV('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4V14"/>'),
    speaker: SV('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>'),
    stop: SV('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
    aa: SV('<path d="M3 18l5-12 5 12M5 14h6"/><path d="M15 18c0-2 1-3 3-3s3 1 3 3v-4c0-2-1-3-3-3"/>'),
    toc: SV('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    back: SV('<path d="M15 18l-6-6 6-6"/>'),
    next: SV('<path d="M9 18l6-6-6-6"/>'),
    eraser: SV('<path d="M20 20H9L4 15a2 2 0 0 1 0-2.8L13.2 3a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8L12 20"/>'),
    timeline: SV('<path d="M3 12h18"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/>')
  };
  var COLORS = { y: '#FFE680', g: '#BDEBC9', b: '#BFD7FF', p: '#FFC9DD' };
  var INK = ['#22306E', '#C0392B', '#0B8574'];
  var P = function () { return window.Parser; };
  function now() { return Date.now(); }
  function dayKey(t) { return O.dayKey(O.sod(t || now())); }
  function get(url, h, ms) {
    if (A().fetchUrl) return O.call('fetchUrl', [url, JSON.stringify(h || {})], ms || 30000);
    return fetch(url, { headers: h || {} }).then(function (r) { return r.text().then(function (t) { return { ok: r.ok, body: t }; }); }).catch(function (e) { return { ok: false, body: String(e) }; });
  }
  function getJson(url, ms) { return get(url, null, ms).then(function (r) { if (!r.ok) throw new Error(r.body || 'failed'); return JSON.parse(r.body); }); }
  function ai(prompt, opts) {
    opts = opts || {};
    var key = 'rdai-' + hash(prompt);
    var cache = aiCache(); if (cache[key]) return Promise.resolve(cache[key]);
    return O.ask(prompt, { light: opts.light !== false, timeout: opts.timeout || 25000 }).then(function (r) {
      if (!r.ok) throw new Error(O.friendlyError(r.kind));
      var o = JSON.parse(P().aiText(r.body));
      cache[key] = o; aiSave(); return o;
    });
  }
  var AIC = null, aiT = null;
  function aiCache() { if (!AIC) { try { AIC = JSON.parse(O.rdFile.get('reading-ai.json') || '{}'); } catch (e) { AIC = {}; } } return AIC; }
  function aiSave() {
    clearTimeout(aiT); aiT = setTimeout(function () {
      var k = Object.keys(AIC); if (k.length > 600) k.slice(0, k.length - 500).forEach(function (x) { delete AIC[x]; });
      O.rdFile.put('reading-ai.json', JSON.stringify(AIC));
    }, 800);
  }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length; }
  function touch(o) { o.updated = now(); O.rdSave(); }
  var ui = O.ui.rd = O.ui.rd || { q: '', src: 'all', topic: '', results: null, shelf: 'now' };

  // ======================= LIBRARY: sources =======================
  var TOPICS = [['history', 'History'], ['science', 'Science'], ['philosophy', 'Philosophy'], ['war', 'War'], ['biography', 'Biography'], ['exploration', 'Travel & exploration']];
  function gbSearch(q, topic) {
    var u = 'https://gutendex.com/books/?languages=en' + (q ? '&search=' + encodeURIComponent(q) : '') + (topic ? '&topic=' + encodeURIComponent(topic) : '');
    return getJson(u, 50000).then(function (j) {
      return (j.results || []).filter(function (b) { return textUrl(b.formats); }).slice(0, 20).map(function (b) {
        var a = (b.authors && b.authors[0]) || {};
        return { src: 'gb', gid: b.id, title: b.title, author: (a.name || 'Unknown').replace(/^(.+?), (.+)$/, '$2 $1'), year: a.death_year != null ? yr(a.birth_year) + '–' + yr(a.death_year) : '', url: textUrl(b.formats), about: (b.summaries && b.summaries[0]) || '', subjects: (b.subjects || []).slice(0, 3), dl: b.download_count };
      });
    });
  }
  function yr(y) { return y == null ? '?' : y < 0 ? -y + ' BC' : String(y); }
  function textUrl(f) {
    if (!f) return '';
    var k = Object.keys(f).filter(function (x) { return /^text\/plain/.test(x) && !/\.zip$/.test(f[x]); });
    k.sort(function (a, b) { return /utf-8/.test(b) - /utf-8/.test(a); });
    return k.length ? f[k[0]].replace(/^http:/, 'https:') : '';
  }
  // Project Gutenberg's own search feed: fast and reliable, used alongside Gutendex (which is often slow)
  function gbOpds(q, topic) {
    var query = q || topic;
    return get('https://www.gutenberg.org/ebooks/search.opds/?query=' + encodeURIComponent(query), null, 45000).then(function (r) {
      if (!r.ok) throw new Error(String(r.body || 'failed').slice(0, 60));
      var out = [], seen = {}, ents = String(r.body).split(/<entry[\s>]/).slice(1);
      ents.forEach(function (e) {
        var id = (e.match(/\/ebooks\/(\d+)/) || [])[1]; if (!id || seen[id]) return;
        var t = (e.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1];
        if (!t) return;
        var a = (e.match(/<name>([\s\S]*?)<\/name>/) || [])[1] || (e.match(/<content[^>]*>([\s\S]*?)<\/content>/) || [])[1] || '';
        seen[id] = 1;
        out.push({ src: 'gb', gid: +id, title: unx(t).replace(/\s+/g, ' ').trim(), author: unx(a).replace(/<[^>]+>/g, '').replace(/^(.+?), (.+)$/, '$2 $1').trim().slice(0, 80), year: '', url: cacheUrl(id), about: '', subjects: [] });
      });
      return out.slice(0, 20);
    });
  }
  function unx(s) { return String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }); }
  function cacheUrl(id) { return 'https://www.gutenberg.org/cache/epub/' + id + '/pg' + id + '.txt'; }
  // First good answer wins; Gutendex (richer details) replaces the quick list if it arrives later
  function gbBoth(q, topic, onLate) {
    var done = false;
    return new Promise(function (res, rej) {
      var fails = 0, errs = [];
      function fail(e) { errs.push(e.message); if (++fails === 2) rej(new Error(errs[0])); }
      gbOpds(q, topic).then(function (l) { if (!l.length) return fail(new Error('nothing found')); if (!done) { done = true; res(l); } }, fail);
      gbSearch(q, topic).then(function (l) { if (!l.length) return fail(new Error('nothing found')); if (!done) { done = true; res(l); } else onLate(l); }, fail);
    });
  }
  function oapenSearch(q, topic) {
    var query = (q || topic || 'history');
    return getJson('https://library.oapen.org/rest/search?query=' + encodeURIComponent(query) + '&expand=metadata,bitstreams&limit=20').then(function (l) {
      return (l || []).map(function (it) {
        var md = {}; (it.metadata || []).forEach(function (m) { (md[m.key] = md[m.key] || []).push(m.value); });
        var pdf = (it.bitstreams || []).filter(function (b) { return /pdf/i.test(b.mimeType || b.name || '') && b.bundleName !== 'THUMBNAIL'; })[0];
        if (!pdf || !pdf.retrieveLink) return null;
        return { src: 'oapen', handle: it.handle, title: it.name || (md['dc.title'] || [''])[0], author: (md['dc.contributor.author'] || md['dc.contributor.editor'] || ['Various'])[0].replace(/^(.+?), (.+)$/, '$2 $1'), year: String((md['dc.date.issued'] || [''])[0]).slice(0, 4), url: 'https://library.oapen.org' + pdf.retrieveLink, size: pdf.sizeBytes, about: String((md['dc.description.abstract'] || [''])[0]).slice(0, 400) };
      }).filter(Boolean);
    });
  }
  var sCache = {};
  function search() {
    var q = ui.q.trim(), t = ui.topic, src = ui.src;
    if (!q && !t) { ui.results = null; O.render(); return; }
    var cacheKey = src + '|' + q + '|' + t, hit = sCache[cacheKey];
    if (hit && now() - hit.at < 864e5) { ui.results = hit.l; ui.err = ''; O.render(); return; }
    ui.results = 'loading'; ui.err = ''; ui.pending = 0; O.render();
    var stamp = ui.stamp = now(), got = { gb: [], oa: [] };
    function show() {   // show each source as soon as it answers; don't wait for the slow one
      if (ui.stamp !== stamp) return;
      var out = [], a = got.gb, c = got.oa;
      for (var i = 0; i < Math.max(a.length, c.length); i++) { if (a[i]) out.push(a[i]); if (c[i]) out.push(c[i]); }
      if (out.length || !ui.pending) ui.results = out;
      if (out.length && !ui.pending) sCache[cacheKey] = { at: now(), l: out };
      if (O.ui.view === 'reading') O.render();
    }
    function job(kind, pr, label) {
      ui.pending++;
      pr.then(function (l) { got[kind] = l; }, function (e) { ui.err = (ui.err ? ui.err + ' · ' : '') + label + ': ' + e.message.slice(0, 60); })
        .then(function () { ui.pending--; show(); });
    }
    if (src !== 'oapen') job('gb', gbBoth(q, t, function (late) {
      if (ui.stamp !== stamp) return;
      var ids = {}; late.forEach(function (x) { ids[x.gid] = x; });
      got.gb = got.gb.map(function (x) { return ids[x.gid] || x; }); show();
    }), 'Gutenberg');
    if (src !== 'gb') job('oa', oapenSearch(q, t), 'OAPEN');
  }
  function bookId(x) { return x.src === 'gb' ? 'gb' + x.gid : 'oa' + hash(x.handle || x.url); }

  // ======================= BOOK FILES =======================
  O.rdOpenBook = function (x) {
    var r = R(), id = bookId(x), b = r.books[id];
    if (!b) {
      b = r.books[id] = { id: id, src: x.src, gid: x.gid, handle: x.handle, url: x.url, title: x.title || 'Book', author: x.author || '', year: x.year || '', kind: x.src === 'gb' ? 'text' : 'pdf', shelf: 'now', added: now(), pos: null, pct: 0 };
      touch(b);
    }
    if (b.shelf !== 'now' && b.shelf !== 'done') { b.shelf = 'now'; touch(b); }
    O.ui.rdBook = id;
    O.go(b.kind === 'pdf' ? 'rpdf' : 'reader');
  };
  var parsed = {};
  function fileName(b) { return 'book-' + b.id + (b.kind === 'pdf' ? '.pdf' : '.txt'); }
  function ensureFile(b) {
    var fn = fileName(b);
    if (b.kind === 'text') {
      var have = O.rdFile.get(fn);
      if (have) return Promise.resolve(have);
    } else {
      try { var l = JSON.parse(A().rdList ? A().rdList() : '[]'); if (l.some(function (f) { return f.name === fn; })) return Promise.resolve(true); } catch (e) { }
      if (!A().rdDownload && O.rdFile.get(fn)) return Promise.resolve(true);
    }
    return resolveUrl(b).then(function (url) {
      if (A().rdDownload) return O.call('rdDownload', [url, fn], 180000).then(function (r) { if (!r.ok) throw new Error(r.body); return b.kind === 'text' ? O.rdFile.get(fn) : true; });
      return get(url).then(function (r) { if (!r.ok) throw new Error(r.body); O.rdFile.put(fn, r.body); return r.body; });
    });
  }
  function resolveUrl(b) {
    if (b.url) return Promise.resolve(b.url);
    if (b.src === 'gb') { b.url = cacheUrl(b.gid); touch(b); return Promise.resolve(b.url); }
    return Promise.reject(new Error('No download link'));
  }
  // Split a Gutenberg text into chapters and paragraphs (cached on the device as JSON)
  function parseText(txt, old) {
    txt = String(txt).replace(/\r/g, '');
    var s = txt.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i), e = txt.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i);
    if (s >= 0) txt = txt.slice(txt.indexOf('\n', s) + 1, e > s ? e : undefined);
    return splitBlocks(txt.split(/\n\s*\n/).map(function (p) { return p.replace(/\s*\n\s*/g, ' ').replace(/_([^_]+)_/g, '$1').replace(/\s+/g, ' ').trim(); }).filter(Boolean), old);
  }
  // "I. Introduction", "II. The Machine", "3. The Letter": numbered headings that count up from 1
  function romanNum(s) { var v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }, n = 0; for (var i = 0; i < s.length; i++) { var a = v[s[i]], b = v[s[i + 1]] || 0; n += a < b ? -a : a; } return n; }
  function numberedHeads(blocks) {
    var runs = [], run = null;
    blocks.forEach(function (p, i) {
      var m = p.length < 90 && /^([IVXLC]+|\d{1,2})[.:)]\s+(["“‘'(]?[A-Z].*)$/.exec(p); if (!m || /[a-z][,;]$/.test(p)) return;
      var n = /\d/.test(m[1]) ? +m[1] : romanNum(m[1]);
      if (n === 1) { run = { next: 2, at: [i] }; runs.push(run); }
      else if (run && n === run.next) { run.next++; run.at.push(i); }
    });
    var out = {};
    // a real run has 3 or more headings with text between them (a printed contents list has none)
    runs.forEach(function (r) { var gaps = r.at.slice(1).filter(function (x, k) { return x - r.at[k] > 3; }).length; if (r.at.length >= 3 && gaps >= (r.at.length - 1) / 2) r.at.forEach(function (i) { out[i] = true; }); });
    return out;
  }
  function splitBlocks(blocks, old) {
    var heads = old ? {} : numberedHeads(blocks);
    var HEAD = /^(chapter|book|part|section|letter|canto|act|scene|lecture)\b[\s.]*[\divxlcdm]*[.:]?/i, ROMAN = /^[IVXLCDM]+\.?$/;
    var chs = [], cur = { t: 'Start', ps: [] };
    blocks.forEach(function (p, i) {
      if (heads[i]) { if (cur.ps.length) chs.push(cur); cur = { t: (cur.ps.length || cur.t === 'Start' || /^contents$/i.test(cur.t) ? '' : cur.t + ' · ') + p.slice(0, 80), ps: [] }; return; }
      var isHead = p.length < 90 && (HEAD.test(p) || ROMAN.test(p) || (p === p.toUpperCase() && /[A-Z]{3}/.test(p) && p.split(' ').length <= 9));
      if (isHead && cur.ps.length >= 3) { chs.push(cur); cur = { t: p.slice(0, 80), ps: [] }; }
      else if (isHead && !cur.ps.length) cur.t = (cur.t === 'Start' ? '' : cur.t + ' · ') + p.slice(0, 80);
      else cur.ps.push(p);
    });
    if (cur.ps.length) chs.push(cur);
    // very long chapters or no chapters at all: split into readable parts
    var out = [];
    chs.forEach(function (c) {
      if (c.ps.length <= 120) { out.push(c); return; }
      for (var i = 0; i < c.ps.length; i += 80) out.push({ t: (c.t || 'Part') + (i ? ' (cont.)' : ''), ps: c.ps.slice(i, i + 80) });
    });
    if (out.length && /^(contents|table of contents|illustrations)$/i.test(out[0].t) && out.length > 2) out[0].skip = true;
    return out.length ? out : [{ t: 'Text', ps: blocks }];
  }
  // Books split before 2.6.57 may have missed numbered chapters. Places, highlights and margin notes are stored by chapter
  // number and synced, so a book that already has marks keeps its old split. Others are split again, your place is carried
  // over to the same paragraph, and b.split2 (synced) tells your other devices to split it the same way.
  function marked(b) { var r = R(), mine = function (x) { return x.book === b.id && !x.del; }; return r.hl.some(mine) || r.ink.some(mine); }
  function resplit(b, chs) {
    var blocks = [];
    chs.forEach(function (c) { if (c.t && !/ \(cont\.\)$/.test(c.t) && c.t !== 'Start' && c.t !== 'Text') c.t.split(' · ').forEach(function (t) { blocks.push(t); }); c.ps.forEach(function (p) { blocks.push(p); }); });
    var out = splitBlocks(blocks);
    if (!b.split2 && b.pos && b.pos.ch != null) {   // (when split2 came from another device, so did the new place)
      var here = chs[b.pos.ch] && chs[b.pos.ch].ps[b.pos.p || 0], seen = 0, to = null;
      if (here != null) {
        chs.forEach(function (c, ci) { c.ps.forEach(function (p, pi) { if (p === here && (ci < b.pos.ch || (ci === b.pos.ch && pi < (b.pos.p || 0)))) seen++; }); });
        out.forEach(function (c, ci) { c.ps.forEach(function (p, pi) { if (p === here && to === null && seen-- === 0) to = { ch: ci, p: pi }; }); });
      }
      b.pos = to || { ch: 0, p: 0 }; b.chTitle = out[b.pos.ch].t;
    }
    return out;
  }
  function bookText(b) {
    if (parsed[b.id]) return Promise.resolve(parsed[b.id]);
    var f1 = 'book-' + b.id + '.json', f2 = 'book-' + b.id + '.v2.json';
    function read(f) { try { return JSON.parse(O.rdFile.get(f) || 'null'); } catch (e) { return null; } }
    function keep(chs) { parsed[b.id] = chs; O.rdFile.put(f2, JSON.stringify(chs)); O.rdFile.del(f1); if (!b.split2) { b.split2 = true; touch(b); } return chs; }
    var have = read(f2); if (have) { parsed[b.id] = have; return Promise.resolve(have); }
    var useNew = b.split2 || !marked(b);
    have = read(f1);
    if (have) return Promise.resolve(useNew ? keep(resplit(b, have)) : (parsed[b.id] = have));
    return ensureFile(b).then(function (txt) {
      var chs = parseText(txt, !useNew);
      if (useNew) keep(chs); else { parsed[b.id] = chs; O.rdFile.put(f1, JSON.stringify(chs)); }
      O.rdFile.del('book-' + b.id + '.txt');   // keep only the parsed copy
      return chs;
    });
  }

  // ======================= READING TIME =======================
  var tick = null;
  function startClock() {
    if (tick) return;
    tick = setInterval(function () {
      if (document.hidden || (O.ui.view !== 'reader' && O.ui.view !== 'rpdf')) return;
      var r = R(), k = dayKey(); r.stats.days[k] = (r.stats.days[k] || 0) + 15; O.rdSave();
    }, 15000);
  }
  function streak() { var r = R(), n = 0, t = O.today0(); for (var i = 0; i < 400; i++) { var k = O.dayKey(O.addDays(t, -i)); if ((r.stats.days[k] || 0) >= 300) n++; else if (i > 0) break; } return n; }
  function minsToday() { return Math.round((R().stats.days[dayKey()] || 0) / 60); }

  // ======================= VIEWS =======================
  function cover(t, a, w, h) {
    var hue = Math.abs(String(t).split('').reduce(function (x, c) { return x * 31 + c.charCodeAt(0) | 0; }, 7)) % 360;
    return '<div class="bcover" style="width:' + w + 'px;height:' + h + 'px;background:linear-gradient(160deg,hsl(' + hue + ',42%,34%),hsl(' + ((hue + 30) % 360) + ',48%,18%))"><span style="font-size:' + (w > 80 ? 15 : 11) + 'px">' + esc(String(t).slice(0, 40)) + '</span><small>' + esc(String(a || '').split(' ').slice(-1)[0].toUpperCase()) + '</small></div>';
  }
  function head(title, sub, right) {
    return '<div class="headrow"><div class="grow"><p class="sub" style="margin:0">' + sub + '</p><h1 class="title">' + title + '</h1></div>' + (right || '') + '</div>';
  }
  function reviewItems() {
    var r = R(), list = r.hl.filter(function (h) { return !h.del; });
    if (!list.length) return [];
    var seed = Math.floor(O.today0() / 86400000), out = [], used = {};
    for (var i = 0; i < Math.min(5, list.length); i++) { var j = (seed * 7 + i * 13) % list.length; while (used[j]) j = (j + 1) % list.length; used[j] = 1; out.push(list[j]); }
    return out;
  }
  var V = O.rdViews = {};
  V.reading = function () {
    startClock();
    var r = R(), books = Object.keys(r.books).map(function (k) { return r.books[k]; }).sort(function (a, b) { return (b.lastOpen || b.added || 0) - (a.lastOpen || a.added || 0); });
    var cur = books.filter(function (b) { return b.shelf === 'now'; })[0];
    var h = head('Library', 'Reading · free books from Project Gutenberg and OAPEN');
    h += '<div class="rdtop">';
    if (cur) {
      var rec = cur.recap && cur.recap.text;
      h += '<div class="card rdcont"><div class="rdcont-in">' + cover(cur.title, cur.author, 92, 130) + '<div class="grow"><div class="rdk">CONTINUE READING</div><div class="rdct">' + esc(cur.title) + '</div><div class="rdca">' + esc(cur.author) + (cur.pos && cur.chTitle ? ' · ' + esc(cur.chTitle) : '') + '</div>' +
        (rec ? '<div class="rdprev"><b>Previously:</b> ' + esc(rec) + '</div>' : '') +
        '<div class="rdbar"><i style="width:' + Math.round((cur.pct || 0) * 100) + '%"></i></div><div class="rdpct">' + Math.round((cur.pct || 0) * 100) + '% read</div>' +
        '<div class="rdbtns"><button class="btn small violet" data-act="rdOpen" data-id="' + cur.id + '">' + I.book + ' Continue</button>' + (cur.kind === 'text' ? '<button class="btn small rdghost" data-act="rdListen" data-id="' + cur.id + '">' + IC.speaker + ' Listen</button>' : '') + '</div></div></div></div>';
    } else h += '<div class="card rdcont"><div class="rdk">START READING</div><div class="rdct">Pick a book below</div><div class="rdca">Search Project Gutenberg (classics) and OAPEN (academic books) — all free.</div></div>';
    var rv = reviewItems(), ri = Math.min(ui.revI || 0, Math.max(0, rv.length - 1)), it = rv[ri];
    h += '<div class="card rdrev"><div class="wh"><span class="whi">' + IC.hl + '</span><b>Daily review</b><span class="whr">' + (rv.length ? (ri + 1) + ' of ' + rv.length : '') + '</span></div>' +
      (it ? '<div class="rdq" style="border-color:' + COLORS[it.color || 'y'] + '">“' + esc(it.text) + '”</div><div class="rdqm">' + esc((r.books[it.book] || {}).title || '') + (it.note ? ' · <i>' + esc(it.note) + '</i>' : '') + '</div><div class="rdbtns"><button class="btn small violet" data-act="rdRevNext">Remember it</button><button class="btn small line" data-act="rdHlOpen" data-id="' + it.id + '">Open</button></div>' : '<div class="wempty">Your highlights come back here, five a day, so you remember them.</div>') + '</div>';
    var m = minsToday(), goal = r.stats.goal || 30;
    var wk = 0; for (var i = 0; i < 7; i++) wk += r.stats.days[O.dayKey(O.addDays(O.today0(), -i))] || 0;
    h += '<div class="card rdstats"><div class="wh"><span class="whi">' + (I.target || I.check) + '</span><b>Reading goal</b><span class="whr"><button class="wlink" data-act="rdGoal">' + goal + ' min/day</button></span></div><div class="pgrow">' + ringH(m / goal, 64, '<b>' + Math.min(100, Math.round(m / goal * 100)) + '%</b>') + '<div><b>' + m + ' of ' + goal + ' min today</b><span>' + streak() + '-day streak · ' + Math.round(wk / 60) + ' min this week</span><span>' + r.words.filter(function (w) { return !w.del; }).length + ' words · ' + r.hl.filter(function (x) { return !x.del; }).length + ' highlights</span></div></div></div>';
    h += '</div>';
    // shelf + search
    var shelf = books.filter(function (b) { return b.shelf === ui.shelf; });
    h += '<div class="rdgrid"><div><div class="rdsh"><b>My shelf</b><span class="grow"></span>' + [['now', 'Reading now'], ['want', 'Want to read'], ['done', 'Finished']].map(function (s) { return '<button class="chip' + (ui.shelf === s[0] ? ' on' : '') + '" data-act="rdShelf" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      (shelf.length ? '<div class="rdshelf">' + shelf.map(function (b) { return '<button class="rdbook" data-act="rdOpen" data-id="' + b.id + '">' + cover(b.title, b.author, 86, 122) + '<b>' + esc(b.title) + '</b><span class="rdbar sm"><i style="width:' + Math.round((b.pct || 0) * 100) + '%"></i></span></button>'; }).join('') + '</div>' : '<div class="wempty">Nothing here yet.</div>') + '</div>';
    h += '<div class="card rdsearch"><div class="rdsq">' + I.search + '<input id="rdq" placeholder="Search books: Rome, Darwin, plague…" value="' + esc(ui.q) + '" autocomplete="off" enterkeyhint="search"><button class="clearq" data-act="rdClear"' + (ui.q ? '' : ' hidden') + '>' + I.close + '</button></div>' +
      '<div class="chips rdchips">' + [['all', 'All sources'], ['gb', 'Gutenberg'], ['oapen', 'OAPEN']].map(function (s) { return '<button class="chip' + (ui.src === s[0] ? ' on' : '') + '" data-act="rdSrc" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '<span class="rdsep"></span>' +
      TOPICS.map(function (t) { return '<button class="chip' + (ui.topic === t[0] ? ' on' : '') + '" data-act="rdTopic" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' + results() + '</div></div>';
    return h;
  };
  function ringH(p, s, inner) {
    var sw = 6, rr = (s - sw) / 2, c = 2 * Math.PI * rr;
    return '<span class="wring" style="width:' + s + 'px;height:' + s + 'px"><svg width="' + s + '" height="' + s + '"><circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + rr + '" fill="none" stroke="var(--line)" stroke-width="' + sw + '"/><circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + rr + '" fill="none" stroke="var(--accent, #0B8574)" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' + (c * Math.min(1, p)) + ' ' + c + '" transform="rotate(-90 ' + s / 2 + ' ' + s / 2 + ')"/></svg><span>' + inner + '</span></span>';
  }
  function results() {
    var l = ui.results;
    if (l === 'loading') return '<div class="wempty shim">Searching…</div>';
    if (!l) return '<div class="wempty">Type a topic or a title, or tap a shelf like <b>History</b>.</div>';
    if (!l.length) return '<div class="wempty">' + (ui.err && /connection|timeout|HTTP 5/i.test(ui.err) ? 'The book library didn\'t answer in time. <button class="wlink" data-act="rdRetrySearch">Try again</button><div class="wsmall">' + esc(ui.err) + '</div>' : 'No books found' + (ui.err ? ' · ' + esc(ui.err) : '') + '.') + '</div>';
    var r = R();
    var more = ui.pending ? '<div class="wsmall shim">Still searching ' + (ui.src === 'all' ? 'the other library' : '') + '…</div>' : '';
    return more + '<div class="rdres">' + l.map(function (x, i) {
      var id = bookId(x), have = !!r.books[id];
      return '<div class="rdrow">' + cover(x.title, x.author, 44, 62) + '<div class="grow"><b>' + esc(x.title) + '</b><small>' + esc(x.author) + (x.year ? ' · ' + esc(x.year) : '') + '</small><div class="rdmeta"><span class="srcp ' + x.src + '">' + (x.src === 'gb' ? 'Gutenberg' : 'OAPEN') + '</span><span>' + (x.src === 'gb' ? 'Text' : 'PDF' + (x.size ? ' · ' + (x.size / 1048576).toFixed(1) + ' MB' : '')) + '</span></div>' + (x.about ? '<p>' + esc(String(x.about).slice(0, 180)) + '…</p>' : '') + '</div>' +
        '<div class="rdrb"><button class="btn small violet" data-act="rdRead" data-i="' + i + '">Read</button>' + (have ? '' : '<button class="btn small line" data-act="rdWant" data-i="' + i + '">' + I.plus + ' Shelf</button>') + '</div></div>';
    }).join('') + '</div>' + (ui.err ? '<div class="wsmall">' + esc(ui.err) + '</div>' : '');
  }

  // ======================= TEXT READER =======================
  function prefs() { var s = O.S(); s.rdPrefs = s.rdPrefs || { size: 21, font: 'serif', theme: 'paper', lh: 1.7, margin: true, tap: true, penHl: true }; return s.rdPrefs; }
  function curBook() { return R().books[O.ui.rdBook]; }
  V.reader = function () {
    startClock();
    var b = curBook(); if (!b) { O.ui.view = 'reading'; return V.reading(); }
    var pf = prefs(), chs = parsed[b.id];
    if (!chs) {
      bookText(b).then(function () { b.lastOpen = now(); touch(b); if (O.ui.view === 'reader') { O.render(); maybeRecap(b); } }, function (e) { ui.openErr = e.message; if (O.ui.view === 'reader') O.render(); });
      return topbar(b, null) + '<div class="rdload ' + (ui.openErr ? '' : 'shim') + '">' + (ui.openErr ? 'Couldn\'t open the book · ' + esc(ui.openErr) + ' <button class="btn small line" data-act="rdRetry">Try again</button>' : 'Downloading the book to this device…<span id="rdprog"></span>') + '</div>';
    }
    ui.openErr = '';
    var pos = b.pos || { ch: chs[0].skip && chs.length > 1 ? 1 : 0, p: 0 }; if (pos.ch >= chs.length) pos.ch = 0;
    var ch = chs[pos.ch], hls = R().hl.filter(function (h) { return h.book === b.id && h.ch === pos.ch && !h.del; });
    var body = ch.ps.map(function (p, i) { return '<p data-p="' + i + '">' + markPara(p, hls.filter(function (h) { return h.p === i; })) + '</p>'; }).join('');
    var nextBtn = pos.ch < chs.length - 1 ? '<button class="btn line rdnext" data-act="rdCh" data-v="' + (pos.ch + 1) + '">Next: ' + esc(chs[pos.ch + 1].t || 'Next part') + ' ' + IC.next + '</button>' : '<button class="btn violet rdnext" data-act="rdFinish">' + I.check + ' Finished the book</button>';
    var marginOn = pf.margin && !O.ui.narrow;
    return '<div class="rdwrap theme-' + pf.theme + '">' + topbar(b, chs) +
      '<div class="rdpage' + (marginOn ? ' withmargin' : '') + '"><div class="rdtext font-' + pf.font + '" id="rdtext" style="font-size:' + pf.size + 'px;line-height:' + pf.lh + '">' +
      '<div class="rdchk">' + esc(ch.t || '') + '</div>' + body + '<div class="rdend">' + nextBtn + '</div></div>' +
      (marginOn ? '<div class="rdmargin" id="rdmargin"><svg id="rdink" xmlns="http://www.w3.org/2000/svg"></svg><div class="rdmtools">' + ['pen', 'eraser'].map(function (t) { return '<button class="' + ((ui.mtool || 'pen') === t ? 'on' : '') + '" data-act="rdMTool" data-v="' + t + '" aria-label="' + t + '">' + (t === 'pen' ? I.pen : IC.eraser) + '</button>'; }).join('') + INK.map(function (c, i) { return '<button class="sw' + ((ui.mcol || 0) === i ? ' on' : '') + '" data-act="rdMCol" data-v="' + i + '" style="background:' + c + '" aria-label="ink colour"></button>'; }).join('') + '<button data-act="rdMUndo" aria-label="undo">' + (I.undo || '↶') + '</button></div></div>' : '') +
      '</div><div class="rdfoot"><span>' + esc(ch.t || '') + '</span><div class="rdbar"><i style="width:' + Math.round((b.pct || 0) * 100) + '%"></i></div><span>' + Math.round((b.pct || 0) * 100) + '% · ' + (pos.ch + 1) + ' / ' + chs.length + '</span></div></div>';
  };
  function topbar(b, chs) {
    return '<div class="rdbarTop"><button class="iconbtn" data-act="go" data-view="reading" aria-label="Back to library">' + IC.back + '</button><div class="grow"><b>' + esc(b.title) + '</b><small>' + esc(b.author) + ' · ' + (b.src === 'gb' ? 'Project Gutenberg' : 'OAPEN') + '</small></div>' +
      (chs ? '<button class="btn small line" data-act="rdToc">' + IC.toc + '<span class="hidesm"> Chapters</span></button><button class="btn small line" data-act="rdAa" aria-label="Text settings">' + IC.aa + '</button><button class="btn small line' + (ui.tts ? ' on' : '') + '" data-act="rdListen">' + (ui.tts ? IC.stop + ' Stop' : IC.speaker + '<span class="hidesm"> Listen</span>') + '</button><button class="btn small line" data-act="go" data-view="rask">' + IC.ask + '<span class="hidesm"> Ask the book</span></button>' + (O.ui.narrow ? '' : '<button class="btn small ' + (prefs().margin ? 'dark' : 'line') + '" data-act="rdMargin">' + IC.margin + ' Margin</button>') : '') + '</div>';
  }
  function markPara(text, hls) {
    if (!hls.length) return esc(text);
    hls = hls.slice().sort(function (a, b) { return a.s - b.s; });
    var out = '', at = 0;
    hls.forEach(function (h) {
      var s = Math.max(at, h.s), e = Math.min(text.length, h.e); if (e <= s) return;
      out += esc(text.slice(at, s)) + '<mark class="rh c-' + (h.color || 'y') + (h.note ? ' noted' : '') + '" data-h="' + h.id + '">' + esc(text.slice(s, e)) + '</mark>';
      at = e;
    });
    return out + esc(text.slice(at));
  }
  // after render: restore scroll, track progress, draw margin ink
  (O.afterRender = O.afterRender || []).push(function () {
    if (O.ui.view !== 'reader') return;
    var b = curBook(), chs = b && parsed[b.id], box = $('#rdtext'); if (!box || !chs) return;
    var pos = b.pos || { ch: 0, p: 0 };
    var el = $('p[data-p="' + (pos.p || 0) + '"]', box), sc = scroller();
    var key = b.id + ':' + pos.ch;
    if (el && (ui.restoreKey !== key || ui.forceRestore)) { sc.scrollTop = Math.max(0, el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 90); }
    ui.restoreKey = key; ui.forceRestore = false;
    drawInk();
  });
  function scroller() { return $('.main .scroll') || $('.scroll') || document.scrollingElement; }
  var posT = null;
  document.addEventListener('scroll', function () {
    if (O.ui.view !== 'reader') return;
    clearTimeout(posT); posT = setTimeout(savePos, 400);
  }, true);
  function savePos() {
    var b = curBook(), chs = b && parsed[b.id], box = $('#rdtext'); if (!box || !chs) return;
    var ps = $$('p[data-p]', box), top = 110, p = 0;
    for (var i = 0; i < ps.length; i++) { if (ps[i].getBoundingClientRect().bottom > top) { p = i; break; } }
    var ch = (b.pos || {}).ch || 0, total = 0, done = 0;
    chs.forEach(function (c, j) { total += c.ps.length; if (j < ch) done += c.ps.length; });
    b.pos = { ch: ch, p: p }; b.pct = total ? (done + p) / total : 0; b.chTitle = chs[ch].t; touch(b);
  }

  // ---- selection → toolbar; tap a word → meaning; pen drag → highlight ----
  var tb = null;
  function hideTb() { if (tb) { tb.remove(); tb = null; } }
  function paraOf(node) { var e = node && (node.nodeType === 1 ? node : node.parentElement); return e && e.closest && e.closest('#rdtext p[data-p]'); }
  function offsetIn(p, node, off) { var r = document.createRange(); r.setStart(p, 0); try { r.setEnd(node, off); } catch (e) { return 0; } return r.toString().length; }
  function selInfo() {
    var sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    var rg = sel.getRangeAt(0), p1 = paraOf(rg.startContainer), p2 = paraOf(rg.endContainer); if (!p1 || !p2) return null;
    var a = +p1.getAttribute('data-p'), z = +p2.getAttribute('data-p');
    var segs = [];
    for (var i = a; i <= z; i++) {
      var p = $('#rdtext p[data-p="' + i + '"]'); if (!p) continue;
      var t = p.textContent, s = i === a ? offsetIn(p, rg.startContainer, rg.startOffset) : 0, e = i === z ? offsetIn(p, rg.endContainer, rg.endOffset) : t.length;
      var sn = snap(t, s, e); if (sn[1] > sn[0]) segs.push({ p: i, s: sn[0], e: sn[1], text: t.slice(sn[0], sn[1]) });
    }
    return segs.length ? { segs: segs, rect: rg.getBoundingClientRect(), text: segs.map(function (x) { return x.text; }).join(' ') } : null;
  }
  function snap(t, s, e) {   // grow to whole words
    while (s > 0 && /[\w'’-]/.test(t[s - 1])) s--;
    while (e < t.length && /[\w'’-]/.test(t[e])) e++;
    while (s < e && /\s/.test(t[s])) s++;
    while (e > s && /\s/.test(t[e - 1])) e--;
    return [s, e];
  }
  function showTb(info) {
    hideTb();
    tb = document.createElement('div'); tb.className = 'rdtb';
    tb.innerHTML = Object.keys(COLORS).map(function (k) { return '<button class="sw" data-c="' + k + '" style="background:' + COLORS[k] + '" aria-label="Highlight"></button>'; }).join('') + '<i></i><button data-t="explain">' + I.spark + ' Explain</button><button data-t="thought">' + I.note + ' Thought</button><button data-t="copy">' + (I.copy || '') + ' Copy</button>';
    document.body.appendChild(tb);
    var r = info.rect, x = Math.min(window.innerWidth - tb.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tb.offsetWidth / 2)), y = r.top - tb.offsetHeight - 10;
    if (y < 60) y = r.bottom + 10;
    tb.style.left = x + 'px'; tb.style.top = y + 'px';
    tb.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    tb.addEventListener('click', function (e) {
      var c = e.target.closest('[data-c]'), t = e.target.closest('[data-t]');
      if (c) { addHl(info.segs, c.getAttribute('data-c')); window.getSelection().removeAllRanges(); hideTb(); }
      else if (t) {
        var k = t.getAttribute('data-t'); hideTb();
        if (k === 'copy') O.copyText(info.text);
        if (k === 'explain') explainSheet(info.text, info.segs);
        if (k === 'thought') { var ids = addHl(info.segs, 'y'); thought(ids[0]); }
        window.getSelection().removeAllRanges();
      }
    });
  }
  function addHl(segs, color) {
    var b = curBook(), ch = (b.pos || {}).ch || 0, r = R(), ids = [];
    segs.forEach(function (sg) {
      // merge with an overlapping highlight in the same paragraph
      var old = r.hl.filter(function (h) { return !h.del && h.book === b.id && h.ch === ch && h.p === sg.p && h.s < sg.e && h.e > sg.s; });
      old.forEach(function (h) { sg.s = Math.min(sg.s, h.s); sg.e = Math.max(sg.e, h.e); h.del = true; touch(h); });
      var p = $('#rdtext p[data-p="' + sg.p + '"]'), t = p ? p.textContent : sg.text;
      var h = { id: O.rdId(), book: b.id, ch: ch, p: sg.p, s: sg.s, e: sg.e, text: t.slice(sg.s, sg.e), color: color, note: (old[0] && old[0].note) || '', at: now() };
      r.hl.push(h); touch(h); ids.push(h.id);
      if (p) p.innerHTML = markPara(t, r.hl.filter(function (x) { return x.book === b.id && x.ch === ch && x.p === sg.p && !x.del; }));
    });
    ui.restore = false;
    return ids;
  }
  document.addEventListener('selectionchange', function () {
    if (O.ui.view !== 'reader' || penDrag) return;
    clearTimeout(selT); selT = setTimeout(function () { var i = selInfo(); if (i) showTb(i); else hideTb(); }, 250);
  });
  var selT = null, penDrag = null;
  document.addEventListener('pointerdown', function (e) {
    if (tb && !e.target.closest('.rdtb')) { hideTb(); }
    if (O.ui.view !== 'reader' || e.pointerType !== 'pen' || !prefs().penHl) return;
    var p = paraOf(e.target); if (!p || e.target.closest('mark.rh')) return;
    var c = caretAt(e.clientX, e.clientY); if (!c) return;
    penDrag = { p: p, s: offsetIn(p, c.node, c.off), e: null, id: e.pointerId };
    e.preventDefault();
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!penDrag || e.pointerId !== penDrag.id) return;
    var c = caretAt(e.clientX, e.clientY); if (!c || !penDrag.p.contains(c.node)) return;
    penDrag.e = offsetIn(penDrag.p, c.node, c.off);
    var a = Math.min(penDrag.s, penDrag.e), z = Math.max(penDrag.s, penDrag.e), t = penDrag.p.textContent, sn = snap(t, a, z);
    previewRange(penDrag.p, sn[0], sn[1]);
  }, true);
  document.addEventListener('pointerup', function (e) {
    if (!penDrag || e.pointerId !== penDrag.id) return;
    var d = penDrag; penDrag = null; clearPreview();
    if (d.e == null || Math.abs(d.e - d.s) < 2) return;
    var t = d.p.textContent, sn = snap(t, Math.min(d.s, d.e), Math.max(d.s, d.e));
    addHl([{ p: +d.p.getAttribute('data-p'), s: sn[0], e: sn[1], text: t.slice(sn[0], sn[1]) }], ui.penColor || 'y');
  }, true);
  document.addEventListener('pointercancel', function () { penDrag = null; clearPreview(); }, true);
  function caretAt(x, y) {
    if (document.caretRangeFromPoint) { var r = document.caretRangeFromPoint(x, y); return r ? { node: r.startContainer, off: r.startOffset } : null; }
    if (document.caretPositionFromPoint) { var c = document.caretPositionFromPoint(x, y); return c ? { node: c.offsetNode, off: c.offset } : null; }
    return null;
  }
  function rangeIn(p, s, e) {   // DOM range for text offsets inside a paragraph
    var r = document.createRange(), w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), n, at = 0, set = false;
    while ((n = w.nextNode())) {
      var L = n.nodeValue.length;
      if (!set && s <= at + L) { r.setStart(n, s - at); set = true; }
      if (set && e <= at + L) { r.setEnd(n, e - at); return r; }
      at += L;
    }
    return set ? r : null;
  }
  function previewRange(p, s, e) {
    var rg = rangeIn(p, s, e); if (!rg) return;
    if (window.CSS && CSS.highlights && window.Highlight) { CSS.highlights.set('rdpen', new Highlight(rg)); }
    else { var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg); }
  }
  function clearPreview() { if (window.CSS && CSS.highlights) CSS.highlights.delete('rdpen'); }
  // taps: on a highlight → its menu; on a word → meaning
  document.addEventListener('click', function (e) {
    if (O.ui.view !== 'reader') return;
    var m = e.target.closest('#rdtext mark.rh'); if (m && window.getSelection().isCollapsed) { hlMenu(m.getAttribute('data-h'), m); return; }
    if (!prefs().tap || !window.getSelection().isCollapsed) return;
    var p = paraOf(e.target); if (!p) return;
    var c = caretAt(e.clientX, e.clientY); if (!c) return;
    var t = p.textContent, off = offsetIn(p, c.node, c.off), sn = snap(t, off, off);
    var w = t.slice(sn[0], sn[1]).replace(/^[^\w]+|[^\w]+$/g, ''); if (!w || w.length < 2) return;
    // the sentence around the word
    var ss = t.lastIndexOf('.', sn[0] - 1), se = t.indexOf('.', sn[1]); var sentence = t.slice(ss + 1, se < 0 ? t.length : se + 1).trim();
    lookup(w, sentence, rangeIn(p, sn[0], sn[1]));
  });

  // ---- word meaning card ----
  var card = null;
  function closeCard() { if (card) { card.remove(); card = null; } }
  function lookup(word, sentence, rg) {
    closeCard();
    var b = curBook(), rect = rg ? rg.getBoundingClientRect() : { left: 100, bottom: 200, top: 180 };
    card = document.createElement('div'); card.className = 'rdcard';
    card.innerHTML = '<div class="rdcw"><b>' + esc(word) + '</b><span class="rdph"></span><span class="grow"></span><button class="iconbtn" data-k="say" aria-label="Say it">' + IC.speaker + '</button><button class="iconbtn" data-k="x" aria-label="Close">' + I.close + '</button></div>' +
      '<div class="rdmean shim">Looking it up…</div><div class="rdhere shim">Working out what it means here…</div><div class="rdmod"></div>' +
      '<div class="rdbtns"><button class="btn small violet" data-k="save">' + IC.words + ' Save to Words</button><button class="btn small line" data-k="ne">नेपाली</button><button class="btn small line" data-k="more">' + IC.ask + ' Explain sentence</button></div>';
    document.body.appendChild(card);
    var x = Math.min(window.innerWidth - card.offsetWidth - 10, Math.max(10, rect.left - 40)), y = rect.bottom + 10;
    if (y + card.offsetHeight > window.innerHeight - 10) y = Math.max(10, rect.top - card.offsetHeight - 10);
    card.style.left = x + 'px'; card.style.top = y + 'px';
    var info = { w: word, ctx: sentence, meaning: '', here: '', modern: '' };
    getJson('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word.toLowerCase())).then(function (j) {
      var e0 = j[0] || {}, m0 = (e0.meanings || [])[0] || {}, d0 = (m0.definitions || [])[0] || {};
      info.meaning = d0.definition || ''; info.pos = m0.partOfSpeech || '';
      if (!card) return;
      $('.rdph', card).textContent = [(e0.phonetic || ''), info.pos].filter(Boolean).join(' · ');
      var el = $('.rdmean', card); el.classList.remove('shim'); el.innerHTML = info.meaning ? '<b>Meaning:</b> ' + esc(info.meaning) : '';
    }, function () { if (card) { var el = $('.rdmean', card); el.classList.remove('shim'); el.innerHTML = ''; } });
    if (O.hasAI()) ai('A reader of "' + (b ? b.title : '') + '"' + (b && b.author ? ' by ' + b.author : '') + ' tapped the word "' + word + '" in this sentence:\n"' + sentence + '"\nReply JSON {"meaning":"short general meaning","here":"what it means in THIS sentence, with the context a modern reader needs, 1-2 sentences","modern":"how you would say it today, a few words"}. Plain simple English for a non-native speaker.').then(function (o) {
      info.here = o.here || ''; info.modern = o.modern || ''; if (!info.meaning) info.meaning = o.meaning || '';
      if (!card) return;
      var el = $('.rdhere', card); el.classList.remove('shim'); el.innerHTML = '<b>Here:</b> ' + esc(info.here);
      if (!$('.rdmean', card).textContent && o.meaning) $('.rdmean', card).innerHTML = '<b>Meaning:</b> ' + esc(o.meaning);
      if (info.modern) $('.rdmod', card).innerHTML = '<b>Today you\'d say:</b> ' + esc(info.modern);
    }, function (er) { if (card) { var el = $('.rdhere', card); el.classList.remove('shim'); el.textContent = 'Couldn\'t explain it here · ' + er.message; } });
    else { var el2 = $('.rdhere', card); el2.classList.remove('shim'); el2.textContent = 'Add an AI key to see what it means in this sentence.'; }
    card.addEventListener('click', function (e) {
      var k = (e.target.closest('[data-k]') || {}).getAttribute ? e.target.closest('[data-k]').getAttribute('data-k') : null; if (!k) return;
      if (k === 'x') closeCard();
      if (k === 'say') speak(word);
      if (k === 'save') { saveWord(info, b); closeCard(); }
      if (k === 'more') { closeCard(); explainSheet(sentence, null); }
      if (k === 'ne') {
        var el = $('.rdmod', card); el.innerHTML = '<span class="shim">Translating…</span>';
        ai('Translate into simple Nepali (Devanagari) for a Nepali reader. Reply JSON {"word":"Nepali meaning of the word","sentence":"the sentence in Nepali"}.\nWord: ' + word + '\nSentence: ' + sentence).then(function (o) { if (card) el.innerHTML = '<b>नेपाली:</b> ' + esc(o.word || '') + '<div class="rdne">' + esc(o.sentence || '') + '</div>'; }, function (er) { if (card) el.textContent = er.message; });
      }
    });
  }
  document.addEventListener('pointerdown', function (e) { if (card && !e.target.closest('.rdcard')) closeCard(); }, true);
  function saveWord(info, b) {
    var r = R(), w = info.w.toLowerCase(), old = r.words.filter(function (x) { return !x.del && x.w === w; })[0];
    if (old) { old.ctx = info.ctx; old.here = info.here || old.here; touch(old); O.toast('Already in Words · updated'); return; }
    var x = { id: O.rdId(), w: w, meaning: info.meaning || '', here: info.here || '', modern: info.modern || '', ctx: info.ctx, book: b ? b.id : '', at: now(), box: 0, due: O.today0() };
    r.words.push(x); touch(x); O.toast('Saved to Words', { tick: true });
  }

  // ---- explain a sentence ----
  function explainSheet(text, segs) {
    var b = curBook();
    var sc = O.sheet('<div class="sheethead"><b>' + I.spark + ' Explain</b><button class="btn ghost" data-close>Close</button></div><div class="rdquote">' + esc(text.slice(0, 500)) + '</div>' +
      '<div class="chips" style="margin:8px 0"><button class="chip on" data-m="explain">Explain</button><button class="chip" data-m="simple">Simpler</button><button class="chip" data-m="ne">नेपाली</button></div><div id="rdex" class="shim">Thinking…</div><div id="rdwho"></div>' +
      '<div class="rdbtns" style="margin-top:12px">' + (segs ? '<button class="btn violet" data-k="hl">' + IC.hl + ' Highlight + save</button>' : '') + '<button class="btn line" data-k="copy">' + (I.copy || '') + ' Copy</button></div>');
    function run(mode) {
      var el = $('#rdex', sc); el.className = 'shim'; el.textContent = 'Thinking…';
      var pr = mode === 'ne' ? 'Translate this passage into clear simple Nepali (Devanagari). Reply JSON {"plain":"the translation","context":[],"names":[]}.' :
        'Help a non-native English reader understand this passage from "' + (b ? b.title : '') + '"' + (b && b.author ? ' by ' + b.author : '') + '. Reply JSON {"plain":"' + (mode === 'simple' ? 'the passage rewritten in very simple English, like for a 12 year old' : 'the passage in plain modern English') + '","context":["2-4 short bullets: the background a modern reader needs — who, where, when, why it matters, what old words mean here"],"names":["real people or places mentioned that deserve a who-is card, max 2"]}. Never invent facts.';
      ai(pr + '\nPASSAGE: ' + text.slice(0, 2500), { light: false }).then(function (o) {
        el.className = '';
        el.innerHTML = '<div class="rdlab">' + (mode === 'ne' ? 'नेपालीमा' : 'IN PLAIN ENGLISH') + '</div><div class="rdplain">' + esc(o.plain || '') + '</div>' + (o.context && o.context.length ? '<div class="rdlab">THE CONTEXT</div><ul class="sumul">' + o.context.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '');
        if (mode !== 'ne' && o.names && o.names[0]) whoIs(o.names[0], $('#rdwho', sc));
      }, function (er) { el.className = ''; el.textContent = 'Couldn\'t explain it · ' + er.message; });
    }
    run('explain');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return O.closeSheet();
      var m = e.target.closest('[data-m]'); if (m) { $$('[data-m]', sc).forEach(function (x) { x.classList.toggle('on', x === m); }); run(m.getAttribute('data-m')); }
      var k = e.target.closest('[data-k]'); if (!k) return;
      if (k.getAttribute('data-k') === 'copy') O.copyText(text);
      if (k.getAttribute('data-k') === 'hl') { addHl(segs, 'y'); O.closeSheet(); O.toast('Highlighted', { tick: true }); }
    });
  }
  function whoIs(name, el) {
    if (!el) return;
    getJson('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(name.replace(/ /g, '_'))).then(function (j) {
      if (!j.extract || j.type === 'disambiguation') return;
      el.innerHTML = '<div class="rdwho">' + (j.thumbnail ? '<img src="' + esc(j.thumbnail.source) + '" alt="">' : '<span class="av">' + esc(name[0]) + '</span>') + '<div><b>Who is ' + esc(j.title) + '?</b><p>' + esc(String(j.extract).slice(0, 260)) + (j.extract.length > 260 ? '…' : '') + ' · Wikipedia</p></div></div>';
    }, function () { });
  }

  // ---- highlight menu & thoughts ----
  function hlMenu(id, el) {
    var h = R().hl.filter(function (x) { return x.id === id; })[0]; if (!h) return;
    var sc = O.sheet('<div class="sheethead"><b>Highlight</b><button class="btn ghost" data-close>Done</button></div><div class="rdquote" style="border-color:' + COLORS[h.color || 'y'] + '">' + esc(h.text) + '</div>' +
      '<div class="chips" style="margin:10px 0">' + Object.keys(COLORS).map(function (k) { return '<button class="chip sw' + (h.color === k ? ' on' : '') + '" data-c="' + k + '"><i style="background:' + COLORS[k] + '"></i></button>'; }).join('') + '</div>' +
      '<div class="field"><label for="rdth">Your thought</label><textarea id="rdth" class="inp" rows="3" placeholder="Why this matters to you…">' + esc(h.note || '') + '</textarea></div>' +
      '<div class="rdbtns"><button class="btn line" data-k="explain">' + I.spark + ' Explain</button><button class="btn line" data-k="note">Make a note</button><button class="btn line" data-k="copy">' + (I.copy || '') + ' Copy</button><span class="grow"></span><button class="btn danger" data-k="del">Remove</button></div>');
    sc.addEventListener('input', function (e) { if (e.target.id === 'rdth') { h.note = e.target.value; touch(h); } });
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { O.closeSheet(); refreshPara(h); return; }
      var c = e.target.closest('[data-c]'); if (c) { h.color = c.getAttribute('data-c'); touch(h); $$('[data-c]', sc).forEach(function (x) { x.classList.toggle('on', x === c); }); return; }
      var k = e.target.closest('[data-k]'); if (!k) return; k = k.getAttribute('data-k');
      if (k === 'del') { h.del = true; touch(h); O.closeSheet(); refreshPara(h); O.toast('Highlight removed'); }
      if (k === 'copy') O.copyText(h.text);
      if (k === 'explain') { O.closeSheet(); explainSheet(h.text, null); }
      if (k === 'note') { makeNote([h]); }
    });
  }
  function thought(id) { var m = $('mark[data-h="' + id + '"]'); hlMenu(id, m); setTimeout(function () { var t = $('#rdth'); if (t) t.focus(); }, 200); }
  function refreshPara(h) {
    var p = $('#rdtext p[data-p="' + h.p + '"]'); if (!p) return;
    p.innerHTML = markPara(p.textContent, R().hl.filter(function (x) { return x.book === h.book && x.ch === h.ch && x.p === h.p && !x.del; }));
  }
  function makeNote(hls) {
    var r = R(), b = r.books[hls[0].book] || {};
    var body = hls.map(function (h) { return '> ' + h.text + (h.note ? '\n\n' + h.note : ''); }).join('\n\n');
    O.addNote({ title: (hls.length > 1 ? 'Highlights · ' : 'From ') + (b.title || 'a book'), body: body + '\n\n— ' + (b.title || '') + (b.author ? ', ' + b.author : '') });
    O.toast('Saved as a note', { tick: true });
  }

  // ---- margin notes with the pen (SVG, pinned to paragraphs) ----
  function drawInk() {
    var svg = $('#rdink'), box = $('#rdtext'), b = curBook(); if (!svg || !box || !b) return;
    svg.setAttribute('height', box.scrollHeight); svg.style.height = box.scrollHeight + 'px';
    var ch = (b.pos || {}).ch || 0, tops = {};
    $$('p[data-p]', box).forEach(function (p) { tops[p.getAttribute('data-p')] = p.offsetTop; });
    svg.innerHTML = R().ink.filter(function (k) { return k.book === b.id && k.ch === ch && !k.del && k.page == null; }).map(function (k) {
      var top = tops[k.p] != null ? tops[k.p] : 0;
      return '<path data-k="' + k.id + '" d="' + pathD(k.pts, top) + '" stroke="' + k.c + '" stroke-width="' + (k.w || 2.4) + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    }).join('');
  }
  function pathD(pts, dy) {
    var a = pts.split(',').map(Number); if (a.length < 4) return 'M' + a[0] + ' ' + (a[1] + dy) + ' l0.1 0';
    var d = 'M' + a[0] + ' ' + (a[1] + dy);
    for (var i = 2; i + 3 < a.length; i += 2) { var mx = (a[i] + a[i + 2]) / 2, my = (a[i + 1] + a[i + 3]) / 2 + dy; d += ' Q' + a[i] + ' ' + (a[i + 1] + dy) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1); }
    return d + ' L' + a[a.length - 2] + ' ' + (a[a.length - 1] + dy);
  }
  var mDraw = null;
  document.addEventListener('pointerdown', function (e) {
    var svg = e.target.closest && e.target.closest('#rdink'); if (!svg || O.ui.view !== 'reader') return;
    if (e.pointerType === 'touch' && O.S().penSeen) return;   // finger scrolls once a pen has been used
    var tool = ui.mtool || 'pen';
    if (tool === 'eraser') { var pth = e.target.closest('path[data-k]'); if (pth) eraseInk(pth.getAttribute('data-k')); e.preventDefault(); return; }
    var rc = svg.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
    var box = $('#rdtext'), anchor = 0, top = 0;
    $$('p[data-p]', box).forEach(function (p) { if (p.offsetTop <= y + 4) { anchor = +p.getAttribute('data-p'); top = p.offsetTop; } });
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('stroke', INK[ui.mcol || 0]); path.setAttribute('stroke-width', '2.4'); path.setAttribute('fill', 'none'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    mDraw = { svg: svg, rc: rc, path: path, pts: [Math.round(x), Math.round(y - top)], top: top, anchor: anchor, id: e.pointerId };
    try { svg.setPointerCapture(e.pointerId); } catch (x2) { }
    e.preventDefault();
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!mDraw || e.pointerId !== mDraw.id) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; if (!evs.length) evs = [e];
    evs.forEach(function (ev) {
      var x = Math.round(ev.clientX - mDraw.rc.left), y = Math.round(ev.clientY - mDraw.rc.top - mDraw.top), n = mDraw.pts.length;
      if ((x - mDraw.pts[n - 2]) * (x - mDraw.pts[n - 2]) + (y - mDraw.pts[n - 1]) * (y - mDraw.pts[n - 1]) < 4) return;
      mDraw.pts.push(x, y);
    });
    mDraw.path.setAttribute('d', pathD(mDraw.pts.join(','), mDraw.top));
  }, true);
  document.addEventListener('pointerup', function (e) {
    if (!mDraw || e.pointerId !== mDraw.id) return;
    var d = mDraw; mDraw = null;
    var b = curBook(), k = { id: O.rdId(), book: b.id, ch: (b.pos || {}).ch || 0, p: d.anchor, pts: d.pts.join(','), c: INK[ui.mcol || 0], w: 2.4, at: now() };
    R().ink.push(k); touch(k); ui.inkHist = (ui.inkHist || []).concat([k.id]);
    d.path.setAttribute('data-k', k.id);
  }, true);
  function eraseInk(id) { var k = R().ink.filter(function (x) { return x.id === id; })[0]; if (k) { k.del = true; touch(k); var p = $('path[data-k="' + id + '"]'); if (p) p.remove(); } }

  // ---- read aloud ----
  var ttsQ = null;
  function speak(text, done) {
    if (window.speechSynthesis && !(A().ttsSpeak)) {
      var u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = +(O.S().rdRate || 1); u.onend = function () { if (done) done(); }; u.onerror = function () { if (done) done(true); };
      speechSynthesis.cancel(); speechSynthesis.speak(u); return;
    }
    if (A().ttsSpeak) { var rid = 'tts' + now(); ttsCb[rid] = done; A().ttsSpeak(rid, text, String(O.S().rdRate || 1)); return; }
    O.toast('Read aloud isn\'t available on this device');
  }
  var ttsCb = {};
  App.onTts = function (rid, st) { var f = ttsCb[rid]; delete ttsCb[rid]; if (f) f(st !== 'done'); };
  function stopTts() { ui.tts = false; try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { } try { if (A().ttsStop) A().ttsStop(); } catch (e) { } $$('#rdtext p.reading').forEach(function (p) { p.classList.remove('reading'); }); }
  function listen() {
    if (ui.tts) { stopTts(); O.render(); return; }
    var b = curBook(); if (!b) return;
    ui.tts = true; ui.restore = false; O.render();
    var i = (b.pos || {}).p || 0;
    (function next() {
      if (!ui.tts || O.ui.view !== 'reader') return stopTts();
      var p = $('#rdtext p[data-p="' + i + '"]');
      if (!p) { stopTts(); var chs = parsed[b.id], ch = (b.pos || {}).ch || 0; if (chs && ch < chs.length - 1) { b.pos = { ch: ch + 1, p: 0 }; touch(b); ui.tts = true; O.render(); i = 0; setTimeout(next, 400); } return; }
      $$('#rdtext p.reading').forEach(function (x) { x.classList.remove('reading'); }); p.classList.add('reading');
      p.scrollIntoView({ block: 'center', behavior: 'smooth' });
      speak(p.textContent, function (err) { if (err) { stopTts(); O.render(); return; } i++; next(); });
    })();
  }

  // ---- previously… ----
  function maybeRecap(b) {
    var chs = parsed[b.id]; if (!chs || !b.pos || !O.hasAI()) return;
    var key = b.pos.ch + ':' + b.pos.p; if (b.recap && b.recap.key === key) return;
    var ps = [], ch = b.pos.ch, p = b.pos.p;
    while (ps.length < 14 && ch >= 0) { var c = chs[ch]; for (var i = (ch === b.pos.ch ? p : c.ps.length) - 1; i >= 0 && ps.length < 14; i--) ps.unshift(c.ps[i]); ch--; }
    if (ps.length < 3) return;
    ai('Recap for a reader returning to "' + b.title + '". In 1-2 short sentences, say what just happened in these pages (no spoilers beyond them). Reply JSON {"text":""}.\n' + ps.join('\n\n').slice(0, 6000)).then(function (o) { b.recap = { key: key, text: o.text, at: now() }; touch(b); if (O.ui.view === 'reading') O.render(); }, function () { });
  }

  // ======================= ASK THE BOOK + PEOPLE & TIMELINE =======================
  V.rask = function () {
    var b = curBook(); if (!b) return V.reading();
    var chs = parsed[b.id]; if (!chs && b.kind === 'text') { bookText(b).then(function () { if (O.ui.view === 'rask') O.render(); }); return '<div class="rdload shim">Opening the book…</div>'; }
    var chat = (ui.chat = ui.chat || {})[b.id] || [], pp = R().people[b.id];
    var h = '<div class="rdask"><div class="rdaskl">' + '<button class="btn small ghost" data-act="rdBackBook">' + IC.back + ' Back to the book</button>' + head('Ask the book', esc(b.title) + (b.kind === 'text' ? ' · answers only from what you\'ve read' : '')) +
      '<div class="rdchat">' + (chat.length ? chat.map(function (m) {
        if (m.q) return '<div class="rdqmsg">' + esc(m.q) + '</div>';
        return '<div class="rdamsg' + (m.wait ? ' shim' : '') + '">' + (m.wait ? 'Reading back through the book…' : esc(m.a).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + (m.refs && m.refs.length ? '<div class="chips" style="margin-top:8px">' + m.refs.map(function (r) { return '<button class="chip" data-act="rdJump" data-ch="' + r.ch + '" data-p="' + r.p + '">' + esc((chs && chs[r.ch] ? chs[r.ch].t : 'Ch ' + (r.ch + 1)).slice(0, 26)) + ' ¶' + (r.p + 1) + '</button>'; }).join('') + '</div>' : '')) + '</div>';
      }).join('') : '<div class="wempty">Ask anything: “Why did Athens go to war?”, “Who is Archidamus?”, “What does the author think about…”</div>') + '</div>' +
      '<div class="rdaskin"><input id="rdask" class="inp" placeholder="Ask anything about this book…" autocomplete="off" enterkeyhint="send"><button class="btn violet" data-act="rdAsk">Ask</button></div></div>';
    h += '<div class="rdaskr"><div class="card"><div class="wh"><span class="whi">' + I.people + '</span><b>People</b><span class="whr">' + (pp ? pp.people.length + ' so far' : '') + '</span></div>' +
      (pp ? pp.people.map(function (x) { return '<div class="rdppl"><span class="av">' + esc((x.name || '?')[0]) + '</span><div><b>' + esc(x.name) + '</b><small>' + esc(x.who) + '</small></div></div>'; }).join('') : '<div class="wempty">Orbit can list the people in the part you\'ve read.</div>') +
      '</div><div class="card"><div class="wh"><span class="whi">' + IC.timeline + '</span><b>Timeline</b><span class="whr">dates in the book</span></div>' +
      (pp && pp.timeline.length ? '<div class="rdtl">' + pp.timeline.map(function (x) { return '<div><i></i><b>' + esc(x.when) + '</b><small>' + esc(x.what) + '</small></div>'; }).join('') + '</div>' : '<div class="wempty">' + (pp ? 'No dates found yet.' : 'Dates from the book appear here.') + '</div>') +
      '</div><button class="btn line" data-act="rdPeople"' + (ui.ppBusy ? ' disabled' : '') + '>' + (ui.ppBusy ? 'Reading…' : (pp ? 'Update' : 'Build') + ' people &amp; timeline') + '</button></div>';
    return h + '</div>';
  };
  function readSoFar(b) {
    var chs = parsed[b.id] || [], pos = b.pos || { ch: 0, p: 0 }, out = [];
    chs.forEach(function (c, ci) { if (ci > pos.ch) return; c.ps.forEach(function (p, pi) { if (ci < pos.ch || pi <= pos.p + 2) out.push({ ch: ci, p: pi, t: p }); }); });
    return out;
  }
  function ask(q) {
    var b = curBook(); if (!b || !q) return;
    var chat = ui.chat[b.id] = ui.chat[b.id] || [];
    chat.push({ q: q }); var ans = { wait: true }; chat.push(ans); O.render();
    var ctx = '';
    if (b.kind === 'text') {
      var words = q.toLowerCase().match(/[a-z]{4,}/g) || [], all = readSoFar(b);
      var scored = all.map(function (x) { var t = x.t.toLowerCase(), s = 0; words.forEach(function (w) { if (t.indexOf(w) >= 0) s += 1 + (w.length > 6 ? 1 : 0); }); return { x: x, s: s }; }).filter(function (y) { return y.s > 0; }).sort(function (a, c) { return c.s - a.s; }).slice(0, 10).map(function (y) { return y.x; });
      if (!scored.length) scored = all.slice(-8);
      ctx = scored.map(function (x) { return '[ch' + x.ch + ' p' + x.p + '] ' + x.t.slice(0, 900); }).join('\n\n');
    } else ctx = (ui.pdfText || '').slice(0, 8000);
    ai('Answer the reader\'s question about "' + b.title + '" by ' + (b.author || 'the author') + ' using ONLY these passages from the part they have read. If the answer is not there, say so briefly. Plain clear English, 2-5 sentences, use **bold** for the key point. Reply JSON {"answer":"","refs":[{"ch":0,"p":0}]} (refs: the passages you used, max 3, from the [chN pM] tags).\nQUESTION: ' + q + '\nPASSAGES:\n' + ctx, { light: false, timeout: 40000 }).then(function (o) {
      ans.wait = false; ans.a = o.answer || ''; ans.refs = (o.refs || []).filter(function (r) { return r && isFinite(r.ch) && isFinite(r.p); }).slice(0, 3); if (O.ui.view === 'rask') O.render();
    }, function (er) { ans.wait = false; ans.a = 'Couldn\'t answer · ' + er.message; if (O.ui.view === 'rask') O.render(); });
  }
  function buildPeople() {
    var b = curBook(); if (!b) return;
    var all = b.kind === 'text' ? readSoFar(b) : [{ t: ui.pdfText || '' }];
    var step = Math.max(1, Math.floor(all.length / 60)), sample = all.filter(function (x, i) { return i % step === 0; }).map(function (x) { return x.t.slice(0, 500); }).join('\n').slice(0, 14000);
    ui.ppBusy = true; O.render();
    ai('From these passages of "' + b.title + '" (only the part already read), list the important real people and the dated events. Reply JSON {"people":[{"name":"","who":"one line: who they are in this book"}],"timeline":[{"when":"year or date as written, e.g. 431 BC","what":"short event"}]} (people max 12, timeline max 10, in time order). Only what the passages say.\n' + sample, { light: false, timeout: 45000 }).then(function (o) {
      ui.ppBusy = false; R().people[b.id] = { at: now(), people: o.people || [], timeline: o.timeline || [] }; O.rdSave(); if (O.ui.view === 'rask') O.render();
    }, function (er) { ui.ppBusy = false; O.toast('Couldn\'t build the list · ' + er.message); O.render(); });
  }

  // ======================= PDF READER (OAPEN) =======================
  var pdfLib = null, pdfDoc = {}, pageObs = null;
  function loadPdfJs() {
    if (pdfLib) return Promise.resolve(pdfLib);
    function sc(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
    return sc('vendor/pdf.worker.min.js').then(function () { return sc('vendor/pdf.min.js'); }).then(function () {
      pdfLib = window.pdfjsLib; pdfLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; return pdfLib;
    });
  }
  function pdfBytes(b) {
    var fn = fileName(b), b64 = A().rdGetB64 ? A().rdGetB64(fn) : '';
    if (!b64) { var t = O.rdFile.get(fn); if (t) return new TextEncoder().encode(t); return null; }
    var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
  }
  V.rpdf = function () {
    startClock();
    var b = curBook(); if (!b) return V.reading();
    var d = pdfDoc[b.id];
    if (!d) {
      if (!ui.pdfBusy) {
        ui.pdfBusy = true;
        Promise.all([ensureFile(b), loadPdfJs()]).then(function () {
          var bytes = pdfBytes(b); if (!bytes) throw new Error('The file is empty');
          return pdfLib.getDocument({ data: bytes, disableWorker: !window.Worker, isEvalSupported: false }).promise;
        }).then(function (doc) { ui.pdfBusy = false; pdfDoc[b.id] = doc; b.pages = doc.numPages; b.lastOpen = now(); touch(b); if (O.ui.view === 'rpdf') O.render(); },
          function (e) { ui.pdfBusy = false; ui.openErr = String(e && e.message || e); if (O.ui.view === 'rpdf') O.render(); });
      }
      return topbarPdf(b) + '<div class="rdload ' + (ui.openErr ? '' : 'shim') + '">' + (ui.openErr ? 'Couldn\'t open this PDF · ' + esc(ui.openErr) + ' <button class="btn small line" data-act="rdRetry">Try again</button>' : 'Downloading the book to this device…<span id="rdprog"></span>') + '</div>';
    }
    ui.openErr = '';
    var n = d.numPages, h = '';
    for (var i = 1; i <= n; i++) h += '<div class="pdfpg" data-pg="' + i + '"><canvas></canvas><svg class="pdfink" data-pg="' + i + '" xmlns="http://www.w3.org/2000/svg"></svg><span class="pdfno">' + i + '</span></div>';
    return '<div class="rdwrap theme-pdf">' + topbarPdf(b) + '<div class="pdfwrap" id="pdfwrap">' + h + '</div>' +
      '<div class="pdftools">' + [['off', 'Scroll'], ['pen', 'Pen'], ['hl', 'Highlighter'], ['eraser', 'Eraser']].map(function (t) { return '<button class="' + ((ui.ptool || 'off') === t[0] ? 'on' : '') + '" data-act="rdPTool" data-v="' + t[0] + '" aria-label="' + t[1] + '">' + (t[0] === 'off' ? '✋' : t[0] === 'pen' ? I.pen : t[0] === 'hl' ? IC.hl : IC.eraser) + '</button>'; }).join('') +
      INK.concat(['#E0B800']).map(function (c, i) { return '<button class="sw' + ((ui.pcol || 0) === i ? ' on' : '') + '" data-act="rdPCol" data-v="' + i + '" style="background:' + c + '" aria-label="colour"></button>'; }).join('') + '</div></div>';
  };
  function topbarPdf(b) {
    return '<div class="rdbarTop"><button class="iconbtn" data-act="go" data-view="reading" aria-label="Back">' + IC.back + '</button><div class="grow"><b>' + esc(b.title) + '</b><small>OAPEN · open access PDF · saved on this device' + (b.pages ? ' · ' + b.pages + ' pages' : '') + '</small></div><button class="btn small line" data-act="rdExplainPage">' + I.spark + ' Explain page</button><button class="btn small line" data-act="go" data-view="rask">' + IC.ask + '<span class="hidesm"> Ask</span></button></div>';
  }
  (O.afterRender = O.afterRender || []).push(function () {
    if (O.ui.view !== 'rpdf') { if (pageObs) { pageObs.disconnect(); pageObs = null; } return; }
    var b = curBook(), d = b && pdfDoc[b.id], wrap = $('#pdfwrap'); if (!d || !wrap) return;
    var w = Math.min(wrap.clientWidth - 24, 980);
    if (pageObs) pageObs.disconnect();
    var rendered = {};
    // size every page box first (A4-ish) so scrolling is stable, then render pages near the screen only
    d.getPage(1).then(function (pg) {
      var vp = pg.getViewport({ scale: 1 }), ratio = vp.height / vp.width;
      $$('.pdfpg', wrap).forEach(function (el) { el.style.width = w + 'px'; el.style.height = Math.round(w * ratio) + 'px'; });
      var target = $('.pdfpg[data-pg="' + ((b.pos && b.pos.page) || 1) + '"]', wrap); if (target && ui.restore !== false) scroller().scrollTop += target.getBoundingClientRect().top - 90;
      ui.restore = true;
      pageObs = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          var el = en.target, n = +el.getAttribute('data-pg');
          if (en.isIntersecting && !rendered[n]) { rendered[n] = true; renderPage(d, n, el, w); }
          else if (!en.isIntersecting && rendered[n] && Math.abs(n - ((b.pos && b.pos.page) || 1)) > 4) { rendered[n] = false; var c = $('canvas', el); c.width = c.height = 0; }
          if (en.isIntersecting && en.intersectionRatio > 0.4) { b.pos = { page: n }; b.pct = n / d.numPages; touch(b); }
        });
      }, { rootMargin: '800px 0px', threshold: [0, 0.4] });
      $$('.pdfpg', wrap).forEach(function (el) { pageObs.observe(el); });
    });
  });
  function renderPage(d, n, el, w) {
    d.getPage(n).then(function (pg) {
      var vp0 = pg.getViewport({ scale: 1 }), dpr = Math.min(2, window.devicePixelRatio || 1), sc = w / vp0.width, vp = pg.getViewport({ scale: sc * dpr });
      var c = $('canvas', el); c.width = vp.width; c.height = vp.height; c.style.width = w + 'px'; c.style.height = (vp.height / dpr) + 'px';
      pg.render({ canvasContext: c.getContext('2d'), viewport: vp });
      drawPdfInk(el, n);
    });
  }
  function drawPdfInk(el, n) {
    var svg = $('svg.pdfink', el), b = curBook(); if (!svg) return;
    var W = el.clientWidth, H = el.clientHeight; svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = R().ink.filter(function (k) { return k.book === b.id && k.page === n && !k.del; }).map(function (k) {
      var a = k.pts.split(',').map(Number), pts = []; for (var i = 0; i < a.length; i += 2) pts.push(Math.round(a[i] * W), Math.round(a[i + 1] * H));
      return '<path data-k="' + k.id + '" d="' + pathD(pts.join(','), 0) + '" stroke="' + k.c + '" stroke-width="' + (k.hl ? 16 : 2.4) + '" stroke-opacity="' + (k.hl ? 0.38 : 1) + '" fill="none" stroke-linecap="' + (k.hl ? 'butt' : 'round') + '" stroke-linejoin="round"/>';
    }).join('');
  }
  var pDraw = null;
  document.addEventListener('pointerdown', function (e) {
    var svg = e.target.closest && e.target.closest('svg.pdfink'); if (!svg || O.ui.view !== 'rpdf') return;
    var tool = ui.ptool || 'off'; if (tool === 'off' || (e.pointerType === 'touch' && O.S().penSeen)) return;
    if (tool === 'eraser') { var p = e.target.closest('path[data-k]'); if (p) eraseInk(p.getAttribute('data-k')); e.preventDefault(); return; }
    var rc = svg.getBoundingClientRect(), col = INK.concat(['#E0B800'])[ui.pcol || 0], hl = tool === 'hl';
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('stroke', col); path.setAttribute('stroke-width', hl ? 16 : 2.4); path.setAttribute('stroke-opacity', hl ? 0.38 : 1); path.setAttribute('fill', 'none'); path.setAttribute('stroke-linecap', hl ? 'butt' : 'round');
    svg.appendChild(path);
    pDraw = { svg: svg, rc: rc, path: path, pts: [e.clientX - rc.left, e.clientY - rc.top], hl: hl, col: col, id: e.pointerId, page: +svg.getAttribute('data-pg') };
    try { svg.setPointerCapture(e.pointerId); } catch (x) { }
    e.preventDefault();
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!pDraw || e.pointerId !== pDraw.id) return;
    (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).forEach(function (ev) { pDraw.pts.push(Math.round(ev.clientX - pDraw.rc.left), Math.round(ev.clientY - pDraw.rc.top)); });
    if (pDraw.hl) { var n = pDraw.pts.length; pDraw.pts[n - 1] = pDraw.pts[1]; }   // highlighter stays on the line
    pDraw.path.setAttribute('d', pathD(pDraw.pts.join(','), 0));
  }, true);
  document.addEventListener('pointerup', function (e) {
    if (!pDraw || e.pointerId !== pDraw.id) return;
    var d = pDraw; pDraw = null;
    var W = d.rc.width, H = d.rc.height, rel = []; for (var i = 0; i < d.pts.length; i += 2) rel.push((d.pts[i] / W).toFixed(4), (d.pts[i + 1] / H).toFixed(4));
    var b = curBook(), k = { id: O.rdId(), book: b.id, page: d.page, pts: rel.join(','), c: d.col, hl: d.hl, at: now() };
    R().ink.push(k); touch(k); d.path.setAttribute('data-k', k.id);
  }, true);
  function explainPage() {
    var b = curBook(), d = pdfDoc[b.id], n = (b.pos && b.pos.page) || 1; if (!d) return;
    d.getPage(n).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
      var text = tc.items.map(function (x) { return x.str; }).join(' ').replace(/\s+/g, ' ').trim();
      ui.pdfText = (ui.pdfText || '') + '\n' + text;
      if (!text) { O.toast('This page has no text to read'); return; }
      explainSheet(text.slice(0, 2400), null);
    });
  }

  // ======================= HIGHLIGHTS / WORDS / MARGIN NOTES =======================
  V.rhl = function () {
    var r = R(), f = ui.hlf = ui.hlf || { book: '', color: '', q: '' };
    var all = r.hl.filter(function (h) { return !h.del; }).sort(function (a, b) { return b.at - a.at; });
    var books = {}; all.forEach(function (h) { books[h.book] = (books[h.book] || 0) + 1; });
    var list = all.filter(function (h) { return (!f.book || h.book === f.book) && (!f.color || h.color === f.color) && (!f.q || (h.text + ' ' + (h.note || '')).toLowerCase().indexOf(f.q.toLowerCase()) >= 0); });
    var h = head('Highlights', all.length + ' highlight' + (all.length === 1 ? '' : 's') + ' from ' + Object.keys(books).length + ' book' + (Object.keys(books).length === 1 ? '' : 's'), f.book ? '<button class="btn small line" data-act="rdExport">' + (I.copy || '') + ' Export book</button>' : '');
    h += '<div class="rdfilters"><button class="chip' + (!f.book ? ' on' : '') + '" data-act="rdHlBook" data-v="">All books</button>' + Object.keys(books).map(function (k) { return '<button class="chip' + (f.book === k ? ' on' : '') + '" data-act="rdHlBook" data-v="' + k + '">' + esc(((r.books[k] || {}).title || 'Book').slice(0, 26)) + ' · ' + books[k] + '</button>'; }).join('') +
      '<span class="rdsep"></span>' + Object.keys(COLORS).map(function (k) { return '<button class="rdcol' + (f.color === k ? ' on' : '') + '" data-act="rdHlColor" data-v="' + k + '" style="background:' + COLORS[k] + '" aria-label="Filter by colour"></button>'; }).join('') +
      '<div class="rdsq sm">' + I.search + '<input id="rdhlq" placeholder="Search highlights" value="' + esc(f.q) + '" autocomplete="off"></div></div>';
    if (!list.length) return h + '<div class="empty"><b>No highlights yet.</b><p>Select text in a book, or drag your pen across a line, to highlight it.</p></div>';
    return h + '<div class="rdhlgrid">' + list.slice(0, 200).map(function (x) {
      var b = r.books[x.book] || {};
      return '<div class="rdhl"><div class="rdhlh"><i style="background:' + COLORS[x.color || 'y'] + '"></i>' + esc(b.title || '') + '<span class="grow"></span>' + O.fmtDay(O.sod(x.at)) + '</div><div class="rdhlt">“' + esc(x.text) + '”</div>' + (x.note ? '<div class="rdhln">' + I.note + ' <i>' + esc(x.note) + '</i></div>' : '') +
        '<div class="rdbtns"><button class="btn small line" data-act="rdHlOpen" data-id="' + x.id + '">Open in book</button><button class="btn small line" data-act="rdHlNote" data-id="' + x.id + '">Make a note</button><button class="btn small line" data-act="rdQuote" data-id="' + x.id + '">' + (I.img || '') + ' Quote card</button></div></div>';
    }).join('') + '</div>';
  };
  var BOX = [0, 1, 3, 7, 21, 60];
  V.rwords = function () {
    var r = R(), f = ui.wf || 'all', list = r.words.filter(function (w) { return !w.del; }).sort(function (a, b) { return b.at - a.at; });
    var due = list.filter(function (w) { return (w.due || 0) <= O.today0() && (w.box || 0) < 5; });
    var shown = list.filter(function (w) { return f === 'all' || (f === 'learning' ? (w.box || 0) < 4 : (w.box || 0) >= 4); });
    var h = head('Words', list.length + ' words from your reading', due.length ? '<button class="btn small violet" data-act="rdPractice">' + (I.play || '') + ' Practise ' + due.length + '</button>' : '');
    h += '<div class="chips" style="margin-bottom:10px">' + [['all', 'All ' + list.length], ['learning', 'Learning'], ['known', 'Known']].map(function (x) { return '<button class="chip' + (f === x[0] ? ' on' : '') + '" data-act="rdWf" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var pr = ui.practice;
    if (pr && pr.list.length) {
      var w = pr.list[pr.i];
      h += '<div class="card rdflash"><div class="rdk">PRACTICE · ' + (pr.i + 1) + ' OF ' + pr.list.length + '</div><div class="rdfw">' + esc(w.w) + '</div><div class="rdfc">“' + esc(w.ctx || '') + '”</div><div class="rdfb">' + esc((r.books[w.book] || {}).title || '') + '</div>' +
        (pr.show ? '<div class="rdfm">' + esc(w.here || w.meaning) + (w.here && w.meaning ? '<small>' + esc(w.meaning) + '</small>' : '') + '</div><div class="rdbtns"><button class="btn rdghost" data-act="rdGrade" data-v="0">Again</button><button class="btn rdghost" data-act="rdGrade" data-v="1">Hard</button><button class="btn violet" data-act="rdGrade" data-v="2">Got it</button></div>' : '<div class="rdbtns"><button class="btn violet" data-act="rdShow">Show meaning</button><button class="btn rdghost" data-act="rdPracticeEnd">Stop</button></div>') + '</div>';
    }
    if (!shown.length) return h + '<div class="empty"><b>No words yet.</b><p>Tap any word while reading, then <b>Save to Words</b>.</p></div>';
    return h + '<div class="rdwords">' + shown.map(function (x) {
      var st = (x.box || 0) >= 4 ? ['Known', '#0F8A5F'] : (x.box || 0) > 0 ? ['Learning', '#C98512'] : ['New', 'var(--link)'];
      return '<div class="rdword"><div class="grow"><b>' + esc(x.w) + '</b><small>' + esc(x.here || x.meaning || '') + '</small>' + (x.ctx ? '<i>“' + esc(x.ctx.slice(0, 140)) + '”</i>' : '') + '</div><em style="color:' + st[1] + '">' + st[0] + '</em><button class="iconbtn" data-act="rdWordDel" data-id="' + x.id + '" aria-label="Remove">' + I.close + '</button></div>';
    }).join('') + '</div>';
  };
  V.rmargin = function () {
    var r = R(), by = {};
    r.ink.filter(function (k) { return !k.del; }).forEach(function (k) { var key = k.book + '|' + (k.page != null ? 'p' + k.page : 'c' + k.ch); (by[key] = by[key] || []).push(k); });
    var th = r.hl.filter(function (h) { return !h.del && h.note; });
    var h = head('Margin notes', 'Everything you wrote while reading');
    var keys = Object.keys(by).sort(function (a, b) { return Math.max.apply(null, by[b].map(function (k) { return k.at; })) - Math.max.apply(null, by[a].map(function (k) { return k.at; })); });
    if (!keys.length && !th.length) return h + '<div class="empty"><b>Nothing yet.</b><p>Turn on <b>Margin</b> in a book and write beside the text with your pen.</p></div>';
    h += '<div class="rdmgrid">' + keys.map(function (key) {
      var ks = by[key], b = r.books[ks[0].book] || {}, chs = parsed[b.id], where = ks[0].page != null ? 'Page ' + ks[0].page : (chs && chs[ks[0].ch] ? chs[ks[0].ch].t : 'Part ' + (ks[0].ch + 1));
      var svg = ks[0].page != null ? '' : (function () {
        var minY = 1e9, maxY = -1e9, lines = ks.map(function (k) { var a = k.pts.split(',').map(Number), off = k.p * 80; for (var i = 1; i < a.length; i += 2) { minY = Math.min(minY, a[i] + off); maxY = Math.max(maxY, a[i] + off); } return { k: k, off: off }; });
        return '<svg viewBox="0 ' + (minY - 10) + ' 250 ' + Math.max(60, maxY - minY + 20) + '" class="rdmthumb">' + lines.map(function (l) { return '<path d="' + pathD(l.k.pts, l.off) + '" stroke="' + l.k.c + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>'; }).join('') + '</svg>';
      })();
      return '<button class="rdmn" data-act="rdMOpen" data-book="' + b.id + '" data-ch="' + (ks[0].ch != null ? ks[0].ch : '') + '" data-pg="' + (ks[0].page || '') + '"><b>' + esc(b.title || '') + '</b><small>' + esc(where) + ' · ' + ks.length + ' stroke' + (ks.length === 1 ? '' : 's') + '</small>' + svg + '</button>';
    }).join('') + '</div>';
    if (th.length) h += '<h3 class="rdh3">Thoughts on highlights</h3><div class="rdhlgrid">' + th.map(function (x) { return '<div class="rdhl"><div class="rdhlt sm">“' + esc(x.text) + '”</div><div class="rdhln">' + I.note + ' ' + esc(x.note) + '</div><div class="rdbtns"><button class="btn small line" data-act="rdHlOpen" data-id="' + x.id + '">Open in book</button></div></div>'; }).join('') + '</div>';
    return h;
  };
  function quoteCard(h) {
    var b = R().books[h.book] || {}, c = document.createElement('canvas'), W = 1080, H = 1080, x = c.getContext('2d');
    c.width = W; c.height = H;
    var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#221F47'); g.addColorStop(1, '#0D1022'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = COLORS[h.color || 'y']; x.fillRect(90, 140, 10, 560);
    x.fillStyle = '#fff'; x.font = '54px Georgia, serif';
    var words = ('“' + h.text + '”').split(' '), line = '', y = 200, lines = [];
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (x.measureText(t).width > 820) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    var fs = lines.length > 9 ? 40 : 54; x.font = fs + 'px Georgia, serif'; lines = []; line = '';
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (x.measureText(t).width > 820) { lines.push(line); line = w; } else line = t; }); if (line) lines.push(line);
    lines.slice(0, 14).forEach(function (l) { x.fillText(l, 140, y); y += fs * 1.35; });
    x.font = '600 32px sans-serif'; x.fillStyle = '#8FE3D2'; x.fillText((b.title || '').slice(0, 48), 140, Math.max(y + 60, 820));
    x.font = '28px sans-serif'; x.fillStyle = '#B9B6D3'; x.fillText(b.author || '', 140, Math.max(y + 106, 866));
    x.font = '24px sans-serif'; x.fillText('Orbit', W - 180, H - 70);
    var b64 = c.toDataURL('image/png').split(',')[1];
    if (A().fileSaveIncoming) { var p = A().fileSaveIncoming('Quote ' + (b.title || '').slice(0, 30).replace(/[^\w ]/g, '') + '.png', 'image/png', b64); O.toast('Quote card saved to Downloads/Orbit', { action: 'Open', onAction: function () { try { A().fileOpenPath(p, 'image/png'); } catch (e) { } } }); }
    else { var a = document.createElement('a'); a.href = 'data:image/png;base64,' + b64; a.download = 'quote.png'; a.click(); }
  }
  function exportBook(id) {
    var r = R(), b = r.books[id] || {}, hl = r.hl.filter(function (h) { return !h.del && h.book === id; }).sort(function (a, c) { return a.ch - c.ch || a.p - c.p; });
    var md = '# ' + (b.title || 'Book') + '\n' + (b.author ? '_' + b.author + '_\n' : '') + '\n' + hl.map(function (h) { return '> ' + h.text + (h.note ? '\n\n' + h.note : ''); }).join('\n\n') +
      '\n\n## Words\n' + r.words.filter(function (w) { return !w.del && w.book === id; }).map(function (w) { return '- **' + w.w + '** — ' + (w.here || w.meaning); }).join('\n');
    O.copyText(md, 'Highlights copied · paste anywhere');
    if (A().fileSaveIncoming) try { A().fileSaveIncoming((b.title || 'Book').slice(0, 40).replace(/[^\w ]/g, '') + ' highlights.md', 'text/markdown', btoa(unescape(encodeURIComponent(md)))); } catch (e) { }
  }
  function jumpTo(bookIdV, ch, p, page) {
    var b = R().books[bookIdV]; if (!b) return;
    O.ui.rdBook = b.id;
    if (page) { b.pos = { page: +page }; touch(b); O.go('rpdf'); return; }
    b.pos = { ch: +ch, p: +p || 0 }; touch(b); ui.forceRestore = true; O.go('reader');
    setTimeout(function () { var el = $('#rdtext p[data-p="' + (p || 0) + '"]'); if (el) { el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 2000); } }, 150);
  }

  // ======================= input + actions =======================
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'rdq' && e.key === 'Enter') { ui.q = e.target.value; search(); }
    if (e.target.id === 'rdask' && e.key === 'Enter' && e.target.value.trim()) { var q = e.target.value.trim(); e.target.value = ''; ask(q); }
    if (O.ui.view === 'reader' && !/INPUT|TEXTAREA/.test(e.target.tagName)) {
      var b = curBook(), chs = b && parsed[b.id], ch = b && b.pos ? b.pos.ch : 0;
      if (e.key === 'ArrowRight' && chs && ch < chs.length - 1) { b.pos = { ch: ch + 1, p: 0 }; touch(b); O.render(); scroller().scrollTop = 0; }
      if (e.key === 'ArrowLeft' && chs && ch > 0) { b.pos = { ch: ch - 1, p: 0 }; touch(b); O.render(); scroller().scrollTop = 0; }
    }
  });
  var qT = null;
  document.addEventListener('input', function (e) {
    if (e.target.id === 'rdq') { ui.q = e.target.value; var c = $('.rdsq .clearq'); if (c) c.hidden = !ui.q; clearTimeout(qT); qT = setTimeout(search, 700); }
    if (e.target.id === 'rdhlq') { ui.hlf.q = e.target.value; clearTimeout(qT); qT = setTimeout(function () { var pos = e.target.selectionStart; O.render(); var el = $('#rdhlq'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }, 350); }
  });
  function sheetPick(title, rows, cb) {
    var sc = O.sheet('<div class="sheethead"><b>' + title + '</b><button class="btn ghost" data-close>Close</button></div><div class="rdpick">' + rows.map(function (r, i) { return '<button data-i="' + i + '" class="' + (r.on ? 'on' : '') + '">' + r.h + '</button>'; }).join('') + '</div>');
    sc.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) return O.closeSheet(); var b = e.target.closest('[data-i]'); if (b) { O.closeSheet(); cb(+b.getAttribute('data-i')); } });
  }
  function aaSheet() {
    var pf = prefs();
    var sc = O.sheet('<div class="sheethead"><b>Text</b><button class="btn ghost" data-close>Done</button></div>' +
      '<div class="srow"><div class="sl"><b>Size</b></div><button class="btn small line" data-aa="size-">A−</button><b style="width:40px;text-align:center" id="aasz">' + pf.size + '</b><button class="btn small line" data-aa="size+">A+</button></div>' +
      '<div class="srow"><div class="sl"><b>Font</b></div><div class="chips"><button class="chip' + (pf.font === 'serif' ? ' on' : '') + '" data-aa="font-serif">Serif</button><button class="chip' + (pf.font === 'sans' ? ' on' : '') + '" data-aa="font-sans">Sans</button></div></div>' +
      '<div class="srow"><div class="sl"><b>Page</b></div><div class="chips">' + [['paper', 'Light'], ['sepia', 'Sepia'], ['night', 'Dark']].map(function (t) { return '<button class="chip' + (pf.theme === t[0] ? ' on' : '') + '" data-aa="theme-' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="srow"><div class="sl"><b>Line spacing</b></div><div class="chips">' + [[1.5, 'Tight'], [1.7, 'Normal'], [2, 'Roomy']].map(function (t) { return '<button class="chip' + (pf.lh === t[0] ? ' on' : '') + '" data-aa="lh-' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="srow"><div class="sl"><b>Tap a word to see its meaning</b></div><button class="tog' + (pf.tap ? ' on' : '') + '" data-aa="tap"><i></i></button></div>' +
      '<div class="srow"><div class="sl"><b>Pen drag highlights text</b><small>Drag the stylus along a line</small></div><button class="tog' + (pf.penHl ? ' on' : '') + '" data-aa="penHl"><i></i></button></div>' +
      '<div class="srow"><div class="sl"><b>Read-aloud speed</b></div><div class="chips">' + [['0.8', 'Slow'], ['1', 'Normal'], ['1.25', 'Fast']].map(function (t) { return '<button class="chip' + (String(O.S().rdRate || 1) === t[0] ? ' on' : '') + '" data-aa="rate-' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div></div>');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { O.closeSheet(); return; }
      var a = e.target.closest('[data-aa]'); if (!a) return; a = a.getAttribute('data-aa');
      if (a === 'size+') pf.size = Math.min(34, pf.size + 1); else if (a === 'size-') pf.size = Math.max(14, pf.size - 1);
      else if (a.indexOf('font-') === 0) pf.font = a.slice(5); else if (a.indexOf('theme-') === 0) pf.theme = a.slice(6); else if (a.indexOf('lh-') === 0) pf.lh = +a.slice(3);
      else if (a === 'tap' || a === 'penHl') pf[a] = !pf[a]; else if (a.indexOf('rate-') === 0) O.S().rdRate = +a.slice(5);
      savePos(); O.save(); O.closeSheet(); ui.forceRestore = true; O.render(); aaSheet();
    });
  }
  App.onReadProgress = function (name, pct) { var el = $('#rdprog'); if (el && pct >= 0) el.textContent = ' ' + pct + '%'; };
  O.rdOnMerge = function () { if (O.isReadView()) O.render(); };

  var prevAct = O.extraAct;
  O.extraAct = function (act, el, e) {
    var r = R(), b = curBook();
    switch (act) {
      case 'rdShelf': ui.shelf = el.getAttribute('data-v'); O.render(); return true;
      case 'rdSrc': ui.src = el.getAttribute('data-v'); search(); return true;
      case 'rdTopic': ui.topic = ui.topic === el.getAttribute('data-v') ? '' : el.getAttribute('data-v'); search(); return true;
      case 'rdClear': ui.q = ''; ui.topic = ''; ui.results = null; O.render(); var q = $('#rdq'); if (q) q.focus(); return true;
      case 'rdRead': O.rdOpenBook(ui.results[+el.getAttribute('data-i')]); return true;
      case 'rdWant': { var x = ui.results[+el.getAttribute('data-i')], id = bookId(x); if (!r.books[id]) { r.books[id] = { id: id, src: x.src, gid: x.gid, handle: x.handle, url: x.url, title: x.title, author: x.author, year: x.year, kind: x.src === 'gb' ? 'text' : 'pdf', shelf: 'want', added: now(), pct: 0 }; touch(r.books[id]); } O.toast('Added to Want to read', { tick: true }); O.render(); return true; }
      case 'rdOpen': O.ui.rdBook = el.getAttribute('data-id'); var bk = r.books[O.ui.rdBook]; O.go(bk && bk.kind === 'pdf' ? 'rpdf' : 'reader'); return true;
      case 'rdListen': if (el.getAttribute('data-id')) { O.ui.rdBook = el.getAttribute('data-id'); O.go('reader'); setTimeout(listen, 600); } else listen(); return true;
      case 'rdRetrySearch': search(); return true;
      case 'rdRetry': ui.openErr = ''; O.render(); return true;
      case 'rdCh': stopTts(); b.pos = { ch: +el.getAttribute('data-v'), p: 0 }; touch(b); O.render(); scroller().scrollTop = 0; return true;
      case 'rdFinish': b.shelf = 'done'; b.pct = 1; touch(b); O.toast('Finished! Well done.', { tick: true }); O.go('reading'); return true;
      case 'rdToc': { var chs = parsed[b.id] || []; sheetPick('Chapters', chs.map(function (c, i) { return { h: esc(c.t || 'Part ' + (i + 1)) + '<small>' + c.ps.length + ' paragraphs</small>', on: (b.pos || {}).ch === i }; }), function (i) { b.pos = { ch: i, p: 0 }; touch(b); O.render(); scroller().scrollTop = 0; }); return true; }
      case 'rdAa': aaSheet(); return true;
      case 'rdMargin': savePos(); prefs().margin = !prefs().margin; O.save(); ui.forceRestore = true; O.render(); return true;
      case 'rdMTool': ui.mtool = el.getAttribute('data-v'); $$('.rdmtools [data-act=rdMTool]').forEach(function (x) { x.classList.toggle('on', x === el); }); return true;
      case 'rdMCol': ui.mcol = +el.getAttribute('data-v'); ui.mtool = 'pen'; $$('.rdmtools .sw').forEach(function (x) { x.classList.toggle('on', x === el); }); return true;
      case 'rdMUndo': { var last = (ui.inkHist || []).pop(); if (last) eraseInk(last); return true; }
      case 'rdPTool': ui.ptool = el.getAttribute('data-v'); $$('.pdftools [data-act=rdPTool]').forEach(function (x) { x.classList.toggle('on', x === el); }); document.documentElement.classList.toggle('pdfdraw', ui.ptool !== 'off'); return true;
      case 'rdPCol': ui.pcol = +el.getAttribute('data-v'); $$('.pdftools .sw').forEach(function (x) { x.classList.toggle('on', x === el); }); if ((ui.ptool || 'off') === 'off' || ui.ptool === 'eraser') { ui.ptool = ui.pcol === 3 ? 'hl' : 'pen'; O.render(); } return true;
      case 'rdExplainPage': explainPage(); return true;
      case 'rdAsk': { var inp = $('#rdask'); if (inp && inp.value.trim()) { var qq = inp.value.trim(); inp.value = ''; ask(qq); } return true; }
      case 'rdPeople': buildPeople(); return true;
      case 'rdBackBook': O.go(b && b.kind === 'pdf' ? 'rpdf' : 'reader'); return true;
      case 'rdJump': jumpTo(b.id, el.getAttribute('data-ch'), el.getAttribute('data-p')); return true;
      case 'rdRevNext': ui.revI = (ui.revI || 0) + 1; var it = reviewItems(); if (ui.revI >= it.length) { ui.revI = 0; O.toast('Done for today', { tick: true }); } O.render(); return true;
      case 'rdHlOpen': { var h = r.hl.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (h) { var bb = r.books[h.book]; if (bb && !parsed[bb.id] && bb.kind === 'text') { O.ui.rdBook = bb.id; bookText(bb).then(function () { jumpTo(h.book, h.ch, h.p); }); } else jumpTo(h.book, h.ch, h.p); } return true; }
      case 'rdHlNote': { var h2 = r.hl.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (h2) makeNote([h2]); return true; }
      case 'rdQuote': { var h3 = r.hl.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (h3) quoteCard(h3); return true; }
      case 'rdHlBook': ui.hlf.book = el.getAttribute('data-v'); O.render(); return true;
      case 'rdHlColor': ui.hlf.color = ui.hlf.color === el.getAttribute('data-v') ? '' : el.getAttribute('data-v'); O.render(); return true;
      case 'rdExport': exportBook(ui.hlf.book); return true;
      case 'rdWf': ui.wf = el.getAttribute('data-v'); O.render(); return true;
      case 'rdPractice': ui.practice = { list: r.words.filter(function (w) { return !w.del && (w.due || 0) <= O.today0() && (w.box || 0) < 5; }).slice(0, 15), i: 0, show: false }; O.render(); return true;
      case 'rdShow': ui.practice.show = true; O.render(); return true;
      case 'rdPracticeEnd': ui.practice = null; O.render(); return true;
      case 'rdGrade': {
        var pr = ui.practice, w = pr.list[pr.i], g = +el.getAttribute('data-v');
        w.box = g === 0 ? 0 : g === 1 ? Math.max(1, w.box || 0) : Math.min(5, (w.box || 0) + 1); w.due = O.addDays(O.today0(), BOX[w.box] || 1); touch(w);
        pr.i++; pr.show = false; if (pr.i >= pr.list.length) { ui.practice = null; O.toast('Practice done', { tick: true }); } O.render(); return true;
      }
      case 'rdWordDel': { var wd = r.words.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (wd) { wd.del = true; touch(wd); O.render(); } return true; }
      case 'rdMOpen': { var bid = el.getAttribute('data-book'), bkk = r.books[bid]; if (!bkk) return true; if (bkk.kind === 'text' && !parsed[bid]) { O.ui.rdBook = bid; bookText(bkk).then(function () { jumpTo(bid, el.getAttribute('data-ch'), 0); }); } else jumpTo(bid, el.getAttribute('data-ch'), 0, el.getAttribute('data-pg')); return true; }
      case 'rdGoal': sheetPick('Daily reading goal', [10, 15, 20, 30, 45, 60].map(function (m) { return { h: m + ' minutes', on: r.stats.goal === m }; }), function (i) { r.stats.goal = [10, 15, 20, 30, 45, 60][i]; O.rdSave(); O.render(); }); return true;
    }
    return prevAct ? prevAct(act, el, e) : false;
  };
  // leaving the reader stops read-aloud and closes pop-ups
  (O.afterRender = O.afterRender || []).push(function () { if (O.ui.view !== 'reader') { if (ui.tts) stopTts(); hideTb(); closeCard(); } });
  O.rdReady = true;
})();
