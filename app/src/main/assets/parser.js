/* Voice Tasks — offline parsing: dates, categories, task splitting, WhatsApp extraction, Gemini helpers. */
(function (root) {
  'use strict';

  var COMPANIES = ['OrderQ', 'ScreenQ', 'eSrijana', 'Personal'];
  var WORK = ['OrderQ', 'ScreenQ', 'eSrijana'];
  var DEPTS = ['Mobile App', 'Web', 'Design/UI-UX', 'Marketing', 'Support', 'Onboarding', 'Business & Admin', 'Misc'];

  var DEFAULT_KEYWORDS = {
    companies: {
      'OrderQ': ['orderq', 'order q', 'order queue', 'order cue', 'kiosk', 'pos', 'kds', 'qr ordering', 'table ordering', 'online ordering', 'menu', 'restaurant', 'catering', 'reservation', 'fonepay', 'fiserv', 'cardpointe', 'copilot'],
      'ScreenQ': ['screenq', 'screen q', 'screen queue', 'screen cue', 'signage', 'digital signage', 'menu board', 'tv screen'],
      'eSrijana': ['esrijana', 'e srijana', 'e-srijana', 'srijana', 'sirjana', 'e sirjana', 'esirjana'],
      'Personal': ['personal', 'home', 'mom', 'mum', 'mother', 'dad', 'father', 'family', 'wife', 'brother', 'sister', 'friend', 'grocery', 'groceries', 'gym', 'doctor', 'dentist', 'rent', 'electricity bill', 'water bill', 'internet bill', 'birthday', 'anniversary', 'shopping', 'laundry', 'haircut', 'medicine', 'exercise', 'workout', 'movie', 'vacation', 'trip', 'temple']
    },
    departments: {
      'Mobile App': ['app', 'mobile app', 'android', 'ios', 'iphone', 'apk', 'play store', 'app store', 'flutter', 'kotlin', 'swift', 'react native', 'crash', 'build', 'tablet app'],
      'Web': ['website', 'web', 'site', 'domain', 'dns', 'cloudflare', 'hosting', 'landing page', 'wordpress', 'html', 'css', 'frontend', 'backend', 'server', 'ssl', 'web app', 'online ordering'],
      'Design/UI-UX': ['design', 'ui', 'ux', 'ui ux', 'figma', 'mockup', 'wireframe', 'prototype', 'logo', 'banner', 'poster', 'flyer', 'screensaver', 'icon', 'layout', 'redesign', 'brand', 'branding', 'thumbnail'],
      'Marketing': ['marketing', 'ads', 'ad', 'google ads', 'facebook', 'instagram', 'tiktok', 'linkedin', 'social media', 'post', 'campaign', 'seo', 'content', 'blog', 'video', 'reel', 'newsletter', 'promotion', 'brochure', 'lead', 'leads', 'gbp', 'google business'],
      'Support': ['support', 'ticket', 'issue', 'bug', 'complaint', 'troubleshoot', 'not working', 'error', 'problem', 'refund', 'customer called', 'client called', 'fix', 'down', 'outage'],
      'Onboarding': ['onboard', 'onboarding', 'setup', 'set up', 'install', 'installation', 'training', 'train', 'demo', 'new client', 'new restaurant', 'go live', 'golive', 'menu import', 'import menu', 'configure', 'configuration', 'activation', 'activate'],
      'Business & Admin': ['invoice', 'payment', 'payroll', 'salary', 'contract', 'agreement', 'meeting', 'accounts', 'accounting', 'tax', 'vat', 'pan', 'budget', 'report', 'hr', 'hire', 'hiring', 'interview', 'leave', 'purchase', 'quotation', 'quote', 'proposal', 'pricing', 'legal', 'bank', 'expense', 'office'],
      'Misc': []
    }
  };

  // ---------- helpers ----------
  var WD = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
  var WD_SHORT = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 };
  var MONTHS = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };
  var MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  var NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, couple: 2, few: 3 };
  var NUM_RE = '(\\d+|a couple of|couple of|a few|few|forty five|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty)';
  var PART = { morning: 9, afternoon: 14, evening: 18, night: 20, tonight: 20 };

  function toNum(w) {
    w = String(w).trim();
    if (/^\d+$/.test(w)) return parseInt(w, 10);
    w = w.replace(/^a\s+/, '').replace(/\s+of$/, '');
    return NUM[w] || 1;
  }
  function startOfDay(d) { var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0); return x; }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function blank(n) { return new Array(n + 1).join(' '); }

  // ---------- date / time ----------
  function parseWhen(input, now, opts) {
    opts = opts || {};
    now = now || new Date();
    var defH = opts.defaultHour != null ? opts.defaultHour : 9;
    var defM = opts.defaultMinute || 0;
    var s = ' ' + String(input).toLowerCase() + ' ';
    var spans = [];
    var today = startOfDay(now);
    var day = null, exact = null, hour = null, minute = null, part = null;

    function take(re, fn) {
      var m = re.exec(s);
      if (!m) return false;
      if (fn(m) === false) return false;
      spans.push([m.index, m.index + m[0].length]);
      s = s.slice(0, m.index) + blank(m[0].length) + s.slice(m.index + m[0].length);
      return true;
    }
    function nextWeekday(target, prefix) {
      var diff = (target - now.getDay() + 7) % 7;
      if (diff === 0 && prefix !== 'this') diff = 7;
      return addDays(today, diff);
    }
    function resolveDate(d, mo, y) {
      if (d < 1 || d > 31 || mo < 0 || mo > 11) return null;
      var year = y ? (y < 100 ? 2000 + y : y) : now.getFullYear();
      var dt = new Date(year, mo, d);
      if (dt.getMonth() !== mo) return null;
      if (!y && dt < today) dt = new Date(year + 1, mo, d);
      return dt;
    }

    // relative: in half an hour / in 3 hours / in 2 days
    take(/\b(?:in|after|within)\s+half\s+an?\s+hour\b/, function () { exact = new Date(now.getTime() + 30 * 60000); });
    if (!exact) take(new RegExp('\\b(?:in|after|within)\\s+' + NUM_RE + '\\s*(minutes?|mins?|hours?|hrs?|days?|weeks?|months?)\\b(?:\\s+from\\s+now)?'), function (m) {
      var n = toNum(m[1]), u = m[2];
      if (/^m(in|inute)/.test(u)) exact = new Date(now.getTime() + n * 60000);
      else if (/^h/.test(u)) exact = new Date(now.getTime() + n * 3600000);
      else if (/^d/.test(u)) day = addDays(today, n);
      else if (/^w/.test(u)) day = addDays(today, 7 * n);
      else { var x = new Date(today); x.setMonth(x.getMonth() + n); day = x; }
    });

    if (!day && !exact) {
      take(/\b(?:by\s+|on\s+)?(?:the\s+)?day\s+after\s+(?:tomorrow|tomorow|tmrw)\b/, function () { day = addDays(today, 2); }) ||
      take(/\b(?:by\s+|on\s+|for\s+)?(?:tomorrow|tomorow|tommorow|tommorrow|tmrw|tmr)\b/, function () { day = addDays(today, 1); }) ||
      take(/\b(?:by\s+)?tonight\b/, function () { day = today; part = 'night'; }) ||
      take(/\b(?:by\s+|for\s+|later\s+)?today\b/, function () { day = today; }) ||
      take(/\b(?:by\s+|on\s+|before\s+)?(?:the\s+)?end\s+of\s+(?:the\s+|this\s+)?(week|month|day)\b/, function (m) {
        if (m[1] === 'week') { var diff = (5 - now.getDay() + 7) % 7; day = addDays(today, diff); }
        else if (m[1] === 'month') day = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        else { day = today; hour = 18; minute = 0; }
      }) ||
      take(/\b(?:by\s+|on\s+|over\s+)?(?:this\s+|the\s+)?weekend\b/, function () { day = addDays(today, (6 - now.getDay() + 7) % 7); }) ||
      take(/\b(?:by\s+|in\s+)?next\s+week\b/, function () { var diff = (1 - now.getDay() + 7) % 7 || 7; day = addDays(today, diff); }) ||
      take(/\b(?:by\s+|in\s+)?next\s+month\b/, function () { day = new Date(now.getFullYear(), now.getMonth() + 1, 1); }) ||
      take(new RegExp('\\b(?:on\\s+|by\\s+|before\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MONTH_RE + '\\b(?:,?\\s+(\\d{4}))?'), function (m) {
        var d = resolveDate(parseInt(m[1], 10), MONTHS[m[2]], m[3] ? parseInt(m[3], 10) : 0);
        if (!d) return false; day = d;
      }) ||
      take(new RegExp('\\b(?:on\\s+|by\\s+|before\\s+)?' + MONTH_RE + '\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?'), function (m) {
        var d = resolveDate(parseInt(m[2], 10), MONTHS[m[1]], m[3] ? parseInt(m[3], 10) : 0);
        if (!d) return false; day = d;
      }) ||
      take(/\b(?:on\s+|by\s+|before\s+)?(\d{1,2})[\/\-](\d{1,2})(?:[\/\-.](\d{2,4}))?\b/, function (m) {
        var d = resolveDate(parseInt(m[1], 10), parseInt(m[2], 10) - 1, m[3] ? parseInt(m[3], 10) : 0);
        if (!d) return false; day = d;
      }) ||
      take(/\b(?:on|by|before)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/, function (m) {
        var d = parseInt(m[1], 10); if (d < 1 || d > 31) return false;
        var dt = new Date(now.getFullYear(), now.getMonth(), d);
        if (dt < today) dt = new Date(now.getFullYear(), now.getMonth() + 1, d);
        day = dt;
      }) ||
      take(/\b(?:(next|this|coming|on|by|before|until)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?\b/, function (m) {
        day = nextWeekday(WD[m[2]], m[1]);
      }) ||
      take(/\b(next|this|coming|on|by)\s+(sun|mon|tues?|wed|thu|thurs?|fri|sat)\b/, function (m) {
        day = nextWeekday(WD_SHORT[m[2]], m[1]);
      });
    }

    // times
    if (!exact) {
      take(/(?:\b(?:at|by|around|before|@)\s*)?\b(\d{1,2})[:.](\d{2})\s*(a\.?\s?m\.?|p\.?\s?m\.?)?(?![\d\/])/, function (m) {
        var h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
        if (h > 23 || mi > 59) return false;
        var ap = m[3] ? m[3].replace(/[^ap]/g, '') : '';
        if (ap === 'p' && h < 12) h += 12;
        if (ap === 'a' && h === 12) h = 0;
        if (!ap && h >= 1 && h <= 7) h += 12;
        hour = h; minute = mi;
      }) ||
      take(/(?:\b(?:at|by|around|before|@)\s*)?\b(\d{1,2})\s*(a\.?\s?m\.?|p\.?\s?m\.?|o'?\s?clock)(?=\W|$)/, function (m) {
        var h = parseInt(m[1], 10);
        if (h > 23) return false;
        var ap = m[2].replace(/[^apo]/g, '');
        if (ap === 'p' && h < 12) h += 12;
        if (ap === 'a' && h === 12) h = 0;
        if (ap === 'o' && h >= 1 && h <= 7) h += 12;
        hour = h; minute = 0;
      }) ||
      take(/\b(?:at|by|around|before)\s+(\d{1,2})\b(?!\s*(?:minutes?|mins?|hours?|hrs?|days?|weeks?|months?|people|persons?|times|items|tasks|pieces|units|%|st|nd|rd|th|[\/\-]))/, function (m) {
        var h = parseInt(m[1], 10);
        if (h < 1 || h > 23) return false;
        if (h <= 7) h += 12;
        hour = h; minute = 0;
      }) ||
      take(/\b(?:at\s+|by\s+|around\s+)?(noon|midday|midnight)\b/, function (m) {
        if (m[1] === 'midnight') { hour = 23; minute = 59; } else { hour = 12; minute = 0; }
      });
      take(/\b(?:in\s+the\s+|this\s+|by\s+|at\s+)?(morning|afternoon|evening|night)\b/, function (m) {
        if (hour == null) part = m[1];
      });
    }

    var due = null, hasTime = false;
    if (exact) { due = exact; hasTime = true; }
    else if (day || hour != null || part) {
      var base = day || today, h, mi;
      if (hour != null) { h = hour; mi = minute || 0; hasTime = true; }
      else if (part) { h = PART[part]; mi = 0; hasTime = true; }
      else { h = defH; mi = defM; }
      due = new Date(base.getTime()); due.setHours(h, mi, 0, 0);
      if (!day && due <= now) due = addDays(due, 1);
      if (day && sameDay(day, now) && !hasTime && due <= now) {
        due = new Date(now.getTime()); due.setMinutes(0, 0, 0); due.setHours(due.getHours() + 1);
      }
    }
    return { due: due, hasTime: hasTime, spans: spans };
  }

  // ---------- title cleanup ----------
  var LEAD = /^(?:(?:and\s+also|also|and|then)[,\s]+)?(?:(?:ok(?:ay)?|hey|so|um+|uh+|hi|hello|dai|bro|sir|ji|namaste)[,!\s]+)?(?:please\s+|pls\s+|plz\s+|kindly\s+)?(?:(?:can|could|would|will)\s+you\s+(?:please\s+)?)?(?:remind\s+me\s+(?:to|about|that|of)?|set\s+(?:a\s+)?reminder\s+(?:to|for)?|reminder\s*(?:to|for)?:?|(?:i\s+)?(?:need|have|want|got)\s+to|i've\s+got\s+to|i\s+gotta|i\s+should|i\s+must|(?:please\s+)?don'?t\s+forget\s+to|do\s+not\s+forget\s+to|remember\s+to|make\s+sure\s+(?:to|that|you)?|add\s+(?:a\s+)?task\s*(?:to)?:?|new\s+task:?|task:?|todo:?|to\s+do:?)?\s*/i;

  function cleanTitle(text, spans) {
    var s = ' ' + String(text) + ' ';
    (spans || []).slice().sort(function (a, b) { return b[0] - a[0]; }).forEach(function (sp) {
      s = s.slice(0, sp[0]) + ' ' + s.slice(sp[1]);
    });
    s = s.replace(/@\S+/g, ' ').replace(/\s+/g, ' ').trim();
    for (var i = 0; i < 3; i++) { var t = s.replace(LEAD, ''); if (t === s) break; s = t; }
    s = s.replace(/^(?:please|pls|plz|kindly)\s+/i, '');
    s = s.replace(/[\s,]*(?:and\s+)?(?:please\s+)?(?:remind\s+me|set\s+(?:a\s+)?reminder|reminder)\s*$/i, '');
    for (var j = 0; j < 4; j++) {
      var u = s.replace(/[\s,]+(?:on|at|by|for|in|from|around|before|until|till|the|and|to|of|this|next|due|please)\s*$/i, '')
               .replace(/^(?:on|at|by|and|then|also|to|for)\s+/i, '');
      if (u === s) break; s = u;
    }
    s = s.replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.;:\-]+|[\s,;:\-]+$/g, '').replace(/\s{2,}/g, ' ');
    if (s) s = s.charAt(0).toUpperCase() + s.slice(1);
    return s;
  }

  // ---------- categories ----------
  function scoreMap(text, map) {
    var t = ' ' + String(text).toLowerCase() + ' ', out = {};
    Object.keys(map).forEach(function (k) {
      var score = 0;
      (map[k] || []).forEach(function (w) {
        w = String(w).trim().toLowerCase();
        if (!w) return;
        var re = new RegExp('(?:^|[^a-z0-9])' + esc(w) + '(?:s|es)?(?=$|[^a-z0-9])');
        if (re.test(t)) score += w.indexOf(' ') >= 0 ? 2 : 1;
      });
      out[k] = score;
    });
    return out;
  }
  function best(scores, order) {
    var bk = null, bv = 0;
    order.forEach(function (k) { if ((scores[k] || 0) > bv) { bv = scores[k]; bk = k; } });
    return bk;
  }
  function categorize(text, kw) {
    kw = kw || DEFAULT_KEYWORDS;
    var company = best(scoreMap(text, kw.companies || {}), COMPANIES);
    var dept = best(scoreMap(text, kw.departments || {}), DEPTS);
    if (company === 'Personal') dept = null;
    else if (company && !dept) dept = 'Misc';
    return { company: company, department: dept };
  }

  // ---------- splitting & parsing ----------
  function splitTasks(text) {
    return String(text)
      .split(/\s*(?:\r?\n+|;|,?\s*\b(?:and\s+also|next\s+task|another\s+task|new\s+task|second\s+task|third\s+task|fourth\s+task|last\s+task)\b[,:.]?)\s*/i)
      .map(function (x) { return x.replace(/^\s*(?:[-*••]|\d+[.)])\s*/, '').trim(); })
      .filter(function (x) { return x.replace(/[^a-z0-9ऀ-ॿ]/gi, '').length > 1; });
  }

  function timeOpts(settings) {
    var t = (settings && settings.defaultTime) || '09:00';
    var p = t.split(':');
    return { defaultHour: parseInt(p[0], 10) || 9, defaultMinute: parseInt(p[1], 10) || 0 };
  }

  function parseTask(text, now, settings) {
    settings = settings || {};
    var w = parseWhen(text, now, timeOpts(settings));
    var title = cleanTitle(text, w.spans) || String(text).trim();
    var cat = categorize(text, settings.keywords);
    // Work-looking task (a department matched) but no company named: use the default work company.
    if (!cat.company && cat.department && settings.defaultWorkCompany) cat.company = settings.defaultWorkCompany;
    return {
      title: title,
      due: w.due ? w.due.getTime() : null,
      hasTime: w.hasTime,
      company: cat.company,
      department: cat.department,
      notes: '',
      original: String(text).trim()
    };
  }

  // ---------- WhatsApp ----------
  var WA_LINE = /^\s*[‎‏]?(?:\[([^\]]{4,40})\]\s*|(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4},?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?\s?m\.?)?)\s+-\s+)([^:\n]{1,60}?):\s?(.*)$/i;
  var STRONG = /\b(please|pls|plz|kindly|can you|could you|would you|will you|need to|needs to|have to|has to|must|don'?t forget|do not forget|remind|todo|to do|make sure|follow up|follow-up|asap|urgent|deadline|by eod|eod)\b/i;
  var ACTION = /\b(send|share|call|update|fix|check|prepare|review|submit|complete|finish|schedule|arrange|book|pay|upload|design|create|setup|set up|install|deploy|reply|confirm|email|mail|meet|meeting|print|order|deliver|contact|visit|test|post|publish|add|remove|change)\b/i;
  var JUNK = /<media omitted>|this message was deleted|you deleted this message|missed (?:voice|video) call|^null$|messages and calls are end-to-end encrypted|joined using this group|\badded\b.*$|left$/i;

  function isChat(text) {
    var lines = String(text).split(/\r?\n/), hits = 0;
    for (var i = 0; i < lines.length && i < 60; i++) {
      var m = WA_LINE.exec(lines[i]);
      if (m && (m[2] || /\d{1,2}[:.]\d{2}/.test(m[1] || ''))) hits++;
    }
    return hits >= 1;
  }

  function chatMessages(text) {
    var out = [], lines = String(text).split(/\r?\n/);
    lines.forEach(function (line) {
      var m = WA_LINE.exec(line);
      if (m && (m[2] || /\d{1,2}[:.]\d{2}/.test(m[1] || ''))) out.push({ sender: m[3].trim(), text: m[4] || '' });
      else if (out.length && line.trim()) out[out.length - 1].text += ' ' + line.trim();
      else if (line.trim()) out.push({ sender: '', text: line.trim() });
    });
    return out;
  }

  function extractFromChat(text, now, settings) {
    var msgs = chatMessages(text), out = [];
    msgs.forEach(function (msg) {
      var t = msg.text.trim();
      if (!t || JUNK.test(t)) return;
      if (/^https?:\/\/\S+$/.test(t)) return;
      if (t.split(/\s+/).length < 3) return;
      var w = parseWhen(t, now, timeOpts(settings));
      var strong = STRONG.test(t), action = ACTION.test(t);
      if (!strong && !action && !w.due) return;
      var task = parseTask(t, now, settings);
      if (msg.sender) task.notes = 'From ' + msg.sender + ' (WhatsApp)';
      task.selected = strong || !!w.due;
      out.push(task);
    });
    return out.slice(-40);
  }

  function parseInput(text, now, settings) {
    now = now || new Date();
    if (isChat(text)) return { mode: 'chat', tasks: extractFromChat(text, now, settings) };
    return {
      mode: 'list', tasks: splitTasks(text).map(function (t) {
        var x = parseTask(t, now, settings); x.selected = true; return x;
      })
    };
  }

  // ---------- Gemini ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localIso(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function tzOffset(d) {
    var o = -d.getTimezoneOffset(), sign = o >= 0 ? '+' : '-'; o = Math.abs(o);
    return sign + pad(Math.floor(o / 60)) + ':' + pad(o % 60);
  }

  function geminiBody(text, mode, now, settings) {
    settings = settings || {};
    var kw = settings.keywords || DEFAULT_KEYWORDS;
    var hints = [];
    COMPANIES.forEach(function (c) { var l = (kw.companies[c] || []).slice(0, 25); if (l.length) hints.push(c + ': ' + l.join(', ')); });
    DEPTS.forEach(function (d) { var l = (kw.departments[d] || []).slice(0, 25); if (l.length) hints.push(d + ': ' + l.join(', ')); });
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var prompt = [
      'You turn a person\'s spoken notes or pasted chat messages into a clean to-do list.',
      'Current local date and time: ' + days[now.getDay()] + ' ' + localIso(now) + ' (UTC' + tzOffset(now) + ').',
      'Companies: OrderQ, ScreenQ, eSrijana (work) and Personal (private life).',
      'Departments, only for work companies: ' + DEPTS.join(', ') + '.',
      'Keyword hints (category: words):', hints.join('\n'),
      '',
      mode === 'chat'
        ? 'The input is a WhatsApp chat. Extract only real action items that someone asked for or committed to. Skip greetings, chit-chat, questions that are not requests and things already done. Put the sender name in notes like "From Ram (WhatsApp)".'
        : 'The input is dictated or typed notes. It may contain one or several tasks. Split separate tasks. Do not invent tasks.',
      'For each task return: title (short, imperative, no date/time words, keep names), company (one of the four, or null if truly unclear), department (one of the departments for work tasks, null for Personal), due (local "YYYY-MM-DDTHH:MM" or null if no date/time was mentioned), has_time (true if a time of day was given), notes (string, may be empty).',
      'If a date is given without a time, use ' + (settings.defaultTime || '09:00') + '. Interpret relative dates from the current date. Numeric dates are day/month.',
      'Respond with JSON only: {"tasks":[{"title":"","company":null,"department":null,"due":null,"has_time":false,"notes":""}]}',
      '',
      'INPUT:', String(text)
    ].join('\n');
    return {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
    };
  }

  function parseGemini(raw, now) {
    var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    var txt = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
      data.candidates[0].content.parts && data.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('');
    if (!txt) throw new Error('Empty AI response');
    txt = txt.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    var obj = JSON.parse(txt);
    var list = Array.isArray(obj) ? obj : (obj.tasks || []);
    return list.map(function (t) {
      var due = null;
      if (t.due) {
        var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(t.due));
        if (m) due = new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 9, m[5] ? +m[5] : 0).getTime();
      }
      var company = COMPANIES.indexOf(t.company) >= 0 ? t.company : null;
      var dept = DEPTS.indexOf(t.department) >= 0 ? t.department : null;
      if (company === 'Personal') dept = null;
      else if (company && !dept) dept = 'Misc';
      return { title: String(t.title || '').trim(), due: due, hasTime: !!t.has_time, company: company, department: dept, notes: String(t.notes || ''), selected: true };
    }).filter(function (t) { return t.title; });
  }

  function pickModel(raw) {
    var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    var models = (data.models || []).filter(function (m) {
      var n = m.name || '';
      return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0 &&
        /flash/.test(n) && !/image|tts|live|audio|embed|vision|thinking|exp|preview|lite/.test(n);
    }).map(function (m) { return m.name.replace(/^models\//, ''); });
    if (models.indexOf('gemini-flash-latest') >= 0) return 'gemini-flash-latest';
    function ver(n) { var m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? parseFloat(m[1]) : 0; }
    models.sort(function (a, b) { return ver(b) - ver(a) || a.length - b.length; });
    return models[0] || null;
  }

  var api = {
    COMPANIES: COMPANIES, WORK: WORK, DEPTS: DEPTS, DEFAULT_KEYWORDS: DEFAULT_KEYWORDS,
    parseWhen: parseWhen, cleanTitle: cleanTitle, categorize: categorize, splitTasks: splitTasks,
    parseTask: parseTask, parseInput: parseInput, isChat: isChat, extractFromChat: extractFromChat,
    geminiBody: geminiBody, parseGemini: parseGemini, pickModel: pickModel, localIso: localIso
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Parser = api;
})(this);
