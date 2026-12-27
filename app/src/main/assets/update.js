/* Orbit — in-app updates. Checks the GitHub release, downloads the new version
   and installs it: one tap on Android (Android always asks), a restart on Windows. */
(function () {
  'use strict';
  var O = window.O, I = O.I, App = window.App;
  var REPO = 'Upadesh21/voice-tasks';
  var EVERY = 6 * 3600e3;
  var U = O.upd = { state: 'idle', pct: 0, latest: null, error: '' };
  function A() { return window.Android || {}; }
  function esc(s) { return O.esc ? O.esc(s) : String(s); }
  function plat() { try { return A().platform ? A().platform() : 'android'; } catch (e) { return 'android'; } }
  function store() { try { return JSON.parse(localStorage.getItem('orbit-upd') || '{}'); } catch (e) { return {}; } }
  function keep(o) { try { localStorage.setItem('orbit-upd', JSON.stringify(Object.assign(store(), o))); } catch (e) { } }
  function nums(v) { var m = String(v || '').match(/(\d+)\.(\d+)\.(\d+)/); return m ? [+m[1], +m[2], +m[3]] : null; }
  function newer(a, b) { a = nums(a); b = nums(b); if (!a || !b) return false; for (var i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; } return false; }
  O.appVersion = function () {
    try { if (A().appVersion) return A().appVersion(); } catch (e) { }
    try { return String(A().version ? A().version() : '').replace(/\s*\(.*\)$/, ''); } catch (e) { return ''; }
  };
  function canUpdate() { return !!(A().updateDownload && A().updateInstall) && !!nums(O.appVersion()); }

  function notesFrom(body) {
    var m = String(body || '').match(/What's new:\s*([\s\S]*?)(\n\s*\n|$)/i);
    return m ? m[1].trim().slice(0, 400) : '';
  }
  O.checkUpdate = function (manual) {
    if (!canUpdate()) { if (manual) O.toast('Updates work in the installed app'); return Promise.resolve(null); }
    if (U.state === 'checking' || U.state === 'downloading') return Promise.resolve(U.latest);
    U.state = 'checking'; U.error = ''; refresh();
    return fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        keep({ checked: Date.now() });
        var ver = String(j.tag_name || '').replace(/^v/, ''), assets = j.assets || [];
        function find(re) { var a = assets.filter(function (x) { return re.test(x.name); })[0]; return a ? { url: a.browser_download_url, size: a.size, name: a.name } : null; }
        var L = { ver: ver, notes: notesFrom(j.body), apk: find(/\.apk$/i), setup: find(/^Orbit-Setup-.*\.exe$/i), portable: find(/^Orbit-Portable-.*\.exe$/i) };
        var file = fileFor(L);
        if (!newer(ver, O.appVersion()) || !file) { U.latest = null; U.state = 'idle'; if (manual) O.toast(newer(ver, O.appVersion()) ? 'Orbit ' + ver + ' is still being built · try again in a few minutes' : 'You have the latest Orbit (' + O.appVersion() + ')', { tick: !newer(ver, O.appVersion()) }); refresh(); return null; }
        if (!U.latest || U.latest.ver !== ver) { U.latest = L; U.state = 'available'; }
        else if (U.state === 'checking') U.state = U.file === ver ? 'ready' : 'available';
        refresh();
        if (manual || store().skip !== ver) showBar();
        return L;
      })
      .catch(function (e) {
        U.state = U.latest ? 'available' : 'idle';
        if (manual) O.toast('Couldn\'t check for updates · ' + (/Failed to fetch|NetworkError/i.test(e.message) ? 'no internet' : e.message));
        refresh();
        return null;
      });
  };
  function fileFor(L) {
    var p = plat();
    if (p === 'windows') { var port = false; try { port = A().isPortable && A().isPortable(); } catch (e) { } return port ? L.portable : L.setup; }
    return L.apk;
  }
  function mb(n) { return n ? (n / 1048576).toFixed(1) + ' MB' : ''; }

  // ---------- downloading and installing ----------
  O.startUpdate = function () {
    var L = U.latest; if (!L) return O.checkUpdate(true);
    if (U.state === 'downloading') return;
    if (U.state === 'ready') return install();
    if (plat() !== 'windows' && A().updateCanInstall && !A().updateCanInstall()) return askAllow();
    var f = fileFor(L);
    U.state = 'downloading'; U.pct = 0; refresh(); showBar();
    O.call('updateDownload', [f.url], 15 * 60000).then(function (r) {
      if (!r.ok) { U.state = 'available'; U.error = r.body || 'failed'; refresh(); showBar(); O.toast('Download stopped · ' + (/timeout|connection|cut off|Unable|resolve/i.test(U.error) ? 'check your internet and try again' : U.error), { ms: 6000 }); return; }
      U.state = 'ready'; U.file = L.ver; refresh();
      install();
    });
  };
  App.onUpdateProgress = function (pct) { U.pct = pct; var b = document.querySelector('.updbar .updpct'); if (b) b.style.width = Math.max(4, pct) + '%'; var t = document.querySelector('.updbar .updstate'); if (t && pct >= 0) t.textContent = 'Downloading… ' + pct + '%'; };
  function install() {
    if (plat() === 'windows') {
      showBar();   // "Restart to update"
      return;
    }
    var ok = false; try { ok = A().updateInstall(); } catch (e) { }
    if (!ok) { U.state = 'available'; refresh(); O.toast('Couldn\'t open the installer · try again'); return; }
    keep({ installing: U.latest.ver });
  }
  function restartNow() {
    var ok = false; try { ok = A().updateInstall(); } catch (e) { }
    if (!ok) { U.state = 'available'; refresh(); O.toast('Couldn\'t start the update · try again'); return; }
    O.toast('Updating Orbit… it opens again by itself', { ms: 8000 });
  }
  function askAllow() {
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>One-time step</b><span style="width:50px"></span></div>' +
      '<p style="margin:4px 0 14px;line-height:1.5">Android needs your OK once before Orbit can install its own updates.<br><br>Tap <b>Allow</b>, turn on <b>Allow from this source</b>, then come back. The update starts by itself.</p>' +
      '<button class="btn primary" style="width:100%" data-upd="allow">Allow</button>');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-upd=allow]')) { U.waitAllow = true; try { A().updateAllow(); } catch (x) { } O.closeSheet(); }
    });
  }
  var oldResume = App.onResume;
  App.onResume = function () {
    var r = oldResume ? oldResume.apply(App, arguments) : undefined;
    if (U.waitAllow) { U.waitAllow = false; if (A().updateCanInstall && A().updateCanInstall()) setTimeout(O.startUpdate, 300); else O.toast('Orbit can\'t install updates until you allow it'); }
    else if (Date.now() - (store().checked || 0) > EVERY) setTimeout(function () { O.checkUpdate(false); }, 1500);
    return r;
  };

  // ---------- the update bar ----------
  function showBar() {
    var L = U.latest; if (!L) return;
    var el = document.querySelector('.updbar');
    if (!el) { el = document.createElement('div'); el.className = 'updbar'; document.body.appendChild(el); el.addEventListener('click', barClick); }
    var win = plat() === 'windows', f = fileFor(L) || {};
    var state = U.state === 'downloading' ? 'Downloading…' + (U.pct > 0 ? ' ' + U.pct + '%' : '')
      : U.state === 'ready' ? (win ? 'Ready · Orbit restarts to finish' : 'Downloaded · tap Install on the next screen')
      : 'Orbit ' + esc(L.ver) + ' is ready' + (f.size ? ' · ' + mb(f.size) : '');
    var btn = U.state === 'downloading' ? '' : U.state === 'ready' ? (win ? '<button class="btn primary small" data-upd="restart">Restart now</button>' : '<button class="btn primary small" data-upd="install">Install</button>') : '<button class="btn primary small" data-upd="go">Update</button>';
    el.innerHTML = '<span class="updic">' + (I.download || I.sync || I.spark) + '</span><div class="grow"><b class="updstate">' + state + '</b>' +
      (L.notes && U.state !== 'downloading' ? '<small>' + esc(L.notes) + '</small>' : '') +
      (U.state === 'downloading' ? '<div class="updtrack"><i class="updpct" style="width:' + Math.max(4, U.pct) + '%"></i></div>' : '') + '</div>' +
      (U.state === 'downloading' ? '' : '<button class="btn ghost small" data-upd="later">Later</button>') + btn;
  }
  function hideBar() { var el = document.querySelector('.updbar'); if (el) el.remove(); }
  function barClick(e) {
    var b = e.target.closest('[data-upd]'); if (!b) return;
    var k = b.getAttribute('data-upd');
    if (k === 'later') { if (U.latest) keep({ skip: U.latest.ver }); hideBar(); O.toast('You can update any time in Settings › App'); }
    else if (k === 'go') O.startUpdate();
    else if (k === 'install') install();
    else if (k === 'restart') restartNow();
  }
  function refresh() { if (U.state !== 'idle' && document.querySelector('.updbar')) showBar(); if (O.ui && O.ui.view === 'settings' && !document.querySelector('.scrim') && O.render) O.render(); }

  // Settings › App: version row
  O.updateRowHtml = function () {
    var v = O.appVersion() || '', L = U.latest;
    var status = U.state === 'checking' ? 'Checking…' : U.state === 'downloading' ? 'Downloading ' + (U.pct > 0 ? U.pct + '%' : '…') : U.state === 'ready' ? 'Update downloaded' : L ? 'Orbit ' + esc(L.ver) + ' is ready' : (store().checked ? 'Up to date · checked ' + O.timeAgo(store().checked) : 'Checks by itself every few hours');
    var btn = !canUpdate() ? '' : L && U.state !== 'downloading' ? '<button class="btn small primary" data-act="updGo">' + (U.state === 'ready' ? (plat() === 'windows' ? 'Restart now' : 'Install') : 'Update') + '</button>' : U.state === 'downloading' || U.state === 'checking' ? '' : '<button class="btn small line" data-act="updCheck">Check now</button>';
    return '<div class="srow"><div class="sl"><b>Orbit ' + esc(v) + '</b><small>' + status + '</small></div>' + btn + '</div>';
  };
  var prevAct = O.extraAct;
  O.extraAct = function (act, el, e) {
    if (act === 'updCheck') { O.checkUpdate(true); return true; }
    if (act === 'updGo') { if (U.state === 'ready' && plat() === 'windows') restartNow(); else O.startUpdate(); return true; }
    return prevAct ? prevAct(act, el, e) : false;
  };

  if (!O.timeAgo) O.timeAgo = function (t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  // first check shortly after opening; then every 6 hours while open
  setTimeout(function () { var s = store(); if (s.installing && !newer(s.installing, O.appVersion())) { keep({ installing: null }); O.toast('Updated to Orbit ' + O.appVersion(), { tick: true, ms: 5000 }); } O.checkUpdate(false); }, 8000);
  setInterval(function () { if (Date.now() - (store().checked || 0) > EVERY) O.checkUpdate(false); }, 30 * 60000);
})();
