/* Orbit — notes, weather, focus mode and the summary dashboard. Loaded after ui.js. */
(function () {
  'use strict';
  var O = window.O, P = window.Parser, esc = O.esc, I = O.I, App = window.App;
  var A = function () { return window.Android; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function trim(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function pad(n) { return ('0' + n).slice(-2); }

  var TINT = { OrderQ: ['#FDF3EA', '#F3D9C2'], ScreenQ: ['#EAF5F8', '#C6E3EA'], eSrijana: ['#F2EEFD', '#D9CFF6'], Personal: ['#ECF5EF', '#C9E3D2'] };
  function tint(area) {
    if (TINT[area]) return TINT[area];
    var c = O.color(area);
    if (!c || c.charAt(0) !== '#' || c.length !== 7) return ['#F7F3EA', '#E6DDCB'];
    var r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
    function mix(k) { return '#' + [r, g, b].map(function (v) { return pad(Math.round(v + (255 - v) * k).toString(16)); }).join(''); }
    return [mix(0.9), mix(0.7)];
  }

  // ================= NOTES =================
  function fmtNoteTime(ms) {
    var d = new Date(ms), s0 = O.today0();
    if (ms >= s0) return O.fmtTime(ms);
    if (ms >= O.addDays(s0, -1)) return O.fmtTime(ms);
    if (ms >= O.addDays(s0, -6)) return O.WD[d.getDay()].slice(0, 3);
    return d.getDate() + ' ' + O.MO[d.getMonth()].slice(0, 3);
  }
  function fmtNoteDate(ms) { var d = new Date(ms); return O.WD[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + O.MO[d.getMonth()].slice(0, 3) + ' · ' + O.fmtTime(ms); }
  function plain(body) { return String(body || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[-•*]\s+/gm, '').replace(/\s+/g, ' ').trim(); }
  O.notePreview = function (n) { var t = plain(n.body); if (t.toLowerCase().indexOf(String(n.title).toLowerCase()) === 0) t = t.slice(n.title.length).replace(/^[\s.:,-]+/, ''); return trim(t || plain(n.raw), 110); };
  function noteLines(body) {
    body = String(body || '');
    // A long spoken note with no line breaks reads better split into short paragraphs.
    if (body.indexOf('\n') < 0 && body.length > 220) {
      var sents = body.match(/[^.!?…]+(?:[.!?…]+|$)/g) || [body], paras = [], cur = '';
      sents.forEach(function (x) { cur += x; if (cur.length > 110) { paras.push(cur.trim()); cur = ''; } });
      if (cur.trim()) paras.push(cur.trim());
      body = paras.join('\n');
    }
    return body.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var b = /^[-•*]\s+/.test(l);
      return { text: l.replace(/^[-•*]\s+/, ''), bullet: b };
    });
  }
  function inline(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function fontClass() { var f = O.S().notesFont; return f === 'elegant' ? 'nf-elegant' : f === 'clean' ? 'nf-clean' : 'nf-hand'; }
  function noteBodyHtml(n, sel) {
    var lines = noteLines(n.body), h = '', inList = false;
    lines.forEach(function (l, i) {
      var cls = 'nl' + (sel === i ? ' sel' : '');
      if (l.bullet && !inList) { h += '<ul class="nlist">'; inList = true; }
      if (!l.bullet && inList) { h += '</ul>'; inList = false; }
      h += l.bullet ? '<li class="' + cls + '" data-line="' + i + '">' + inline(l.text) + '</li>' : '<p class="' + cls + '" data-line="' + i + '">' + inline(l.text) + '</p>';
    });
    if (inList) h += '</ul>';
    return h || '<p class="nl" style="opacity:.6">Empty note</p>';
  }

  O.createNote = function (text, source, opts) {
    opts = opts || {};
    text = String(text || '').trim();
    if (!text) return null;
    var s = O.S();
    var guess = O.parseLocal ? O.parseLocal(text) : {};
    var n = O.addNote({ raw: text, body: text, title: O.firstWords(text), area: guess && guess.company ? guess.company : (s.notesDefaultArea || null), department: guess && guess.company ? guess.department : null, source: source, seconds: opts.seconds });
    O.haptic('success');
    var canTidy = s.notesTidy !== 'off' && O.hasAI() && O.online();
    if (canTidy) O.ui.tidying = n.id;
    else if (s.notesTidy !== 'off') O.updateNote(n.id, { tidyError: !O.hasAI() ? 'nokey' : 'offline' });
    if (O.ui.view !== 'notes') {
      O.toast('Note saved' + (canTidy ? ' · tidying…' : ''), { action: 'Open', onAction: function () { O.openNote(n.id); } });
    } else { O.ui.noteSel = n.id; }
    O.render();
    if (canTidy) runTidy(n.id, false);
    return n;
  };
  function runTidy(id, manual) {
    O.tidyNote(id, manual).then(function (r) {
      if (O.ui.tidying === id) O.ui.tidying = null;
      var cur = O.note(id);
      if (cur) {
        if (r && r.ok) O.updateNote(id, { tidyError: '' });
        else { O.updateNote(id, { tidyError: (r && r.kind) || 'other' }); if (manual) O.toast('Couldn\'t tidy: ' + O.friendlyError((r && r.kind) || 'other').toLowerCase()); }
      }
      refreshNoteViews();
    });
  }
  function refreshNoteViews() {
    var pg = $('.notepage');
    if (pg && pg._id) drawNotePage(pg, pg._id);
    if (!$('.scrim') || O.ui.view === 'notes') O.render();
  }

  O.openNote = function (id) {
    var n = O.note(id);
    if (!n) return;
    if (!O.ui.narrow) {
      O.ui.view = 'notes'; O.ui.area = null; O.ui.sub = null; O.ui.noteSel = id; O.ui.noteLine = null;
      O.render();
      return;
    }
    // phone: a full-screen paper page
    var sc = O.sheet('<div class="notepage" role="dialog" aria-label="Note"></div>', { raw: true, full: true });
    var pg = $('.notepage', sc) || sc;
    pg._id = id;
    drawNotePage(pg, id);
    pg.addEventListener('click', function (e) { noteClick(e, pg, id); });
  };

  function areaChips(n) {
    return (n.area ? '<span class="nchip" style="background:' + esc(tint(n.area)[1]) + ';color:' + esc(darker(O.color(n.area))) + '">' + esc(n.area) + '</span>' : '') +
      (n.department ? '<span class="nchip" style="background:' + esc(tint(n.area)[0]) + ';border:1px solid ' + esc(tint(n.area)[1]) + ';color:#5B5244">' + esc(n.department) + '</span>' : '') +
      '<button class="nchip add" data-nact="move">' + (n.area ? 'Change' : '+ Area') + '</button>';
  }
  function darker(c) {
    if (!c || c.charAt(0) !== '#' || c.length !== 7) return '#3A342C';
    return '#' + [1, 3, 5].map(function (i) { return pad(Math.round(parseInt(c.slice(i, i + 2), 16) * 0.62).toString(16)); }).join('');
  }
  function noteDetail(n, opts) {
    opts = opts || {};
    var s = O.S(), editing = O.ui.noteEdit === n.id, tasks = (n.tasks || []).map(function (id) { return O.get(id); }).filter(function (t) { return t && !t.deleted; });
    var meta = '<span class="ndate">' + esc(fmtNoteDate(n.created)) + (n.source === 'voice' ? ' · 🎙 ' + (n.seconds ? n.seconds + ' s' : 'spoken') : n.source === 'share' ? ' · pasted' : '') + '</span>';
    var h = '';
    if (!opts.phone) {
      h += '<div class="nbar">' + meta + '<span style="flex:1"></span>' +
        '<button class="btn small ghost" data-nact="pin">' + I.pin + (n.pinned ? ' Unpin' : ' Pin') + '</button>' +
        '<button class="btn small ghost" data-nact="edit">' + I.pen + (editing ? ' Done' : ' Edit') + '</button>' +
        '<button class="btn small ghost" data-nact="delete" aria-label="Delete note">' + I.trash + '</button>' +
        '<button class="btn small dark" data-nact="totask">✓ Turn into task</button></div>';
    } else h += '<div style="padding:2px 0 8px">' + meta + '</div>';
    h += '<div class="paper ' + fontClass() + ' p-' + (s.notesPaper || 'lined') + ' ns-' + (s.notesSize || 'm') + '">';
    if (editing) {
      h += '<input class="ntitle-in" id="n-title" value="' + esc(n.title) + '" aria-label="Note title">' +
        '<div class="nchips">' + areaChips(n) + '</div>' +
        '<textarea class="nbody-in" id="n-body" aria-label="Note text">' + esc(n.body) + '</textarea>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px"><button class="btn small line" data-nact="cancelEdit">Cancel</button><button class="btn small dark" data-nact="saveEdit">Save</button></div>';
    } else {
      h += '<h2 class="ntitle">' + esc(n.title) + '</h2>' +
        '<div class="nchips">' + areaChips(n) + '</div>' +
        (O.ui.tidying === n.id ? '<div class="ntidy shim">✦ Tidying your note…</div>' : !n.tidied && s.notesTidy !== 'off' ? '<div class="ntidy" style="color:var(--amber)">' + (n.tidyError === 'nokey' ? 'Add a Gemini or Groq key to tidy notes.' : n.tidyError === 'offline' ? 'Saved offline. ' : 'Not tidied yet. ') + (n.tidyError !== 'nokey' ? '<button class="btn small line" data-nact="tidy" style="margin-left:6px">✦ Tidy now</button>' : '') + '</div>' : '') +
        (n.inkPending ? '<div class="ntidy" style="color:var(--amber)">✎ Handwriting not read yet <button class="btn small line" data-nact="inkRead" style="margin-left:6px">' + (n.inkPending === 'tasks' ? 'Make tasks' : 'Read it') + '</button></div>' : '') +
        '<div class="nbody">' + noteBodyHtml(n, O.ui.noteSelLine && O.ui.noteSelLine.id === n.id ? O.ui.noteSelLine.i : null) + '</div>' + (O.inkHtml ? O.inkHtml(n) : '');
      if (O.ui.noteSelLine && O.ui.noteSelLine.id === n.id) h += '<div class="linebar" role="toolbar"><button data-nact="lineTask">✓ Make task</button><button data-nact="lineCopy">Copy</button><button data-nact="lineClose" aria-label="Close">' + I.close + '</button></div>';
      else h += '<div class="nhint">Tap a line to make a task from just that line.</div>';
      if (s.notesKeepRaw !== false && n.raw && n.tidied && plain(n.raw) !== plain(n.body)) h += '<details class="nraw"><summary>' + (n.source === 'voice' ? 'What you said' : 'Your original words') + '</summary><div>' + esc(n.raw) + '</div></details>';
    }
    if (tasks.length) h += '<div class="ntasks"><div class="label" style="margin-bottom:6px">Tasks from this note · ' + tasks.length + '</div>' + tasks.map(function (t) { return '<button class="ntask" data-nact="openTask" data-id="' + esc(t.id) + '"><span class="ringo' + (t.done ? ' d' : '') + '" style="border-color:' + esc(O.color(t.company)) + ';' + (t.done ? 'background:' + esc(O.color(t.company)) : '') + '"></span><span style="flex:1;min-width:0;text-align:left;' + (t.done ? 'text-decoration:line-through;color:var(--faint)' : '') + '">' + esc(t.title) + '</span><span style="font-size:11.5px;color:var(--faint)">' + esc(t.done ? 'Done' : O.fmtWhen(t) || 'No date') + '</span></button>'; }).join('') + '</div>';
    h += '</div>';
    h += '<form class="addnote" data-addnote><input id="n-add" placeholder="Add to this note…" autocomplete="off" aria-label="Add to this note"><button type="button" class="addmic" data-nact="addInk" aria-label="Write with your stylus">' + (I.ink || I.pen) + '</button><button type="button" class="addmic" data-nact="addVoice" aria-label="Speak to add">' + I.mic.replace(/20/g, '16') + '</button></form>';
    return h;
  }
  function drawNotePage(pg, id) {
    var n = O.note(id);
    if (!n) { O.closeSheet(); return; }
    pg.innerHTML = '<div class="nphead"><button class="iconbtn" data-nact="close" aria-label="Back">' + I.back + '</button><span style="flex:1"></span>' +
      '<button class="iconbtn" data-nact="pin" aria-label="' + (n.pinned ? 'Unpin' : 'Pin') + '" style="' + (n.pinned ? 'color:var(--orange)' : '') + '">' + I.pin + '</button>' +
      '<button class="iconbtn" data-nact="edit" aria-label="Edit">' + I.pen + '</button>' +
      '<button class="iconbtn" data-nact="delete" aria-label="Delete">' + I.trash + '</button>' +
      '<button class="btn small dark" data-nact="totask">✓ Turn into task</button></div><div class="npscroll">' + noteDetail(n, { phone: true }) + '</div>';
    bindAddForm(pg, id);
  }
  function bindAddForm(root, id) {
    var f = $('[data-addnote]', root);
    if (!f || f._b) return;
    f._b = true;
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = $('#n-add', root).value.trim(); if (v) appendToNote(id, v); });
  }
  function appendToNote(id, text) {
    var n = O.note(id); if (!n) return;
    O.updateNote(id, { body: n.body.replace(/\s+$/, '') + '\n- ' + text.replace(/\n+/g, ' '), raw: (n.raw ? n.raw + '\n' : '') + text });
    O.haptic('tick');
    redrawNote(id);
  }
  O.appendToNote = appendToNote;
  function redrawNote(id) {
    var pg = $('.notepage');
    if (pg && pg._id === id) drawNotePage(pg, id);
    else O.render();
  }

  function noteClick(e, root, id) {
    var n = O.note(id); if (!n) return;
    var b = e.target.closest('[data-nact]');
    var line = !b && e.target.closest('[data-line]');
    if (line && O.ui.noteEdit !== id) {
      var i = +line.getAttribute('data-line');
      O.ui.noteSelLine = O.ui.noteSelLine && O.ui.noteSelLine.id === id && O.ui.noteSelLine.i === i ? null : { id: id, i: i };
      redrawNote(id);
      return;
    }
    if (!b) return;
    var act = b.getAttribute('data-nact');
    if (act === 'close') { O.ui.noteSelLine = null; O.ui.noteEdit = null; O.closeSheet(); O.render(); return; }
    if (act === 'pin') { O.updateNote(id, { pinned: !n.pinned }); O.toast(n.pinned ? 'Pinned' : 'Unpinned'); redrawNote(id); return; }
    if (act === 'edit') { O.ui.noteEdit = O.ui.noteEdit === id ? null : id; O.ui.noteSelLine = null; redrawNote(id); return; }
    if (act === 'cancelEdit') { O.ui.noteEdit = null; redrawNote(id); return; }
    if (act === 'saveEdit') {
      var t = $('#n-title', root), bd = $('#n-body', root);
      O.updateNote(id, { title: (t && t.value.trim()) || n.title, body: bd ? bd.value : n.body, edited: true });
      O.ui.noteEdit = null; redrawNote(id); return;
    }
    if (act === 'delete') {
      if (!b._sure) { b._sure = true; b.classList.add('danger'); O.toast('Tap delete again to remove this note'); setTimeout(function () { b._sure = false; }, 3000); return; }
      O.removeNote(id);
      if (O.ui.noteSel === id) O.ui.noteSel = null;
      if ($('.notepage')) O.closeSheet();
      O.render();
      O.toast('Note deleted', { action: 'Undo', onAction: function () { var x = O.note(id); if (x) { x.deleted = false; x.updated = Date.now(); O.save(); O.render(); } } });
      return;
    }
    if (act === 'move') { pickArea(id); return; }
    if (act === 'totask') { noteToTasks(id); return; }
    if (act === 'tidy') { O.ui.tidying = id; redrawNote(id); runTidy(id, true); return; }
    if (act === 'lineTask') { var ln = noteLines(n.body)[O.ui.noteSelLine.i]; O.ui.noteSelLine = null; noteToTask(id, ln ? ln.text : null); return; }
    if (act === 'lineCopy') { var l2 = noteLines(n.body)[O.ui.noteSelLine.i]; copyText(l2 ? l2.text.replace(/\*\*/g, '') : ''); O.ui.noteSelLine = null; redrawNote(id); return; }
    if (act === 'lineClose') { O.ui.noteSelLine = null; redrawNote(id); return; }
    if (act === 'openTask') { var tid = b.getAttribute('data-id'); if ($('.notepage')) O.closeSheet(true); O.openTaskById(tid); return; }
    if (act === 'addVoice') { O.ui.appendTo = id; O.startVoice('append'); return; }
    if (act === 'addInk') { O.inkPad({ appendTo: id, onDone: function () { setTimeout(function () { redrawNote(id); }, 50); } }); return; }
    if (act === 'inkRead') { O.readPendingInk(id); return; }
  }
  function copyText(t) {
    try { navigator.clipboard.writeText(t).then(function () { O.toast('Copied'); }, function () { O.toast('Couldn\'t copy'); }); }
    catch (e) { O.toast('Couldn\'t copy'); }
  }
  function pickArea(id) {
    var n = O.note(id), s = O.S();
    var h = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Move note to…</b><span style="width:50px"></span></div><div class="stack" style="gap:6px">' +
      s.areas.map(function (a) {
        return '<div class="pickarea"><button class="chip' + (n.area === a.name && !n.department ? ' solid' : '') + '" data-pa="' + esc(a.name) + '" style="' + (n.area === a.name ? 'background:' + esc(a.color) + ';color:#fff' : '') + '"><span class="dot" style="background:' + esc(a.color) + '"></span>' + esc(a.name) + '</button>' +
          '<div class="chips" style="margin-top:6px">' + a.subs.map(function (x) { return '<button class="chip' + (n.area === a.name && n.department === x ? ' on' : '') + '" data-pa="' + esc(a.name) + '" data-ps="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div></div>';
      }).join('') + '<button class="chip" data-pa="">No area</button></div>';
    var sc = O.sheet(h);
    sc.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return O.closeSheet();
      var b = e.target.closest('[data-pa]'); if (!b) return;
      O.updateNote(id, { area: b.getAttribute('data-pa') || null, department: b.getAttribute('data-ps') || null, areaSet: true });
      O.closeSheet();
      redrawNote(id);
    });
  }

  // Whole note → every task in it, reviewed in one list (each linked to the note).
  function noteToTasks(id) {
    var n = O.note(id); if (!n) return;
    var s = O.S();
    if (!O.hasAI() || !O.online()) { noteToTask(id, null); return; }
    var body = plain(n.body) + (n.raw && plain(n.raw) !== plain(n.body) ? '\nOriginal words: ' + n.raw : '');
    O.reviewTasks(n.title + '. ' + plain(n.body), {
      noteId: id, title: 'Tasks from this note',
      prompt: 'This is a note the user wrote, titled "' + n.title + '"' + (n.area ? ' (area: ' + n.area + ')' : '') + '. Find EVERY separate action item in it and make one task for each (one task if there is only one). Ideas, background and wishes that are not actions go into the notes of the related task, not into new tasks. Use the note\'s area when a task has no clearer one.\nNOTE:\n' + body,
      onAdded: function (ids) { var cur = O.note(id); if (cur) O.updateNote(id, { tasks: (cur.tasks || []).concat(ids) }); setTimeout(function () { redrawNote(id); }, 50); }
    });
  }

  // Turn a note (or one line of it) into a task: AI drafts it, you review, it stays linked to the note.
  function noteToTask(id, line) {
    var n = O.note(id); if (!n) return;
    var src = line || (n.title + '. ' + plain(n.body));
    var local = O.parseLocal(line || n.title);
    var draft = { title: local.title || n.title, notes: line ? 'From the note “' + n.title + '”.' : trim(plain(n.body), 220), company: n.area || local.company, department: n.department || local.department, due: local.due, hasTime: local.hasTime, person: local.person };
    var st = { draft: draft, busy: false, keep: true, via: '' };
    var sc = O.sheet('<div id="ntt"></div>');
    function draw() {
      var d = st.draft, s = O.S();
      var dateStr = d.due ? O.dayKey(d.due) : '', timeStr = d.due && d.hasTime ? pad(new Date(d.due).getHours()) + ':' + pad(new Date(d.due).getMinutes()) : '';
      var a = O.area(d.company);
      $('#ntt', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>New task from note</b><button class="btn dark small" data-add' + (st.busy ? ' disabled' : '') + '>Add</button></div>' +
        (st.busy ? '<div class="banner violet shim" style="margin:0 0 10px">' + I.spark + '<span class="grow">Writing the task from your note…</span></div>' : st.via ? '<div style="font-size:12px;color:var(--link);font-weight:600;margin-bottom:8px">✦ Tidied by ' + esc(st.via) + ' from your note</div>' : '') +
        '<textarea class="titleinput" id="nt-title" rows="1">' + esc(d.title) + '</textarea>' +
        '<div class="field"><label for="nt-notes">Description</label><textarea class="inp" id="nt-notes">' + esc(d.notes || '') + '</textarea></div>' +
        '<div class="field"><div class="flabel">Area</div><div class="chips">' + s.areas.map(function (x) { return '<button class="chip' + (d.company === x.name ? ' solid' : '') + '" data-ta="' + esc(x.name) + '" style="' + (d.company === x.name ? 'background:' + esc(x.color) : '') + '">' + esc(x.name) + '</button>'; }).join('') + '</div>' +
        (a && a.subs.length ? '<div class="chips" style="margin-top:8px">' + a.subs.map(function (x) { return '<button class="chip' + (d.department === x ? ' on' : '') + '" data-ts="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
        '<div class="field"><div class="flabel">When</div><div class="row2" style="flex-wrap:wrap"><input type="date" class="inp" id="nt-date" value="' + dateStr + '" style="flex:1.2;min-width:140px"><input type="time" class="inp" id="nt-time" value="' + timeStr + '" style="flex:1;min-width:110px"></div></div>' +
        '<div class="field"><input class="inp" id="nt-person" placeholder="@ Person (optional)" value="' + esc(d.person || '') + '" style="height:36px;font-size:13px"></div>' +
        '<div class="srow" style="padding:10px 0;border:0"><div class="sl"><b>🔗 Linked to note “' + esc(trim(n.title, 34)) + '”</b><small>Keep the note after making the task</small></div><button class="switch' + (st.keep ? ' on' : '') + '" role="switch" aria-checked="' + st.keep + '" data-keep></button></div>';
      var ta = $('#nt-title', sc); ta.style.height = 'auto'; ta.style.height = Math.max(32, ta.scrollHeight) + 'px';
    }
    function readForm() {
      var d = st.draft;
      d.title = $('#nt-title', sc).value.trim() || d.title;
      d.notes = $('#nt-notes', sc).value;
      d.person = $('#nt-person', sc).value.replace(/^@/, '').trim() || null;
      var dv = $('#nt-date', sc).value, tv = $('#nt-time', sc).value;
      if (dv) { var p = dv.split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]); if (tv) { var q = tv.split(':'); dt.setHours(+q[0], +q[1], 0, 0); d.hasTime = true; } else { var dp = (O.S().defaultTime || '09:00').split(':'); dt.setHours(+dp[0] || 9, +dp[1] || 0, 0, 0); d.hasTime = false; } d.due = dt.getTime(); }
      else if (tv) { var q2 = tv.split(':'); d.due = O.atMinutes(Date.now(), (+q2[0]) * 60 + (+q2[1])); d.hasTime = true; }
      else { d.due = null; d.hasTime = false; }
    }
    draw();
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-keep')) { st.keep = !st.keep; b.classList.toggle('on', st.keep); b.setAttribute('aria-checked', st.keep); return; }
      if (b.hasAttribute('data-ta')) { readForm(); var nm = b.getAttribute('data-ta'); st.draft.company = st.draft.company === nm ? null : nm; st.draft.department = null; draw(); return; }
      if (b.hasAttribute('data-ts')) { readForm(); var sb = b.getAttribute('data-ts'); st.draft.department = st.draft.department === sb ? null : sb; draw(); return; }
      if (b.hasAttribute('data-add')) {
        if (st.busy) return;
        readForm();
        var d = st.draft;
        var tid = O.addTasks([{ title: d.title, notes: d.notes, company: d.company, department: d.company ? d.department : null, due: d.due, hasTime: d.hasTime, person: d.person, original: line || n.raw || n.body, noteId: id, inbox: !d.due && !d.company }], 'note')[0];
        var cur = O.note(id);
        if (cur) { O.updateNote(id, { tasks: (cur.tasks || []).concat([tid]) }); if (!st.keep) O.removeNote(id); }
        O.closeSheet();
        if (!st.keep) { if ($('.notepage')) O.closeSheet(true); O.ui.noteSel = null; }
        O.render(); redrawNote(id);
        O.toast('Task added' + (d.due ? ' · ' + O.fmtWhen(O.get(tid)) : ''), { tick: true, undo: { items: [], extra: [tid] } });
      }
    });
    var s = O.S();
    if (O.hasAI() && O.online()) {
      st.busy = true; draw();
      O.organize('Make ONE task from this part of my note' + (line ? '' : ' (the main action in it)') + '. Put useful context from the note in notes.\n' + (line ? 'Line: ' + line + '\nWhole note, for context: ' + trim(plain(n.body), 900) : src), 'text').then(function (res) {
        st.busy = false;
        if (res.ok && res.tasks && res.tasks.length) {
          var t = res.tasks[0];
          st.draft = { title: t.title, notes: t.notes || st.draft.notes, company: t.company || st.draft.company, department: t.department || (t.company ? null : st.draft.department), due: t.due, hasTime: t.hasTime, person: t.person };
          st.via = res.via || 'AI';
        }
        if ($('#ntt', sc) && document.body.contains(sc)) draw();
      });
    }
  }

  function groupNotes(list) {
    var s0 = O.today0(), g = [['Pinned', []], ['Today', []], ['Yesterday', []], ['This week', []], ['Earlier', []]];
    list.forEach(function (n) {
      if (n.pinned) g[0][1].push(n);
      else if (n.created >= s0) g[1][1].push(n);
      else if (n.created >= O.addDays(s0, -1)) g[2][1].push(n);
      else if (n.created >= O.addDays(s0, -6)) g[3][1].push(n);
      else g[4][1].push(n);
    });
    return g.filter(function (x) { return x[1].length; });
  }
  function noteCard(n, on) {
    var s = O.S(), tn = s.notesTint !== false ? tint(n.area) : ['var(--card)', 'var(--line)'], c = O.color(n.area);
    var nt = (n.tasks || []).filter(function (id) { var t = O.get(id); return t && !t.deleted; }).length;
    return '<button class="ncard ' + fontClass() + (on ? ' on' : '') + '" data-noteid="' + esc(n.id) + '" style="--nbg:' + tn[0] + ';--nline:' + tn[1] + ';--nedge:' + esc(c) + '">' +
      '<div class="nct"><span class="nctitle">' + (n.pinned ? '📌 ' : '') + esc(n.title) + '</span><span class="nctime">' + esc(fmtNoteTime(n.created)) + '</span></div>' +
      '<div class="ncp">' + (O.ui.tidying === n.id ? '<span class="shim">Tidying…</span>' : esc(O.notePreview(n))) + '</div>' +
      '<div class="ncm">' + (n.area ? '<span class="nchip sm" style="background:' + esc(tint(n.area)[1]) + ';color:' + esc(darker(c)) + '">' + esc(n.area) + '</span>' : '') + (n.source === 'voice' ? '<span>🎙 voice</span>' : n.ink && n.ink.length ? '<span>✎ handwritten</span>' : '') + (nt ? '<span style="color:var(--green)">✓ ' + nt + ' task' + (nt > 1 ? 's' : '') + '</span>' : '') + '</div></button>';
  }
  function filteredNotes() {
    var f = O.ui.noteFilter || 'all', q = (O.ui.noteQuery || '').toLowerCase().trim();
    return O.notes().filter(function (n) {
      if (f === 'pinned' && !n.pinned) return false;
      if (f === 'tasks' && !(n.tasks || []).some(function (id) { return O.get(id); })) return false;
      if (f.indexOf('area:') === 0 && n.area !== f.slice(5)) return false;
      if (q && (n.title + ' ' + n.body + ' ' + (n.raw || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return b.created - a.created; });
  }
  O.renderNotes = function () {
    var all = O.notes(), list = filteredNotes(), f = O.ui.noteFilter || 'all', narrow = O.ui.narrow;
    var counts = {}; all.forEach(function (n) { if (n.area) counts[n.area] = (counts[n.area] || 0) + 1; });
    var chips = '<div class="chips nfilters"><button class="chip' + (f === 'all' ? ' on' : '') + '" data-nf="all">All ' + all.length + '</button>' +
      (all.some(function (n) { return n.pinned; }) ? '<button class="chip' + (f === 'pinned' ? ' on' : '') + '" data-nf="pinned">📌 Pinned ' + all.filter(function (n) { return n.pinned; }).length + '</button>' : '') +
      O.S().areas.filter(function (a) { return counts[a.name]; }).map(function (a) { return '<button class="chip' + (f === 'area:' + a.name ? ' on' : '') + '" data-nf="area:' + esc(a.name) + '"><span class="dot" style="background:' + esc(a.color) + '"></span>' + esc(a.name) + ' ' + counts[a.name] + '</button>'; }).join('') +
      (all.some(function (n) { return (n.tasks || []).length; }) ? '<button class="chip' + (f === 'tasks' ? ' on' : '') + '" data-nf="tasks">Has tasks</button>' : '') + '</div>';
    var groups = groupNotes(list);
    var listHtml = groups.map(function (g) { return '<div class="label" style="margin:14px 2px 8px">' + g[0] + '</div><div class="stack">' + g[1].map(function (n) { return noteCard(n, !narrow && O.ui.noteSel === n.id); }).join('') + '</div>'; }).join('');
    if (!all.length) listHtml = '<div class="nempty ' + fontClass() + '"><div class="nemptyt">Your first idea goes here.</div><p>Type in the bar below with <b>Note</b> selected, start with “note:”, or tap the mic on this page and just talk. Orbit adds a title, date and area, and keeps your words.</p></div>';
    else if (!list.length) listHtml = '<div style="padding:30px 4px;color:var(--muted);font-size:13.5px">No notes match.</div>';
    var newBtn = '<span class="splitbtn"><button class="btn dark" data-act="newNote">' + I.pen + ' New note</button><button class="btn dark" data-act="newNoteVoice" aria-label="Speak a note">' + I.mic.replace(/20/g, '16') + '</button><button class="btn dark" data-act="inkNote" aria-label="Write a note with your stylus">' + (I.ink || I.pen) + '</button></span>';
    var head;
    if (narrow) {
      head = '<h1 class="title" style="margin-top:6px">Notes</h1>' + O.phoneTabs('notes');
      return head + '<div class="nsearch" style="margin-top:12px">' + I.search + '<input id="nq" placeholder="Search notes" value="' + esc(O.ui.noteQuery || '') + '" aria-label="Search notes"></div>' + (all.length ? chips : '') + listHtml + '<div style="height:20px"></div>';
    }
    if (!O.ui.noteSel || !O.note(O.ui.noteSel) || list.every(function (n) { return n.id !== O.ui.noteSel; })) O.ui.noteSel = list[0] ? list[0].id : null;
    var sel = O.ui.noteSel && O.note(O.ui.noteSel);
    head = '<div class="headrow"><div class="grow"><h1 class="title">Notes</h1><p class="sub">Your ideas and thoughts. Orbit gives each a title, date and area. Turn one into a task only when you want.</p></div></div>' +
      '<div class="ntools"><div class="nsearch">' + I.search + '<input id="nq" placeholder="Search notes" value="' + esc(O.ui.noteQuery || '') + '" aria-label="Search notes"></div>' + newBtn + '</div>' + (all.length ? chips : '');
    return head + '<div class="ngrid"><div class="nlistcol">' + listHtml + '</div><div class="ndetail" id="ndetail">' + (sel ? noteDetail(sel) : '<div class="nempty ' + fontClass() + '" style="margin-top:0"><div class="nemptyt">Pick a note</div></div>') + '</div></div>';
  };

  // ================= WEATHER =================
  var WX_ICON = {
    sun: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.4" fill="#F5B53D"/><g stroke="#F5B53D" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g></svg>',
    pc: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="3.6" fill="#F5B53D"/><path d="M8 19h9.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.4A2.8 2.8 0 0 0 8 19z" fill="#C9CEDB" stroke="#AEB4C4" stroke-width=".8"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 19h10.5a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.6A3.2 3.2 0 0 0 7 19z" fill="#C9CEDB" stroke="#AEB4C4" stroke-width=".8"/></svg>',
    rain: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 15h10.5a3.7 3.7 0 0 0 0-7.4 5.2 5.2 0 0 0-10 1.5A3 3 0 0 0 7 15z" fill="#B5BDD0"/><g stroke="#4F8FE0" stroke-width="1.8" stroke-linecap="round"><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/></g></svg>',
    snow: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 15h10.5a3.7 3.7 0 0 0 0-7.4 5.2 5.2 0 0 0-10 1.5A3 3 0 0 0 7 15z" fill="#C9CEDB"/><g fill="#8FB4E8"><circle cx="8.5" cy="19" r="1.2"/><circle cx="12.5" cy="20" r="1.2"/><circle cx="16.5" cy="19" r="1.2"/></g></svg>',
    storm: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 14h10.5a3.7 3.7 0 0 0 0-7.4 5.2 5.2 0 0 0-10 1.5A3 3 0 0 0 7 14z" fill="#9AA3B8"/><path d="M12.5 14.5l-2.5 4h2.5l-1.5 3.5 4-5h-2.5l1.5-2.5z" fill="#F5B53D"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="#A99FFF"/></svg>',
    mooncloud: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M14.5 9.5A4.5 4.5 0 0 1 9 4a4.6 4.6 0 1 0 5.5 5.5z" fill="#A99FFF"/><path d="M8 20h9.5a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.4A2.8 2.8 0 0 0 8 20z" fill="#C9CEDB" stroke="#AEB4C4" stroke-width=".8"/></svg>'
  };
  O.wxIcon = function (k, size) { return wxIcon(k, size); };
  function wxIcon(k, size) { var s = WX_ICON[k] || WX_ICON.cloud; return size ? s.replace(/width="18" height="18"/, 'width="' + size + '" height="' + size + '"') : s; }
  function deg(v) { return v == null ? '—' : Math.round(v) + '°'; }
  function wx() { var w = O.weather; return w && w.data && w.data.current ? w : null; }
  O.weatherChip = function (phone) {
    var s = O.S();
    if (!s.city) return '';
    var w = wx();
    if (!w) return phone ? '' : '<button class="wxchip" data-act="weather" aria-label="Weather"><span class="wxi">' + wxIcon('cloud') + '</span><b>—</b><span class="wxc">' + esc(s.city) + '</span></button>';
    var c = w.data.current, k = O.wx(c.weather_code, c.is_day);
    if (phone) return '<button class="wxchip phone" data-act="weather" aria-label="Weather: ' + esc(k.label) + ', ' + deg(c.temperature_2m) + '"><span class="wxi">' + wxIcon(k.icon, 16) + '</span><b>' + deg(c.temperature_2m) + '</b></button>';
    return '<button class="wxchip" data-act="weather" aria-label="Weather in ' + esc(w.name) + '"><span class="wxi">' + wxIcon(k.icon) + '</span><b>' + deg(c.temperature_2m) + '</b><span class="wxc">' + esc(w.name || s.city) + '</span></button>';
  };
  function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago'; }
  function dirName(d) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((d || 0) % 360) / 45) % 8]; }
  function weatherCard(phone) {
    var w = wx(), s = O.S();
    if (!w) return '<div class="wxcard"><div style="padding:6px 0;color:var(--muted);font-size:13.5px">' + (O.online() ? 'Getting the weather for ' + esc(s.city) + '…' : 'You\'re offline. The weather shows once you\'re back online.') + '</div></div>';
    var d = w.data, c = d.current, k = O.wx(c.weather_code, c.is_day), wind = s.units === 'f' ? ' mph' : ' km/h';
    var hi = d.daily.temperature_2m_max[0], lo = d.daily.temperature_2m_min[0];
    var nowIdx = 0, hrs = d.hourly.time, nowIso = c.time ? c.time.slice(0, 13) : '';
    for (var i = 0; i < hrs.length; i++) { if (hrs[i].slice(0, 13) >= nowIso) { nowIdx = i; break; } }
    var rainAt = null, rainMax = 0;
    for (var j = nowIdx; j < Math.min(hrs.length, nowIdx + 12); j++) { var pp = d.hourly.precipitation_probability[j] || 0; if (pp > rainMax) rainMax = pp; if (rainAt == null && pp >= 40) rainAt = j; }
    var hours = '';
    for (var h = nowIdx + 1; h <= Math.min(hrs.length - 1, nowIdx + 6); h++) {
      var hk = O.wx(d.hourly.weather_code[h], d.hourly.is_day[h]), hh = +hrs[h].slice(11, 13);
      hours += '<div class="wxh"><span>' + ((hh % 12) || 12) + ' ' + (hh < 12 ? 'AM' : 'PM') + '</span>' + wxIcon(hk.icon, 20) + '<b>' + deg(d.hourly.temperature_2m[h]) + '</b></div>';
    }
    var days = '';
    var nDays = phone ? Math.min(5, d.daily.time.length - 1) : 1;
    for (var di = 1; di <= nDays; di++) {
      var dk = O.wx(d.daily.weather_code[di], 1), dd = new Date(d.daily.time[di] + 'T12:00:00');
      days += '<div class="wxd"><span class="wxdn">' + (di === 1 ? 'Tomorrow' : O.WD[dd.getDay()].slice(0, 3)) + '</span>' + wxIcon(dk.icon, 20) + '<span class="wxdl">' + esc(dk.label) + '</span><span class="wxdt"><b>' + deg(d.daily.temperature_2m_max[di]) + '</b> ' + deg(d.daily.temperature_2m_min[di]) + '</span>' + (d.daily.precipitation_probability_max[di] >= 30 ? '<span class="wxdr">💧' + d.daily.precipitation_probability_max[di] + '%</span>' : '') + '</div>';
    }
    return '<div class="wxcard"><div class="wxtop"><div><div class="wxplace">' + esc(w.name || s.city) + ' · now</div><div class="wxbig">' + wxIcon(k.icon, 40) + '<b>' + deg(c.temperature_2m) + '</b></div><div class="wxlabel">' + esc(k.label) + ' · feels like ' + deg(c.apparent_temperature) + '</div></div><div class="wxhl"><span>H ' + deg(hi) + '</span><span>L ' + deg(lo) + '</span></div></div>' +
      '<div class="wxstats"><div><small>Humidity</small><b>' + Math.round(c.relative_humidity_2m) + '%</b></div><div><small>Rain</small><b>' + rainMax + '%</b>' + (rainAt != null ? '<small>after ' + ((+hrs[rainAt].slice(11, 13) % 12) || 12) + ' ' + (+hrs[rainAt].slice(11, 13) < 12 ? 'AM' : 'PM') + '</small>' : '') + '</div><div><small>Wind</small><b>' + Math.round(c.wind_speed_10m) + wind + '</b><small>' + dirName(c.wind_direction_10m) + '</small></div></div>' +
      '<div class="wxhours">' + hours + '</div><div class="wxdays">' + days + '</div>' +
      '<div class="wxfoot"><span>Open-Meteo · ' + ago(w.at) + '</span><button class="btn small ghost" data-wxrefresh>Refresh</button></div></div>';
  }
  O.weatherTomorrowLine = function () {
    var w = wx(); if (!w || !w.data.daily || w.data.daily.time.length < 2) return '';
    var d = w.data.daily, k = O.wx(d.weather_code[1], 1);
    return k.label + ', ' + deg(d.temperature_2m_max[1]) + ' / ' + deg(d.temperature_2m_min[1]) + (d.precipitation_probability_max[1] >= 40 ? ', ' + d.precipitation_probability_max[1] + '% chance of rain' : '');
  };
  function openWeather(anchor) {
    O.loadWeather();
    if (O.ui.narrow) {
      var sc = O.sheet('<div class="sheethead"><b>Weather</b><button class="btn ghost" data-close>Close</button></div><div id="wxbody">' + weatherCard(true) + '</div><p style="font-size:12px;color:var(--faint);margin-top:10px">City and °C/°F are in Settings → Notes &amp; weather.</p>');
      sc.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]')) return O.closeSheet();
        if (e.target.closest('[data-wxrefresh]')) { O.loadWeather(true).then(function () { var b = $('#wxbody', sc); if (b) b.innerHTML = weatherCard(true); O.render(); }); }
      });
      return;
    }
    var old = $('.wxpop'); if (old) { old.remove(); return; }
    var el = document.createElement('div');
    el.className = 'wxpop rise';
    el.innerHTML = weatherCard(false);
    document.body.appendChild(el);
    var r = anchor.getBoundingClientRect();
    el.style.top = (r.bottom + 8) + 'px';
    el.style.left = Math.max(12, Math.min(window.innerWidth - el.offsetWidth - 12, r.right - el.offsetWidth)) + 'px';
    function outside(e) { if (!el.contains(e.target) && !e.target.closest('.wxchip')) { el.remove(); document.removeEventListener('pointerdown', outside, true); } }
    setTimeout(function () { document.addEventListener('pointerdown', outside, true); }, 0);
    el.addEventListener('click', function (e) { if (e.target.closest('[data-wxrefresh]')) O.loadWeather(true).then(function () { el.innerHTML = weatherCard(false); O.render(); }); });
  }
  function refreshWeather(force) {
    O.loadWeather(force).then(function () {
      var chip = $('.wxchip');
      var want = O.weatherChip(O.ui.narrow);
      if (chip && want && chip.outerHTML !== want) { var tmp = document.createElement('div'); tmp.innerHTML = want; chip.parentNode.replaceChild(tmp.firstChild, chip); }
      var pop = $('.wxpop'); if (pop) pop.innerHTML = weatherCard(false);
    });
  }

  // ================= FOCUS =================
  function FS() { return O.S().focusState || null; }
  function setFS(st) { O.S().focusState = st; O.S().focusQuietUntil = st && st.quiet && st.kind === 'focus' && !st.pausedAt ? st.end : 0; O.save(); O.flush && O.flush(); }
  function remaining(st) { return Math.max(0, (st.pausedAt ? st.end - st.pausedAt : st.end - Date.now())); }
  O.focusSheet = function (taskId) {
    var s = O.S(), t = taskId ? O.get(taskId) : null;
    if (FS()) { openFocus(); return; }
    var st = { mins: s.focusMins || 25, breaks: s.focusBreaks !== false, quiet: s.focusQuiet !== false, rounds: s.focusRounds || 2, taskId: t ? t.id : null };
    var sc = O.sheet('<div id="fsh"></div>');
    function draw() {
      var open = O.todayList().filter(function (x) { return !x.done; }).slice(0, 6);
      $('#fsh', sc).innerHTML = '<div class="sheethead"><button class="btn ghost" data-close style="padding:0">Cancel</button><b>Start focus</b><span style="width:50px"></span></div>' +
        '<div class="field"><div class="flabel">Focus on</div>' + (st.taskId && O.get(st.taskId) ? '<div class="fstask"><span class="ringo" style="border-color:' + esc(O.color(O.get(st.taskId).company)) + '"></span><b>' + esc(O.get(st.taskId).title) + '</b><button class="btn small ghost" data-ftask="">Change</button></div>' :
          '<div class="chips">' + open.map(function (x) { return '<button class="chip" data-ftask="' + esc(x.id) + '">' + esc(trim(x.title, 34)) + '</button>'; }).join('') + '<button class="chip on" data-ftask="">Just focus</button></div>') + '</div>' +
        '<div class="field"><div class="flabel">How long</div><div class="seg wide">' + [25, 50, 90].map(function (m) { return '<button class="' + (st.mins === m ? 'on' : '') + '" data-fm="' + m + '">' + m + ' min</button>'; }).join('') + '<button class="' + ([25, 50, 90].indexOf(st.mins) < 0 ? 'on' : '') + '" data-fm="custom">' + ([25, 50, 90].indexOf(st.mins) < 0 ? st.mins + ' min' : 'Custom') + '</button></div></div>' +
        '<div class="srow"><div class="sl"><b>Breaks</b><small>5 min break, then another round</small></div><button class="switch' + (st.breaks ? ' on' : '') + '" data-fk="breaks"></button></div>' +
        '<div class="srow"><div class="sl"><b>Quiet reminders</b><small>Orbit stays silent until you finish</small></div><button class="switch' + (st.quiet ? ' on' : '') + '" data-fk="quiet"></button></div>' +
        (st.breaks ? '<div class="srow"><div class="sl"><b>Rounds</b><small>Stop after ' + st.rounds + ' round' + (st.rounds > 1 ? 's' : '') + '</small></div><span class="seg">' + [1, 2, 3, 4].map(function (r) { return '<button class="' + (st.rounds === r ? 'on' : '') + '" data-fr="' + r + '">' + r + '</button>'; }).join('') + '</span></div>' : '') +
        '<button class="btn violet big" data-fstart style="width:100%;margin-top:16px">' + I.focus + ' Start ' + st.mins + ' min focus</button>';
    }
    draw();
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-close')) return O.closeSheet();
      if (b.hasAttribute('data-ftask')) { st.taskId = b.getAttribute('data-ftask') || null; if (!st.taskId && b.textContent === 'Change') st.taskId = null; draw(); return; }
      if (b.hasAttribute('data-fm')) {
        var v = b.getAttribute('data-fm');
        if (v === 'custom') { var m = parseInt(prompt('Minutes (5–180)', String(st.mins)), 10); if (m >= 5 && m <= 180) st.mins = m; }
        else st.mins = +v;
        draw(); return;
      }
      if (b.hasAttribute('data-fk')) { var k = b.getAttribute('data-fk'); st[k] = !st[k]; draw(); return; }
      if (b.hasAttribute('data-fr')) { st.rounds = +b.getAttribute('data-fr'); draw(); return; }
      if (b.hasAttribute('data-fstart')) {
        s.focusMins = st.mins; s.focusBreaks = st.breaks; s.focusQuiet = st.quiet; s.focusRounds = st.rounds;
        O.closeSheet();
        startRound({ taskId: st.taskId, mins: st.mins, breaks: st.breaks, quiet: st.quiet, rounds: st.rounds, round: 1 });
      }
    });
  };
  function startRound(cfg, kind) {
    var t = cfg.taskId ? O.get(cfg.taskId) : null, now = Date.now();
    kind = kind || 'focus';
    var mins = kind === 'break' ? 5 : cfg.mins;
    var st = { taskId: cfg.taskId, title: t ? t.title : 'Focus', area: t ? t.company : null, mins: cfg.mins, breaks: cfg.breaks, quiet: cfg.quiet, rounds: cfg.rounds, round: cfg.round, kind: kind, start: now, end: now + mins * 60000, pausedAt: 0, pausedMs: 0 };
    setFS(st);
    try { A().focusStart(st.end, st.title, kind); } catch (e) { }
    O.haptic('success');
    openFocus();
  }
  var fTimer = null;
  function openFocus() {
    var st = FS(); if (!st) return;
    O.ui.focusOpen = true;
    var el = $('.focusscreen');
    if (!el) {
      el = document.createElement('div');
      el.className = 'focusscreen';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', 'Focus');
      document.body.appendChild(el);
      el.addEventListener('click', focusClick);
      el.addEventListener('submit', function (e) { e.preventDefault(); var i = $('#f-jot', el); var v = i.value.trim(); if (!v) return; O.addTasks([Object.assign(O.parseLocal(v), { inbox: true, original: v })], 'type'); i.value = ''; O.toast('Saved to Inbox'); });
    }
    drawFocus();
    clearInterval(fTimer);
    fTimer = setInterval(tickFocus, 1000);
  }
  function drawFocus() {
    var el = $('.focusscreen'), st = FS(); if (!el || !st) return;
    var today = O.focusList(O.today0(), O.today1()), mins = today.reduce(function (a, f) { return a + f.minutes; }, 0);
    var brk = st.kind === 'break';
    el.className = 'focusscreen' + (brk ? ' brk' : '');
    el.innerHTML = '<div class="fhead"><button class="iconbtn" data-f="min" aria-label="Minimise">' + I.back + '</button><b>' + (brk ? 'Break' : 'Focus') + '</b>' + (st.quiet && !brk ? '<span class="fquiet">🔕 Quiet until ' + esc(O.fmtTime(st.end).replace(' ', '\u00a0')) + '</span>' : '<span></span>') + '</div>' +
      '<div class="fmid"><div class="ftitle">' + esc(brk ? 'Stretch, drink some water.' : st.title) + '</div><div class="fround">' + (brk ? 'Next: round ' + (st.round + 1) + ' of ' + st.rounds : st.breaks ? 'Round ' + st.round + ' of ' + st.rounds : (st.area ? esc(st.area) : '&nbsp;')) + '</div>' +
      '<div class="fring"><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="96" class="ftrack"/><circle cx="110" cy="110" r="96" class="fprog" id="f-prog"/></svg><div class="forbit' + (st.pausedAt ? ' paused' : '') + '"><i></i></div><div class="fcount"><b id="f-time">' + mmss(remaining(st)) + '</b><small id="f-ends">' + (st.pausedAt ? 'Paused' : 'ends at ' + esc(O.fmtTime(st.end))) + '</small></div></div>' +
      '<div class="fbtns"><button data-f="pause">' + (st.pausedAt ? I.play + ' Resume' : I.pause + ' Pause') + '</button><button data-f="plus">+5 min</button><button class="pri" data-f="finish">' + (brk ? 'Skip break' : 'Finish') + '</button></div></div>' +
      '<div class="ffoot"><div class="ftoday">Today · ' + O.fmtDur(mins) + ' focused · ' + today.length + ' session' + (today.length === 1 ? '' : 's') + '</div>' +
      '<form class="fjot"><input id="f-jot" placeholder="Jot a thought → Inbox" autocomplete="off" aria-label="Jot a thought to your Inbox"><button type="submit" aria-label="Save">' + I.plus + '</button></form></div>';
    tickFocus();
  }
  function mmss(ms) { var s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ':' + pad(m % 60) : m) + ':' + pad(s % 60); }
  function tickFocus() {
    var st = FS(); if (!st) { closeFocusScreen(); return; }
    var rem = remaining(st), total = st.end - st.start - (st.pausedMs || 0);
    var tEl = $('#f-time'), p = $('#f-prog');
    if (tEl) tEl.textContent = mmss(rem);
    if (p) { var C = 2 * Math.PI * 96, frac = total > 0 ? rem / (st.end - st.start) : 0; p.style.strokeDasharray = C; p.style.strokeDashoffset = C * (1 - Math.max(0, Math.min(1, frac))); }
    var pill = $('#focuspill b'); if (pill) pill.textContent = mmss(rem);
    if (!st.pausedAt && rem <= 0) roundOver();
  }
  function recordSession(st, endAt) {
    if (st.kind !== 'focus') return 0;
    var mins = Math.round(((endAt || Date.now()) - st.start - (st.pausedMs || 0)) / 60000);
    if (mins < 1) return 0;
    O.data.focus.push({ id: 'f' + Date.now().toString(36), start: st.start, minutes: mins, taskId: st.taskId, area: st.area, title: st.title });
    O.save();
    return mins;
  }
  function roundOver() {
    var st = FS(); if (!st) return;
    try { A().focusStop(); } catch (e) { }
    if (st.kind === 'break') { O.haptic('heavy'); startRound(st, 'focus'); st = FS(); st.round = st.round + 1; setFS(st); drawFocus(); return; }
    var mins = recordSession(st, st.end);
    setFS(null);
    O.haptic('heavy');
    endSheet(st, mins);
  }
  function focusClick(e) {
    var b = e.target.closest('[data-f]'); if (!b) return;
    var st = FS(); if (!st) return;
    var a = b.getAttribute('data-f');
    if (a === 'min') { closeFocusScreen(true); return; }
    if (a === 'pause') {
      if (st.pausedAt) { var paused = Date.now() - st.pausedAt; st.end += paused; st.pausedMs = (st.pausedMs || 0) + paused; st.pausedAt = 0; try { A().focusStart(st.end, st.title, st.kind); } catch (x) { } }
      else { st.pausedAt = Date.now(); try { A().focusStop(); } catch (x) { } }
      setFS(st); drawFocus(); return;
    }
    if (a === 'plus') { st.end += 5 * 60000; setFS(st); if (!st.pausedAt) { try { A().focusStart(st.end, st.title, st.kind); } catch (x) { } } drawFocus(); O.toast('+5 minutes'); return; }
    if (a === 'finish') {
      try { A().focusStop(); } catch (x) { }
      if (st.kind === 'break') { startRound(st, 'focus'); var s2 = FS(); s2.round = st.round + 1; setFS(s2); drawFocus(); return; }
      var end = st.pausedAt || Date.now();
      var mins = recordSession(st, end);
      setFS(null);
      endSheet(st, mins);
    }
  }
  function closeFocusScreen(keepRunning) {
    clearInterval(fTimer); fTimer = null;
    var el = $('.focusscreen'); if (el) el.remove();
    O.ui.focusOpen = false;
    if (keepRunning && FS()) { fTimer = setInterval(tickFocus, 1000); }
    O.render();
  }
  function endSheet(st, mins) {
    closeFocusScreen(false);
    var today = O.focusList(O.today0(), O.today1()), total = today.reduce(function (a, f) { return a + f.minutes; }, 0), by = {};
    today.forEach(function (f) { var k = f.area || 'Other'; by[k] = (by[k] || 0) + f.minutes; });
    var max = Math.max.apply(null, [1].concat(Object.keys(by).map(function (k) { return by[k]; })));
    var t = st.taskId && O.get(st.taskId);
    var html = '<div class="fend"><div class="fendt">Nice focus.</div><p class="sub" style="margin-top:4px">' + (mins ? mins + ' min' : 'A short session') + (t ? ' on ' + esc(t.title) : '') + '</p>' +
      (t && !t.done ? '<div class="field"><div class="flabel">Finished the task?</div><button class="btn violet" data-fe="done" style="width:100%">' + O.I.done + ' Yes, mark it done</button></div>' : '') +
      '<div class="row2" style="margin-top:10px"><button class="btn line" data-fe="again" style="flex:1">Another round</button><button class="btn line" data-fe="later" style="flex:1">Continue later</button></div>' +
      '<div class="sec" style="margin-top:16px;padding:12px 14px"><div class="label" style="display:flex;justify-content:space-between"><span>Focused today</span><span style="color:var(--ink)">' + O.fmtDur(total) + ' · ' + today.length + ' session' + (today.length === 1 ? '' : 's') + '</span></div>' +
      Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (k) { return '<div class="bar"><span>' + esc(k) + '</span><span class="track"><i style="width:' + Math.round(by[k] / max * 100) + '%;background:' + esc(O.color(k)) + '"></i></span><span style="width:44px;text-align:right;color:var(--muted)">' + O.fmtDur(by[k]) + '</span></div>'; }).join('') + '</div></div>';
    var sc = O.sheet(html);
    sc.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fe]'); if (!b) return;
      var a = b.getAttribute('data-fe');
      O.closeSheet();
      if (a === 'done' && t) { var snap = O.snapshot([t.id], 'done'); O.complete(t.id); O.render(); O.toast('Done', { undo: snap, tick: true }); }
      if (a === 'again') { var next = { taskId: st.taskId, mins: st.mins, breaks: st.breaks, quiet: st.quiet, rounds: st.rounds, round: st.round >= st.rounds ? 1 : st.round + 1 }; if (st.breaks && st.round < st.rounds) { next.round = st.round; startRound(next, 'break'); } else startRound(next, 'focus'); }
      if (a === 'later') O.render();
    });
  }
  O.focusPill = function () {
    var st = FS(); if (!st || O.ui.focusOpen) return '';
    return '<button class="focuspill" id="focuspill" data-act="openFocus"><i></i>' + (st.kind === 'break' ? 'Break' : 'Focus') + ' <b>' + mmss(remaining(st)) + '</b></button>';
  };
  O.openFocus = openFocus;

  // ================= SUMMARY DASHBOARD =================
  function miniRing(done, total, size) {
    var r = (size - 4) / 2, C = 2 * Math.PI * r, f = total ? Math.min(1, done / total) : 0;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="3"/>' + (f ? '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--violet)" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + C * (1 - f) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' : '') + '</svg>';
  }
  function mdBold(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
  // Detailed summary: "In short" bullets, then each area split into Done / In progress / Waiting / Stuck / Next
  var SECS = [['done', 'Done', 'g'], ['progress', 'In progress', 'b'], ['waiting', 'Waiting on', 'o'], ['stuck', 'Stuck', 'r'], ['next', 'Next', 'b']];
  O.sumDetailHtml = function (sv, isToday) {
    var li = function (arr) { return '<ul class="sumul">' + arr.map(function (x) { return '<li>' + mdBold(x) + '</li>'; }).join('') + '</ul>'; };
    var h = '<div class="sumdetail rise">';
    h += '<div class="sumshort"><div class="sumk">' + I.spark + ' IN SHORT</div><p>' + mdBold(sv.text) + '</p>' + (sv.short && sv.short.length ? li(sv.short) : '') + '</div>';
    h += '<div class="sumtools"><button class="btn small violet" data-act="sumCopy">' + (I.copy || '') + ' Copy as update</button><button class="btn small line" data-act="sumShare">Send</button>' +
      (isToday ? '<button class="btn small ghost" data-act="writeSummary" style="color:var(--link)">Write again</button>' : '') + '</div>';
    h += '<div class="sumareas">' + sv.areas.map(function (a) {
      var counts = SECS.filter(function (k) { return a[k[0]].length; }).map(function (k) { return a[k[0]].length + ' ' + k[1].toLowerCase(); }).join(' · ');
      return '<div class="sumarea"><div class="sumah"><i style="background:' + esc(O.color(a.area)) + '"></i><b>' + esc(a.area) + '</b><small>' + esc(counts) + '</small></div>' +
        SECS.filter(function (k) { return a[k[0]].length; }).map(function (k) { return '<div class="sumsec"><div class="sumst"><i class="' + k[2] + '"></i>' + k[1] + '<small>' + a[k[0]].length + '</small></div>' + li(a[k[0]]) + '</div>'; }).join('') + '</div>';
    }).join('') + '</div>';
    if (sv.tomorrowList && sv.tomorrowList.length) h += '<div class="sumarea"><div class="sumah">' + (I.cal || '') + '<b>Tomorrow</b></div>' + li(sv.tomorrowList) + '</div>';
    return h + '</div>';
  };
  O.sumAsText = function (sv, day) {
    var plain = function (x) { return String(x).replace(/\*\*(.+?)\*\*/g, '$1'); };
    var out = ['*Update · ' + O.fmtDay(day || O.today0(), true) + '*', plain(sv.text)];
    (sv.areas || []).forEach(function (a) {
      out.push('', '*' + a.area + '*');
      SECS.forEach(function (k) { if (a[k[0]].length) { out.push(k[1] + ':'); a[k[0]].forEach(function (x) { out.push('• ' + plain(x)); }); } });
    });
    if (sv.tomorrowList && sv.tomorrowList.length) { out.push('', '*Tomorrow*'); sv.tomorrowList.forEach(function (x) { out.push('• ' + plain(x)); }); }
    return out.join('\n');
  };
  O.renderSummary = function () {
    var s = O.S(), narrow = O.ui.narrow, today = O.today0();
    var day = O.ui.sumDay && O.ui.sumDay <= today && O.ui.sumDay >= O.addDays(today, -6) ? O.ui.sumDay : today;
    var isToday = day === today, key = O.dayKey(day), saved = O.data.summaries[key], st = O.dayStats(day);
    var days = []; for (var i = 6; i >= 0; i--) days.push(O.addDays(today, -i));
    var stats = days.map(function (d) { return d === day ? st : O.dayStats(d); });
    var h = '<div class="sumpill">' + I.spark + (saved ? (isToday ? 'Today' : O.fmtDay(day)) + ' · written by ' + esc(saved.via || 'AI') + ' at ' + esc(O.fmtTime(saved.at)) : isToday ? 'Today so far' : O.fmtDay(day, true)) + '</div>';
    h += '<h1 class="title" style="margin-top:12px">' + (isToday ? 'Your day, wrapped.' : esc(O.WD[new Date(day).getDay()]) + ', wrapped.') + '</h1>';
    h += '<div class="daypills" role="tablist">' + days.map(function (d, k) {
      var x = stats[k], dt = new Date(d);
      return '<button role="tab" aria-selected="' + (d === day) + '" class="daypill' + (d === day ? ' on' : '') + '" data-act="sumDay" data-day="' + d + '"><span>' + O.WD[dt.getDay()].slice(0, 3) + '</span><span class="dpr">' + miniRing(x.done, x.planned, 30) + '<b>' + dt.getDate() + '</b></span></button>';
    }).join('') + '</div>';
    var pct = st.planned ? Math.round(st.done / st.planned * 100) : 0;
    var carried = isToday ? O.open().filter(function (t) { return t.due && t.due < today; }).length : 0;
    var kpi = '<div class="kpis">' +
      '<div class="kpi"><small>Done</small><b>' + st.done + '<span> of ' + st.planned + '</span></b><em>' + (st.planned ? pct + '% of ' + (isToday ? 'today' : 'the day') : 'nothing planned') + '</em></div>' +
      '<div class="kpi"><small>Focus</small><b>' + (st.focus ? O.fmtDur(st.focus) : '0 m') + '</b><em>' + st.sessions + ' session' + (st.sessions === 1 ? '' : 's') + '</em></div>' +
      '<div class="kpi"><small>On time</small><b>' + (st.onTime == null ? '—' : st.onTime + '%') + '</b><em>' + (st.timed ? st.onTimeN + ' of ' + st.timed + ' timed tasks' : 'no timed tasks') + (carried ? ' · ' + carried + ' carried over' : '') + '</em></div>' +
      '<div class="kpi"><small>Captured</small><b>' + st.captured + '</b><em>' + (st.voice ? st.voice + ' by voice' : st.shared ? st.shared + ' shared' : 'new tasks') + '</em></div></div>';
    var text;
    if (isToday && O.ui.summaryBusy) text = '<div class="sumtext shim" style="color:var(--muted)">Writing your summary…</div>';
    else if (saved && saved.text && saved.areas && saved.areas.length) text = O.sumDetailHtml(saved, isToday);
    else if (saved && saved.text) {
      text = '<div class="sumtext rise">' + mdBold(saved.text) +
        ((saved.wins || saved.slipped || saved.tomorrow) ? '<div class="sumlines">' + (saved.wins ? '<div><span class="tag g">Wins</span>' + esc(saved.wins) + '</div>' : '') + (saved.slipped ? '<div><span class="tag o">Slipped</span>' + esc(saved.slipped) + '</div>' : '') + (saved.tomorrow ? '<div><span class="tag v">Tomorrow first</span>' + esc(saved.tomorrow) + '</div>' : '') + '</div>' : '') +
        (isToday ? '<button class="btn small ghost" data-act="writeSummary" style="margin-top:8px;color:var(--link)">Write again</button>' : '') + '</div>';
    } else if (isToday) text = '<div class="sumtext rise" style="color:var(--muted)">' + (O.hasAI() ? 'Your summary is written in the evening, or when you ask.' + ' <button class="btn small line" data-act="writeSummary" style="margin-left:6px">Write it now</button>' : 'Add a Gemini or Groq key in Settings to get a written summary.') + '</div>';
    else text = '<div class="sumtext rise" style="color:var(--muted)">No written summary for this day.</div>';
    var wline = isToday && O.weatherTomorrowLine() ? '<div class="sumwx">' + wxIcon(O.wx(wx().data.daily.weather_code[1], 1).icon, 18) + '<span>Tomorrow in ' + esc(wx().name || s.city) + ': ' + esc(O.weatherTomorrowLine()) + '</span></div>' : '';
    // charts
    var maxD = Math.max.apply(null, [1].concat(stats.map(function (x) { return x.done; })));
    var total7 = stats.reduce(function (a, x) { return a + x.done; }, 0);
    var week = '<div class="sec rise chartcard"><div class="label chartlabel"><span>Last 7 days</span><span style="color:var(--ink)">' + total7 + ' done</span></div><div class="weekbars">' + stats.map(function (x, k) {
      var hpx = Math.round(x.done / maxD * 100);
      return '<button class="wb' + (days[k] === day ? ' on' : '') + '" data-act="sumDay" data-day="' + days[k] + '" aria-label="' + esc(O.fmtDay(days[k])) + ': ' + x.done + ' done"><span class="wbv">' + (x.done || '') + '</span><span class="wbbar"><i style="height:' + Math.max(x.done ? 6 : 2, hpx) + '%"></i></span><span class="wbd">' + O.WD[new Date(days[k]).getDay()].slice(0, 3) + '</span></button>';
    }).join('') + '</div></div>';
    var keys = Object.keys(st.byArea).sort(function (a, b) { return (st.byArea[b].done * 30 + st.byArea[b].focus) - (st.byArea[a].done * 30 + st.byArea[a].focus); });
    var maxA = Math.max.apply(null, [1].concat(keys.map(function (k) { return st.byArea[k].done * 30 + st.byArea[k].focus; })));
    var areas = '<div class="sec rise chartcard"><div class="label chartlabel"><span>Where your day went</span></div>' + (keys.length ? keys.map(function (k) {
      var a = st.byArea[k];
      return '<div class="bar"><span>' + esc(k) + '</span><span class="track"><i style="width:' + Math.round((a.done * 30 + a.focus) / maxA * 100) + '%;background:' + esc(O.color(k)) + '"></i></span><span class="barv">' + [a.done ? a.done + ' done' : '', a.focus ? O.fmtDur(a.focus) : ''].filter(Boolean).join(' · ') + '</span></div>';
    }).join('') : '<div style="font-size:13px;color:var(--faint)">Finish a task or a focus session to see this.</div>') + '</div>';
    var maxH = Math.max.apply(null, [1].concat(st.hours));
    var heat = '<div class="sec rise chartcard"><div class="label chartlabel"><span>When you got things done</span></div><div class="heat">' + st.hours.map(function (n, k) {
      var hr = k; return '<i title="' + ((hr % 12) || 12) + (hr < 12 ? ' AM' : ' PM') + ': ' + n + ' done" style="background:' + (n ? 'rgba(11,133,116,' + (0.25 + 0.75 * n / maxH).toFixed(2) + ')' : 'var(--line)') + '"></i>';
    }).join('') + '</div><div class="heatlab"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div></div>';
    var lists;
    if (isToday) {
      var openList = O.open().filter(function (t) { return t.due && t.due < O.today1(); }).sort(O.byDue);
      lists = '<div class="sec rise" style="padding-bottom:8px"><div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 6px"><span class="label">Still open · ' + openList.length + '</span>' + (openList.length ? '<button class="btn small dark" data-act="allTomorrow">All to tomorrow</button>' : '') + '</div>' +
        (openList.map(function (t) { var cd = O.carriedDays(t); return '<div class="lrow" data-id="' + esc(t.id) + '"><span class="ringo" style="border-color:' + esc(O.color(t.company)) + '"></span><div style="flex:1;min-width:0"><div>' + esc(t.title) + '</div><div style="font-size:11.5px;color:' + (cd ? 'var(--orange)' : 'var(--faint)') + '">' + (cd > 1 ? 'Carried over ' + cd + ' days' : cd === 1 ? 'Carried over' : O.hasTime(t) ? O.fmtTime(t.due) : 'No time set') + '</div></div><button class="btn small ghost" style="color:var(--link);font-weight:600" data-act="toTomorrow">Tomorrow ›</button></div>'; }).join('') || '<div class="lrow" style="color:var(--faint)">Nothing left. Well done.</div>') + '</div>';
    } else lists = '';
    var doneHtml = '<div class="sec rise" style="padding-bottom:8px"><div class="label" style="margin:4px 0 6px">Done · ' + st.done + '</div>' + (st.doneList.map(function (t) { return '<div class="lrow"><span class="tick" style="background:' + esc(O.color(t.company)) + '">' + I.check + '</span><div style="min-width:0"><div>' + esc(t.title) + '</div><div style="font-size:11.5px;color:var(--faint)">' + esc(O.areaLabel(t)) + ' · ' + esc(O.fmtTime(t.doneAt)) + '</div></div></div>'; }).join('') || '<div class="lrow" style="color:var(--faint)">Nothing finished' + (isToday ? ' yet' : '') + '</div>') + '</div>';
    if (narrow) h += kpi + text + wline + '<div class="stack" style="gap:14px;margin-top:14px">' + week + areas + heat + lists + doneHtml + '</div>';
    else h += kpi + '<div class="sumgrid"><div class="stack" style="gap:14px">' + text + wline + lists + doneHtml + '</div><div class="stack" style="gap:14px">' + week + areas + heat + '</div></div>';
    h += '<p style="font-size:12px;color:var(--faint);margin-top:16px">Orbit keeps the last 7 days. ' + (s.summaryOn ? 'The summary arrives every evening at ' + esc(O.fmtTime(O.atMinutes(Date.now(), O.hm(s.summaryTime)))) + '.' : 'The evening notification is off. Turn it on in Settings.') + '</p>';
    return h;
  };

  // ================= SETTINGS: notes & weather =================
  function sw(on, key) { return '<button class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" data-act="toggle" data-key="' + key + '"></button>'; }
  function seg(key, cur, opts) { return '<span class="seg">' + opts.map(function (o) { return '<button class="' + (String(cur) === String(o[0]) ? 'on' : '') + '" data-act="setv" data-key="' + key + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</span>'; }
  function row(label, small, right) { return '<div class="srow"><div class="sl"><b>' + label + '</b>' + (small ? '<small>' + small + '</small>' : '') + '</div>' + right + '</div>'; }
  O.renderNotesSettings = function () {
    var s = O.S();
    var fonts = [['hand', 'Handwritten'], ['elegant', 'Elegant'], ['clean', 'Clean']];
    var fontPick = '<div class="fontpick">' + fonts.map(function (f) { return '<button class="fp nf-' + f[0] + (s.notesFont === f[0] ? ' on' : '') + '" data-act="setv" data-key="notesFont" data-v="' + f[0] + '"><span class="aa">Aa</span><small>' + f[1] + '</small></button>'; }).join('') + '</div>';
    var preview = O.ui.narrow ? '' : '<div class="paper ' + fontClass() + ' p-' + s.notesPaper + ' ns-' + s.notesSize + '" style="margin:10px 0 4px;padding:12px 16px;--nbg:#FFFDF7"><div class="ntitle" style="font-size:1.25em;margin:0">ScreenQ loyalty idea</div><ul class="nlist"><li class="nl">Show points on the menu-board TV</li><li class="nl">Try it at <b>Taaza Bistro</b> first</li></ul></div>';
    var notes = '<div class="sec rise"><h3>Notes</h3>' +
      '<div class="srow" style="display:block"><div class="sl"><b>Font</b><small>How your notes are written</small></div>' + fontPick + preview + '</div>' +
      row('Paper', '', seg('notesPaper', s.notesPaper, [['lined', 'Lined'], ['dotted', 'Dotted'], ['plain', 'Plain']])) +
      row('Text size', '', seg('notesSize', s.notesSize, [['s', 'S'], ['m', 'M'], ['l', 'L']])) +
      row('Colour cards by area', 'Soft tints in the area\'s colour', sw(s.notesTint !== false, 'notesTint')) +
      row('Tidy with AI', 'Title and neat bullet points. Your words are kept.', '<select class="sel" data-set="notesTidy"><option value="off"' + (s.notesTidy === 'off' ? ' selected' : '') + '>Off</option><option value="title"' + (s.notesTidy === 'title' ? ' selected' : '') + '>Title only</option><option value="full"' + (s.notesTidy === 'full' ? ' selected' : '') + '>Full</option></select>') +
      row('Keep what you said', 'Show your original words under a tidied note', sw(s.notesKeepRaw !== false, 'notesKeepRaw')) +
      row('Stylus on the bar opens the writing pad', 'Touch the task bar with your pen to start writing', sw(s.inkOnBar !== false, 'inkOnBar')) +
      row('Fingers draw on the pad', 'Off: only the stylus draws, so your palm can rest on the screen', sw(!!s.inkFinger, 'inkFinger')) +
      row('Mic on Notes makes a note', 'On the Notes page, the mic saves a note', sw(s.notesMicNote !== false, 'notesMicNote')) +
      row('Default area', 'For notes Orbit can\'t place', '<select class="sel" data-set="notesDefaultArea"><option value="">Ask me</option>' + s.areas.map(function (a) { return '<option' + (s.notesDefaultArea === a.name ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select>') +
      row('Export notes', O.notes().length + ' notes as one Markdown file', '<button class="btn small line" data-act="exportNotes">Export</button>') + '</div>';
    var weather = '<div class="sec rise"><h3>Weather</h3>' +
      row('City', 'Shown next to the date · from Open-Meteo', '<input class="inp" data-set="city" value="' + esc(s.city || '') + '" placeholder="Kathmandu" style="width:140px;height:34px;font-size:13px">') +
      row('Units', '', seg('units', s.units, [['c', '°C'], ['f', '°F']])) + '</div>';
    return notes + weather;
  };
  function exportNotes() {
    var md = '# Orbit notes\n\nExported ' + new Date().toLocaleString() + '\n\n' + O.notes().sort(function (a, b) { return b.created - a.created; }).map(function (n) {
      return '## ' + n.title + '\n\n_' + fmtNoteDate(n.created) + (n.area ? ' · ' + n.area + (n.department ? ' › ' + n.department : '') : '') + '_\n\n' + n.body + (n.raw && n.tidied && plain(n.raw) !== plain(n.body) ? '\n\n> ' + n.raw.replace(/\n/g, '\n> ') : '') + '\n';
    }).join('\n');
    try { A().exportFile('orbit-notes-' + O.dayKey() + '.md', 'text/markdown', md); } catch (e) { O.toast('Couldn\'t export'); }
  }

  // ================= actions & hooks =================
  O.extraAct = function (act, el, e) {
    switch (act) {
      case 'weather': openWeather(el); return true;
      case 'sumDay': O.ui.sumDay = +el.getAttribute('data-day'); O.render(); return true;
      case 'newNote': O.setCapMode('note'); var c = $('#cap'); if (c) c.focus(); return true;
      case 'newNoteVoice': O.startVoice('note'); return true;
      case 'focus': O.focusSheet(null); return true;
      case 'openFocus': openFocus(); return true;
      case 'setv': { var k = el.getAttribute('data-key'), v = el.getAttribute('data-v'); if (/^\d+$/.test(v)) v = +v; O.S()[k] = v; O.S().settingsAt = Date.now(); O.save(); if (k === 'units') { O.weather = null; try { localStorage.removeItem('orbit-wx'); } catch (x) { } refreshWeather(true); } O.render(); return true; }
      case 'exportNotes': exportNotes(); return true;
    }
    return false;
  };
  // Clicks inside the notes list/detail (laptop) — handled here so ui.js stays lean.
  document.addEventListener('click', function (e) {
    if (e.target.closest('.scrim') || e.target.closest('.focusscreen')) return;
    var nf = e.target.closest('[data-nf]');
    if (nf) { O.ui.noteFilter = nf.getAttribute('data-nf'); O.render(); return; }
    var card = e.target.closest('[data-noteid]');
    if (card) { O.ui.noteSelLine = null; O.ui.noteEdit = null; O.openNote(card.getAttribute('data-noteid')); return; }
    var det = e.target.closest('#ndetail');
    if (det && O.ui.noteSel) noteClick(e, det, O.ui.noteSel);
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-addnote]');
    if (f && f.closest('#ndetail') && O.ui.noteSel) { e.preventDefault(); var v = $('#n-add', f).value.trim(); if (v) appendToNote(O.ui.noteSel, v); }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'setq') { O.ui.setQuery = e.target.value; O.filterSettings(); return; }
    if (e.target.id === 'nq') { O.ui.noteQuery = e.target.value; O.ui.nqFocus = true; O.render(); var q = $('#nq'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    if (e.target.getAttribute('data-set') === 'city') { O.S().city = e.target.value.trim(); O.S().cityGeo = null; O.save(); clearTimeout(cityT); cityT = setTimeout(function () { O.weather = null; refreshWeather(true); }, 1200); }
  });
  var cityT = null;

  // Voice: appending to a note
  O.voiceAppend = function (text) { var id = O.ui.appendTo; O.ui.appendTo = null; if (id && O.note(id)) appendToNote(id, text); else O.createNote(text, 'voice'); };

  // Weather refresh every 30 minutes and when the app comes back.
  setTimeout(function () { refreshWeather(false); }, 800);
  setInterval(function () { if (!document.hidden) refreshWeather(false); }, 30 * 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshWeather(false); });
  // Resume a running focus session after a restart.
  setTimeout(function () { var st = FS(); if (st) { if (!st.pausedAt && remaining(st) <= 0) roundOver(); else { fTimer = setInterval(tickFocus, 1000); O.render(); } } }, 400);
})();
