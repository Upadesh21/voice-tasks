/* Orbit 2.2 — Gmail (read-only) and Google Drive. Your Google sign-in stays on the device; nothing here sends or deletes email. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var SCOPES = ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/drive.appdata', 'https://www.googleapis.com/auth/drive.readonly', 'https://www.googleapis.com/auth/calendar.events'];
  var token = null, tokenAt = 0, busy = false;
  function has(fn) { try { return typeof A()[fn] === 'function'; } catch (e) { return false; } }
  O.googleAvailable = function () { return has('googleConnect') && has('googleApi'); };

  // ---- bridge ----
  function connect(interactive) {
    if (token && Date.now() - tokenAt < 45 * 60000) return Promise.resolve({ ok: true, token: token });
    if (!O.googleAvailable()) return Promise.resolve({ ok: false, error: 'This version of Orbit can\'t connect to Google.' });
    var s = O.S();
    return O.call('googleConnect', [SCOPES.join(' '), !!interactive, s.googleClientId || '', s.googleClientSecretSet ? '' : ''], interactive ? 180000 : 30000).then(function (r) {
      if (!r.ok) return { ok: false, error: r.body };
      try {
        var o = JSON.parse(r.body); token = o.token; tokenAt = Date.now();
        if (o.email && o.email !== s.googleEmail) { s.googleEmail = o.email; O.save(); }
        return { ok: true, token: token };
      } catch (e) { return { ok: false, error: 'Bad answer from Google sign-in' }; }
    });
  }
  function api(method, url, body, ctype) {
    return connect(false).then(function (c) {
      if (!c.ok) return { ok: false, status: 401, body: c.error };
      return O.call('googleApi', [method, url, token, body || '', ctype || 'application/json'], 60000).then(function (r) {
        var st = 0, b = r.body;
        try { var o = JSON.parse(r.body); st = o.status; b = o.body; } catch (e) { }
        if (st === 401) { token = null; }
        return { ok: r.ok && st >= 200 && st < 300, status: st, body: b };
      });
    });
  }
  O.googleApi = function (m, u, b, c) { return api(m, u, b, c); };
  function j(r) { try { return JSON.parse(r.body); } catch (e) { return null; } }
  // A plain-words reason for a failed Google call, so the user knows what to fix.
  function why(r, what) {
    var msg = ''; try { var o = JSON.parse(r.body); msg = (o.error && (o.error.message || o.error_description || o.error)) || ''; } catch (e) { msg = String(r.body || '').slice(0, 160); }
    if (typeof msg !== 'string') msg = JSON.stringify(msg).slice(0, 160);
    if (r.status === 0) return /blocked/.test(msg) ? what + ' blocked' : 'No internet for ' + what;
    if (r.status === 401) return 'Google sign-in expired. Tap Disconnect, then Connect again.';
    if (r.status === 403 && /insufficient|scope|permission/i.test(msg)) return 'Google didn\'t give Orbit ' + what + ' permission. Tap Disconnect, then Connect again and tick every box on Google\'s screen.';
    if (r.status === 403 && /has not been used|disabled|not enabled/i.test(msg)) return 'The ' + what + ' API is off in Google Cloud. Enable it there, wait 5 minutes, then try again.';
    return what + ' failed (' + r.status + '): ' + msg.slice(0, 140);
  }

  // ================= Gmail → review =================

  function b64url(s) {
    try { s = s.replace(/-/g, '+').replace(/_/g, '/'); var bin = atob(s), bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder('utf-8').decode(bytes); } catch (e) { return ''; }
  }
  function plainText(payload) {
    if (!payload) return '';
    if (payload.mimeType === 'text/plain' && payload.body && payload.body.data) return b64url(payload.body.data);
    var parts = payload.parts || [], out = '';
    for (var i = 0; i < parts.length && !out; i++) out = plainText(parts[i]);
    if (!out && payload.mimeType === 'text/html' && payload.body && payload.body.data) out = b64url(payload.body.data).replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
    return out;
  }
  function header(m, name) { var h = ((m.payload || {}).headers || []).filter(function (x) { return x.name.toLowerCase() === name; })[0]; return h ? h.value : ''; }
  O.checkMail = function (manual) {
    var s = O.S();
    if (busy || !s.googleEmail || s.gmailOn === false || !O.online() || !O.hasAI()) { if (manual && !O.hasAI()) O.toast('Add an AI key first'); return Promise.resolve(0); }
    busy = true;
    var label = (s.gmailLabel || 'Orbit').trim(), seen = O.data.mailSeen = O.data.mailSeen || {};
    var q = encodeURIComponent('label:"' + label.replace(/"/g, '') + '" newer_than:30d');
    return api('GET', 'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=15&q=' + q).then(function (r) {
      if (!r.ok) { busy = false; s.gmailErr = why(r, 'Gmail'); O.save(); if (manual) O.toast(s.gmailErr, { ms: 9000 }); return 0; }
      if (s.gmailErr) { s.gmailErr = ''; }
      var ids = ((j(r) || {}).messages || []).map(function (m) { return m.id; }).filter(function (id) { return !seen[id]; }).slice(0, 5);
      if (!ids.length) { busy = false; s.gmailChecked = Date.now(); O.save(); if (manual) O.toast('No new emails with the ' + label + ' label'); return 0; }
      var chain = Promise.resolve(0);
      ids.forEach(function (id) {
        chain = chain.then(function (n) {
          return api('GET', 'https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id + '?format=full').then(function (mr) {
            var m = mr.ok ? j(mr) : null; if (!m) return n;
            var subject = header(m, 'subject') || '(no subject)', from = header(m, 'from').replace(/<.*>/, '').replace(/"/g, '').trim();
            var text = ('From: ' + from + '\nSubject: ' + subject + '\n\n' + (plainText(m.payload) || m.snippet || '')).slice(0, 8000);
            var settings = O.aiSettings();
            var prompt = P.geminiPrompt(text, 'share', new Date(), settings, O.open().sort(O.byDue).slice(0, 50)) + '\n\nThe input is an EMAIL the user labelled for follow-up. Make tasks only for things the user needs to do. Put who sent it in notes.';
            return O.ask(prompt, { timeout: 25000 }).then(function (ar) {
              seen[id] = Date.now();
              var res = null;
              if (ar.ok) { try { res = P.parseGemini(ar.body, new Date(), settings); } catch (e) { res = null; } }
              var link = 'https://mail.google.com/mail/u/0/#all/' + (m.threadId || id);
              O.data.review.push({ id: 'rv' + id, updated: Date.now(), kind: 'mail', mailId: id, link: link, title: subject, meta: 'Email from ' + (from || 'someone'), at: Date.now(), tasks: res && res.tasks ? res.tasks : [], via: ar.via || '' });
              O.save();
              return n + 1;
            });
          });
        });
      });
      return chain.then(function (n) {
        busy = false; s.gmailChecked = Date.now();
        // forget very old seen ids
        var cut = Date.now() - 60 * O.DAY; Object.keys(seen).forEach(function (k) { if (seen[k] < cut) delete seen[k]; });
        O.save(); O.render();
        if (n) O.toast(n + ' email' + (n > 1 ? 's' : '') + ' ready to review', { action: 'Review', onAction: function () { openReview(O.data.review[O.data.review.length - n].id); } });
        return n;
      });
    }).catch(function () { busy = false; return 0; });
  };
  O.reviewItems = function () {
    return (O.data.review || []).filter(function (r) { return !r.done; }).map(function (r) { return { id: r.id, kind: r.kind, title: r.title, meta: r.meta + (r.tasks.length ? ' · ' + r.tasks.length + ' task' + (r.tasks.length > 1 ? 's' : '') : ' · no tasks found') }; });
  };
  function openReview(id) {
    var r = (O.data.review || []).filter(function (x) { return x.id === id; })[0]; if (!r) return;
    function finish() { r.done = true; r.updated = Date.now(); O.data.review = O.data.review.filter(function (x) { return !x.done || Date.now() - x.at < 7 * O.DAY; }); O.save(); O.render(); }
    O.reviewTasks(r.title, {
      title: 'From email', source: 'email', preset: { ok: true, tasks: r.tasks, via: r.via },
      headHtml: '<div class="mailhead"><span class="aic">' + I.maillabel + '</span><div class="grow"><b>' + esc(r.title) + '</b><small>' + esc(r.meta) + '</small></div><button class="btn small line" data-openmail="' + esc(r.link) + '">Open email</button></div>',
      extra: function () { return { mailId: r.mailId, mailLink: r.link }; },
      onAdded: finish, onSkip: finish
    });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-openmail]'); if (b) { try { A().openUrl(b.getAttribute('data-openmail')); } catch (x) { } } });

  // ================= Drive =================
  // Backups go to Orbit's private app folder on your Drive, encrypted with your backup passphrase (AES-256-GCM).
  function enc(str, pass) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    }).then(function (key) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(str)); })
      .then(function (ct) { return JSON.stringify({ orbit: 1, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) }); });
  }
  function dec(json, pass) {
    var o = JSON.parse(json);
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(o.salt), iterations: 150000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct)); })
      .then(function (pt) { return new TextDecoder().decode(pt); });
  }
  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  O.driveCrypto = { enc: enc, dec: dec };
  function passphrase() { try { return A().secretGet('drivePass') || ''; } catch (e) { return ''; } }
  O.driveBackup = function (manual) {
    var s = O.S(), pass = passphrase();
    if (!s.googleEmail) return Promise.resolve(false);
    if (!pass) { if (manual) setPass(function () { O.driveBackup(true); }); return Promise.resolve(false); }
    var name = 'orbit-backup-' + O.dayKey(O.today0()) + '.orbit';
    if (!window.crypto || !crypto.subtle) { if (manual) O.toast('This device can\'t encrypt backups (update Android System WebView from the Play Store)', { ms: 7000 }); return Promise.resolve(false); }
    return enc(JSON.stringify(O.cleanCopy ? O.cleanCopy() : O.data), pass).then(function (blob) {
      var boundary = 'orbit' + Date.now();
      var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: name, parents: ['appDataFolder'] }) + '\r\n--' + boundary + '\r\nContent-Type: application/json\r\n\r\n' + blob + '\r\n--' + boundary + '--';
      return api('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', body, 'multipart/related; boundary=' + boundary);
    }).then(function (r) {
      if (!r.ok) { if (manual) O.toast(why(r, 'Drive'), { ms: 9000 }); O.S().driveError = why(r, 'Drive'); O.save(); return false; }
      O.S().driveError = '';
      s.driveBackupAt = Date.now(); O.save();
      // keep the 12 newest
      api('GET', 'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&orderBy=createdTime%20desc&pageSize=100&fields=files(id,name,createdTime)').then(function (lr) {
        ((j(lr) || {}).files || []).slice(12).forEach(function (f) { api('DELETE', 'https://www.googleapis.com/drive/v3/files/' + f.id); });
      });
      if (manual) { O.toast('Backed up to Google Drive', { tick: true }); O.render(); }
      return true;
    }, function (e) { if (manual) O.toast('Drive backup failed: ' + (e && e.message || 'encryption error'), { ms: 8000 }); return false; });
  };
  function driveRestore() {
    api('GET', 'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&orderBy=createdTime%20desc&pageSize=12&fields=files(id,name,createdTime,size)').then(function (r) {
      var files = (j(r) || {}).files || [];
      if (!r.ok) { O.toast(why(r, 'Drive'), { ms: 9000 }); return; }
      if (!files.length) { O.toast('No Drive backups yet'); return; }
      var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Restore from Drive</b><span style="width:50px"></span></div><p class="sub" style="margin-top:0">Merges into what you have. Nothing is deleted.</p><div class="stack" style="gap:6px">' +
        files.map(function (f) { return '<button class="tplrow" data-fid="' + esc(f.id) + '"><span class="tplic">' + I.cloud + '</span><span class="grow"><b>' + esc(O.fmtDay(new Date(f.createdTime).getTime(), true)) + '</b><small>' + Math.round((f.size || 0) / 1024) + ' KB</small></span><span class="btn small line">Restore</span></button>'; }).join('') + '</div>');
      sc.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-close')) return O.closeSheet();
        var fid = b.getAttribute('data-fid'); if (!fid) return;
        b.querySelector('.btn').textContent = 'Restoring…';
        api('GET', 'https://www.googleapis.com/drive/v3/files/' + fid + '?alt=media').then(function (fr) {
          if (!fr.ok) { O.toast('Couldn\'t download that backup'); return; }
          var tryPass = function (pass) {
            dec(fr.body, pass).then(function (txt) { O.closeSheet(); App.onImport(txt); }, function () { O.toast('Wrong backup passphrase'); setPass(function (p) { tryPass(p); }, true); });
          };
          var p = passphrase(); if (p) tryPass(p); else setPass(function (np) { tryPass(np); }, true);
        });
      });
    });
  }
  function setPass(after, restoring) {
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Backup passphrase</b><button class="btn dark small" data-save>Save</button></div>' +
      '<p class="sub" style="margin-top:0">' + (restoring ? 'Type the passphrase you used for these backups.' : 'Drive backups are locked with this. Use the same one on every device. If you forget it, the backups can\'t be opened.') + '</p>' +
      '<div class="field"><label for="dp-1">Passphrase</label><input class="inp" type="password" id="dp-1" autocomplete="new-password"></div>' + (restoring ? '' : '<div class="field"><label for="dp-2">Again</label><input class="inp" type="password" id="dp-2" autocomplete="new-password"></div>'));
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-save')) {
        var p1 = $('#dp-1', sc).value, p2 = restoring ? p1 : $('#dp-2', sc).value;
        if (p1.length < 6) { O.toast('Use at least 6 characters'); return; }
        if (p1 !== p2) { O.toast('They don\'t match'); return; }
        try { A().secretSet('drivePass', p1); } catch (x) { }
        O.closeSheet(); if (after) after(p1);
      }
    });
  }
  // Google Doc link → note
  var DOC_RE = /https:\/\/docs\.google\.com\/document\/d\/([A-Za-z0-9_-]{20,})/;
  O.docLinkToNote = function (text) {
    var m = DOC_RE.exec(text || ''); if (!m || !O.S().googleEmail) return false;
    O.toast('Reading the Google Doc…');
    api('GET', 'https://www.googleapis.com/drive/v3/files/' + m[1] + '?fields=name').then(function (nr) {
      var name = (j(nr) || {}).name || 'Google Doc';
      return api('GET', 'https://www.googleapis.com/drive/v3/files/' + m[1] + '/export?mimeType=text%2Fplain').then(function (r) {
        if (!r.ok) { O.toast(r.status === 404 || r.status === 403 ? 'Can\'t open that doc with your Google account' : 'Couldn\'t read the doc'); return; }
        var body = String(r.body || '').replace(/^\uFEFF/, '').trim().slice(0, 60000);
        var n = O.addNote({ raw: body, body: body + '\n\n' + m[0], title: name, source: 'drive' });
        O.render();
        O.toast('Saved “' + name + '” as a note', { tick: true, action: 'Open', onAction: function () { O.openNote(n.id); } });
      });
    });
    return true;
  };

  // ================= settings =================
  O.googleSummary = function () { var s = O.S(); return s.googleEmail ? 'Google connected' : ''; };
  O.renderGoogleSettings = function () {
    var s = O.S(), av = O.googleAvailable(), on = !!s.googleEmail;
    var h = '<div class="sec"><h3>Google</h3>';
    if (!av) return h + '<div class="srow"><div class="sl"><b>Not available here</b><small>Update Orbit to connect Gmail and Drive</small></div></div></div>';
    h += '<div class="srow"><span class="gic">' + I.maillabel + '</span><div class="sl"><b>' + (on ? esc(s.googleEmail) : 'Gmail and Drive') + '</b><small>' + (on ? 'Read-only. Orbit never sends or deletes email.' : 'Turn labelled emails into tasks, and back up to Drive') + '</small></div>' +
      (on ? '<button class="btn small line" data-act="gDisconnect">Disconnect</button>' : '<button class="btn small accent" data-act="gConnect">Connect</button>') + '</div>';
    if (window.Android && Android.platform && Android.platform() === 'windows') h += '<div class="srow link" data-act="gClient"><div class="sl"><b>Google app ID</b><small>' + (s.googleClientId ? 'Set · ' + esc(s.googleClientId.slice(0, 18)) + '…' : 'Needed on Windows: your own Desktop OAuth client') + '</small></div><span style="color:var(--faint)">›</span></div>';
    if (!on) return h + '</div>';
    var rv = (O.data.review || []).filter(function (r) { return !r.done; }).length;
    h += '<div class="srow"><div class="sl"><b>Gmail label</b><small>Add this label to an email to turn it into tasks · checked every 10 min' + (s.gmailChecked ? ' · last ' + esc(O.fmtTime(s.gmailChecked)) : '') + (s.gmailErr ? '<br><span style="color:var(--danger,#C0392B)">' + esc(s.gmailErr) + '</span>' : '') + '</small></div><span style="display:flex;gap:8px;align-items:center"><input class="inp" data-set="gmailLabel" value="' + esc(s.gmailLabel || 'Orbit') + '" style="width:96px;height:34px;font-size:13px"><button class="switch' + (s.gmailOn !== false ? ' on' : '') + '" role="switch" aria-checked="' + (s.gmailOn !== false) + '" data-act="toggleGmail"></button></span></div>' +
      '<div class="srow"><div class="sl"><b>Check now</b><small>' + (rv ? rv + ' waiting for review on Home' : 'Nothing waiting') + '</small></div><button class="btn small line" data-act="gCheck">Check</button></div>' +
      '<div class="srow"><span class="gic">' + I.cloud + '</span><div class="sl"><b>Drive backup</b><small>Weekly, encrypted, in Orbit\'s private Drive folder' + (s.driveBackupAt ? ' · last ' + esc(O.fmtDay(s.driveBackupAt)) : '') + (s.driveError ? '<br><span style="color:var(--coralink)">' + esc(s.driveError) + '</span>' : '') + '</small></div><button class="switch' + (s.driveBackup ? ' on' : '') + '" role="switch" aria-checked="' + !!s.driveBackup + '" data-act="toggleDrive"></button></div>' +
      '<div class="srow"><span class="gic">' + (I.cal || I.clock) + '</span><div class="sl"><b>Google Calendar</b><small>' + (s.calError === 'reconnect' ? '<span style="color:var(--coralink)">Tap Disconnect, then Connect again to allow Calendar</span>' : 'Meetings show in Today; Plan my day works around them' + (O.cal && O.cal.at ? ' · updated ' + esc(O.fmtTime(O.cal.at)) : '')) + '</small></div><span style="display:flex;gap:8px;align-items:center"><button class="btn small line" data-act="calRefresh">Refresh</button><button class="switch' + (s.calOn !== false ? ' on' : '') + '" role="switch" aria-checked="' + (s.calOn !== false) + '" data-act="calToggle"></button></span></div>' +
      '<div class="srow"><div class="sl"><b>Drive copy</b><small>Paste a Google Doc link in the bar to save it as a note</small></div><span style="display:flex;gap:6px"><button class="btn small line" data-act="gBackup">Back up</button><button class="btn small line" data-act="gRestore">Restore</button></span></div>';
    return h + '</div>';
  };
  function gConnect() {
    O.toast('Opening Google sign-in…');
    token = null;
    connect(true).then(function (r) {
      if (r.ok) { var s = O.S(); if (!s.gmailLabel) s.gmailLabel = 'Orbit'; s.gmailOn = true; O.save(); O.render(); O.toast('Connected to Google', { tick: true }); setTimeout(function () { O.checkMail(false); }, 1500); }
      else O.toast(r.error || 'Google sign-in didn\'t finish', { ms: 6000 });
    });
  }
  function gClient() {
    var s = O.S();
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Google app ID</b><button class="btn dark small" data-save>Save</button></div>' +
      '<p class="sub" style="margin-top:0">In Google Cloud Console → APIs &amp; Services → Credentials, create an OAuth client of type <b>Desktop app</b>, then paste its ID and secret. Enable the Gmail API and Drive API.</p>' +
      '<div class="field"><label for="gc-id">Client ID</label><input class="inp" id="gc-id" value="' + esc(s.googleClientId || '') + '" placeholder="…apps.googleusercontent.com"></div>' +
      '<div class="field"><label for="gc-sec">Client secret</label><input class="inp" id="gc-sec" type="password" placeholder="' + (s.googleClientSecretSet ? 'Saved · type to change' : 'GOCSPX-…') + '"></div>');
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-save')) {
        s.googleClientId = $('#gc-id', sc).value.trim();
        var sec = $('#gc-sec', sc).value.trim();
        if (sec) { try { A().secretSet('googleClientSecret', sec); s.googleClientSecretSet = true; } catch (x) { } }
        O.save(); O.closeSheet(); O.render();
      }
    });
  }
  var prev = O.extraAct;
  O.extraAct = function (act, el, e) {
    switch (act) {
      case 'gConnect': gConnect(); return true;
      case 'gClient': gClient(); return true;
      case 'gDisconnect': { var s = O.S(); try { A().googleDisconnect(token || ''); } catch (x) { } token = null; s.googleEmail = ''; O.save(); O.render(); O.toast('Disconnected from Google'); return true; }
      case 'gCheck': O.checkMail(true); return true;
      case 'toggleGmail': O.S().gmailOn = O.S().gmailOn === false; O.save(); O.render(); return true;
      case 'toggleDrive': { var s2 = O.S(); s2.driveBackup = !s2.driveBackup; O.save(); O.render(); if (s2.driveBackup && !passphrase()) setPass(function () { O.driveBackup(true); }); return true; }
      case 'gBackup': O.driveBackup(true); return true;
      case 'gRestore': driveRestore(); return true;
      case 'openReview': openReview(el.getAttribute('data-id')); return true;
    }
    return prev ? prev(act, el, e) : false;
  };
  // background: Gmail every 10 minutes while open; Drive weekly
  function tick() {
    var s = O.S();
    var desktop = /Windows/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent);
    if (!s.googleEmail || !O.online() || (document.hidden && !desktop)) return;
    if (s.gmailOn !== false && Date.now() - (s.gmailChecked || 0) > 10 * 60000) O.checkMail(false);
    if (s.driveBackup && Date.now() - (s.driveBackupAt || 0) > 7 * O.DAY) O.driveBackup(false);
  }
  setTimeout(tick, 8000);
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(tick, 1500); });
})();
