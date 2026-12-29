/* Orbit 2.6 — the side rail on laptop-size screens. Today, Inbox, Upcoming and areas get a right-hand column
   with what you'd otherwise have to go looking for: next up, emails and messages to review, who you're waiting on,
   the next few days, your scratchpad and whether your devices are in sync. Phones and tablets in portrait don't show it. */
(function () {
  'use strict';
  var O = window.O, esc = O.esc, I = O.I;
  var VIEWS = { today: 1, inbox: 1, upcoming: 1 };
  O.railOn = function () {
    if (O.ui.narrow || window.innerWidth < 1280 || O.S().rail === false) return false;
    return !!(O.ui.area || VIEWS[O.ui.view]);
  };
  function W() { return O.homeWidgets || {}; }
  function card(id, size, extra) {
    var w = W()[id]; if (!w) return '';
    var body = ''; try { body = w.r(size || 2); } catch (e) { return ''; }
    return '<div class="wcard rcard' + (w.dark ? ' dark' : '') + (extra || '') + '" data-w="' + id + '">' + body + '</div>';
  }
  function hd(icon, t, right) { return '<div class="wh"><span class="whi">' + icon + '</span><b>' + t + '</b>' + (right ? '<span class="whr">' + right + '</span>' : '') + '</div>'; }

  function reviewCard() {
    var r = (O.data.review || []).filter(function (x) { return !x.done; }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    var inbox = O.open().filter(function (t) { return t.inbox; }).length;
    if (!r.length && !inbox) return '';
    var icon = function (k) { return k === 'mail' ? (I.maillabel || I.note) : k === 'wa' ? (I.wa || I.note) : k === 'image' ? (I.img || I.note) : I.note; };
    return '<div class="wcard rcard">' + hd(I.inbox || I.note, 'Needs your review', r.length + inbox ? String(r.length + inbox) : '') +
      r.slice(0, 5).map(function (x) {
        var act = x.kind === 'mail' ? 'data-act="openReview" data-id="' + esc(x.id) + '"' : x.kind === 'wa' ? 'data-act="go" data-view="waReview"' : 'data-act="go" data-view="inbox"';
        return '<button class="rrow" ' + act + '><span class="rri">' + icon(x.kind) + '</span><span class="grow"><b>' + esc(x.title || 'Item') + '</b><small>' + esc(x.meta || '') + '</small></span></button>';
      }).join('') + (r.length > 5 ? '<div class="wsmall">+' + (r.length - 5) + ' more</div>' : '') +
      (inbox ? '<button class="rrow" data-act="go" data-view="inbox"><span class="rri">' + (I.inbox || I.note) + '</span><span class="grow"><b>' + inbox + ' in Inbox</b><small>Tasks without a date yet</small></span></button>' : '') + '</div>';
  }
  function daysCard() {
    var t0 = O.today0(), out = [], start = O.ui.view === 'upcoming' ? 0 : 1;
    for (var d = start; d < start + 3; d++) {
      var a = O.addDays(t0, d), b = O.addDays(t0, d + 1);
      var ts = O.open().filter(function (t) { return t.due && t.due >= a && t.due < b; }).sort(O.byDue);
      out.push('<div class="rday"><div class="rdh"><b>' + (d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : O.WD[new Date(a).getDay()]) + '</b><span>' + new Date(a).getDate() + ' ' + O.MO[new Date(a).getMonth()] + '</span></div>' +
        (ts.length ? ts.slice(0, 4).map(function (t) { return '<button class="rtask" data-act="open" data-id="' + esc(t.id) + '"><i style="background:' + esc(O.color(t.area)) + '"></i><span class="grow">' + esc(t.title) + '</span><em>' + (O.hasTime(t) ? esc(O.fmtTime(t.due)) : '') + '</em></button>'; }).join('') + (ts.length > 4 ? '<div class="wsmall">+' + (ts.length - 4) + ' more</div>' : '') : '<div class="wsmall">Nothing planned</div>') + '</div>');
    }
    return '<div class="wcard rcard">' + hd(I.calendar || I.clock, O.ui.view === 'upcoming' ? 'Next 3 days' : 'Coming up') + out.join('') + '</div>';
  }
  function devicesCard() {
    if (!O.syncSupported || !O.syncSupported() || !O.syncPeersList) return '';
    var ps = O.syncPeersList(); if (!ps.length) return '';
    return '<div class="wcard rcard" id="raildev">' + hd(I.devices || I.sync || I.clock, 'Your devices', '<button class="wlink" data-act="syncNow">' + (O.ui.syncing ? 'Syncing…' : 'Sync now') + '</button>') +
      ps.map(function (p) {
        var st = O.ui.syncing && p._pending ? 'Syncing…' : p.error ? O.syncWhy(p) : p.last ? 'Synced ' + O.syncAgo(p.last) + (O.syncAgo(p.last) === 'now' ? '' : ' ago') : 'Not synced yet';
        return '<div class="rdev"><span class="devdot' + (p.error ? ' off' : O.ui.syncing && p._pending ? ' spin' : '') + '"></span><span class="grow"><b>' + esc(p.name) + '</b><small>' + esc(st) + '</small></span></div>';
      }).join('') + '</div>';
  }
  O.railHtml = function () {
    var parts = [];
    if (O.ui.view !== 'today' || O.ui.area) parts.push(card('nextup', 2));
    parts.push(reviewCard());
    parts.push(daysCard());
    parts.push(card('waiting', 3));
    if (W().scratch) parts.push(card('scratch', 2));
    parts.push(devicesCard());
    return parts.filter(Boolean).join('');
  };
  O.railRefresh = function () {
    var d = document.getElementById('raildev'); if (!d) return;
    var t = document.createElement('div'); t.innerHTML = devicesCard(); if (t.firstChild) d.parentNode.replaceChild(t.firstChild, d);
  };
  // the window got wider or narrower past the rail's breakpoint
  var was = null;
  window.addEventListener('resize', function () { var now = O.railOn(); if (was !== null && now !== was) O.render(); was = now; });
  setInterval(function () { var nx = document.querySelector('.rail .wcard[data-w=nextup]'); if (nx && W().nextup) try { nx.innerHTML = W().nextup.r(2); } catch (e) { } }, 30000);
})();
