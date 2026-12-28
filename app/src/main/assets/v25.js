/* Orbit 2.5 — settings search, search everywhere, detailed summary actions, AI change preview,
   "what you said" copy, sidebar collapse-all. */
(function () {
  'use strict';
  var O = window.O, I = O.I, App = window.App;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = O.esc;
  function A() { return window.Android || {}; }

  // ---------- copy helper ----------
  O.copyText = function (t, msg) {
    var ok = false;
    try { if (A().clipSetText) { A().clipSetText(t); ok = true; } } catch (e) { }
    if (!ok) { try { navigator.clipboard.writeText(t); ok = true; } catch (e) { } }
    if (!ok) { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { } ta.remove(); }
    O.toast(msg || 'Copied', { tick: true });
  };

  // ---------- settings: search inside the page without rebuilding it (keeps the keyboard open) ----------
  O.filterSettings = function () {
    var q = String(O.ui.setQuery || '').toLowerCase().trim(), open = O.ui.setOpen || {}, any = false;
    var clr = $('.setsearch .clearq'); if (clr) clr.hidden = !q;
    $$('.acc[data-acc]').forEach(function (acc) {
      var key = acc.getAttribute('data-acc'), body = $('.accbody', acc), head = $('.acchead', acc);
      var rows = body ? $$('.srow, .field, .chiprow, .row2', body).filter(function (r) { return !r.parentElement.closest('.srow, .field'); }) : [];
      if (!q) {
        rows.forEach(function (r) { r.classList.remove('sq-hide'); });
        acc.hidden = false; acc.classList.toggle('open', !!open[key]); if (body) body.hidden = !open[key];
        $$('mark.sqm', acc).forEach(function (m) { m.outerHTML = m.innerHTML; });
        any = true; return;
      }
      var headHit = head && head.textContent.toLowerCase().indexOf(q) >= 0, hits = 0;
      rows.forEach(function (r) { var hit = headHit || r.textContent.toLowerCase().indexOf(q) >= 0; r.classList.toggle('sq-hide', !hit); if (hit) hits++; });
      var show = headHit || hits > 0;
      acc.hidden = !show; acc.classList.toggle('open', show); if (body) body.hidden = !show;
      if (show) any = true;
    });
    var none = $('.setnone'); if (none) { none.hidden = any; if (!any) none.textContent = 'No setting matches “' + O.ui.setQuery + '”.'; }
  };
  (O.afterRender = O.afterRender || []).push(function () { if (O.ui.view === 'settings' && O.ui.setQuery && !O.ui.area) O.filterSettings(); });

  // Every row of Settings, for the main search (built from the Settings page itself so it never goes stale)
  var idx = null, idxAt = 0;
  O.settingsIndex = function () {
    if (idx && Date.now() - idxAt < 30000) return idx;
    var out = [], q = O.ui.setQuery, so = O.ui.setOpen;
    try {
      O.ui.setQuery = '';
      var box = document.createElement('div'); box.innerHTML = O.renderSettings();
      $$('.acc[data-acc]', box).forEach(function (acc) {
        var key = acc.getAttribute('data-acc'), gname = ($('.acct b', acc) || {}).textContent || '';
        $$('.srow', acc).forEach(function (r) {
          var b = $('.sl b', r), sm = $('.sl small', r);
          if (b && b.textContent.trim()) out.push({ label: b.textContent.trim(), small: sm ? sm.textContent.trim().slice(0, 80) : '', group: key, groupName: gname });
        });
        $$('.field > label', acc).forEach(function (l) { out.push({ label: l.textContent.trim(), small: '', group: key, groupName: gname }); });
      });
    } catch (e) { }
    O.ui.setQuery = q; O.ui.setOpen = so;
    idx = out; idxAt = Date.now();
    return out;
  };
  O.gotoSetting = function (group, label) {
    O.ui.setQuery = ''; O.ui.setOpen = {}; O.ui.setOpen[group] = 1; O.ui.area = null;
    O.go('settings');
    setTimeout(function () {
      var row = $$('.acc[data-acc="' + group + '"] .srow, .acc[data-acc="' + group + '"] .field').filter(function (r) { var b = $('.sl b, label', r); return b && b.textContent.trim() === label; })[0];
      if (!row) return;
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.classList.add('flash'); setTimeout(function () { row.classList.remove('flash'); }, 2200);
    }, 80);
  };

  // ---------- AI changes: preview before changing several tasks ----------
  O.previewEdits = function (res, apply) {
    var lines = res.edits.map(function (e) {
      var t = O.get(e.id); if (!t) return '';
      var from = [], to = [];
      if (e.delete) to.push('<b style="color:var(--red)">Delete</b>');
      else if (e.done) to.push('<b>Mark done</b>');
      else {
        if ('due' in e) { from.push(t.due ? O.fmtWhen(t) : 'no date'); to.push(e.due ? O.fmtWhen({ due: e.due, hasTime: e.hasTime != null ? e.hasTime : t.hasTime }) : 'no date'); }
        if ('person' in e) { from.push(t.person || 'you'); to.push(e.person || 'you'); }
        if ('company' in e) { from.push(t.company || 'no area'); to.push(e.company || 'no area'); }
        if ('priority' in e) to.push(e.priority ? 'urgent' : 'not urgent');
        if ('title' in e && e.title !== t.title) to.push('renamed to “' + esc(e.title) + '”');
        if ('notes' in e) to.push('details updated');
        if ('repeat' in e) to.push(e.repeat ? 'repeats' : 'no repeat');
      }
      return '<div class="edrow"><div class="edt">' + esc(t.title) + '</div><div class="edch">' + (from.length ? '<s>' + esc(from.join(' · ')) + '</s><span>→</span>' : '') + '<b>' + to.join(' · ') + '</b></div></div>';
    }).filter(Boolean);
    if (!lines.length) return apply(res);
    var sc = O.sheet('<div class="sheethead"><button class="btn ghost" data-close>Cancel</button><b>' + (I.wand || '') + ' ' + lines.length + ' task' + (lines.length === 1 ? '' : 's') + ' will change</b><span style="width:60px"></span></div>' +
      '<div class="edlist">' + lines.join('') + '</div><div style="display:flex;gap:8px;margin-top:14px"><button class="btn violet" style="flex:1" data-ed="apply">' + I.check + ' Apply</button><button class="btn line" data-close>Cancel</button></div>');
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { O.closeSheet(); O.toast('Nothing changed'); return; }
      if (e.target.closest('[data-ed=apply]')) { O.closeSheet(); apply(res); }
    });
  };

  // ---------- what you said: copy (quick popup keeps it on screen for a moment) ----------
  O.onHeard = function (h) {
    if (!document.documentElement.classList.contains('quick') || !h || !h.text) return;
    var old = $('.heardcard'); if (old) old.remove();
    var el = document.createElement('div'); el.className = 'heardcard';
    el.innerHTML = '<div class="hcin"><div class="hch">' + O.logo(20) + '<b>Added to Orbit</b><span class="grow"></span><button class="iconbtn" data-h="close" aria-label="Close">' + I.close + '</button></div>' +
      '<div class="hclabel">What you said</div><div class="hctext selectable">' + esc(h.text) + '</div>' +
      '<div class="hcbtns"><button class="btn small line" data-h="copy">' + (I.copy || '') + ' Copy</button>' + (A().typeText ? '<button class="btn small line" data-h="type">' + (I.kb || '') + ' Type it where I was</button>' : '') + '<span class="grow"></span><span class="hctimer"></span></div></div>';
    document.body.appendChild(el);
    var left = 8, touched = false, tm = setInterval(function () {
      if (touched) return;
      left--; var t = $('.hctimer', el); if (t) t.textContent = 'closes in ' + left + ' s';
      if (left <= 0) { clearInterval(tm); el.remove(); }
    }, 1000);
    el.addEventListener('pointerdown', function () { touched = true; var t = $('.hctimer', el); if (t) t.textContent = ''; });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-h]'); if (!b) return;
      var k = b.getAttribute('data-h');
      if (k === 'close') { clearInterval(tm); el.remove(); }
      if (k === 'copy') { O.copyText(h.text, 'Copied what you said'); setTimeout(function () { clearInterval(tm); el.remove(); }, 700); }
      if (k === 'type') { clearInterval(tm); el.remove(); try { if (O.finishQuick) O.finishQuick(); setTimeout(function () { A().typeText(h.text); }, 450); } catch (x) { } }
    });
  };

  // copy buttons work anywhere, including inside sheets
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="copyText"]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    O.copyText(b.getAttribute('data-text') || '', b.closest('.sheet') ? 'Copied what you said' : 'Copied');
  }, true);

  // ---------- actions ----------
  var prevAct = O.extraAct;
  O.extraAct = function (act, el, e) {
    switch (act) {
      case 'setqClear': O.ui.setQuery = ''; var sq = $('#setq'); if (sq) { sq.value = ''; sq.focus(); } O.filterSettings(); return true;
      case 'copyText': O.copyText(el.getAttribute('data-text') || ''); return true;
      case 'areasCollapseAll': { var s = O.S(); s.areasOpen = {}; s.areas.forEach(function (a) { s.areasOpen[a.name] = false; }); O.save(); O.render(); return true; }
      case 'sumCopy': case 'sumShare': {
        var today = O.today0(), day = O.ui.sumDay && O.ui.sumDay <= today ? O.ui.sumDay : today, sv = O.data.summaries[O.dayKey(day)];
        if (!sv) return true;
        var txt = O.sumAsText(sv, day);
        if (act === 'sumCopy') O.copyText(txt, 'Update copied · paste it in WhatsApp or Slack');
        else { try { A().openUrl('https://wa.me/?text=' + encodeURIComponent(txt)); } catch (x) { window.open('https://wa.me/?text=' + encodeURIComponent(txt)); } }
        return true;
      }
    }
    return prevAct ? prevAct(act, el, e) : false;
  };
})();
