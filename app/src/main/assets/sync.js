/* Orbit — Wi-Fi sync between your devices (phone, tablet, laptop). Same code on Android and Windows.
   The native side moves AES-GCM encrypted messages; this file decides what to send and how to merge. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function has(fn) { try { return typeof A()[fn] === 'function'; } catch (e) { return false; } }

  var SYNC_KEYS = ['clients', 'providers', 'startView', 'journalOn', 'journalTime', 'focusGoal', 'maxPerDay', 'dayEnd', 'gmailLabel', 'gmailOn', 'driveBackup', 'areas', 'fixes', 'context', 'contextName', 'contextTerms', 'defaultEarly', 'defaultTime', 'summaryTime', 'summaryOn', 'quietOn', 'quietStart', 'quietEnd',
    'carryOver', 'lang', 'name', 'notesFont', 'notesPaper', 'notesSize', 'notesTint', 'notesTidy', 'notesKeepRaw', 'notesMicNote', 'notesDefaultArea', 'city', 'units', 'cityGeo',
    'focusMins', 'focusBreaks', 'focusQuiet', 'focusRounds', 'areasOpen'];
  function subset(s) { var o = {}; SYNC_KEYS.forEach(function (k) { if (k in s) o[k] = s[k]; }); return o; }
  function peers() { var s = O.S(); if (!Array.isArray(s.syncPeers)) s.syncPeers = []; return s.syncPeers; }
  function info() { try { return JSON.parse(A().syncInfo() || '{}'); } catch (e) { return {}; } }
  O.syncSupported = function () { return has('syncInfo'); };

  // ---- track when shared settings / keys change locally ----
  var lastSub = null, lastKeys = null, merging = false;
  function track() {
    var s = O.S(), sub = JSON.stringify(subset(s)), keys = (s.apiKey || '') + '|' + (s.groqKey || '') + '|' + (s.cerebrasKey || '') + '|' + (s.mistralKey || '');
    if (lastSub !== null && sub !== lastSub && !merging) s.settingsAt = Date.now();
    if (lastKeys !== null && keys !== lastKeys && !merging) s.keysAt = Date.now();
    lastSub = sub; lastKeys = keys;
  }
  var origSave = O.save;
  O.save = function () {
    track();
    var r = origSave.apply(O, arguments);
    if (!merging) scheduleSync(6000);
    return r;
  };

  function pushPeersToNative() {
    if (!has('syncSetPeers')) return;
    try { A().syncSetPeers(JSON.stringify(peers().map(function (p) { return { id: p.id, secret: p.secret }; }))); } catch (e) { }
  }

  // ---- payload & merge ----
  O.syncPayload = function (withKeys) {
    var s = O.S(), me = info();
    var p = { v: 1, id: me.id, name: me.name, ips: me.ips || [], at: Date.now(), tasks: O.data.tasks, notes: O.data.notes || [], focus: O.data.focus || [], summaries: O.data.summaries || {}, habits: O.data.habits || [], checklists: O.data.checklists || [], runs: O.data.runs || [], journal: O.data.journal || {}, weekly: O.data.weekly || {}, scratch: O.data.scratch || null,
      settings: subset(s), settingsAt: s.settingsAt || 0,
      review: (O.data.review || []).filter(function (r) { return r && Date.now() - (r.updated || r.at || 0) < 14 * 864e5; }), mailSeen: O.data.mailSeen || {} };
    if (O.rdSyncPayload) try { p.reading = O.rdSyncPayload(); } catch (e) { }
    if (withKeys && (s.apiKey || s.groqKey || s.cerebrasKey || s.mistralKey)) p.keys = { apiKey: s.apiKey || '', groqKey: s.groqKey || '', cerebrasKey: s.cerebrasKey || '', mistralKey: s.mistralKey || '', at: s.keysAt || 0 };
    return p;
  };
  function mergeList(local, remote) {
    var map = {}, changed = 0;
    local.forEach(function (x, i) { map[x.id] = i; });
    (remote || []).forEach(function (r) {
      if (!r || !r.id) return;
      var i = map[r.id];
      if (i == null) { local.push(r); map[r.id] = local.length - 1; changed++; }
      else if ((r.updated || 0) > (local[i].updated || 0)) { local[i] = r; changed++; }
    });
    return changed;
  }
  O.mergeRemote = function (p) {
    if (!p || p.v !== 1) return 0;
    var s = O.S(), d = O.data, changed = 0;
    if (p.reading && O.rdMerge) try { O.rdMerge(p.reading); } catch (e) { }
    merging = true;
    try {
      changed += mergeList(d.tasks, p.tasks);
      d.notes = d.notes || []; changed += mergeList(d.notes, p.notes);
      d.focus = d.focus || [];
      var fids = {}; d.focus.forEach(function (f) { fids[f.id] = 1; });
      (p.focus || []).forEach(function (f) { if (f && f.id && !fids[f.id]) { d.focus.push(f); changed++; } });
      if (p.scratch && (!d.scratch || (p.scratch.updated || 0) > (d.scratch.updated || 0))) { d.scratch = p.scratch; changed++; }
      d.habits = d.habits || []; changed += mergeList(d.habits, p.habits);
      d.checklists = d.checklists || []; changed += mergeList(d.checklists, p.checklists);
      d.runs = d.runs || []; changed += mergeList(d.runs, p.runs);
      // emails labelled in Gmail (and other things waiting for review) show on every device; each email is read once
      d.review = d.review || []; changed += mergeList(d.review, p.review);
      d.mailSeen = d.mailSeen || {}; Object.keys(p.mailSeen || {}).forEach(function (k) { if (!d.mailSeen[k]) d.mailSeen[k] = p.mailSeen[k]; });
      ['journal', 'weekly'].forEach(function (key) {
        d[key] = d[key] || {};
        Object.keys(p[key] || {}).forEach(function (k) { var r = p[key][k], l = d[key][k]; if (r && (!l || (r.updated || r.at || 0) > (l.updated || l.at || 0))) { d[key][k] = r; changed++; } });
      });
      Object.keys(p.summaries || {}).forEach(function (k) { var r = p.summaries[k], l = d.summaries[k]; if (r && (!l || (r.at || 0) > (l.at || 0))) { d.summaries[k] = r; changed++; } });
      if ((p.settingsAt || 0) > (s.settingsAt || 0) && p.settings) {
        Object.keys(p.settings).forEach(function (k) { if (SYNC_KEYS.indexOf(k) >= 0) s[k] = p.settings[k]; });
        s.settingsAt = p.settingsAt;
        if (P.setAreas) P.setAreas(s.areas);
        changed++;
      }
      if (p.keys && ((p.keys.at || 0) > (s.keysAt || 0) || (!s.apiKey && !s.groqKey))) {
        if (p.keys.apiKey && p.keys.apiKey !== s.apiKey) { s.apiKey = p.keys.apiKey; s.models = []; s.model = ''; changed++; }
        if (p.keys.groqKey && p.keys.groqKey !== s.groqKey) { s.groqKey = p.keys.groqKey; changed++; }
        if (p.keys.cerebrasKey && p.keys.cerebrasKey !== s.cerebrasKey) { s.cerebrasKey = p.keys.cerebrasKey; changed++; }
        if (p.keys.mistralKey && p.keys.mistralKey !== s.mistralKey) { s.mistralKey = p.keys.mistralKey; changed++; }
        s.keysAt = Math.max(s.keysAt || 0, p.keys.at || 0);
      }
      track();
      if (changed) { origSave.call(O); if (O.flush) O.flush(); }
    } finally { merging = false; }
    if (changed && !O.ui.setup && !$('.scrim') && !$('.focusscreen') && document.activeElement && document.activeElement.id !== 'cap') O.render();
    return changed;
  };

  // ---- incoming (this device is the server) ----
  App.onSyncIn = function (rid, kind, peerId, json) {
    var reply = null;
    try {
      var msg = JSON.parse(json);
      if (kind === 'pair') {
        var list = peers().filter(function (x) { return x.id !== msg.id; });
        list.push({ id: msg.id, name: msg.name || 'Device', host: (msg.ips || [])[0] || '', secret: msg.secret, keys: !!msg.wantKeys, last: Date.now(), paired: Date.now() });
        O.S().syncPeers = list;
        pushPeersToNative();
        if (msg.data) O.mergeRemote(msg.data);
        reply = { data: O.syncPayload(!!msg.wantKeys) };
        O.save();
        closePairHost(msg.name);
      } else if (kind === 'sync') {
        var p = peers().filter(function (x) { return x.id === peerId; })[0];
        if (p && msg.push && O.onPush) { reply = { reply: O.onPush(msg.push, p) }; p.last = Date.now(); }
        else if (p) {
          var n = O.mergeRemote(msg);
          p.last = Date.now(); p.name = msg.name || p.name; if (msg.ips && msg.ips[0]) p.host = msg.ips[0];
          merging = true; origSave.call(O); merging = false;
          reply = O.syncPayload(p.keys);
          if (n) note('Synced ' + n + ' change' + (n === 1 ? '' : 's') + ' from ' + p.name);
          refreshDevices();
        }
      }
    } catch (e) { reply = null; }
    try { A().syncReply(rid, reply ? JSON.stringify(reply) : ''); } catch (e) { }
  };

  // ---- outgoing (this device asks a peer) ----
  // All devices are asked at the same time, with short timeouts, so one sleeping tablet never holds up the rest,
  // and the spinner always stops (hard limit below).
  var busy = false, again = false, timer = null, LIMIT = 45000;
  function scheduleSync(ms) {
    if (!O.data || !peers().length || !has('syncRequest')) return;
    clearTimeout(timer);
    timer = setTimeout(function () { O.syncNow(false); }, ms);
  }
  function why(body) {
    var b = String(body || '');
    if (/403|not paired/.test(b)) return 'unpaired';
    if (/busy/.test(b)) return 'busy';
    if (/refused|ECONNREFUSED/i.test(b)) return 'closed';
    return 'unreachable';
  }
  function syncOne(p, found) {
    var f = found[p.id];
    if (f && f.host && f.host !== p.host) p.host = f.host;   // it got a new address on the Wi-Fi
    if (!p.host) { p.error = 'unreachable'; return Promise.resolve(0); }
    var body = JSON.stringify(O.syncPayload(p.keys));
    return O.call('syncRequest', [p.host, p.secret, body], 22000).then(function (r) {
      if (!r.ok) { p.error = why(r.body); p.seen = !!f; return 0; }
      p.error = ''; p.seen = true; p.last = Date.now();
      var n = 0;
      try { n = O.mergeRemote(JSON.parse(r.body)); } catch (e) { }
      return n;
    }, function () { p.error = 'unreachable'; return 0; });
  }
  O.syncNow = function (manual) {
    if (busy) { again = true; if (manual) O.toast('Already syncing…'); return Promise.resolve(); }
    if (!peers().length) return Promise.resolve();
    if (!O.online()) { if (manual) O.toast('Connect to Wi-Fi to sync'); return Promise.resolve(); }
    busy = true; again = false; O.ui.syncing = true; refreshChip(); refreshDevices();
    var list = peers().slice(), total = 0, ended = false;
    function finish() {
      if (ended) return; ended = true;
      busy = false; O.ui.syncing = false;
      try { merging = true; origSave.call(O); } catch (e) { } finally { merging = false; }
      try { refreshChip(); refreshDevices(); if (O.railRefresh) O.railRefresh(); } catch (e) { }
      var ok = list.filter(function (p) { return !p.error; }), bad = list.filter(function (p) { return p.error; });
      if (manual) {
        var msg = ok.length ? (total ? 'Synced ' + total + ' change' + (total === 1 ? '' : 's') : 'Everything is up to date') + (bad.length ? ' · couldn\'t reach ' + bad.map(function (p) { return p.name; }).join(', ') : '') :
          bad.some(function (p) { return p.error === 'unpaired'; }) ? 'A device removed the pairing. Pair it again in Devices.' : 'Couldn\'t reach your other devices. Open Orbit on them (same Wi-Fi) and try again.';
        O.toast(msg, bad.length ? { ms: 6000, action: 'Devices', onAction: function () { O.go('devices'); } } : { ms: 4000 });
      } else if (total) note('Synced ' + total + ' change' + (total === 1 ? '' : 's'));
      if (again) scheduleSync(1500);
    }
    var guard = setTimeout(function () { list.forEach(function (p) { if (p._pending) p.error = 'unreachable'; }); finish(); }, LIMIT);
    // one quick look around the Wi-Fi first, so devices with a new address are found straight away
    O.call('syncDiscover', [], 3500).then(function (d) {
      var found = {}; try { JSON.parse(d.body || '[]').forEach(function (x) { found[x.id] = x; }); } catch (e) { }
      return Promise.all(list.map(function (p) {
        p._pending = true;
        return syncOne(p, found).then(function (n) { total += n; p._pending = false; }, function () { p._pending = false; });
      }));
    }).then(function () { clearTimeout(guard); finish(); }, function () { clearTimeout(guard); finish(); });
    return Promise.resolve();
  };
  function note(t) { if (!$('.scrim') && !$('.focusscreen')) O.toast(t); }

  // ---- status chip ----
  function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; }
  O.syncChipHtml = function () {
    var on = O.online(), ps = peers();
    if (!ps.length) return '<span class="syncchip" title="' + (on ? 'Online' : 'Offline') + '"><i class="' + (on ? '' : 'off') + '"></i>' + (on ? 'Online' : 'Offline') + '</span>';
    var okp = ps.filter(function (p) { return !p.error; }), last = Math.max.apply(null, okp.map(function (p) { return p.last || 0; }).concat([0])), err = !okp.length, part = okp.length && okp.length < ps.length;
    var label = O.ui.syncing ? 'Syncing…' : !on ? 'Offline' : err ? 'Not synced' : last ? 'Synced ' + ago(last) : 'Synced';
    var tip = ps.map(function (p) { return p.name + ': ' + (p.error ? 'not reached' : p.last ? 'synced ' + ago(p.last) + ' ago' : 'not yet'); }).join(' · ') + ' — tap to sync now';
    return '<button class="syncchip" data-act="syncNow" title="' + esc(tip) + '"><i class="' + (O.ui.syncing ? 'spin' : !on || err ? 'off' : part ? 'part' : '') + '"></i>' + label + '</button>';
  };
  function refreshChip() { document.querySelectorAll('.syncchip').forEach(function (c) { var t = document.createElement('div'); t.innerHTML = O.syncChipHtml(); c.parentNode.replaceChild(t.firstChild, c); }); }
  function refreshDevices() { var d = $('#devicesec'); if (d) { var t = document.createElement('div'); t.innerHTML = O.renderDevices(); d.parentNode.replaceChild(t.firstChild, d); } }

  O.syncWhy = function (p) {
    return p.error === 'unpaired' ? 'Pairing was removed on that device. Pair again.' : p.error === 'busy' ? 'It was busy, will try again' :
      p.error === 'closed' ? 'Orbit isn\'t open on it' : p.seen ? 'Found it, but it didn\'t answer (keep Orbit open on it)' : 'Not found on this Wi-Fi. Open Orbit on it';
  };
  O.syncPeersList = function () { return peers(); };
  O.syncAgo = ago;
  // ---- Settings → Devices ----
  O.renderDevices = function () {
    var me = info(), ps = peers(), s = O.S();
    if (!O.syncSupported()) return '<div class="sec rise" id="devicesec"><h3>Devices</h3><div class="srow"><div class="sl"><b>Wi-Fi sync</b><small>Available in the Orbit app on Android and Windows</small></div></div></div>';
    var h = '<div class="sec rise" id="devicesec"><h3>Devices · Wi-Fi sync</h3>' +
      '<div class="srow"><div class="sl"><b>This device</b><small>' + esc(me.name || 'This device') + ((me.ips || []).length ? ' · ' + esc(me.ips[0]) : ' · not on Wi-Fi') + '</small></div><input class="inp" data-set="deviceName" value="' + esc(s.deviceName || '') + '" placeholder="Rename" style="width:120px;height:34px;font-size:13px"></div>';
    if (me.running === false) h += '<div class="banner amber" style="margin:8px 0">' + I.bell + '<span class="grow">Sync on this device isn\'t running. Close Orbit fully (also from the tray) and open it again.</span></div>';
    if (me.firewall === 'missing') h += '<div class="srow"><span class="devdot off"></span><div class="sl"><b>Let your tablet and phone reach this laptop</b><small>Windows Firewall may be blocking Orbit, so your other devices can\'t send changes here. Windows will ask you to allow it once.</small></div><button class="btn small violet" data-act="fwFix">Allow</button></div>';
    ps.forEach(function (p) {
      h += '<div class="srow"><span class="devdot ' + (p.error ? 'off' : '') + '"></span><div class="sl"><b>' + esc(p.name) + '</b><small>' + (p.error ? O.syncWhy(p) + ' · last synced ' + (p.last ? ago(p.last) + ' ago' : 'never') : 'Synced ' + (p.last ? ago(p.last) + (ago(p.last) === 'now' ? '' : ' ago') : 'never')) + (p.keys ? ' · shares AI keys' : '') + '</small></div>' +
        '<span style="display:flex;gap:6px"><button class="btn small line" data-act="syncNow">Sync</button><button class="btn small ghost" data-act="unpair" data-id="' + esc(p.id) + '" aria-label="Remove ' + esc(p.name) + '">' + I.trash + '</button></span></div>';
    });
    h += '<div class="srow"><div class="sl"><b>' + (ps.length ? 'Add another device' : 'Pair a device') + '</b><small>Phone, tablet or laptop on the same Wi-Fi. Everything is encrypted.</small></div><button class="btn small violet" data-act="pairDevice">Pair</button></div></div>';
    return h;
  };

  // ---- pairing ----
  var hostSheet = null;
  function closePairHost(name) {
    if (hostSheet) { try { A().syncPairEnd(); } catch (e) { } O.closeSheet(true); hostSheet = null; O.toast('Paired with ' + (name || 'your device') + ' ✓', { tick: true }); O.render(); }
  }
  function pairSheet() {
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Pair a device</b><span style="width:50px"></span></div>' +
      '<p class="sub" style="margin:0 0 14px">Open Orbit on both devices, on the same Wi-Fi. One shows a code, the other types it.</p>' +
      '<button class="pairopt" data-pick="host"><b>Show a code on this device</b><small>Use this on the device you\'re holding less, e.g. the laptop</small></button>' +
      '<button class="pairopt" data-pick="join"><b>Enter a code from another device</b><small>The other device shows a 6-digit code</small></button>');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return O.closeSheet();
      var b = e.target.closest('[data-pick]'); if (!b) return;
      O.closeSheet(true);
      if (b.getAttribute('data-pick') === 'host') showCode(); else joinSheet();
    });
  }
  function showCode() {
    var pin = String(Math.floor(100000 + Math.random() * 900000)), me = info();
    try { A().syncPairBegin(pin); } catch (e) { }
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Pairing code</b><span style="width:50px"></span></div>' +
      '<div class="paircode">' + pin.slice(0, 3) + ' ' + pin.slice(3) + '</div>' +
      '<p style="text-align:center;font-size:13.5px;color:var(--muted);margin:6px 0 0">On the other device: Settings → Devices → Pair → <b>Enter a code</b>.</p>' +
      '<p style="text-align:center;font-size:12.5px;color:var(--faint);margin:10px 0 0">This device: <b>' + esc(me.name || '') + '</b>' + ((me.ips || []).length ? ' · ' + esc(me.ips.join(', ')) : '') + '</p>' +
      '<div class="banner violet shim" style="margin-top:14px">' + I.spark + '<span class="grow">Waiting for the other device… the code works for 5 minutes.</span></div>', { onClose: function () { try { A().syncPairEnd(); } catch (e) { } hostSheet = null; } });
    hostSheet = sc;
    sc.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) O.closeSheet(); });
  }
  function joinSheet() {
    var st = { found: null, host: '', keys: true, busy: false, err: '' };
    var sc = O.sheet('<div id="pj"></div>');
    function draw() {
      $('#pj', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Enter the code</b><button class="btn dark small" data-go' + (st.busy ? ' disabled' : '') + '>Pair</button></div>' +
        '<div class="field"><div class="flabel">Device</div>' + (st.found === null ? '<div class="shim" style="font-size:13px;color:var(--muted);padding:6px 0">Looking for Orbit on this Wi-Fi…</div>' :
          (st.found.length ? '<div class="chips">' + st.found.map(function (f) { return '<button class="chip' + (st.host === f.host ? ' on' : '') + '" data-host="' + esc(f.host) + '">' + esc(f.name) + (f.pairing ? ' · showing code' : '') + '</button>'; }).join('') + '</div>' : '<div style="font-size:13px;color:var(--muted)">No device found automatically. Type its address (shown under the code).</div>')) +
        '<input class="inp" id="pj-host" placeholder="Address, e.g. 192.168.1.20" value="' + esc(st.host) + '" style="margin-top:8px" inputmode="decimal"></div>' +
        '<div class="field"><div class="flabel">6-digit code</div><input class="inp paircodein" id="pj-pin" inputmode="numeric" maxlength="7" placeholder="123 456" autocomplete="off"></div>' +
        '<div class="srow" style="border:0"><div class="sl"><b>Share AI keys</b><small>Copies your Groq and Gemini keys to the other device (encrypted)</small></div><button class="switch' + (st.keys ? ' on' : '') + '" data-keys></button></div>' +
        (st.busy ? '<div class="banner violet shim">' + I.spark + '<span class="grow">Pairing and syncing…</span></div>' : '') +
        (st.err ? '<div class="banner amber"><span class="grow">' + esc(st.err) + '</span></div>' : '');
    }
    draw();
    O.call('syncDiscover', [], 5000).then(function (r) {
      try { st.found = JSON.parse(r.body || '[]'); } catch (e) { st.found = []; }
      var showing = st.found.filter(function (f) { return f.pairing; })[0] || (st.found.length === 1 ? st.found[0] : null);
      if (showing && !st.host) st.host = showing.host;
      var pin = $('#pj-pin', sc) ? $('#pj-pin', sc).value : '';
      draw(); if (pin) $('#pj-pin', sc).value = pin;
    });
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      var pinV = $('#pj-pin', sc).value;
      if (b.hasAttribute('data-host')) { st.host = b.getAttribute('data-host'); draw(); $('#pj-pin', sc).value = pinV; return; }
      if (b.hasAttribute('data-keys')) { st.keys = !st.keys; b.classList.toggle('on', st.keys); return; }
      if (b.hasAttribute('data-go')) {
        var host = $('#pj-host', sc).value.trim(), pin = pinV.replace(/\D/g, '');
        if (!host) { st.err = 'Pick the device or type its address.'; draw(); $('#pj-pin', sc).value = pinV; return; }
        if (pin.length !== 6) { st.err = 'The code has 6 digits.'; draw(); $('#pj-pin', sc).value = pinV; return; }
        st.host = host; st.busy = true; st.err = ''; draw(); $('#pj-pin', sc).value = pinV;
        var me = info();
        var hello = { id: me.id, name: me.name, ips: me.ips || [], wantKeys: st.keys, data: O.syncPayload(st.keys) };
        O.call('syncPair', [host, pin, JSON.stringify(hello)], 40000).then(function (r) {
          st.busy = false;
          if (!r.ok) {
            st.err = /wrong code/.test(r.body) ? 'That code didn\'t match. Check it and try again.' : /not pairing/.test(r.body) ? 'The other device isn\'t showing a code right now. Tap “Show a code” there.' : 'Couldn\'t reach ' + host + '. Make sure Orbit is open there and both are on the same Wi-Fi.';
            draw(); $('#pj-pin', sc).value = pinV; return;
          }
          var ans = JSON.parse(r.body);
          var list = peers().filter(function (x) { return x.id !== ans.id; });
          list.push({ id: ans.id, name: ans.name || 'Device', host: host, secret: ans.secret, keys: st.keys, last: Date.now(), paired: Date.now() });
          O.S().syncPeers = list;
          pushPeersToNative();
          if (ans.data) O.mergeRemote(ans.data);
          O.save();
          O.closeSheet();
          O.render();
          O.toast('Paired with ' + (ans.name || 'your device') + ' ✓ Everything is synced.', { tick: true, ms: 4000 });
        });
      }
    });
    sc.addEventListener('input', function (e) { if (e.target.id === 'pj-pin') { var v = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = v.length > 3 ? v.slice(0, 3) + ' ' + v.slice(3) : v; } });
  }

  // ---- actions & lifecycle ----
  var prevExtra = O.extraAct;
  O.extraAct = function (act, el, e) {
    if (act === 'syncNow') { O.syncNow(true); return true; }
    if (act === 'fwFix') {
      O.toast('Windows will ask to allow Orbit. Choose Yes.', { ms: 5000 });
      O.call('firewallFix', [], 130000).then(function (r) { O.toast(r.ok ? 'Done. Your devices can reach this laptop now.' : 'Not changed. You can try again any time.', { tick: r.ok }); refreshDevices(); if (r.ok) scheduleSync(800); });
      return true;
    }
    if (act === 'pairDevice') { pairSheet(); return true; }
    if (act === 'unpair') {
      if (!el._sure) { el._sure = true; el.classList.add('danger'); O.toast('Tap again to remove this device'); setTimeout(function () { el._sure = false; }, 3000); return true; }
      var id = el.getAttribute('data-id');
      O.S().syncPeers = peers().filter(function (p) { return p.id !== id; });
      pushPeersToNative(); O.save(); O.render(); O.toast('Device removed');
      return true;
    }
    return prevExtra ? prevExtra(act, el, e) : false;
  };
  var prevResume = App.onResume;
  App.onResume = function () { if (prevResume) prevResume.apply(App, arguments); pushPeersToNative(); scheduleSync(800); };
  (function init() { if (!O.data) { setTimeout(init, 100); return; } pushPeersToNative(); track(); })();
  setTimeout(function () { if (O.data) scheduleSync(10); }, 2500);
  var desktop = /Windows/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent);
  setInterval(function () { if (!document.hidden || desktop) scheduleSync(10); }, desktop ? 60000 : 90000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) scheduleSync(600); });
  window.addEventListener('focus', function () { scheduleSync(600); });
  window.addEventListener('online', function () { scheduleSync(1500); });
})();
