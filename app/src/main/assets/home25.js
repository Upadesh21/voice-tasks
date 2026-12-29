/* Orbit 2.5 — Home as a board of widgets: your day, markets (CFD), market health, news, weather,
   books and more. Outside data comes through a small native "fetchUrl" with an allow-list. */
(function () {
  'use strict';
  var O = window.O, I = O.I, App = window.App;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = O.esc;
  function A() { return window.Android || {}; }
  var ICON = function (p) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
  I.chart = ICON('<path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/>');
  I.shield = ICON('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>');
  I.flag = ICON('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>');
  I.atom = ICON('<circle cx="12" cy="12" r="1.6" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>');
  I.news = ICON('<rect x="3" y="5" width="15" height="15" rx="2"/><path d="M18 9h3v9a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7M7 17h4"/>');
  I.quake = ICON('<path d="M2 12h4l2-5 3 10 3-7 2 4h6"/>');
  I.cash = ICON('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>');
  I.quote = ICON('<path d="M7 7h4v5H7c0 2 1 3 3 4M14 7h4v5h-4c0 2 1 3 3 4"/>');
  I.grid = ICON('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>');
  I.target = ICON('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>');
  I.heart = ICON('<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>');
  I.bookmark = ICON('<path d="M6 3h12v18l-6-4-6 4z"/>');
  I.resize = ICON('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>');
  I.rain = ICON('<path d="M7 15h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6.5 4.3 4.3 0 0 0 7 15z"/><path d="M8 18l-1 2M12 18l-1 2M16 18l-1 2"/>');
  var GREEN = 'var(--greenink)', RED = 'var(--red)', AMBER = 'var(--amber)';

  // ---------------- fetching ----------------
  function get(url, headers) {
    if (A().fetchUrl) return O.call('fetchUrl', [url, JSON.stringify(headers || {})], 30000);
    return fetch(url, { headers: headers || {} }).then(function (r) { return r.text().then(function (t) { return { ok: r.ok, body: t }; }); }).catch(function (e) { return { ok: false, body: String(e) }; });
  }
  function getJson(url, headers) { return get(url, headers).then(function (r) { if (!r.ok) throw new Error(r.body || 'failed'); return JSON.parse(r.body); }); }
  var F = O.feeds = (function () { try { return JSON.parse(localStorage.getItem('orbit-feeds') || '{}'); } catch (e) { return {}; } })();
  var busy = {}, saveT = null, drawT = null;
  function keep() { clearTimeout(saveT); saveT = setTimeout(function () { try { localStorage.setItem('orbit-feeds', JSON.stringify(F)); } catch (e) { } }, 500); }
  var lastDraw = 0;
  function redraw() {
    clearTimeout(drawT);
    drawT = setTimeout(function () {
      lastDraw = Date.now();
      if (O.ui.homeDrag) return;
      if ((O.ui.view === 'home' || O.ui.view === 'markets') && !O.ui.area && !$('.scrim')) O.render();
    }, Math.max(150, 1500 - (Date.now() - lastDraw)));
  }
  // load(key, ttl, fn): runs fn() when the cache is older than ttl minutes; fn resolves the data to keep.
  function load(key, ttl, fn, force) {
    var c = F[key];
    if (busy[key] || (!force && c && Date.now() - c.at < ttl * 60000)) return;
    if (!O.online()) return;
    busy[key] = true;
    Promise.resolve().then(fn).then(function (data) {
      busy[key] = false;
      var changed = !c || JSON.stringify(c.data) !== JSON.stringify(data) || c.err;
      F[key] = { at: Date.now(), data: data }; keep(); if (changed) redraw();
    }, function (e) {
      busy[key] = false;
      // failed: keep what we had and wait at least 5 minutes before trying again
      F[key] = { at: Date.now() - Math.max(0, ttl - 5) * 60000, data: c ? c.data : null, err: String(e && e.message || e) }; keep();
      if (!c || !c.err) redraw();
    });
  }
  function data(key) { return F[key] && F[key].data; }

  // ---------------- small helpers ----------------
  function zparts(ms, tz) {
    var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, weekday: 'short', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    return { h: +p.hour % 24, m: +p.minute, wd: p.weekday };
  }
  function fmtLocal(ms, withDay) { var d = new Date(ms), t = O.fmtTime(ms); if (!withDay) return t; var t0 = O.today0(), d0 = O.sod(ms); return (d0 === t0 ? 'Today' : d0 === O.addDays(t0, 1) ? 'Tomorrow' : O.WD[d.getDay()].slice(0, 3)) + ' ' + t; }
  function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'now' : m < 60 ? m + ' m' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; }
  function num(v, dp) { return (+v).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }); }
  function chg(cur, prev, dp) {
    if (prev == null || cur == null) return '';
    var d = cur - prev, p = prev ? d / prev * 100 : 0;
    return '<span style="color:' + (d >= 0 ? GREEN : RED) + ';font-weight:700">' + (d >= 0 ? '▲ +' : '▼ −') + Math.abs(p).toFixed(2) + '%</span>';
  }
  function spark(vals, w, h, color) {
    vals = (vals || []).filter(function (v) { return isFinite(v); });
    if (vals.length < 2) return '<svg width="' + w + '" height="' + h + '"></svg>';
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var pts = vals.map(function (v, i) { return [i * w / (vals.length - 1), h - 3 - (v - lo) / (hi - lo || 1) * (h - 6)]; });
    var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L');
    return '<svg class="spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + ' L' + w + ' ' + h + ' L0 ' + h + ' Z" fill="' + color + '" opacity=".12"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  }
  function ring(pct, size, inner, color) {
    var sw = Math.max(4, size / 10), r = (size - sw) / 2, c = 2 * Math.PI * r;
    return '<span class="wring" style="width:' + size + 'px;height:' + size + 'px"><svg width="' + size + '" height="' + size + '" aria-hidden="true"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="' + sw + '"/><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (color || 'var(--accent, #0B8574)') + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' + (c * Math.max(0, Math.min(1, pct))) + ' ' + c + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/></svg><span>' + (inner || '') + '</span></span>';
  }
  function head(icon, title, right, cls) { return '<div class="wh' + (cls ? ' ' + cls : '') + '"><span class="whi">' + icon + '</span><b>' + title + '</b><span class="whr">' + (right || '') + '</span></div>'; }
  function empty(msg, btn) { return '<div class="wempty">' + msg + (btn || '') + '</div>'; }
  function loading() { return '<div class="wempty shim">Loading…</div>'; }
  function geo() { var g = O.S().cityGeo; return g && g.lat ? g : { lat: 27.7172, lon: 85.324, name: 'Kathmandu' }; }

  // ---------------- MARKETS (OANDA CFD) ----------------
  var INST = [{ k: 'NAS100_USD', sym: 'NAS100', name: 'Nasdaq 100', dp: 1 }, { k: 'XAU_USD', sym: 'XAUUSD', name: 'Gold spot', dp: 2 }];
  function oKey() { try { return A().secretGet ? A().secretGet('oandaKey') || '' : O.S().oandaKeyDev || ''; } catch (e) { return ''; } }
  function oBase() { return O.S().oandaLive ? 'https://api-fxtrade.oanda.com' : 'https://api-fxpractice.oanda.com'; }
  function oget(path) { var k = oKey(); return getJson(oBase() + path, { Authorization: 'Bearer ' + k, 'Accept-Datetime-Format': 'UNIX' }); }
  function oAccount() {
    var s = O.S();
    if (s.oandaAcct) return Promise.resolve(s.oandaAcct);
    return oget('/v3/accounts').then(function (j) { var id = j.accounts && j.accounts[0] && j.accounts[0].id; if (!id) throw new Error('No OANDA account found'); s.oandaAcct = id; O.save(); return id; });
  }
  function loadMarkets(force) {
    if (oKey()) {
      load('mk', 0.4, function () {
        return oAccount().then(function (acct) {
          return Promise.all([oget('/v3/accounts/' + acct + '/pricing?instruments=' + INST.map(function (x) { return x.k; }).join(','))].concat(INST.map(function (x) { return oget('/v3/instruments/' + x.k + '/candles?granularity=D&count=3&price=M'); })));
        }).then(function (res) {
          var out = { src: 'oanda', live: true, items: {} };
          (res[0].prices || []).forEach(function (p) { var bid = +p.bids[0].price, ask = +p.asks[0].price; out.items[p.instrument] = { bid: bid, ask: ask, px: (bid + ask) / 2, spread: ask - bid, open: p.tradeable !== false, time: +p.time * 1000 || Date.now() }; });
          INST.forEach(function (x, i) {
            var c = res[i + 1].candles || [], it = out.items[x.k] || (out.items[x.k] = {});
            var cur = c[c.length - 1], prev = c.length > 1 ? c[c.length - 2] : null;
            if (cur) { it.hi = +cur.mid.h; it.lo = +cur.mid.l; it.o = +cur.mid.o; }
            if (prev) it.prev = +prev.mid.c;
          });
          var old = data('mk'); if (old && old.spark) out.spark = old.spark;
          return out;
        });
      }, force);
      load('mkspark', 5, function () {
        return Promise.all(INST.map(function (x) { return oget('/v3/instruments/' + x.k + '/candles?granularity=M15&count=96&price=M'); })).then(function (res) {
          var o = {}; INST.forEach(function (x, i) { o[x.k] = (res[i].candles || []).map(function (c) { return +c.mid.c; }); }); return o;
        });
      }, force);
      load('mksent', 30, function () {
        return oget('/v3/instruments/XAU_USD/positionBook').then(function (j) {
          var L = 0, S = 0; (j.positionBook && j.positionBook.buckets || []).forEach(function (b) { L += +b.longCountPercent; S += +b.shortCountPercent; });
          return L + S ? { goldLong: Math.round(L / (L + S) * 100) } : null;
        });
      });
    } else {
      // No OANDA key yet: cash index and gold from Yahoo (delayed), so the widget isn't empty
      load('mk', 2, function () {
        return Promise.all([yahoo('^NDX'), yahoo('GC=F')]).then(function (r) {
          return { src: 'yahoo', live: false, items: { NAS100_USD: r[0], XAU_USD: r[1] } };
        });
      }, force);
    }
  }
  function yahoo(sym) {
    return getJson('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?range=1d&interval=15m').then(function (j) {
      var r = j.chart.result[0], m = r.meta, closes = (r.indicators.quote[0].close || []).filter(function (v) { return v != null; });
      return { px: m.regularMarketPrice, prev: m.chartPreviousClose || m.previousClose, hi: m.regularMarketDayHigh, lo: m.regularMarketDayLow, spark: closes, time: (m.regularMarketTime || 0) * 1000 };
    });
  }
  function nySession() {
    var p = zparts(Date.now(), 'America/New_York'), mins = p.h * 60 + p.m, wk = ['Sat', 'Sun'].indexOf(p.wd) < 0;
    var openM = 9 * 60 + 30, closeM = 16 * 60;
    if (wk && mins >= openM && mins < closeM) { var l = closeM - mins; return 'NY open · ' + Math.floor(l / 60) + ' h ' + (l % 60) + ' m left'; }
    var until = wk && mins < openM ? openM - mins : null;
    if (until != null) return 'NY opens in ' + Math.floor(until / 60) + ' h ' + (until % 60) + ' m · ' + O.fmtTime(Date.now() + until * 60000);
    return 'NY closed · opens ' + (p.wd === 'Fri' || p.wd === 'Sat' ? 'Monday' : 'tomorrow') + ' ' + O.fmtTime(nextOpenLocal());
  }
  function nextOpenLocal() {
    for (var i = 1; i < 4 * 24 * 4; i++) { var t = Date.now() + i * 15 * 60000, p = zparts(t, 'America/New_York'); if (['Sat', 'Sun'].indexOf(p.wd) < 0 && p.h === 9 && p.m >= 30 && p.m < 45) return t - (p.m - 30) * 60000; }
    return Date.now();
  }
  function wMarkets(size) {
    var d = data('mk'), sp = data('mkspark') || {};
    if (!d) return head(I.chart, 'Markets · CFD') + (F.mk && F.mk.err ? empty('Couldn\'t load prices · ' + esc(F.mk.err.slice(0, 80))) : loading());
    var w = size >= 3 ? 150 : 110;
    var rows = INST.map(function (x, i) {
      var it = d.items[x.k] || {}, vals = sp[x.k] || it.spark || [];
      var up = it.prev == null || it.px >= it.prev;
      return '<div class="mkrow"' + (i ? ' style="border-top:1px solid var(--line2)"' : '') + '><div class="mks"><b>' + x.sym + '</b><small>' + x.name + '</small></div>' + spark(vals, w, 34, up ? GREEN : RED) +
        '<div class="mkp"><b>' + (it.px != null ? num(it.px, x.dp) : '—') + '</b>' + chg(it.px, it.prev) + '</div></div>';
    }).join('');
    var n = d.items.NAS100_USD || {};
    return head(I.chart, 'Markets · CFD', d.live ? '<i class="livedot"></i>Live · OANDA' : 'Delayed · connect OANDA') + rows +
      '<div class="mkfoot"><span>' + nySession() + '</span>' + (n.hi ? '<span>NAS H ' + num(n.hi, 0) + ' · L ' + num(n.lo, 0) + '</span>' : '') + '</div>' +
      (d.live ? '' : '<button class="wlink" data-act="oandaSetup">Connect OANDA for live CFD prices ›</button>');
  }

  // ---------------- MARKET HEALTH ----------------
  function loadHealth(force) {
    load('health', 3, function () {
      return Promise.all([yahoo('^VIX').catch(function () { return null; }), yahoo('DX-Y.NYB').catch(function () { return null; }), yahoo('^TNX').catch(function () { return null; }),
        getJson('https://production.dataviz.cnn.io/index/fearandgreed/graphdata', { Referer: 'https://edition.cnn.com/', Origin: 'https://edition.cnn.com' }).catch(function () { return null; })]).then(function (r) {
        var fg = r[3] && r[3].fear_and_greed;
        return { vix: r[0], dxy: r[1], tnx: r[2], fg: fg ? { score: Math.round(fg.score), rating: fg.rating, prev: Math.round(fg.previous_close) } : null };
      });
    }, force);
  }
  function gauge(v, size) {
    var cx = size / 2, cy = size / 2 + 4, r = size / 2 - 9, segs = [[0, 25, RED], [25, 45, '#E9884A'], [45, 55, '#C8C2B4'], [55, 75, '#7CC48E'], [75, 100, GREEN]], s = '';
    segs.forEach(function (g) {
      var a1 = Math.PI * (1 - g[0] / 100), a2 = Math.PI * (1 - g[1] / 100);
      s += '<path d="M' + (cx + r * Math.cos(a1)).toFixed(1) + ' ' + (cy - r * Math.sin(a1)).toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + (cx + r * Math.cos(a2)).toFixed(1) + ' ' + (cy - r * Math.sin(a2)).toFixed(1) + '" fill="none" stroke="' + g[2] + '" stroke-width="8"/>';
    });
    if (v != null) { var an = Math.PI * (1 - v / 100); s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + (r - 12) * Math.cos(an)).toFixed(1) + '" y2="' + (cy - (r - 12) * Math.sin(an)).toFixed(1) + '" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="4.5" fill="var(--ink)"/>'; }
    return '<svg width="' + size + '" height="' + (size / 2 + 12) + '" aria-hidden="true">' + s + '</svg>';
  }
  function healthVerdict(h) {
    if (!h) return null;
    var vix = h.vix && h.vix.px, fg = h.fg && h.fg.score, dxyUp = h.dxy && h.dxy.prev ? h.dxy.px > h.dxy.prev : null;
    var on = 0; if (vix != null) on += vix < 16 ? 1 : vix > 22 ? -1 : 0; if (fg != null) on += fg > 55 ? 1 : fg < 40 ? -1 : 0;
    var lean = on >= 1 ? 'Leaning risk-on.' : on <= -1 ? 'Leaning risk-off.' : 'Mixed.';
    var bits = [];
    if (vix != null) bits.push(vix < 16 ? 'volatility is low' : vix > 22 ? 'volatility is high' : 'volatility is normal');
    if (dxyUp != null) bits.push(dxyUp ? 'the dollar is firmer (often a headwind for gold)' : 'the dollar is softer (often a tailwind for gold)');
    return '<b>' + lean + '</b> ' + (bits.length ? bits.join(', ').replace(/^./, function (c) { return c.toUpperCase(); }) + '.' : '');
  }
  function wHealth() {
    var h = data('health'), sent = data('mksent');
    if (!h) return head(I.shield, 'Market health') + (F.health && F.health.err ? empty('Couldn\'t load · try later') : loading());
    function m(name, it, dp, note, suffix) {
      if (!it || it.px == null) return '<div class="hm"><small>' + name + '</small><b>—</b></div>';
      var d = it.prev != null ? it.px - it.prev : 0;
      return '<div class="hm"><small>' + name + '</small><span><b>' + num(it.px, dp) + (suffix || '') + '</b>' + (it.prev != null ? '<em style="color:' + (name === 'VIX' || name === 'DXY' || name === 'US 10Y' ? (d <= 0 ? GREEN : AMBER) : GREEN) + '">' + (d >= 0 ? '▲' : '▼') + ' ' + num(Math.abs(d), dp) + '</em>' : '') + '</span><i>' + note + '</i></div>';
    }
    var vix = h.vix && h.vix.px, fg = h.fg;
    return head(I.shield, 'Market health', 'updated ' + ago(F.health.at)) +
      '<div class="hgrid"><div class="hg">' + gauge(fg ? fg.score : null, 100) + '<b>' + (fg ? esc(String(fg.rating).replace(/^./, function (c) { return c.toUpperCase(); })) + ' · ' + fg.score : '—') + '</b><small>Fear &amp; Greed</small></div><div class="hms">' +
      m('VIX', h.vix, 1, vix == null ? '' : vix < 16 ? 'Calm' : vix > 22 ? 'Nervous' : 'Normal') + m('DXY', h.dxy, 1, 'US dollar') + m('US 10Y', h.tnx, 2, 'Yield', '%') +
      (sent && sent.goldLong != null ? '<div class="hm"><small>Traders long gold</small><span><b>' + sent.goldLong + '%</b></span><i>Retail · OANDA</i></div>' : '<div class="hm"><small>Fear &amp; Greed</small><span><b>' + (fg ? fg.prev : '—') + '</b></span><i>yesterday</i></div>') +
      '</div></div><div class="hverdict">' + (healthVerdict(h) || '') + '</div>';
  }

  // ---------------- BIG EVENTS ----------------
  function loadEvents() {
    load('events', 360, function () {
      return getJson('https://nfs.faireconomy.media/ff_calendar_thisweek.json').then(function (l) {
        return l.filter(function (e) { return e.country === 'USD' && (e.impact === 'High' || e.impact === 'Medium'); }).map(function (e) { return { t: e.title, at: Date.parse(e.date), imp: e.impact, f: e.forecast || '', p: e.previous || '' }; });
      });
    });
  }
  function wEvents(size) {
    var l = data('events');
    if (!l) return head(I.flag, 'Big events this week') + (F.events && F.events.err ? empty('Couldn\'t load the calendar') : loading());
    var up = l.filter(function (e) { return e.at > Date.now() - 2 * 3600e3; }).slice(0, size >= 3 ? 6 : 4);
    if (!up.length) return head(I.flag, 'Big events this week') + empty('Nothing big left this week.');
    return head(I.flag, 'Big events this week', 'Nepal time') + up.map(function (e, i) {
      var col = e.imp === 'High' ? RED : AMBER, past = e.at < Date.now();
      return '<div class="evrow' + (past ? ' past' : '') + '"' + (i ? ' style="border-top:1px solid var(--line2)"' : '') + '><i style="background:' + col + '"></i><div><b>' + esc(e.t) + '</b><small>' + fmtLocal(e.at, true) + (e.f ? ' · forecast ' + esc(e.f) : '') + '</small></div><em style="color:' + col + '">' + e.imp + '</em></div>';
    }).join('');
  }

  // ---------------- NEWS (RSS) ----------------
  var FEEDS = {
    ainews: { title: 'AI news', icon: 'spark', urls: ['https://news.google.com/rss/search?q=(Anthropic%20OR%20OpenAI%20OR%20%22Google%20Gemini%22%20OR%20Claude%20OR%20ChatGPT)%20when:2d&hl=en-US&gl=US&ceid=US:en'] },
    science: { title: 'Science', icon: 'atom', urls: ['https://www.sciencedaily.com/rss/top/science.xml', 'https://api.quantamagazine.org/feed/'] },
    restaurant: { title: 'Restaurant tech', icon: 'news', urls: ['https://news.google.com/rss/search?q=(%22restaurant%20technology%22%20OR%20%22restaurant%20POS%22%20OR%20%22self-ordering%20kiosk%22%20OR%20%22digital%20menu%20board%22)%20when:7d&hl=en-US&gl=US&ceid=US:en'] },
    nepal: { title: 'Nepal headlines', icon: 'news', urls: ['https://kathmandupost.com/rss', 'https://news.google.com/rss/search?q=Nepal%20when:1d&hl=en-US&gl=US&ceid=US:en'] }
  };
  function parseRss(xml, fallbackSrc) {
    var doc = new DOMParser().parseFromString(xml, 'text/xml'), out = [];
    $$('item, entry', doc).slice(0, 15).forEach(function (it) {
      var t = (it.querySelector('title') || {}).textContent || '', link = it.querySelector('link'), src = (it.querySelector('source') || {}).textContent || '';
      var href = link ? (link.getAttribute('href') || link.textContent) : '';
      var date = Date.parse((it.querySelector('pubDate, published, updated') || {}).textContent || '') || 0;
      t = t.replace(/\s+/g, ' ').trim();
      var m = / - ([^-]{2,40})$/.exec(t); if (m && (!src || src === m[1])) { src = src || m[1]; t = t.slice(0, m.index); }
      if (t) out.push({ t: t, u: href.trim(), s: src || fallbackSrc, at: date });
    });
    return out;
  }
  function loadNews(key) {
    var f = FEEDS[key];
    load('n_' + key, 30, function () {
      var i = 0;
      function next() {
        if (i >= f.urls.length) throw new Error('no news');
        var u = f.urls[i++], host = u.replace(/^https:\/\/(www\.|api\.)?/, '').split('/')[0].replace(/\.(com|org)$/, '').replace('news.google', 'Google News');
        return get(u).then(function (r) { if (!r.ok) return next(); var l = parseRss(r.body, host === 'sciencedaily' ? 'ScienceDaily' : host === 'quantamagazine' ? 'Quanta' : host === 'kathmandupost' ? 'Kathmandu Post' : host); return l.length ? l : next(); });
      }
      return next();
    });
  }
  function wNews(key, size) {
    var f = FEEDS[key], l = data('n_' + key), n = size >= 4 ? 6 : size >= 3 ? 4 : 3;
    var extra = key === 'science' ? wOnThisDay() : '';
    if (!l) return head(I[f.icon] || I.news, f.title) + (F['n_' + key] && F['n_' + key].err ? empty('Couldn\'t load news') : loading()) + extra;
    return head(I[f.icon] || I.news, f.title, O.hasAI() ? 'tap ✦ to explain' : '') + l.slice(0, n).map(function (x, i) {
      return '<div class="nwrow"' + (i ? ' style="border-top:1px solid var(--line2)"' : '') + '><button class="nwt" data-act="homeOpenUrl" data-url="' + esc(x.u) + '"><span class="nwsrc">' + esc(x.s) + '</span>' + esc(x.t) + '</button>' +
        '<span class="nwago">' + (x.at ? ago(x.at) : '') + '</span>' + (O.hasAI() ? '<button class="nwx" data-act="newsExplain" data-t="' + esc(x.t) + '" data-s="' + esc(x.s) + '" aria-label="Explain in two lines">✦</button>' : '') + '</div>';
    }).join('') + extra;
  }
  function explain(title, src) {
    var sc = O.sheet('<div class="sheethead"><b>' + I.spark + ' In two lines</b><button class="btn ghost" data-close>Close</button></div><div style="font-weight:700;font-size:15px;line-height:1.35">' + esc(title) + '</div><div class="answer shim" id="nwexp" style="margin-top:10px">Thinking…</div>');
    sc.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) O.closeSheet(); });
    O.ask('Explain this news headline to a busy reader in exactly two short plain-English sentences: what happened and why it matters. If you are not sure of details, say what the headline suggests without inventing facts. Respond with JSON {"text":""}.\nHeadline (' + src + '): ' + title, { timeout: 20000 }).then(function (r) {
      var el = $('#nwexp'); if (!el) return;
      el.classList.remove('shim');
      try { el.textContent = JSON.parse(window.Parser.aiText(r.body)).text; } catch (e) { el.textContent = r.ok ? 'Couldn\'t read the answer.' : O.friendlyError(r.kind); }
    });
  }

  // ---------------- ON THIS DAY (science) ----------------
  var SCI = /(discover|scien|astronom|physic|chemi|invent|patent|space|nasa|telescope|vaccin|element|theor|satellite|nobel|dna|planet|comet|x-ray|electr|radio|atom|microscop|evolution|spacecraft|moon|mars|orbit|engine|computer|internet|genome|penicillin|fossil|eclipse|rocket)/i;
  function loadOnThisDay() {
    var d = new Date(), key = 'otd';
    var stale = F.otd && F.otd.data && F.otd.data.day !== O.dayKey(O.today0());
    load(key, 6 * 60, function () {
      var mm = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
      return getJson('https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/events/' + mm + '/' + dd).then(function (j) {
        var l = (j.events || []).filter(function (e) { return SCI.test(e.text); });
        if (!l.length) l = j.events || [];
        var e = l[d.getFullYear() % Math.max(1, l.length)];
        return e ? { day: O.dayKey(O.today0()), year: e.year, text: e.text } : null;
      });
    }, stale && !(F.otd.err));
  }
  function wOnThisDay() {
    var o = data('otd');
    return o ? '<div class="otd"><b>On this day · ' + esc(o.year) + '</b><span>' + esc(o.text) + '</span></div>' : '';
  }

  // ---------------- WEATHER + AIR ----------------
  function loadWx2() {
    var g = geo();
    load('wx2', 60, function () {
      return Promise.all([getJson('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + g.lat + '&longitude=' + g.lon + '&current=us_aqi,pm2_5&timezone=auto').catch(function () { return null; }),
        getJson('https://api.open-meteo.com/v1/forecast?latitude=' + g.lat + '&longitude=' + g.lon + '&daily=sunrise,sunset&timezone=auto&forecast_days=1').catch(function () { return null; })]).then(function (r) {
        return { aqi: r[0] && r[0].current ? r[0].current.us_aqi : null, pm: r[0] && r[0].current ? r[0].current.pm2_5 : null, rise: r[1] && r[1].daily ? r[1].daily.sunrise[0] : null, set: r[1] && r[1].daily ? r[1].daily.sunset[0] : null };
      });
    });
    if (O.loadWeather && !wxAsked) { wxAsked = true; O.loadWeather().then(function (w) { if (w && w.data && !wxShown) { wxShown = true; redraw(); } }); setTimeout(function () { wxAsked = false; }, 10 * 60000); }
  }
  var wxAsked = false, wxShown = false;
  function aqiInfo(v) { return v == null ? null : v <= 50 ? ['Good', 'var(--greenbg)', 'var(--greenink)'] : v <= 150 ? [v <= 100 ? 'Moderate' : 'Sensitive', 'var(--amberbg)', 'var(--amber)'] : [v <= 200 ? 'Unhealthy' : 'Very unhealthy', 'var(--coralbg)', 'var(--coralink)']; }
  function wWeather(size) {
    var w = O.weather, x = data('wx2') || {};
    if (!w || !w.data || !w.data.current) return head(I.cloud, 'Weather') + (O.S().city ? loading() : empty('Set your city in Settings › Notes & weather.'));
    var c = w.data.current, d = w.data.daily, hr = w.data.hourly, info = O.wx ? O.wx(c.weather_code, c.is_day) : { label: '' };
    var now = Date.now(), hours = [];
    if (hr) for (var i = 0; i < hr.time.length && hours.length < (size >= 3 ? 8 : 6); i++) { var t = Date.parse(hr.time[i]); if (t >= now - 3600e3 && (hours.length === 0 || (t - Date.parse(hr.time[i - 1] || hr.time[i])) >= 0)) { if (hours.length === 0 || i % 2 === 0) hours.push({ t: t, v: hr.temperature_2m[i], p: hr.precipitation_probability ? hr.precipitation_probability[i] : 0, code: hr.weather_code[i], day: hr.is_day ? hr.is_day[i] : 1 }); } }
    var rain = null; if (hr) for (var j = 0; j < hr.time.length; j++) { var tj = Date.parse(hr.time[j]); if (tj > now && tj < now + 24 * 3600e3 && (hr.precipitation_probability[j] || 0) >= 50) { rain = tj; break; } }
    var aq = aqiInfo(x.aqi);
    return head(I.cloud, esc(w.name || O.S().city), O.fmtDay(O.today0())) +
      '<div class="wxnow"><b>' + Math.round(c.temperature_2m) + '°</b><div><span>' + esc(info.label || '') + ' · feels ' + Math.round(c.apparent_temperature) + '°</span><small>H ' + Math.round(d.temperature_2m_max[0]) + '° · L ' + Math.round(d.temperature_2m_min[0]) + '°</small></div>' +
      (aq ? '<div class="aqi" style="background:' + aq[1] + ';color:' + aq[2] + '"><small>AIR</small><b>' + x.aqi + '</b><small>' + aq[0] + '</small></div>' : '') + '</div>' +
      '<div class="wxhrs">' + hours.map(function (h0) { var inf = O.wx ? O.wx(h0.code, h0.day) : null; return '<div><small>' + (h0.t - now < 3600e3 ? 'Now' : O.fmtTime(h0.t).replace(':00', '')) + '</small><span>' + (inf && O.wxIcon ? O.wxIcon(inf.icon, 16) : '') + '</span><b>' + Math.round(h0.v) + '°</b></div>'; }).join('') + '</div>' +
      (rain ? '<div class="wxrain">' + I.rain + ' Rain likely from ' + fmtLocal(rain, true) + '</div>' : '') +
      (x.rise ? '<div class="wxsun"><span>Sunrise ' + O.fmtTime(Date.parse(x.rise)) + '</span><span>Sunset ' + O.fmtTime(Date.parse(x.set)) + '</span></div>' : '');
  }

  // ---------------- EARTHQUAKES ----------------
  function loadQuakes() {
    var g = geo();
    load('quakes', 60, function () {
      return getJson('https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time&limit=4&minmagnitude=3.5&maxradiuskm=400&latitude=' + g.lat + '&longitude=' + g.lon + '&starttime=' + new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10)).then(function (j) {
        return (j.features || []).map(function (f) { var c = f.geometry.coordinates; return { m: f.properties.mag, place: f.properties.place, at: f.properties.time, km: Math.round(dist(g.lat, g.lon, c[1], c[0])) }; });
      });
    });
  }
  function dist(a, b, c, d) { var R = 6371, x = (c - a) * Math.PI / 180, y = (d - b) * Math.PI / 180, h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(y / 2) * Math.sin(y / 2); return 2 * R * Math.asin(Math.sqrt(h)); }
  function wQuakes() {
    var l = data('quakes');
    if (!l) return head(I.quake, 'Earthquakes nearby') + loading();
    if (!l.length) return head(I.quake, 'Earthquakes nearby', '7 days') + empty('None above M 3.5 within 400 km this week.');
    return head(I.quake, 'Earthquakes nearby', '7 days · USGS') + l.slice(0, 3).map(function (q) { return '<div class="qkrow"><b style="color:' + (q.m >= 5 ? RED : AMBER) + '">M ' + q.m.toFixed(1) + '</b><div><span>' + esc(String(q.place || '').replace(/^\d+ km [NSEW]+ of /, '')) + '</span><small>' + ago(q.at) + ' ago · ' + q.km + ' km away</small></div></div>'; }).join('');
  }

  // ---------------- USD → NPR ----------------
  function loadNpr() {
    load('npr', 180, function () {
      var to = new Date(), from = new Date(Date.now() - 6 * 86400e3), f = function (d) { return d.toISOString().slice(0, 10); };
      return getJson('https://www.nrb.org.np/api/forex/v1/rates?page=1&per_page=10&from=' + f(from) + '&to=' + f(to)).then(function (j) {
        var p = (j.data && j.data.payload) || [];
        var rate = function (day) { var r = day && (day.rates || []).filter(function (x) { return x.currency.iso3 === 'USD'; })[0]; return r ? { buy: +r.buy / (+r.currency.unit || 1), sell: +r.sell / (+r.currency.unit || 1), date: day.date } : null; };
        p.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        return { now: rate(p[0]), prev: rate(p[1]) };
      });
    });
  }
  function wNpr() {
    var d = data('npr');
    if (!d || !d.now) return head(I.cash, 'USD → NPR') + (F.npr && F.npr.err ? empty('Couldn\'t load today\'s rate') : loading());
    var diff = d.prev ? d.now.buy - d.prev.buy : 0;
    return head(I.cash, 'USD → NPR', 'Nepal Rastra Bank') + '<div class="nprnow"><b>Rs ' + d.now.buy.toFixed(2) + '</b>' + (d.prev ? '<em style="color:' + (diff >= 0 ? GREEN : RED) + '">' + (diff >= 0 ? '▲ ' : '▼ ') + Math.abs(diff).toFixed(2) + '</em>' : '') + '</div>' +
      '<div class="nprconv"><label class="sr" for="nprin">US dollars</label>$<input id="nprin" inputmode="decimal" value="' + esc(O.S().nprAmt || 100) + '"><span>= Rs <b id="nprout">' + num((+(O.S().nprAmt || 100)) * d.now.buy, 0) + '</b></span></div><small class="wsmall">Buying rate · sell Rs ' + d.now.sell.toFixed(2) + ' · ' + esc(d.now.date) + '</small>';
  }

  // ---------------- ENGLISH PHRASE ----------------
  var PHRASES = [
    ['Let me circle back on that.', 'I\'ll reply later after checking.', 'Good question, Ram. Let me circle back on that by Friday.'],
    ['Just to clarify…', 'Making sure you understood correctly.', 'Just to clarify, do you want the kiosk on Tuesday or Wednesday?'],
    ['I\'ll keep you posted.', 'I\'ll update you when something changes.', 'The fix is in testing. I\'ll keep you posted.'],
    ['Could you walk me through it?', 'Please explain it step by step.', 'Could you walk me through how the order failed?'],
    ['That makes sense.', 'I understand and agree.', 'That makes sense. Let\'s go with the $100 plan.'],
    ['Let\'s touch base next week.', 'Let\'s talk again briefly next week.', 'Let\'s touch base next week after the launch.'],
    ['I\'m on it.', 'I\'m already working on it.', 'The printer issue? I\'m on it.'],
    ['What would work best for you?', 'Politely asking their preference.', 'What time would work best for you on Monday?'],
    ['I appreciate your patience.', 'Thank you for waiting.', 'I appreciate your patience while we fix the menu.'],
    ['Does that work for you?', 'Asking if they agree.', 'We can install at 10 AM. Does that work for you?'],
    ['Let\'s get on the same page.', 'Let\'s agree on the facts.', 'Before the call, let\'s get on the same page about pricing.'],
    ['It slipped through the cracks.', 'It was forgotten by mistake.', 'Sorry, your email slipped through the cracks.'],
    ['Going forward…', 'From now on.', 'Going forward, reports will come on the 1st of each month.'],
    ['I\'ll loop in Nischal.', 'I\'ll add Nischal to the conversation.', 'This is a web issue, so I\'ll loop in Nischal.'],
    ['Can we push it to Thursday?', 'Can we move it later to Thursday?', 'Something came up. Can we push it to Thursday?'],
    ['Happy to help.', 'A friendly way to say "no problem".', 'Thanks for the quick reply! — Happy to help.'],
    ['Quick heads-up…', 'A short early warning.', 'Quick heads-up: the site will be down for 10 minutes tonight.'],
    ['Let me know if you have any questions.', 'A polite way to end a message.', 'The guide is attached. Let me know if you have any questions.'],
    ['We\'re on track.', 'Things are going to plan.', 'The launch is on Monday and we\'re on track.'],
    ['That\'s a fair point.', 'You are right about that.', 'That\'s a fair point. Let me check the numbers again.'],
    ['I\'ll get back to you by end of day.', 'You\'ll get an answer today.', 'I\'ll get back to you by end of day with the quote.'],
    ['Let\'s take this offline.', 'Let\'s discuss this separately later.', 'This needs more detail. Let\'s take this offline.'],
    ['Just following up on…', 'A polite reminder.', 'Just following up on the contract we sent on Monday.'],
    ['Thanks for flagging this.', 'Thank you for pointing out the problem.', 'Thanks for flagging this, Kiran. We\'ll fix it today.'],
    ['From my end…', 'From my side.', 'From my end, everything is ready for the install.'],
    ['Bear with me.', 'Please wait a moment.', 'Bear with me while I pull up your account.'],
    ['It\'s a win-win.', 'Good for both sides.', 'Online ordering saves you fees and gets more orders. It\'s a win-win.'],
    ['Let\'s keep it simple.', 'No need to make it complicated.', 'Let\'s keep it simple: one price, everything included.'],
    ['I hear you.', 'I understand your concern.', 'I hear you. The delay isn\'t acceptable and we\'re fixing it.'],
    ['Sounds like a plan.', 'I agree with that idea.', 'Call at 8 PM, demo on Friday? Sounds like a plan.']
  ];
  function wPhrase() {
    var p = PHRASES[(Math.floor(O.today0() / 86400000)) % PHRASES.length];
    return head(I.quote, 'English phrase of the day') + '<div class="phr">“' + esc(p[0]) + '”</div><div class="phm">' + esc(p[1]) + '</div><div class="phe">' + esc(p[2]) + '</div>';
  }

  // ---------------- HOLIDAYS ----------------
  function loadHolidays() {
    var y = new Date().getFullYear();
    load('hol', 24 * 60, function () {
      var one = function (cc) { return getJson('https://date.nager.at/api/v3/PublicHolidays/' + y + '/' + cc).catch(function () { return []; }); };
      var nxt = function (cc) { return getJson('https://date.nager.at/api/v3/PublicHolidays/' + (y + 1) + '/' + cc).catch(function () { return []; }); };
      return Promise.all([one('US'), nxt('US'), one('NP'), nxt('NP')]).then(function (r) {
        var l = [];
        r.forEach(function (arr, i) { (arr || []).forEach(function (h) { if (!h.counties || i > 1) l.push({ d: h.date, n: h.name, c: i < 2 ? 'US' : 'NP' }); }); });
        return l;
      });
    });
  }
  function wHolidays() {
    var l = data('hol');
    if (!l) return head(I.cal || I.flag, 'Holidays') + loading();
    var today = O.dayKey(O.today0()), up = l.filter(function (h) { return h.d >= today; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(0, 3);
    if (!up.length) return head(I.cal || I.flag, 'Holidays') + empty('No holidays found.');
    return head(I.cal || I.flag, 'Holidays') + up.map(function (h) { var dt = new Date(h.d + 'T00:00:00'); return '<div class="holrow"><b>' + O.WD[dt.getDay()].slice(0, 3) + ' ' + dt.getDate() + ' ' + O.MO[dt.getMonth()].slice(0, 3) + '</b><span>' + esc(h.n) + '</span><em class="' + (h.c === 'US' ? 'us' : 'np') + '">' + (h.c === 'US' ? 'US clients closed' : 'Nepal') + '</em></div>'; }).join('');
  }

  // ---------------- YOUR DAY ----------------
  function nextItem() {
    var now = Date.now(), list = [];
    (O.calEventsBetween ? O.calEventsBetween(now - 10 * 60000, now + 36 * 3600e3) : []).forEach(function (e) { if (e.start > now - 10 * 60000) list.push({ kind: 'meet', at: e.start, title: e.title || e.summary, link: e.link || e.hangoutLink || '', meta: e.where || '' }); });
    O.open().filter(function (t) { return t.due && O.hasTime(t) && t.due > now - 15 * 60000 && t.due < now + 36 * 3600e3; }).forEach(function (t) { list.push({ kind: 'task', at: t.due, title: t.title, id: t.id, meta: O.areaLabel(t) }); });
    list.sort(function (a, b) { return a.at - b.at; });
    return list;
  }
  function wNext() {
    var l = nextItem(), x = l[0];
    if (!x) {
      var top = O.open().filter(function (t) { return t.due && t.due < O.addDays(O.today0(), 1); }).sort(O.byDue)[0];
      return '<div class="nxk">' + (I.clock || '') + ' NEXT UP</div><div class="nxt">' + (top ? esc(top.title) : 'Nothing scheduled') + '</div><div class="nxm">' + (top ? esc(O.areaLabel(top) || '') : 'Enjoy the space, or plan your day.') + '</div>' +
        '<div class="nxb">' + (top ? '<button class="btn small violet" data-act="open" data-id="' + top.id + '">Open</button>' : '<button class="btn small violet" data-act="planDay">Plan my day</button>') + '</div>';
    }
    var mins = Math.round((x.at - Date.now()) / 60000), when = mins <= 0 ? 'NOW' : mins < 60 ? 'IN ' + mins + ' MIN' : mins < 24 * 60 ? 'IN ' + Math.floor(mins / 60) + ' H ' + (mins % 60) + ' M' : 'TOMORROW';
    var et = O.zoneTime ? ' · ' + O.zoneTime(x.at, 'et') + ' ET' : '';
    var then = l[1];
    return '<div class="nxk">' + (I.clock || '') + ' NEXT UP · ' + when + '</div><div class="nxt">' + esc(x.title) + '</div><div class="nxm">' + fmtLocal(x.at, true) + et + (x.meta ? ' · ' + esc(x.meta) : '') + '</div>' +
      '<div class="nxb">' + (x.kind === 'meet' && x.link ? '<button class="btn small violet" data-act="homeOpenUrl" data-url="' + esc(x.link) + '">' + (I.play || '') + ' Join</button>' : x.id ? '<button class="btn small violet" data-act="open" data-id="' + x.id + '">Open</button>' : '') + '<button class="btn small nxghost" data-act="focus">' + (I.focus || '') + ' Focus</button></div>' +
      (then ? '<div class="nxthen">Then · <b>' + esc(then.title) + '</b> · ' + fmtLocal(then.at) + '</div>' : '');
  }
  function wProgress() {
    var st = O.dayStats ? O.dayStats(O.today0()) : { done: 0, planned: 0, focus: 0 }, pct = st.planned ? st.done / st.planned : 0;
    var big = O.open().filter(function (t) { return t.due && t.due < O.addDays(O.today0(), 1); }).sort(function (a, b) { return (b.priority || 0) - (a.priority || 0) || (b.minutes || 0) - (a.minutes || 0); })[0];
    return head(I.target, 'Today') + '<div class="pgrow">' + ring(pct, 66, '<b>' + Math.round(pct * 100) + '%</b>') + '<div><b>' + st.done + ' of ' + st.planned + ' done</b><span>' + (st.focus ? O.fmtDur(st.focus) + ' focused' : 'No focus yet') + '</span>' + (big ? '<span>Next big one: ' + esc(big.title.length > 34 ? big.title.slice(0, 33) + '…' : big.title) + '</span>' : '') + '</div></div>';
  }
  function wFocus() {
    return head(I.focus || I.target, 'Focus') + '<div class="focw"><b>' + (O.S().focusMins || 25) + ' min</b><span>One task, no distractions.</span><button class="btn small violet" data-act="focus">' + (I.play || '') + ' Start</button></div>';
  }
  function wHours() {
    var now = Date.now(), p = zparts(now, 'Asia/Kathmandu'), nowH = p.h + p.m / 60;
    function band(label, tz) {
      // office 9:00–17:00 in tz, shown on the Kathmandu 24 h line
      var segs = [], d0 = O.today0();
      for (var off = -1; off <= 1; off++) {
        for (var h = 0; h < 24; h++) {
          var t = d0 + off * 86400e3 + h * 3600e3, zp = zparts(t, tz);
          if (zp.h >= 9 && zp.h < 17 && ['Sat', 'Sun'].indexOf(zp.wd) < 0) { var lp = zparts(t, 'Asia/Kathmandu'), start = (t - d0) / 3600e3; if (start >= -1 && start < 24) segs.push(start); }
        }
      }
      var bars = segs.map(function (s) { return '<i style="left:' + (Math.max(0, s) / 24 * 100).toFixed(2) + '%;width:' + (100 / 24 + .2).toFixed(2) + '%"></i>'; }).join('');
      return '<div class="hrrow"><span>' + label + '</span><div class="hrbar ' + label.toLowerCase() + '">' + bars + '<em style="left:' + (nowH / 24 * 100).toFixed(2) + '%"></em></div></div>';
    }
    var et = zparts(now, 'America/New_York'), pt = zparts(now, 'America/Los_Angeles');
    var etOpen = et.h >= 9 && et.h < 17 && ['Sat', 'Sun'].indexOf(et.wd) < 0, ptOpen = pt.h >= 9 && pt.h < 17 && ['Sat', 'Sun'].indexOf(pt.wd) < 0;
    var line = etOpen ? '<b>US East offices open</b>' + (ptOpen ? ' · West open too' : ' · West opens ' + O.fmtTime(now + ((9 - pt.h) * 60 - pt.m) * 60000)) : '<b>US offices closed</b> · East opens ' + O.fmtTime(nextOpenAt('America/New_York'));
    return head(I.globe || I.clock, 'US work hours', 'on your clock') + band('ET', 'America/New_York') + band('PT', 'America/Los_Angeles') +
      '<div class="hrticks"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div><div class="hrline">' + line + '</div>';
  }
  function nextOpenAt(tz) { for (var i = 1; i < 4 * 24 * 4; i++) { var t = Date.now() + i * 15 * 60000, z = zparts(t, tz); if (z.h === 9 && z.m < 15 && ['Sat', 'Sun'].indexOf(z.wd) < 0) return t - z.m * 60000; } return Date.now(); }
  function wWaiting() {
    var l = O.open().filter(function (t) { return t.waiting && t.person; }).sort(function (a, b) { return (a.created || 0) - (b.created || 0); }).slice(0, 4);
    if (!l.length) return head(I.people, 'Waiting on') + empty('Nobody owes you anything right now.');
    return head(I.people, 'Waiting on', l.length + (l.length === 1 ? ' person' : ' people')) + l.map(function (t, i) {
      var days = Math.max(0, Math.round((O.today0() - O.sod(t.created || Date.now())) / 86400000)), col = days >= 3 ? RED : days >= 1 ? AMBER : 'var(--muted)';
      return '<div class="wtrow"' + (i ? ' style="border-top:1px solid var(--line2)"' : '') + '><span class="av">' + esc(t.person[0]) + '</span><button class="wtt" data-act="open" data-id="' + t.id + '"><b>' + esc(t.person) + '</b><small>' + esc(t.title) + '</small></button><em style="color:' + col + '">' + (days ? days + ' day' + (days > 1 ? 's' : '') : 'today') + '</em>' +
        (I.wa ? '<button class="wtwa" data-act="nudge" data-name="' + esc(t.person) + '" data-id="' + t.id + '" aria-label="Nudge on WhatsApp">' + I.wa + '</button>' : '') + '</div>';
    }).join('');
  }
  function wReview() {
    var r = (O.data.review || []).filter(function (x) { return !x.done; }), c = function (k) { return r.filter(function (x) { return x.kind === k; }).length; };
    var inbox = O.open().filter(function (t) { return t.inbox; }).length;
    var cells = [['wa', c('wa'), 'WhatsApp', 'waReview'], ['maillabel', c('mail'), 'Gmail', 'inbox'], ['img', c('image'), 'Photos', 'inbox'], ['inbox', inbox, 'Inbox', 'inbox']];
    return head(I.note, 'Needs your review') + '<div class="rvgrid">' + cells.map(function (x) { return '<button class="rvc" data-act="go" data-view="' + x[3] + '"><span>' + (I[x[0]] || I.note) + '</span><b>' + x[1] + '</b><small>' + x[2] + '</small></button>'; }).join('') + '</div>';
  }
  function wHabits() {
    var hs = (O.data.habits || []).filter(function (h) { return !h.archived && !h.deleted; }).slice(0, 5), key = O.dayKey(O.today0());
    if (!hs.length) return head(I.flame, 'Habits') + empty('No habits yet.', ' <button class="wlink" data-act="go" data-view="habits">Add one ›</button>');
    return head(I.flame, 'Habits', O.habitStats ? O.habitStats().best + '-day best' : '') + '<div class="hbrow">' + hs.map(function (h) {
      var v = (h.log && h.log[key]) || 0, tg = h.target || 1, done = v >= tg;
      return '<button class="hbc" data-act="habitTick" data-id="' + h.id + '">' + ring(v / tg, 46, done ? I.check : esc(h.emoji || '·'), done ? 'var(--accent, #0B8574)' : '#B9B3A6') + '<small>' + esc(h.name) + '</small></button>';
    }).join('') + '</div>';
  }
  function wScratch() {
    var s = O.data.scratch || {}, txt = String(s.text || '').trim();
    return head(I.scratch || I.pen, 'Scratchpad', s.updated ? ago(s.updated) : '') + '<button class="scrw" data-act="go" data-view="scratch">' + (txt ? esc(txt.split('\n').slice(0, 4).join('\n')) : '<span style="color:var(--faint)">Tap to jot something down…</span>') + '</button>';
  }
  function wPinned() {
    var l = O.notes().filter(function (n) { return n.pinned; }).slice(0, 3);
    if (!l.length) return head(I.pin, 'Pinned notes') + empty('Pin a note to keep it here.');
    return head(I.pin, 'Pinned notes') + l.map(function (n) { return '<button class="pnrow" data-act="homeNote" data-id="' + n.id + '"><b>' + esc(n.title || 'Note') + '</b><small>' + esc(String(n.body || '').replace(/[#*\-]/g, '').slice(0, 90)) + '</small></button>'; }).join('');
  }
  function wClips() {
    var l = O.clips ? O.clips().slice(0, 3) : [];
    if (!l.length) return head(I.copy || I.paste, 'Last copied') + empty('Things you copy show up here.');
    return head(I.copy || I.paste, 'Last copied') + l.map(function (c) { return '<button class="clw" data-act="copyText" data-text="' + esc(c.text || '') + '">' + (c.img ? '<img src="data:' + esc(c.mime || 'image/jpeg') + ';base64,' + c.img + '" alt="">' : '<span>' + esc(String(c.text || '').slice(0, 120)) + '</span>') + '</button>'; }).join('');
  }
  function wCountdown() {
    var c = O.S().countdown;
    if (!c || !c.date) return head(I.flag, 'Countdown') + empty('Count down to a launch, a trip or a deadline.', ' <button class="wlink" data-act="countdownSet">Set a date ›</button>');
    var days = Math.round((O.sod(Date.parse(c.date + 'T00:00:00')) - O.today0()) / 86400000);
    return head(I.flag, 'Countdown', '<button class="wlink" data-act="countdownSet">Edit</button>') + '<div class="cdw"><b>' + Math.abs(days) + '</b><span>' + (days > 0 ? 'days to ' : days === 0 ? 'today: ' : 'days since ') + esc(c.label || 'the big day') + '</span></div>';
  }
  function wClients() {
    var cl = O.S().clients || [];
    if (!cl.length) return head(I.people, 'Client pulse') + empty('Add clients in Settings › Areas & clients.');
    var week = O.addDays(O.today0(), -7), rows = cl.map(function (c) {
      var ts = O.all().filter(function (t) { return (t.tags || []).indexOf(c.name) >= 0; }), last = ts.reduce(function (m, t) { return Math.max(m, t.updated || t.created || 0); }, 0);
      return { c: c, n: ts.filter(function (t) { return (t.updated || 0) >= week; }).length, last: last };
    }).sort(function (a, b) { return b.n - a.n; });
    var quiet = rows.filter(function (r) { return r.last && r.last < O.addDays(O.today0(), -10); }).slice(0, 2);
    return head(I.people, 'Client pulse', 'this week') + rows.slice(0, 3).map(function (r) { return '<div class="cprow"><i style="background:' + esc(r.c.color || 'var(--faint)') + '"></i><span>' + esc(r.c.name) + '</span><em>' + r.n + ' updates</em></div>'; }).join('') +
      (quiet.length ? '<div class="cpquiet">Quiet: ' + quiet.map(function (r) { return esc(r.c.name) + ' · ' + Math.round((Date.now() - r.last) / 86400000) + ' d'; }).join(', ') + '</div>' : '');
  }

  // ---------------- BOOK OF THE DAY ----------------
  var BOOKS = [
    { t: 'On the Origin of Species', a: 'Charles Darwin', y: 1859, g: 1228, k: 'science', why: 'How small differences, piled up over vast time, made every living thing.' },
    { t: 'Sapiens', a: 'Yuval Noah Harari', y: 2011, k: 'history', why: 'How a forgettable ape came to run the planet: language, farming, money and empires.' },
    { t: 'The Voyage of the Beagle', a: 'Charles Darwin', y: 1839, g: 944, k: 'science', why: 'Five years around the world that planted the idea of evolution.' },
    { t: 'Guns, Germs, and Steel', a: 'Jared Diamond', y: 1997, k: 'history', why: 'Why some societies conquered others: geography, crops, animals and disease.' },
    { t: 'The Chemical History of a Candle', a: 'Michael Faraday', y: 1861, g: 14474, k: 'science', why: 'A master scientist explains chemistry with nothing but a candle.' },
    { t: 'A Short History of Nearly Everything', a: 'Bill Bryson', y: 2003, k: 'science', why: 'From the Big Bang to us, told with humour and wonder.' },
    { t: 'Relativity: The Special and General Theory', a: 'Albert Einstein', y: 1916, g: 5001, k: 'science', why: 'Einstein himself explains relativity for ordinary readers.' },
    { t: 'The Silk Roads', a: 'Peter Frankopan', y: 2015, k: 'history', why: 'World history told from Asia, along the roads that linked East and West.' },
    { t: 'The Histories', a: 'Herodotus', y: -430, g: 2707, k: 'history', why: 'The first great history book: Persia, Greece and endless stories.' },
    { t: 'The Gene: An Intimate History', a: 'Siddhartha Mukherjee', y: 2016, k: 'science', why: 'The story of heredity, from Mendel\'s peas to editing DNA.' },
    { t: 'The Art of War', a: 'Sun Tzu', y: -500, g: 132, k: 'history', why: 'Ancient Chinese strategy that still shapes business and war.' },
    { t: 'Cosmos', a: 'Carl Sagan', y: 1980, k: 'science', why: 'Our place in the universe, by the best science storyteller.' },
    { t: 'The History of the Peloponnesian War', a: 'Thucydides', y: -400, g: 7142, k: 'history', why: 'Athens vs Sparta: power, fear and how great powers fall into war.' },
    { t: 'The Making of the Atomic Bomb', a: 'Richard Rhodes', y: 1986, k: 'science', why: 'The physics and the people behind the weapon that changed the world.' },
    { t: 'Meditations', a: 'Marcus Aurelius', y: 180, g: 2680, k: 'history', why: 'A Roman emperor\'s private notes on staying calm and doing good work.' },
    { t: 'SPQR: A History of Ancient Rome', a: 'Mary Beard', y: 2015, k: 'history', why: 'How a small town became Rome, and what Romans were really like.' },
    { t: 'The Selfish Gene', a: 'Richard Dawkins', y: 1976, k: 'science', why: 'Evolution seen from the gene\'s point of view.' },
    { t: 'The Prince', a: 'Niccolò Machiavelli', y: 1532, g: 1232, k: 'history', why: 'The blunt handbook on getting and keeping power.' },
    { t: 'The Structure of Scientific Revolutions', a: 'Thomas Kuhn', y: 1962, k: 'science', why: 'How science really changes: not step by step, but by revolutions.' },
    { t: '1491', a: 'Charles C. Mann', y: 2005, k: 'history', why: 'The Americas before Columbus were bigger and more advanced than we were taught.' },
    { t: 'The Emperor of All Maladies', a: 'Siddhartha Mukherjee', y: 2010, k: 'science', why: 'A biography of cancer: 4,000 years of fighting a disease.' },
    { t: 'The Double Helix', a: 'James D. Watson', y: 1968, k: 'science', why: 'The race to find the structure of DNA, told from the inside.' },
    { t: 'The Rise and Fall of the Third Reich', a: 'William L. Shirer', y: 1960, k: 'history', why: 'How Germany fell to the Nazis, by a reporter who was there.' },
    { t: 'The Code Breaker', a: 'Walter Isaacson', y: 2021, k: 'science', why: 'Jennifer Doudna, CRISPR and the power to edit life.' }
  ];
  function bookPrefs() { try { return JSON.parse(localStorage.getItem('orbit-books') || '{}'); } catch (e) { return {}; } }
  function saveBookPrefs(p) { try { localStorage.setItem('orbit-books', JSON.stringify(p)); } catch (e) { } }
  function todayBook() {
    var p = bookPrefs(), day = Math.floor(O.today0() / 86400000) + (p.skip || 0);
    var loved = Object.keys(p.marks || {}).filter(function (k) { return p.marks[k] === 'loved'; }).map(function (k) { return (BOOKS.filter(function (b) { return b.t === k; })[0] || {}).k; });
    var pool = BOOKS.filter(function (b) { return !p.marks || p.marks[b.t] !== 'no'; });
    if (loved.length) { var fav = loved[loved.length - 1]; pool = pool.concat(pool.filter(function (b) { return b.k === fav; })); }
    return pool[day % pool.length] || BOOKS[0];
  }
  function cover(b, w, h) {
    var hue = Math.abs(b.t.split('').reduce(function (a, c) { return a * 31 + c.charCodeAt(0) | 0; }, 7)) % 360;
    return '<div class="bcover" style="width:' + w + 'px;height:' + h + 'px;background:linear-gradient(160deg,hsl(' + hue + ',42%,34%),hsl(' + ((hue + 30) % 360) + ',48%,18%))"><span style="font-size:' + (w > 90 ? 20 : 13) + 'px">' + esc(b.t) + '</span>' + (w > 90 ? '<small>' + esc(b.a.split(' ').slice(-1)[0].toUpperCase()) + '</small>' : '') + '</div>';
  }
  function wBook() {
    var b = todayBook();
    return head(I.book, 'Book of the day', 'History &amp; science') + '<div class="bkrow">' + cover(b, 64, 92) + '<div><b>' + esc(b.t) + '</b><small>' + esc(b.a) + ' · ' + (b.y < 0 ? -b.y + ' BC' : b.y) + '</small><p>' + esc(b.why) + (b.g ? ' Real pages from the book, with a guide.' : '') + '</p>' +
      (b.g ? '<button class="btn small violet" data-act="bookRead" data-g="' + b.g + '">' + I.book + ' Read the book</button> <button class="btn small line" data-act="go" data-view="book">Today\'s pages</button>' : '<button class="btn small violet" data-act="go" data-view="book">' + I.book + ' Read · 8 min</button>') + '</div></div>';
  }
  function bookKey(b) { return 'orbit-bookday-' + O.dayKey(O.today0()) + '-' + b.t.slice(0, 20); }
  function loadBook(b) {
    var k = bookKey(b);
    try { var c = JSON.parse(localStorage.getItem(k) || 'null'); if (c) return Promise.resolve(c); } catch (e) { }
    if (O.ui.bookBusy) return Promise.resolve(null);
    O.ui.bookBusy = true;
    var job = b.g ? loadPdBook(b) : aiBook(b);
    return job.then(function (r) {
      O.ui.bookBusy = false;
      if (r) { try { Object.keys(localStorage).filter(function (x) { return x.indexOf('orbit-bookday-') === 0 && x !== k; }).forEach(function (x) { localStorage.removeItem(x); }); localStorage.setItem(k, JSON.stringify(r)); } catch (e) { } }
      return r;
    }, function (e) { O.ui.bookBusy = false; return { error: String(e && e.message || e) }; });
  }
  function loadPdBook(b) {
    return get('https://www.gutenberg.org/cache/epub/' + b.g + '/pg' + b.g + '.txt').then(function (r) {
      if (!r.ok) throw new Error('Couldn\'t download the book');
      var txt = r.body, s = txt.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i), e = txt.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i);
      if (s >= 0) txt = txt.slice(txt.indexOf('\n', s) + 1, e > s ? e : undefined);
      var paras = txt.replace(/\r/g, '').split(/\n\s*\n/).map(function (p) { return p.replace(/\s*\n\s*/g, ' ').replace(/_/g, '').trim(); }).filter(function (p) { return p.length > 220 && !/^[A-Z0-9 .,:;'"-]+$/.test(p) && !/gutenberg/i.test(p); });
      if (paras.length < 20) throw new Error('The book text looks empty');
      var start = Math.floor(paras.length * (0.15 + ((Math.floor(O.today0() / 86400000) * 37) % 60) / 100)), out = [], words = 0;
      for (var i = start; i < paras.length && words < 1400; i++) { out.push(paras[i]); words += paras[i].split(' ').length; }
      var where = Math.round(start / paras.length * 100);
      var res = { kind: 'pd', paras: out, where: where };
      if (!O.hasAI()) return res;
      return O.ask('You are a friendly reading guide. The reader will read the passage below from "' + b.t + '" by ' + b.a + ' (' + (b.y < 0 ? -b.y + ' BC' : b.y) + '). Write JSON {"bigidea":"the book\'s main idea in 2 sentences","guide":"2-3 sentences: where this passage sits in the book and what to watch for","takeaways":["3 short lessons from this passage"],"words":[{"w":"an old or hard word in the passage","m":"its plain meaning"}]} (words: up to 5). Plain modern English.\nPASSAGE:\n' + out.join('\n\n').slice(0, 7000), { timeout: 40000 }).then(function (r2) {
        if (r2.ok) { try { var o = JSON.parse(window.Parser.aiText(r2.body)); res.bigidea = o.bigidea; res.guide = o.guide; res.takeaways = o.takeaways || []; res.words = o.words || []; } catch (e) { } }
        return res;
      });
    });
  }
  function aiBook(b) {
    if (!O.hasAI()) return Promise.resolve({ error: 'Add a Groq or Gemini key so Orbit can write the summary.' });
    return O.ask('Write a reading for a curious adult: a detailed summary of the book "' + b.t + '" by ' + b.a + ' (' + b.y + '), about 1,100 to 1,400 words, in your own words (do not quote the book at length). Plain, vivid English, short paragraphs. Use JSON {"why":"one sentence on why it is worth reading","sections":[{"h":"heading","p":["paragraph","paragraph"]}],"takeaways":["3 to 5 key takeaways"],"quote_free":true}. Sections: 1) The big idea in a minute, 2) to 4) the most interesting stories or arguments from the book, 5) What critics say or what the book got wrong. Only include facts you are confident are in the book.', { timeout: 70000 }).then(function (r) {
      if (!r.ok) throw new Error(O.friendlyError(r.kind));
      var o = JSON.parse(window.Parser.aiText(r.body));
      return { kind: 'ai', why: o.why, sections: o.sections || [], takeaways: o.takeaways || [] };
    });
  }
  O.views = O.views || {};
  O.views.book = function () {
    var b = todayBook(), k = bookKey(b), c = null;
    try { c = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { }
    if (!c && !O.ui.bookBusy) loadBook(b).then(function () { if (O.ui.view === 'book') O.render(); });
    var p = bookPrefs(), mark = p.marks && p.marks[b.t];
    var side = '<div class="bkside">' + '<div class="bkk">BOOK OF THE DAY · ' + esc(O.fmtDay(O.today0()).toUpperCase()) + '</div>' + cover(b, 140, 200) +
      '<h1 class="bkt">' + esc(b.t) + '</h1><div class="bka">' + esc(b.a) + ' · ' + (b.y < 0 ? -b.y + ' BC' : b.y) + (b.g ? ' · free to read' : ' · summary') + '</div><p class="bkwhy">' + esc((c && c.why) || b.why) + '</p>' +
      '<div class="bkbtns"><button class="btn small ' + (mark === 'loved' ? 'violet' : 'line') + '" data-act="bookMark" data-v="loved">' + I.heart + ' Loved</button><button class="btn small line" data-act="bookMark" data-v="no">Not for me</button><button class="btn small ' + (mark === 'later' ? 'violet' : 'line') + '" data-act="bookMark" data-v="later" aria-label="Read later">' + I.bookmark + '</button></div>' +
      '<button class="wlink" data-act="bookNext">Show me another book ›</button></div>';
    var body;
    if (!c || c.error) body = c && c.error ? '<div class="empty"><b>Couldn\'t prepare today\'s read.</b><p>' + esc(c.error) + '</p><button class="btn small line" data-act="bookRetry">Try again</button></div>' : '<div class="bkload shim">' + (b.g ? 'Opening the book and picking today\'s pages…' : 'Writing today\'s reading…') + '</div>';
    else if (c.kind === 'pd') {
      body = (c.bigidea ? '<div class="bkguide"><b>The big idea</b>' + esc(c.bigidea) + '</div>' : '') + (c.guide ? '<div class="bkguide"><b>Guide to these pages</b>' + esc(c.guide) + '</div>' : '') +
        '<div class="bkk2">REAL PAGES · ABOUT ' + c.where + '% INTO THE BOOK</div><div class="bktext">' + c.paras.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' +
        (c.words && c.words.length ? '<div class="bkguide"><b>Words</b>' + c.words.map(function (w) { return '<span class="bkw"><i>' + esc(w.w) + '</i> · ' + esc(w.m) + '</span>'; }).join('') + '</div>' : '') +
        (c.takeaways && c.takeaways.length ? '<div class="bkguide"><b>Takeaways</b><ul>' + c.takeaways.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '');
    } else {
      body = (c.sections || []).map(function (s0) { return '<h3 class="bkh">' + esc(s0.h) + '</h3>' + (Array.isArray(s0.p) ? s0.p : [s0.p]).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join(''); }).join('') +
        (c.takeaways && c.takeaways.length ? '<div class="bkguide"><b>Key takeaways</b><ul>' + c.takeaways.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
        '<p class="bknote">Summary written by AI in its own words. Get the book to read the real thing.</p>';
      body = '<div class="bktext ai">' + body + '</div>';
    }
    return '<div class="bookpage">' + side + '<div class="bkmain">' + body + '</div></div>';
  };

  // ---------------- MARKETS DETAIL ----------------
  O.views.markets = function () {
    var rng = O.ui.mkRange || '1D', d = data('mk');
    if (oKey()) {
      var g = { '1H': ['M1', 60], '1D': ['M15', 96], '1W': ['H1', 120], '1M': ['H4', 180] }[rng];
      load('mkc_' + rng, rng === '1H' ? 1 : 5, function () { return Promise.all(INST.map(function (x) { return oget('/v3/instruments/' + x.k + '/candles?granularity=' + g[0] + '&count=' + g[1] + '&price=M'); })).then(function (res) { var o = {}; INST.forEach(function (x, i) { o[x.k] = (res[i].candles || []).map(function (c) { return +c.mid.c; }); }); return o; }); });
    }
    loadMarkets(); loadHealth(); loadEvents();
    var cs = data('mkc_' + rng) || {};
    var charts = INST.map(function (x) {
      var it = (d && d.items[x.k]) || {}, vals = cs[x.k] || (data('mkspark') || {})[x.k] || it.spark || [], up = it.prev == null || it.px >= it.prev;
      return '<div class="card mkbig"><div class="mkbh"><b>' + x.sym + '</b><small>' + x.name + (d && d.live ? ' CFD' : ' (delayed)') + '</small></div><div class="mkbp"><b>' + (it.px != null ? num(it.px, x.dp) : '—') + '</b>' + chg(it.px, it.prev) + '</div>' +
        '<div class="mkchart">' + spark(vals, 600, 160, up ? GREEN : RED) + '</div><div class="mkstats"><span>Open ' + (it.o ? num(it.o, x.dp) : '—') + '</span><span>H ' + (it.hi ? num(it.hi, x.dp) : '—') + '</span><span>L ' + (it.lo ? num(it.lo, x.dp) : '—') + '</span>' + (it.spread ? '<span>Spread ' + num(it.spread, x.dp) + '</span>' : '') + '</div></div>';
    }).join('');
    return '<div class="headrow"><div class="grow"><h1 class="title">Markets</h1><p class="sub">' + nySession() + '</p></div><div class="chips">' + ['1H', '1D', '1W', '1M'].map(function (r) { return '<button class="chip' + (r === rng ? ' on' : '') + '" data-act="mkRange" data-v="' + r + '">' + r + '</button>'; }).join('') + '</div></div>' +
      '<div class="mkgrid">' + charts + '<div class="card wcard">' + wHealth() + '</div><div class="card wcard">' + wEvents(3) + '</div></div>' +
      '<p class="wsmall" style="margin-top:12px">' + (oKey() ? 'Live CFD prices from your OANDA ' + (O.S().oandaLive ? 'live' : 'demo') + ' account. ' : 'Delayed prices. <button class="wlink" data-act="oandaSetup">Connect OANDA for live CFD prices ›</button> ') + 'For a quick look only, not trading advice.</p>';
  };

  // ---------------- WIDGET REGISTRY + BOARD ----------------
  var W = {
    nextup: { n: 'Next up', i: 'clock', d: 'Next task or meeting with a countdown', c: 'day', s: 2, r: wNext, dark: true },
    progress: { n: 'Today', i: 'target', d: 'Done vs left and time focused', c: 'day', s: 2, r: wProgress },
    focus: { n: 'Focus', i: 'focus', d: 'Start a focus session', c: 'day', s: 2, r: wFocus },
    hours: { n: 'US work hours', i: 'globe', d: 'When US offices are open, on your clock', c: 'day', s: 2, r: wHours },
    waiting: { n: 'Waiting on', i: 'people', d: 'Who owes you what, with Nudge', c: 'day', s: 3, r: wWaiting },
    review: { n: 'Needs your review', i: 'note', d: 'WhatsApp, Gmail, photos, inbox', c: 'day', s: 2, r: wReview },
    clients: { n: 'Client pulse', i: 'people', d: 'Active and quiet clients', c: 'day', s: 2, r: wClients },
    markets: { n: 'Markets · CFD', i: 'chart', d: 'NAS100 and XAUUSD', c: 'world', s: 2, r: wMarkets, l: loadMarkets, tap: 'markets' },
    health: { n: 'Market health', i: 'shield', d: 'VIX, DXY, 10Y, Fear & Greed', c: 'world', s: 2, r: wHealth, l: loadHealth, tap: 'markets' },
    events: { n: 'Big events', i: 'flag', d: 'CPI, Fed, jobs in Nepal time', c: 'world', s: 2, r: wEvents, l: loadEvents },
    ainews: { n: 'AI news', i: 'spark', d: 'Anthropic, OpenAI, Google and more', c: 'world', s: 3, r: function (s) { return wNews('ainews', s); }, l: function () { loadNews('ainews'); } },
    science: { n: 'Science', i: 'atom', d: 'Discoveries and on this day', c: 'world', s: 2, r: function (s) { return wNews('science', s); }, l: function () { loadNews('science'); loadOnThisDay(); } },
    restaurant: { n: 'Restaurant tech', i: 'news', d: 'News for OrderQ and ScreenQ', c: 'world', s: 2, r: function (s) { return wNews('restaurant', s); }, l: function () { loadNews('restaurant'); } },
    nepal: { n: 'Nepal headlines', i: 'news', d: 'Top stories', c: 'world', s: 2, r: function (s) { return wNews('nepal', s); }, l: function () { loadNews('nepal'); } },
    weather: { n: 'Weather + air', i: 'cloud', d: 'Next hours, rain warning, air quality', c: 'world', s: 2, r: wWeather, l: loadWx2 },
    quakes: { n: 'Earthquakes', i: 'quake', d: 'Near you, last 7 days', c: 'world', s: 2, r: wQuakes, l: loadQuakes },
    holidays: { n: 'Holidays', i: 'cal', d: 'Nepal and US holidays coming up', c: 'world', s: 2, r: wHolidays, l: loadHolidays },
    npr: { n: 'USD → NPR', i: 'cash', d: 'Official rate and converter', c: 'world', s: 2, r: wNpr, l: loadNpr },
    book: { n: 'Book of the day', i: 'book', d: 'History and science reads', c: 'me', s: 2, r: wBook },
    phrase: { n: 'English phrase', i: 'quote', d: 'One useful phrase a day', c: 'me', s: 2, r: wPhrase },
    habits: { n: 'Habits', i: 'flame', d: 'Tick today\'s habits', c: 'me', s: 2, r: wHabits },
    scratch: { n: 'Scratchpad', i: 'scratch', d: 'Your live scratchpad', c: 'me', s: 2, r: wScratch },
    pinned: { n: 'Pinned notes', i: 'pin', d: 'Notes you always want in view', c: 'me', s: 2, r: wPinned },
    clips: { n: 'Last copied', i: 'copy', d: 'Recent clipboard items', c: 'me', s: 2, r: wClips },
    countdown: { n: 'Countdown', i: 'flag', d: 'Days to a date', c: 'me', s: 2, r: wCountdown }
  };
  var DEFAULT = [['nextup', 2], ['markets', 2], ['health', 2], ['hours', 2], ['weather', 2], ['book', 2], ['ainews', 3], ['waiting', 3], ['progress', 2], ['events', 2], ['science', 2], ['phrase', 2]];
  function layout() {
    var s = O.S();
    if (!Array.isArray(s.homeW) || !s.homeW.length) s.homeW = DEFAULT.map(function (x) { return { id: x[0], s: x[1] }; });
    return s.homeW.filter(function (x) { return W[x.id]; });
  }
  O.homeWidgets = W;
  O.views.home = function () {
    var L = layout(), edit = !!O.ui.homeEdit, hr = new Date().getHours(), name = O.S().name;
    L.forEach(function (x) { if (W[x.id].l) try { W[x.id].l(); } catch (e) { } });
    var greet = (hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + (name ? ', ' + esc(name) : '');
    var nep = window.BS && O.S().bsDate !== false ? BS.long(new Date()) : '';
    var h = (O.ui.narrow && O.phoneTabs ? O.phoneTabs('home') : '') + '<div class="homehead"><div class="grow"><div class="hsub">' + esc(O.WD[new Date().getDay()] + ', ' + new Date().getDate() + ' ' + O.MO[new Date().getMonth()]) + (nep ? ' · ' + esc(nep) : '') + '</div><h1 class="title">' + (edit ? 'Edit Home' : greet) + '</h1></div>' +
      (edit ? '<button class="btn small line" data-act="homeReset">Reset</button><button class="btn small line" data-act="homeAdd">' + I.plus + ' Add widgets</button><button class="btn small dark" data-act="homeEdit">Done</button>' :
        '<button class="btn small line" data-act="homeEdit">' + I.grid + ' Edit Home</button>') + '</div>' + (O.tzStripHtml ? '<div class="hometz">' + O.tzStripHtml(true) + '</div>' : '') + (edit ? '' : O.reminderBanner());
    if (edit) h += '<div class="wtip">Drag ' + (I.grip || '⋮') + ' to move · ' + I.resize + ' to change size · ✕ to remove</div>';
    h += '<div class="wboard' + (edit ? ' editing' : '') + (O.ui.homePainted ? ' still' : '') + '">' + L.map(function (x, i) {
      var w = W[x.id], body = '';
      try { body = w.r(x.s); } catch (e) { body = head(I[w.i] || I.note, w.n) + empty('Couldn\'t show this widget.'); }
      return '<div class="wcard s' + x.s + (w.dark ? ' dark' : '') + (w.tap && !edit ? ' tappable' : '') + '" data-w="' + x.id + '" data-i="' + i + '"' + (w.tap && !edit ? ' data-act="go" data-view="' + w.tap + '"' : '') + '>' + body +
        (edit ? '<div class="wedit"><button class="wgrip" data-wgrip aria-label="Move">' + (I.grip || '⋮') + '</button><button data-act="wSize" data-i="' + i + '" aria-label="Change size">' + I.resize + '</button><button data-act="wRemove" data-i="' + i + '" aria-label="Remove">' + I.close + '</button></div>' : '') + '</div>';
    }).join('') + (edit ? '<button class="wcard s2 wadd" data-act="homeAdd">' + I.plus + '<b>Add widgets</b></button>' : '') + '</div>';
    return h;
  };
  // Each card is only as tall as what's in it; the next one moves up into the space.
  var ROW = 4, GAP = 12, sizer = null;
  function fit(c) { var n = Math.ceil((c.offsetHeight + GAP) / ROW); if (c._span !== n && c.offsetHeight) { c._span = n; c.style.gridRowEnd = 'span ' + n; } }
  function pack() {
    var b = $('.wboard'); if (sizer) sizer.disconnect(); if (!b) return;
    b.classList.add('packed');
    var cs = $$('.wcard', b); cs.forEach(fit);
    if (window.ResizeObserver) { sizer = sizer || new ResizeObserver(function (l) { l.forEach(function (x) { fit(x.target); }); }); cs.forEach(function (c) { sizer.observe(c); }); }
  }
  (O.afterRender = O.afterRender || []).push(function () { O.ui.homePainted = O.ui.view === 'home'; pack(); });
  function addSheet() {
    var cat = O.ui.wcat || 'all', L = layout(), on = {}; L.forEach(function (x) { on[x.id] = true; });
    var list = Object.keys(W).filter(function (k) { return cat === 'all' || W[k].c === cat; });
    var sc = O.sheet('<div class="sheethead"><b>Add widgets</b><button class="btn ghost" data-close>Done</button></div><div class="chips" style="margin-bottom:10px">' + [['all', 'All'], ['day', 'Your day'], ['world', 'World'], ['me', 'Me']].map(function (c) { return '<button class="chip' + (c[0] === cat ? ' on' : '') + '" data-wc="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div><div class="wglist">' +
      list.map(function (k) { var w = W[k]; return '<button class="wgi' + (on[k] ? ' on' : '') + '" data-wt="' + k + '"><span class="wgic">' + (I[w.i] || I.note) + '</span><span class="grow"><b>' + esc(w.n) + '</b><small>' + esc(w.d) + '</small></span><span class="wgck">' + (on[k] ? I.check : I.plus) + '</span></button>'; }).join('') + '</div>');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { O.closeSheet(); O.render(); return; }
      var c = e.target.closest('[data-wc]'); if (c) { O.ui.wcat = c.getAttribute('data-wc'); O.closeSheet(); addSheet(); return; }
      var t = e.target.closest('[data-wt]'); if (!t) return;
      var k = t.getAttribute('data-wt'), s = O.S(), L2 = layout(), idx = -1;
      L2.forEach(function (x, i) { if (x.id === k) idx = i; });
      if (idx >= 0) s.homeW.splice(idx, 1); else s.homeW.push({ id: k, s: W[k].s });
      O.save(); t.classList.toggle('on'); t.querySelector('.wgck').innerHTML = idx >= 0 ? I.plus : I.check;
    });
  }

  // drag to reorder (touch and mouse), only by the grip in edit mode
  document.addEventListener('pointerdown', function (e) {
    var g = e.target.closest('[data-wgrip]'); if (!g) return;
    var card = g.closest('.wcard'); if (!card) return;
    e.preventDefault();
    var from = +card.getAttribute('data-i'), ghost = card, over = from;
    O.ui.homeDrag = true; ghost.classList.add('dragging');
    try { g.setPointerCapture(e.pointerId); } catch (x) { }
    function mv(ev) {
      var el = document.elementFromPoint(ev.clientX, ev.clientY), c = el && el.closest('.wboard .wcard[data-i]');
      $$('.wboard .wcard.dropto').forEach(function (x) { x.classList.remove('dropto'); });
      if (c && c !== ghost) { over = +c.getAttribute('data-i'); c.classList.add('dropto'); } else if (c === ghost) over = from;
    }
    function up() {
      g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      O.ui.homeDrag = false;
      if (over !== from) { var s = O.S(), L = layout(), it = L.splice(from, 1)[0]; L.splice(over, 0, it); s.homeW = L; O.save(); }
      O.render();
    }
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  }, true);
  document.addEventListener('input', function (e) {
    if (e.target.id === 'nprin') {
      var d = data('npr'), v = parseFloat(e.target.value) || 0; O.S().nprAmt = v; O.save();
      var o = $('#nprout'); if (o && d && d.now) o.textContent = num(v * d.now.buy, 0);
    }
  });

  function oandaSetup() {
    var has = !!oKey(), s = O.S();
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close>Cancel</button><b>Live CFD prices</b><span style="width:60px"></span></div>' +
      '<p style="font-size:13.5px;line-height:1.55;margin:0 0 12px">Orbit gets live <b>NAS100</b> and <b>XAUUSD</b> CFD prices from OANDA. A free demo account is enough.</p>' +
      '<ol style="font-size:13.5px;line-height:1.7;padding-left:20px;margin:0 0 12px"><li>Open a free demo (practice) account at oanda.com.</li><li>In the account, go to <b>Manage API Access</b> and create a token.</li><li>Paste the token here. It stays on this device only.</li></ol>' +
      '<div class="field"><label for="oak">API token</label><input class="inp mono" id="oak" placeholder="' + (has ? 'Saved · paste to replace' : 'e.g. 1a2b3c…-…') + '" autocomplete="off" autocapitalize="off" spellcheck="false"></div>' +
      '<div class="srow"><div class="sl"><b>This is a live (real money) account</b><small>Leave off for a demo account</small></div><button class="tog' + (s.oandaLive ? ' on' : '') + '" data-oalive role="switch" aria-checked="' + !!s.oandaLive + '"><i></i></button></div>' +
      '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn line" data-act="openUrl" data-url="https://www.oanda.com/demo-account/">Open OANDA</button>' + (has ? '<button class="btn danger" data-oarm>Remove</button>' : '') + '<span class="grow"></span><button class="btn dark" data-oasave>Save &amp; test</button></div><div id="oamsg" style="font-size:13px;margin-top:10px;color:var(--muted)"></div>');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return O.closeSheet();
      if (e.target.closest('[data-act=openUrl]')) { try { A().openUrl(e.target.closest('[data-act=openUrl]').getAttribute('data-url')); } catch (x) { } return; }
      var lv = e.target.closest('[data-oalive]'); if (lv) { s.oandaLive = !s.oandaLive; s.oandaAcct = ''; O.save(); lv.classList.toggle('on', !!s.oandaLive); return; }
      if (e.target.closest('[data-oarm]')) { try { A().secretSet('oandaKey', ''); } catch (x) { } s.oandaKeyDev = ''; s.oandaAcct = ''; O.save(); delete F.mk; O.closeSheet(); O.toast('OANDA removed'); O.render(); return; }
      if (e.target.closest('[data-oasave]')) {
        var v = $('#oak', sc).value.trim(), msg = $('#oamsg', sc);
        if (v) { try { if (A().secretSet) A().secretSet('oandaKey', v); else s.oandaKeyDev = v; } catch (x) { s.oandaKeyDev = v; } s.oandaAcct = ''; O.save(); }
        msg.textContent = 'Testing…';
        oAccount().then(function (id) { msg.innerHTML = '<span style="color:' + GREEN + '">✓ Connected to account ' + esc(id) + '</span>'; delete F.mk; delete F.mkspark; loadMarkets(true); setTimeout(function () { O.closeSheet(); O.render(); }, 900); },
          function (er) { msg.innerHTML = '<span style="color:' + RED + '">' + esc(/401|403|Unauthorized|Insufficient/i.test(er.message) ? 'The token was refused. Check it, and the demo/live switch.' : er.message.slice(0, 140)) + '</span>'; });
      }
    });
  }
  function countdownSet() {
    var c = O.S().countdown || {};
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close>Cancel</button><b>Countdown</b><span style="width:60px"></span></div><div class="field"><label for="cdl">What is it?</label><input class="inp" id="cdl" value="' + esc(c.label || '') + '" placeholder="ScreenQ launch"></div><div class="field"><label for="cdd">Date</label><input class="inp" id="cdd" type="date" value="' + esc(c.date || '') + '"></div><div style="display:flex;gap:8px;margin-top:12px">' + (c.date ? '<button class="btn danger" data-cdrm>Remove</button>' : '') + '<span class="grow"></span><button class="btn dark" data-cdsave>Save</button></div>');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return O.closeSheet();
      if (e.target.closest('[data-cdrm]')) { O.S().countdown = null; O.save(); O.closeSheet(); O.render(); return; }
      if (e.target.closest('[data-cdsave]')) { var d = $('#cdd', sc).value; if (!d) return; O.S().countdown = { label: $('#cdl', sc).value.trim(), date: d }; O.save(); O.closeSheet(); O.render(); }
    });
  }

  var prevAct = O.extraAct;
  O.extraAct = function (act, el, e) {
    var s = O.S();
    switch (act) {
      case 'bookRead': { var bk = BOOKS.filter(function (x) { return String(x.g) === el.getAttribute('data-g'); })[0]; if (O.rdOpenGutenberg) O.rdOpenGutenberg(+el.getAttribute('data-g'), bk); return true; }
      case 'homeNote': O.openNote(el.getAttribute('data-id')); return true;
      case 'homeEdit': O.ui.homeEdit = !O.ui.homeEdit; O.render(); return true;
      case 'homeAdd': addSheet(); return true;
      case 'homeReset': s.homeW = null; O.save(); O.render(); return true;
      case 'wSize': { var L = layout(), i = +el.getAttribute('data-i'), seq = [2, 3, 4, 6]; L[i].s = seq[(seq.indexOf(L[i].s) + 1) % seq.length]; s.homeW = L; O.save(); O.render(); return true; }
      case 'wRemove': { var L2 = layout(); L2.splice(+el.getAttribute('data-i'), 1); s.homeW = L2; O.save(); O.render(); return true; }
      case 'homeOpenUrl': if (e) e.stopPropagation(); try { A().openUrl(el.getAttribute('data-url')); } catch (x) { window.open(el.getAttribute('data-url')); } return true;
      case 'newsExplain': if (e) e.stopPropagation(); explain(el.getAttribute('data-t'), el.getAttribute('data-s')); return true;
      case 'oandaSetup': if (e) e.stopPropagation(); oandaSetup(); return true;
      case 'countdownSet': if (e) e.stopPropagation(); countdownSet(); return true;
      case 'mkRange': O.ui.mkRange = el.getAttribute('data-v'); O.render(); return true;
      case 'bookMark': { var p = bookPrefs(), b = todayBook(), v = el.getAttribute('data-v'); p.marks = p.marks || {}; p.marks[b.t] = p.marks[b.t] === v ? null : v; saveBookPrefs(p); if (v === 'no') { O.toast('Got it · a different book next time'); p.skip = (p.skip || 0) + 1; saveBookPrefs(p); } O.render(); return true; }
      case 'bookNext': { var p2 = bookPrefs(); p2.skip = (p2.skip || 0) + 1; saveBookPrefs(p2); O.render(); return true; }
      case 'bookRetry': try { localStorage.removeItem(bookKey(todayBook())); } catch (x) { } O.render(); return true;
    }
    return prevAct ? prevAct(act, el, e) : false;
  };
  // keep markets ticking while Home or Markets is on screen
  setInterval(function () {
    if (document.hidden || O.ui.homeDrag) return;
    if ((O.ui.view === 'home' && !O.ui.area && layout().some(function (x) { return x.id === 'markets'; })) || O.ui.view === 'markets') loadMarkets();
    if (O.ui.view === 'home' && !O.ui.area) { var nx = $('.wcard[data-w=nextup]'); if (nx && !O.ui.homeEdit) nx.innerHTML = wNext(); }
  }, 30000);
})();
