/* Orbit — offline parsing: dates, categories, task splitting, WhatsApp extraction, Gemini helpers. */
(function (root) {
  'use strict';

  var WORK_SUBS = ['Mobile App', 'Web', 'Design/UI-UX', 'Marketing', 'Support', 'Onboarding', 'Business & Admin', 'Misc'];
  var PERSONAL_SUBS = ['Home', 'Family', 'Health', 'Errands', 'Finance'];
  var DEFAULT_AREAS = [
    { name: 'OrderQ', color: '#E07A2F', subs: WORK_SUBS.slice(), personal: false },
    { name: 'ScreenQ', color: '#1F8FA8', subs: WORK_SUBS.slice(), personal: false },
    { name: 'eSrijana', color: '#7C5CE0', subs: WORK_SUBS.slice(), personal: false },
    { name: 'Personal', color: '#2F9460', subs: PERSONAL_SUBS.slice(), personal: true }
  ];
  var AREAS, COMPANIES, WORK, DEPTS;
  // Areas (companies) and their subcategories are editable in Settings; everything below reads them from here.
  function setAreas(list) {
    var ok = Array.isArray(list) && list.filter(function (a) { return a && a.name; }).length ? list.filter(function (a) { return a && a.name; }) : DEFAULT_AREAS;
    AREAS = ok.map(function (a) { return { name: String(a.name), color: a.color || '#8A857B', subs: (a.subs || []).map(String).filter(Boolean), personal: !!a.personal }; });
    COMPANIES = AREAS.map(function (a) { return a.name; });
    WORK = AREAS.filter(function (a) { return !a.personal; }).map(function (a) { return a.name; });
    DEPTS = [];
    AREAS.forEach(function (a) { a.subs.forEach(function (x) { if (DEPTS.indexOf(x) < 0) DEPTS.push(x); }); });
    if (api) { api.COMPANIES = COMPANIES; api.WORK = WORK; api.DEPTS = DEPTS; api.AREAS = AREAS; }
  }
  function areaOf(name) { for (var i = 0; i < AREAS.length; i++) if (AREAS[i].name === name) return AREAS[i]; return null; }
  function subsOf(company) { var a = areaOf(company); return a ? a.subs : DEPTS; }
  function isPersonal(company) { var a = areaOf(company); return !!(a && a.personal); }
  // Keeps a subcategory only if it belongs to the chosen area.
  function fitSub(company, dept) {
    if (!company) return dept && DEPTS.indexOf(dept) >= 0 ? dept : null;
    var subs = subsOf(company);
    if (dept && subs.indexOf(dept) >= 0) return dept;
    return subs.indexOf('Misc') >= 0 ? 'Misc' : null;
  }
  var api = null;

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
      'Misc': [],
      'Home': ['home', 'house', 'flat', 'apartment', 'repair', 'plumber', 'electrician', 'cleaning', 'laundry', 'kitchen', 'furniture', 'garden'],
      'Family': ['mom', 'mum', 'mother', 'dad', 'father', 'family', 'wife', 'husband', 'son', 'daughter', 'brother', 'sister', 'uncle', 'aunt', 'birthday', 'anniversary', 'call home'],
      'Health': ['gym', 'doctor', 'dentist', 'medicine', 'hospital', 'checkup', 'workout', 'exercise', 'yoga', 'pharmacy', 'clinic'],
      'Errands': ['grocery', 'groceries', 'shopping', 'buy', 'pick up', 'pickup', 'drop off', 'post office', 'courier', 'haircut', 'market'],
      'Finance': ['bill', 'internet bill', 'electricity bill', 'water bill', 'rent', 'bank', 'insurance', 'tax', 'loan', 'emi', 'pay', 'payment', 'credit card']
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
    var lastHit = '', dayText = '', clock = '', range = false;   // what was matched, so settleDates knows how sure we are

    function take(re, fn) {
      var m = re.exec(s);
      if (!m) return false;
      if (fn(m) === false) return false;
      lastHit = m[0].trim();
      spans.push([m.index, m.index + m[0].length]);
      s = s.slice(0, m.index) + blank(m[0].length) + s.slice(m.index + m[0].length);
      return true;
    }
    function nextWeekday(target, prefix) {
      var diff = (target - now.getDay() + 7) % 7;
      if (diff === 0 && prefix !== 'this') diff = 7;
      if (diff === 1 && prefix === 'next') diff = 8;   // on a Tuesday, "next Wednesday" isn't tomorrow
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

    // ranges: "3-4pm", "from 11 to 1pm", "2:00-3:30" start at the first time (before dates, so "3-4 pm" isn't 3 April)
    if (!/^\s*(?:please\s+)?(?:move|change|reschedule|shift|push|postpone)\b/.test(s)) {
      take(/(?:\b(?:from|at|by|around|between)\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:-|–|—|\bto\b|\btill\b|\buntil\b|\band\b)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\b\.?|p\.?m\b\.?)?(?![\d\/:-])/, function (m) {
        var h = +m[1], mi = +(m[2] || 0), h2 = +m[4], mi2 = +(m[5] || 0), a1 = (m[3] || '').charAt(0), a2 = (m[6] || '').charAt(0);
        if (!a2 && !(m[2] && m[5])) return false;   // "2-3 people", "1-2"
        if (/\band\b/.test(m[0]) && !/^\s*between/.test(m[0])) return false;
        if (h > 23 || mi > 59 || h2 > 23 || mi2 > 59 || (a2 && (!h || h > 12 || !h2 || h2 > 12))) return false;
        if (a2) {
          if (!a1) a1 = (h % 12) * 60 + mi < (h2 % 12) * 60 + mi2 ? a2 : (a2 === 'p' ? 'a' : 'p');   // 11-1pm starts in the morning
          h = h % 12 + (a1 === 'p' ? 12 : 0);
        } else if (h >= 1 && h <= 7) h += 12;
        hour = h; minute = mi; clock = 'strong'; range = true;
      });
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
      take(/\b(?:on\s+|by\s+)?(?:next\s+week\s+(?:on\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)|(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+(?:of\s+)?next\s+week)\b/, function (m) {
        day = addDays(today, ((1 - now.getDay() + 7) % 7 || 7) + (WD[m[1] || m[2]] + 6) % 7);
      }) ||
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
      }) ||
      take(/\b()(sun|mon|tues?|wed|thu|thurs?|fri|sat)\b(?=\s+(?:at\s+|by\s+)?\d|\s*[!.]*\s*$)/, function (m) {
        day = nextWeekday(WD_SHORT[m[2]], '');
      });
    }

    if (day) dayText = lastHit;

    // times
    if (!exact && !range) {
      take(/(?:\b(?:at|by|around|before|@)\s*)?\b(\d{1,2})[:.](\d{2})\s*(a\.?\s?m\.?|p\.?\s?m\.?)?(?![\d\/])/, function (m) {
        var h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
        if (h > 23 || mi > 59) return false;
        var ap = m[3] ? m[3].replace(/[^ap]/g, '') : '';
        if (ap === 'p' && h < 12) h += 12;
        if (ap === 'a' && h === 12) h = 0;
        if (!ap && h >= 1 && h <= 7) h += 12;
        hour = h; minute = mi; clock = ap || m[0].indexOf(':') >= 0 ? 'strong' : 'weak';
      }) ||
      take(/(?:\b(?:at|by|around|before|@)\s*)?\b(\d{1,2})\s*(a\.?\s?m\.?|p\.?\s?m\.?|o'?\s?clock)(?=\W|$)/, function (m) {
        var h = parseInt(m[1], 10);
        if (h > 23) return false;
        var ap = m[2].replace(/[^apo]/g, '');
        if (ap === 'p' && h < 12) h += 12;
        if (ap === 'a' && h === 12) h = 0;
        if (ap === 'o' && h >= 1 && h <= 7) h += 12;
        hour = h; minute = 0; clock = 'strong';
      }) ||
      take(/\b(?:at|by|around|before)\s+(\d{1,2})\b(?!\s*(?:minutes?|mins?|hours?|hrs?|days?|weeks?|months?|people|persons?|times|items|tasks|pieces|units|%|st|nd|rd|th|[\/\-]))/, function (m) {
        var h = parseInt(m[1], 10);
        if (h < 1 || h > 23) return false;
        if (h <= 7) h += 12;
        hour = h; minute = 0; clock = 'weak';
      }) ||
      take(/\b(?:at\s+|by\s+|around\s+)?(noon|midday|midnight)\b/, function (m) {
        if (m[1] === 'midnight') { hour = 23; minute = 59; } else { hour = 12; minute = 0; }
        clock = 'strong';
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
    return { due: due, hasTime: hasTime, spans: spans, day: day, dayText: dayText, exact: !!exact, clock: clock, part: part, range: range };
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
  var STRONG_PERSONAL = ['gym', 'doctor', 'dentist', 'medicine', 'hospital', 'pharmacy', 'clinic', 'yoga', 'workout', 'mom', 'mum', 'mother', 'dad', 'father', 'wife', 'husband', 'son', 'daughter', 'brother', 'sister', 'uncle', 'aunt', 'family', 'birthday', 'anniversary', 'grocery', 'groceries', 'haircut', 'laundry', 'plumber', 'electrician', 'rent', 'internet bill', 'electricity bill', 'water bill', 'insurance', 'emi', 'credit card', 'house', 'flat', 'apartment'];
  function mergedKw(kw) {
    kw = kw || {};
    var out = { companies: {}, departments: {} };
    ['companies', 'departments'].forEach(function (g) {
      var src = kw[g] || {}, def = DEFAULT_KEYWORDS[g];
      Object.keys(def).forEach(function (k) { out[g][k] = src[k] || def[k]; });
      Object.keys(src).forEach(function (k) { out[g][k] = src[k]; });
    });
    return out;
  }
  function categorize(text, kw) {
    kw = mergedKw(kw);
    var company = best(scoreMap(text, kw.companies), COMPANIES);
    var subs = company ? subsOf(company) : DEPTS.filter(function (d) { return PERSONAL_SUBS.indexOf(d) < 0; });
    var dept = best(scoreMap(text, kw.departments), subs);
    // A clearly personal word (gym, mom, internet bill…) with no work signal means Personal.
    if (!company && !dept) {
      var ps = scoreMap(text, kw.departments), pd = best(ps, PERSONAL_SUBS);
      var strong = scoreMap(text, { s: STRONG_PERSONAL }).s > 0;
      var pa = AREAS.filter(function (a) { return a.personal; })[0];
      if (pd && pa && pa.subs.indexOf(pd) >= 0 && (strong || ps[pd] >= 2)) { company = pa.name; dept = pd; }
    }
    if (company) dept = isPersonal(company) && !dept ? null : fitSub(company, dept);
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

  // ---------- word fixes (speech mistakes) ----------
  var DEFAULT_FIXES = [
    { to: 'ScreenQ', from: ['screen cube', 'screen queue', 'screen cue', 'screen q', 'screen queues', 'screen kyu', 'screen queue tv', 'screenq'] },
    { to: 'OrderQ', from: ['order cube', 'order queue', 'order cue', 'order q', 'other queue', 'order kyu', 'orderq', 'order queues'] },
    { to: 'eSrijana', from: ['e srijana', 'e-srijana', 'esrijana', 'e sirjana', 'e shrijana', 'ishrijana', 'e srijna', 'esirjana', 'e sarjana'] }
  ];
  function applyFixes(text, fixes) {
    var out = String(text);
    (fixes || DEFAULT_FIXES).forEach(function (f) {
      var list = (Array.isArray(f.from) ? f.from : String(f.from || '').split(',')).map(function (x) { return String(x).trim(); }).filter(Boolean);
      list.sort(function (a, b) { return b.length - a.length; });
      list.forEach(function (w) {
        out = out.replace(new RegExp('(^|[^A-Za-z0-9])' + esc(w) + '(?=$|[^A-Za-z0-9])', 'gi'), function (m, pre) { return pre + f.to; });
      });
    });
    return out;
  }

  function blankSpans(text, spans) {
    var s = String(text);
    spans.forEach(function (sp) { s = s.slice(0, sp[0]) + blank(sp[1] - sp[0]) + s.slice(sp[1]); });
    return s;
  }
  function findAll(text, re) {
    var spans = [], m, r = new RegExp(re.source, re.flags.indexOf('g') >= 0 ? re.flags : re.flags + 'g');
    while ((m = r.exec(text))) { spans.push([m.index, m.index + m[0].length, m]); if (!m[0].length) r.lastIndex++; }
    return spans;
  }

  // ---------- priority ----------
  var PRIORITY_RE = /\b(?:(?:this\s+is\s+|it'?s\s+|very\s+)?(?:urgent(?:ly)?|asap|high[\s-]priority|top[\s-]priority|critical|important|priority)|as\s+soon\s+as\s+possible)\b[!:,]?/i;
  function parsePriority(text) {
    var spans = findAll(text, PRIORITY_RE);
    return { priority: spans.length ? 1 : 0, spans: spans.map(function (x) { return [x[0], x[1]]; }) };
  }

  // ---------- repeat ----------
  var DAY_NAMES = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?';
  function parseRepeat(text) {
    var t = String(text).toLowerCase(), m, rep = null, span = null;
    var tests = [
      [/\bevery\s+(?:week\s*day|weekday|work\s*day|workday|working\s+day|business\s+day)s?\b/, function () { return { freq: 'workdays', interval: 1, days: [] }; }],
      [/\b(?:every\s*day|everyday|daily|each\s+day)\b/, function () { return { freq: 'daily', interval: 1, days: [] }; }],
      [new RegExp('\\b(?:every|each|on)\\s+' + DAY_NAMES + '(?:\\s*(?:,|and|&)\\s*' + DAY_NAMES + ')?(?:\\s*(?:,|and|&)\\s*' + DAY_NAMES + ')?\\b'), function (m) {
        if (/^on\s/.test(m[0]) && !/s\b/.test(m[0].replace(/^on\s+/, '').split(/\s/)[0])) return null; // "on monday" is a date, "on mondays" repeats
        var days = [m[1], m[2], m[3]].filter(Boolean).map(function (d) { return WD[d]; });
        return { freq: 'weekly', interval: 1, days: days };
      }],
      [/\bevery\s+(other|second|2|two|3|three)?\s*weeks?\b|\b(?:weekly|each\s+week)\b|\bevery\s+fortnight\b/, function (m) {
        var n = m[1] ? ({ other: 2, second: 2, '2': 2, two: 2, '3': 3, three: 3 })[m[1]] : (/fortnight/.test(m[0]) ? 2 : 1);
        return { freq: 'weekly', interval: n, days: [] };
      }],
      [/\bevery\s+(other|2|two|3|three)?\s*months?\b|\b(?:monthly|each\s+month)\b/, function (m) {
        var n = m[1] ? ({ other: 2, '2': 2, two: 2, '3': 3, three: 3 })[m[1]] : 1;
        return { freq: 'monthly', interval: n, days: [] };
      }],
      [/\b(?:every\s+year|yearly|annually|each\s+year)\b/, function () { return { freq: 'yearly', interval: 1, days: [] }; }]
    ];
    for (var i = 0; i < tests.length && !rep; i++) {
      m = tests[i][0].exec(t);
      if (m && /^(daily|weekly|monthly|yearly|annually)$/.test(m[0])) {
        // "monthly report", "weekly meeting": the word describes the task, it isn't a repeat.
        var nx = /^\s+([a-z]+)/.exec(t.slice(m.index + m[0].length));
        if (nx && !/^(at|on|from|starting|start|until|till|by|in|before|after|every|and|basis|please|pls|reminder|remind|then|also|morning|evening|night|afternoon)$/.test(nx[1])) m = null;
      }
      if (m) { var r = tests[i][1](m); if (r) { rep = r; span = [m.index, m.index + m[0].length]; } }
    }
    return { repeat: rep, spans: span ? [span] : [] };
  }

  function nextDue(due, rep, now, weekend) {
    if (!rep) return null;
    weekend = weekend || [6];
    var d = new Date(due || now.getTime()), guard = 0;
    function step() {
      if (rep.freq === 'daily') d.setDate(d.getDate() + (rep.interval || 1));
      else if (rep.freq === 'workdays') { do { d.setDate(d.getDate() + 1); } while (weekend.indexOf(d.getDay()) >= 0); }
      else if (rep.freq === 'weekly') {
        if (rep.days && rep.days.length) { do { d.setDate(d.getDate() + 1); } while (rep.days.indexOf(d.getDay()) < 0); }
        else d.setDate(d.getDate() + 7 * (rep.interval || 1));
      } else if (rep.freq === 'monthly') {
        var day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + (rep.interval || 1));
        d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
      } else if (rep.freq === 'yearly') d.setFullYear(d.getFullYear() + 1);
      else d.setDate(d.getDate() + 1);
    }
    step();
    while (d.getTime() <= now.getTime() && guard++ < 1000) step();
    return d.getTime();
  }

  function firstDue(rep, now, opts) {
    var d = new Date(now.getTime());
    d.setHours(opts.defaultHour, opts.defaultMinute, 0, 0);
    if (rep.freq === 'weekly' && rep.days && rep.days.length) {
      for (var i = 0; i < 8; i++) {
        if (rep.days.indexOf(d.getDay()) >= 0 && d > now) return d.getTime();
        d.setDate(d.getDate() + 1);
      }
    }
    if (d <= now) d.setDate(d.getDate() + 1);
    return d.getTime();
  }

  function repeatLabel(rep) {
    if (!rep) return '';
    var names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    if (rep.freq === 'daily') return rep.interval > 1 ? 'Every ' + rep.interval + ' days' : 'Daily';
    if (rep.freq === 'workdays') return 'Workdays';
    if (rep.freq === 'weekly') {
      if (rep.days && rep.days.length) return 'Every ' + rep.days.map(function (x) { return names[x]; }).join(', ');
      return rep.interval === 2 ? 'Every 2 weeks' : (rep.interval > 2 ? 'Every ' + rep.interval + ' weeks' : 'Weekly');
    }
    if (rep.freq === 'monthly') return rep.interval > 1 ? 'Every ' + rep.interval + ' months' : 'Monthly';
    if (rep.freq === 'yearly') return 'Yearly';
    return '';
  }

  // ---------- people ----------
  var NOT_NAMES = /^(me|us|him|her|them|everyone|team|someone|my|the|a|an|it|this|that)$/i;
  function parsePerson(text, people) {
    var names = (people || []).map(function (p) { return p.name; }).filter(Boolean);
    var verbs = '(?:ask|tell|remind|get|have|assign|delegate|message|ping|follow\\s+up\\s+with)';
    var re = new RegExp('^\\s*(?:please\\s+)?' + verbs + '\\s+(?:to\\s+)?([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z]+)?)\\s+(?:to\\s+|about\\s+)?');
    var m = re.exec(text);
    if (m && !NOT_NAMES.test(m[1].split(' ')[0])) return { person: m[1], spans: [[m.index, m.index + m[0].length]], keepTitle: /follow|message|ping/i.test(m[0]) };
    // known people, any case
    for (var i = 0; i < names.length; i++) {
      var r2 = new RegExp('^\\s*(?:please\\s+)?' + verbs + '\\s+(' + esc(names[i]) + ')\\b\\s*(?:to\\s+|about\\s+)?', 'i');
      var m2 = r2.exec(text);
      if (m2) return { person: names[i], spans: [[m2.index, m2.index + m2[0].length]], keepTitle: false };
    }
    var r3 = /\b(?:assign(?:ed)?|delegate(?:d)?|give)\s+(?:it\s+|this\s+)?to\s+([A-Z][a-zA-Z]+)\b/;
    var m3 = r3.exec(text);
    if (m3 && !NOT_NAMES.test(m3[1])) return { person: m3[1], spans: [[m3.index, m3.index + m3[0].length]], keepTitle: false };
    for (var j = 0; j < names.length; j++) {
      var r4 = new RegExp('\\b(?:assign(?:ed)?|delegate(?:d)?|give)\\s+(?:it\\s+|this\\s+)?to\\s+(' + esc(names[j]) + ')\\b', 'i');
      var m4 = r4.exec(text);
      if (m4) return { person: names[j], spans: [[m4.index, m4.index + m4[0].length]], keepTitle: false };
    }
    return { person: null, spans: [] };
  }

  // ---------- typing shortcuts: #company #department @person ! ----------
  var CO_ALIAS = { orderq: 'OrderQ', oq: 'OrderQ', order: 'OrderQ', screenq: 'ScreenQ', sq: 'ScreenQ', screen: 'ScreenQ', esrijana: 'eSrijana', srijana: 'eSrijana', es: 'eSrijana', personal: 'Personal', home: 'Personal', me: 'Personal' };
  var DEPT_ALIAS = { app: 'Mobile App', mobile: 'Mobile App', mobileapp: 'Mobile App', android: 'Mobile App', ios: 'Mobile App', web: 'Web', website: 'Web', design: 'Design/UI-UX', ui: 'Design/UI-UX', ux: 'Design/UI-UX', uiux: 'Design/UI-UX', marketing: 'Marketing', mkt: 'Marketing', ads: 'Marketing', support: 'Support', bug: 'Support', onboarding: 'Onboarding', onboard: 'Onboarding', setup: 'Onboarding', admin: 'Business & Admin', biz: 'Business & Admin', business: 'Business & Admin', finance: 'Business & Admin', misc: 'Misc', other: 'Misc' };
  // Client tags: #taaza → the client "Taaza Bistro" if it's known, else the word itself.
  var CLIENTS = [];
  function setClients(list) { CLIENTS = (list || []).map(function (c) { return typeof c === 'string' ? { name: c } : c; }).filter(function (c) { return c && c.name; }); }
  function clientName(raw) {
    var k = String(raw).toLowerCase().replace(/[^a-z0-9]/g, '');
    for (var i = 0; i < CLIENTS.length; i++) {
      var n = CLIENTS[i].name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (n === k || n.indexOf(k) === 0 && k.length >= 3) return CLIENTS[i].name;
      if ((CLIENTS[i].aliases || []).some(function (a) { return a.toLowerCase().replace(/[^a-z0-9]/g, '') === k; })) return CLIENTS[i].name;
    }
    var w = String(raw).replace(/[-_]/g, ' ');
    return w.charAt(0).toUpperCase() + w.slice(1);
  }
  function parseShortcuts(text, people) {
    var out = { company: null, department: null, person: null, priority: 0, spans: [], tokens: [], tags: [] };
    var names = (people || []).map(function (p) { return p.name; }).filter(Boolean);
    var re = /(^|\s)(#[\w&\/\-]+|@[\w.\-]+|!{1,3}(?:urgent)?)(?=\s|$|[,.;])/gi, m;
    while ((m = re.exec(text))) {
      var tok = m[2], start = m.index + m[1].length, end = start + tok.length, kind = null;
      if (tok.charAt(0) === '#') {
        var k = tok.slice(1).toLowerCase().replace(/[^a-z0-9]/g, '');
        var hit = null;
        for (var i = 0; i < COMPANIES.length; i++) if (COMPANIES[i].toLowerCase().replace(/[^a-z0-9]/g, '') === k) hit = COMPANIES[i];
        if (hit) { out.company = hit; kind = 'co'; }
        else if (CO_ALIAS[k] && COMPANIES.indexOf(CO_ALIAS[k]) >= 0) { out.company = CO_ALIAS[k]; kind = 'co'; }
        else {
          var dhit = null;
          for (var j = 0; j < DEPTS.length; j++) if (DEPTS[j].toLowerCase().replace(/[^a-z0-9]/g, '') === k) dhit = DEPTS[j];
          if (!dhit && DEPT_ALIAS[k] && DEPTS.indexOf(DEPT_ALIAS[k]) >= 0) dhit = DEPT_ALIAS[k];
          if (dhit) { out.department = dhit; kind = 'dept'; }
          else { out.tags.push(clientName(tok.slice(1))); kind = 'tag'; }
        }
      } else if (tok.charAt(0) === '@') {
        var n = tok.slice(1), known = names.filter(function (x) { return x.toLowerCase() === n.toLowerCase(); })[0];
        out.person = known || (n.charAt(0).toUpperCase() + n.slice(1));
        kind = 'person';
      } else { out.priority = 1; kind = 'urgent'; }
      if (kind) { out.spans.push([start, end]); out.tokens.push({ start: start, end: end, kind: kind }); }
    }
    if (out.company && out.department && subsOf(out.company).indexOf(out.department) < 0) out.department = null;
    return out;
  }
  var COMMAND_RE = /\b(move|moved|change|reschedule|postpone|push|shift|mark|marked|delete|remove|cancel|rename|done with|finished|completed?|what|which|how many|show me|list|anything|do i have|is there|when is|due for)\b/i;
  function looksLikeCommand(text) { return COMMAND_RE.test(String(text)); }

  function parseTask(text, now, settings) {
    settings = settings || {};
    now = now || new Date();
    var opts = timeOpts(settings);
    var original = String(text).trim();
    var fixedRaw = applyFixes(original, settings.fixes);
    var sc = parseShortcuts(fixedRaw, settings.people);
    var fixed = blankSpans(fixedRaw, sc.spans).replace(/\s+/g, ' ').trim();
    var rep = parseRepeat(fixed);
    var t1 = blankSpans(fixed, rep.spans);
    var pri = parsePriority(t1);
    var t2 = blankSpans(t1, pri.spans);
    var per = parsePerson(t2.replace(/^\s+/, function (m) { return m; }), settings.people);
    var t3 = per.keepTitle ? t2 : blankSpans(t2, per.spans);
    var w = parseWhen(t3, now, opts);
    var title = cleanTitle(t3, w.spans) || fixed;
    var cat = categorize(fixed, settings.keywords);
    if (sc.company) { cat.company = sc.company; cat.department = isPersonal(sc.company) && !sc.department ? (cat.department && subsOf(sc.company).indexOf(cat.department) >= 0 ? cat.department : null) : fitSub(sc.company, sc.department || cat.department); }
    else if (sc.department) {
      cat.department = sc.department;
      if (!cat.company || subsOf(cat.company).indexOf(sc.department) < 0) {
        var owner = AREAS.filter(function (a) { return a.subs.indexOf(sc.department) >= 0; })[0];
        cat.company = settings.defaultWorkCompany && subsOf(settings.defaultWorkCompany).indexOf(sc.department) >= 0 ? settings.defaultWorkCompany : (owner ? owner.name : cat.company);
      }
    }
    if (!cat.company && cat.department && settings.defaultWorkCompany) cat.company = settings.defaultWorkCompany;
    var due = w.due ? w.due.getTime() : null;
    if (rep.repeat && !due) due = firstDue(rep.repeat, now, opts);
    else if (rep.repeat && due && rep.repeat.freq === 'weekly' && rep.repeat.days.length) {
      var dd = new Date(due), g = 0;
      while (rep.repeat.days.indexOf(dd.getDay()) < 0 && g++ < 7) dd.setDate(dd.getDate() + 1);
      due = dd.getTime();
    }
    return {
      title: title, due: due, hasTime: w.hasTime, company: cat.company, department: cat.department,
      notes: '', original: original, priority: sc.priority || pri.priority, repeat: rep.repeat, person: sc.person || per.person, subtasks: [], tags: sc.tags || []
    };
  }

  // ---------- money ----------
  var METHODS = { fonepay: 'Fonepay', bank: 'Bank', 'bank transfer': 'Bank', wire: 'Bank', ach: 'Bank', cash: 'Cash', card: 'Card', 'credit card': 'Card', stripe: 'Stripe', paypal: 'PayPal', wise: 'Wise', zelle: 'Zelle', check: 'Check', cheque: 'Check', esewa: 'eSewa', khalti: 'Khalti' };
  function parseMoney(input, now, settings) {
    settings = settings || {};
    now = now || new Date();
    var text = applyFixes(String(input).trim(), settings.fixes);
    var work = ' ' + text + ' ', lower = work.toLowerCase();
    var out = { type: 'in', amount: null, party: '', company: null, date: startOfDay(now).getTime(), method: '', note: '', tags: [], invoiceNo: '', status: 'unpaid', original: String(input).trim() };
    function cut(re) { var m = re.exec(work); if (m) { work = work.slice(0, m.index) + ' ' + work.slice(m.index + m[0].length); lower = work.toLowerCase(); } return m; }

    // invoice number
    var inv = cut(/\b(?:invoice|inv)\s*(?:number|no\.?|#)\s*([A-Za-z]*-?\d[\w\-]*)/i) || cut(/#\s*([A-Za-z]{0,4}-?\d{2,}[\w\-]*)/);
    if (inv) out.invoiceNo = inv[1].toUpperCase();
    if (inv) work = work + ' invoice ';
    // #tags (company tags set the company; others become tags)
    var tagRe = /(^|\s)#([\w&\-\/]+)/g, tm, tags = [];
    while ((tm = tagRe.exec(work))) tags.push(tm[2]);
    tags.forEach(function (t) {
      var k = t.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (CO_ALIAS[k]) out.company = CO_ALIAS[k]; else out.tags.push(t.toLowerCase());
    });
    work = work.replace(/(^|\s)#[\w&\-\/]+/g, ' '); lower = work.toLowerCase();


    // amount
    var am = cut(/(?:\$|usd\s*)\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\b/i) ||
      cut(/\b(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\s*(?:usd|dollars?|bucks|\$)/i) ||
      cut(/\b(\d[\d,]*(?:\.\d{1,2})?)\s*(k)\b/i) ||
      cut(/\b(\d[\d,]{1,}(?:\.\d{1,2})?)\b/);
    if (am) {
      var v = parseFloat(am[1].replace(/,/g, ''));
      if (am[2]) v *= 1000;
      out.amount = Math.round(v * 100);
    }

    // type
    if (/\b(invoiced|invoice[ds]?|billed|bill(?:ed)? to|sent (?:an |the )?invoice|raise[ds]? (?:an )?invoice)\b/.test(lower)) out.type = 'invoice';
    else if (/\b(received|receive|got|collected|came in|deposit(?:ed)?|payment from|paid us|paid me|credited)\b/.test(lower)) out.type = 'in';
    else if (/\b(paid|pay|spent|spend|bought|purchased|sent (?:money|payment)|expense|debited|transferred to)\b/.test(lower)) out.type = 'out';
    else if (/\bto\s+[a-z]/.test(lower) && !/\bfrom\b/.test(lower)) out.type = 'out';
    if (out.type === 'invoice' && /\b(paid|received)\b/.test(lower) && /\bpaid\b/.test(lower)) out.status = 'paid';

    // method
    var mm = cut(/\b(?:via|by|through|thru|using|on|with)\s+(fonepay|bank transfer|bank|wire|ach|cash|credit card|card|stripe|paypal|wise|zelle|cheque|check|esewa|khalti)\b/i) ||
      cut(/\b(fonepay|stripe|paypal|zelle|esewa|khalti|cash)\b/i);
    if (mm) out.method = METHODS[mm[1].toLowerCase()] || '';

    // date (money dates are in the past)
    var dm = cut(/\b(?:on\s+)?yesterday\b/i);
    if (dm) { var y = startOfDay(now); y.setDate(y.getDate() - 1); out.date = y.getTime(); }
    else {
      var lm = cut(/\b(?:on\s+)?last\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
      if (lm) { var d0 = startOfDay(now), diff = (d0.getDay() - WD[lm[1].toLowerCase()] + 7) % 7 || 7; d0.setDate(d0.getDate() - diff); out.date = d0.getTime(); }
      else {
        var w = parseWhen(work, now, { defaultHour: 0 });
        if (w.due) {
          var dd = startOfDay(w.due);
          var eod = startOfDay(now); eod.setDate(eod.getDate() + 1);
          if (dd >= eod) { if ((dd - now) / 86400000 < 8) dd.setDate(dd.getDate() - 7); else dd.setFullYear(dd.getFullYear() - 1); }
          out.date = dd.getTime();
          work = blankSpans(work, w.spans.map(function (sp) { return [sp[0] - 1 < 0 ? 0 : sp[0] - 1, sp[1] - 1]; }));
        }
      }
    }
    lower = work.toLowerCase();

    // party
    var stop = '(?=\\s+(?:for|via|by|through|on|in|as|towards|regarding|re|against|with|today|yesterday)\\b|[,.;]|\\s*$)';
    var pm = new RegExp('\\b(?:from|to|invoiced|billed|bill|invoice(?:\\s+to)?|paid by)\\s+([A-Za-z0-9&\'.\\- ]{2,40}?)' + stop, 'i').exec(work) ||
      new RegExp('^\\s*([A-Z][\\w&\'.\\-]*(?:\\s+[A-Z&][\\w&\'.\\-]*){0,3})\\s+(?:paid|sent|transferred)\\b').exec(work);
    if (pm) {
      out.party = pm[1].replace(/\b(us|me|the|an?|amount|payment|money)\b/gi, ' ').replace(/\s+/g, ' ').trim();
      work = work.replace(pm[0], ' ');
    }
    // note: "for ..." or what's left
    var nm = /\bfor\s+(.+?)\s*$/i.exec(work);
    var note = nm ? nm[1].replace(/\s+invoice\s*$/i, '') : work.replace(/\b(received|receive|got|collected|paid|pay|spent|invoiced|invoice|billed|sent|from|to|via|by|us|me|payment|amount|dollars?|usd|of|a|an|the|on|today)\b/gi, ' ');
    out.note = note.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
    if (out.note) out.note = out.note.charAt(0).toUpperCase() + out.note.slice(1);
    if (!out.company) {
      var cat = categorize(text, settings.keywords);
      out.company = cat.company && cat.company !== 'Personal' ? cat.company : null;
    }
    return out;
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

  function vocabulary(settings) {
    var kw = mergedKw(settings.keywords), vocab = [];
    function add(w) { w = String(w || '').trim(); if (w && vocab.indexOf(w) < 0) vocab.push(w); }
    COMPANIES.forEach(add);
    (settings.fixes || DEFAULT_FIXES).forEach(function (f) { add(f.to); });
    (settings.people || []).forEach(function (p) { add(p.name); });
    (settings.contextTerms || []).forEach(add);
    Object.keys(kw.companies).forEach(function (c) { (kw.companies[c] || []).forEach(function (w) { if (/[A-Z]/.test(w)) add(w); }); });
    return vocab;
  }
  // Short hint for speech-to-text (Whisper accepts ~200 words): names that are easy to mishear.
  function speechHint(settings) {
    var out = '', words = vocabulary(settings || {});
    for (var i = 0; i < words.length && out.length + words[i].length < 380; i++) out += (out ? ', ' : '') + words[i];
    return out;
  }

  // Builds the instruction text. mode: 'voice' (audio attached), 'text', 'dump' (long free talk), 'share' (a shared message), 'chat'.
  function geminiPrompt(input, mode, now, settings, openTasks) {
    settings = settings || {};
    var kw = mergedKw(settings.keywords);
    var hints = [];
    COMPANIES.forEach(function (c) { var l = (kw.companies[c] || []).slice(0, 25); if (l.length) hints.push(c + ': ' + l.join(', ')); });
    DEPTS.forEach(function (d) { var l = (kw.departments[d] || []).slice(0, 20); if (l.length) hints.push(d + ': ' + l.join(', ')); });
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var tasksCtx = (openTasks || []).slice(0, 150).map(function (t) {
      var o = { id: t.id, title: t.title, due: t.due ? localIso(new Date(t.due)) : null, area: t.company || null };
      if (t.department) o.sub = t.department;
      if (t.person) o.person = t.person;
      if (t.tags && t.tags.length) o.tags = t.tags;
      if (t.notes) o.about = String(t.notes).replace(/\s+/g, ' ').slice(0, 90);
      return o;
    });
    var areaLines = AREAS.map(function (a) { return '- ' + a.name + (a.personal ? ' (personal life)' : ' (work)') + ': ' + (a.subs.length ? a.subs.join(', ') : 'no subcategories'); });
    var lines = [
      'You are the assistant inside "Orbit", a personal to-do app used by a project manager in Kathmandu, Nepal. Speech or text may be English with a Nepali accent, Nepali, or a Nepali-English mix. Always write task titles and notes in clear, natural English, even when the input is Nepali.',
      'Current local date and time: ' + days[now.getDay()] + ' ' + localIso(now) + ' (UTC' + tzOffset(now) + '). Numeric dates are day/month.',
      'Calendar (look dates up here, never work them out yourself): ' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(function (n) { var d = addDays(startOfDay(now), n); return days[d.getDay()].slice(0, 3) + ' ' + localIso(d).slice(0, 10) + (n === 0 ? ' (today)' : n === 1 ? ' (tomorrow)' : ''); }).join(', ') + '.',
      'Areas and their subcategories (use these exact names; "company" means area, "department" means subcategory):', areaLines.join('\n'),
      CLIENTS.length ? 'KNOWN CLIENTS: ' + CLIENTS.map(function (c) { return c.name; }).join(', ') : '',
      'Words and names to spell exactly like this (e.g. "screen cube" or "screen queue" means ScreenQ, "order queue" means OrderQ): ' + vocabulary(settings).slice(0, 150).join(', ') + '.',
      'Keyword hints (category: words):', hints.join('\n')
    ];
    if (settings.context) lines.push('', 'THE USER\'S CONTEXT FILE (who they are, their companies, clients, team and how they work). Use it to understand names, to put tasks in the right area, and to add useful background to task notes:', String(settings.context).slice(0, 40000), 'END OF CONTEXT FILE');
    lines.push('');
    if (mode === 'chat') {
      lines.push('The input is a WhatsApp chat. Extract only real action items someone asked for or committed to. Skip greetings, chit-chat and things already done. Put the sender in notes like "From Ram (WhatsApp)". action must be "add".');
    } else if (mode === 'share') {
      lines.push('The input is a message the user shared into the app (often from WhatsApp, possibly in Nepali or Nepali-English, maybe with a sender name and time). Turn it into one well-written task (or a few if it clearly asks for several things). Title: short and specific. notes: one or two plain sentences summarising what is needed and who asked, e.g. "Ram asked for it to be fixed by tomorrow morning. A customer complained.". Translate Nepali to English. Set the due date from what the message says. Put "translated from Nepali" in "language_note" if you translated. action must be "add".');
    } else {
      var lead = mode === 'voice' ? 'The attached audio is the user speaking. First transcribe it accurately (fix the important words above), then' :
        mode === 'dump' ? 'The input is a long "brain dump": the user talking freely for a minute or more. Split it into separate tasks. Anything that is not itself a task (background, preferences, details) goes into the notes of the task it relates to. Never invent tasks. action must be "add". Then' :
        'The input is what the user typed or said. Then';
      lines.push(lead + ' decide what the user wants:',
        '- "add": create one or more new tasks (split separate tasks; never invent tasks).',
        '- "edit": change EXISTING tasks. Choose "edit" whenever the user refers to something already in the list below, even loosely or in Nepali, e.g. "move the Taaza report to Monday", "change the kiosk one to Nischal", "make that urgent", "rename the ScreenQ task", "add to the menu task that Kiran will send photos", "push everything for Yak & Spice to next week", "mark the invoice task done", "delete the gym task", "taaza ko task bholi garne". Match by meaning (client, person, topic), not exact words; one request can change many tasks. Never create a new task that duplicates one being changed. When adding details to a task, put the full updated notes in "notes" (old notes plus the new details).',
        '- "ask": a question about their tasks, e.g. "what is due for ScreenQ this week?". Answer briefly and list matching task ids.');
    }
    lines.push(
      'Task fields: title (short imperative, 3 to 9 words, no date/time/priority/repeat words, but specific enough to know what it is about: name the client, product or person, e.g. "Fix checkout timeout on Taaza online ordering", not "Fix issue"), company (area name or null if unclear), department (a subcategory of that area or null), due ("YYYY-MM-DDTHH:MM" local, or null), has_time (true if a time of day was said), when (the user\'s exact words for this task\'s date and time, copied from the input, e.g. "by Friday 4pm"; "" if none; for a time range like "3-4pm" the task is due at the START, 15:00), notes (the task\'s detailed context as 2 to 6 lines, each starting with "- ": what exactly needs doing, who asked or who it is for, why it matters, every detail, number, name, link or deadline the user mentioned, and useful background from the CONTEXT FILE about the client, product or person involved, e.g. their role or the client\'s plan; write clear English, bold nothing; never invent facts that are not in the input or the context file; "" only if there is truly nothing to add), priority (1 if urgent/important/ASAP else 0), repeat (null or {"freq":"daily"|"workdays"|"weekly"|"monthly"|"yearly","interval":1,"days":[0-6 weekday numbers, Sunday=0]}), person (who the task is for or delegated to, e.g. "ask Nischal to fix checkout" -> person "Nischal", title "Ask Nischal to fix checkout"; else null), minutes (rough length in minutes if obvious, else null), tags (list of client/restaurant names the task is about, using the KNOWN CLIENTS spelling when it matches, e.g. ["Taaza Bistro"]; [] if none), waiting_on (true when the task is mainly the job of another person and the user is waiting for it, e.g. "Nischal will send the menu" or "waiting for Bishwa to sign"; false when the user does it), duplicate_of (id of an EXISTING OPEN TASK that is clearly the same job, else null), confident (false if you are unsure what was meant or where it belongs).',
      'If a date is given without a time use ' + (settings.defaultTime || '09:00') + '. "Tonight" means 20:00. A repeating task without a date starts at its next occurrence.',
      'Edit fields: id plus only the fields that change, from: title, due, has_time, when (the exact words for the new date), done (true), delete (true), priority, person, company, department, notes, repeat.',
      'Tokens like #OrderQ or #web set the area/subcategory, @Name sets the person, and ! means urgent; remove them from titles.',
      'Respond with JSON only: {"transcript":"","action":"add","tasks":[],"edits":[],"answer":"","answer_ids":[],"language_note":""}'
    );
    if (tasksCtx.length) lines.push('', 'EXISTING OPEN TASKS: ' + JSON.stringify(tasksCtx));
    if (mode !== 'voice') lines.push('', 'INPUT:', String(input));
    return lines.join('\n');
  }

  // Evening wrap-up: a short, warm, factual paragraph plus three tiny lists.
  function summaryPrompt(day, settings) {
    return [
      'Write the end-of-day summary for a busy project manager\'s to-do app. Use only the facts below; never invent tasks, numbers or people. Plain clear English, no emojis, no markdown except **bold** around client or person names.',
      '"text": 2 to 3 short sentences giving the overall picture of the day.',
      '"short": 3 to 5 bullet strings: the most important things (biggest wins, what is stuck or waiting and on whom, what matters first tomorrow, including times).',
      '"areas": one object per area that had activity, most active first: {"area":"name","done":[...],"progress":[...],"waiting":[...],"stuck":[...],"next":[...]}. Each item is one clear sentence about a task, using its notes for detail (client, numbers, who). "waiting" = tasks someone else must do (say who and since when). "stuck" = carried over 2+ days or blocked. "next" = open tasks for tomorrow. Leave a list empty when nothing fits.',
      '"tomorrow": 2 to 5 bullet strings for tomorrow, first things first, with times when known (add the weather_tomorrow line if given).',
      'Also "wins", "slipped" (very short lines, items separated by " · ", "" if none).',
      'Respond with JSON only: {"text":"","short":[],"areas":[],"tomorrow":[],"wins":"","slipped":""}',
      '', 'FACTS: ' + JSON.stringify(day)
    ].join('\n');
  }

  // A note: give it a title and area, and (when asked) tidy the words into a clean paragraph and bullet points.
  function notePrompt(text, settings, tidy) {
    settings = settings || {};
    var areaLines = AREAS.map(function (a) { return a.name + (a.personal ? ' (personal)' : '') + ': ' + a.subs.join(', '); }).join('; ');
    return [
      'You organise personal notes and ideas for a project manager in Kathmandu, Nepal. The note may be spoken, rough, or Nepali / Nepali-English; write it in clear English.',
      'Areas and subcategories: ' + areaLines + '. Spell these names exactly: ' + vocabulary(settings).slice(0, 80).join(', ') + '.',
      settings.context ? 'About the user\'s work (their context file): ' + String(settings.context).slice(0, 30000) : '',
      'Give: "title" (3-8 words, specific, no trailing period), "area" (one area name or null), "department" (a subcategory of that area or null),',
      tidy === 'full' ? '"body": the note rewritten cleanly, keeping every idea and detail and the user\'s meaning: one short opening sentence, then the points as lines starting with "- ". Bold key names with **like this**. Do not add ideas, advice or tasks.' : '"body": the note text exactly as given (only fix obvious spelling of the names above).',
      'This is a note, not a task list: never turn it into tasks.',
      'Respond with JSON only: {"title":"","area":null,"department":null,"body":""}',
      '', 'NOTE:', String(text)
    ].filter(Boolean).join('\n');
  }
  function parseNote(raw) {
    var o = JSON.parse(aiText(raw));
    var area = COMPANIES.indexOf(o.area) >= 0 ? o.area : null;
    var dept = area && subsOf(area).indexOf(o.department) >= 0 ? o.department : null;
    var body = o.body;
    if (Array.isArray(body)) body = body.map(function (l) { return /^\s*[-•*]/.test(l) ? l : '- ' + l; }).join('\n');
    if (Array.isArray(o.points) && !body) body = o.points.map(function (l) { return '- ' + l; }).join('\n');
    return { title: String(o.title || '').trim().replace(/\.$/, '').replace(/\.\.\.$/, ''), body: String(body || '').trim(), area: area, department: dept };
  }

  function genConfig(settings) {
    settings = settings || {};
    var cfg = { temperature: 0.2, responseMimeType: 'application/json' };
    if (!settings.noThinkingCfg) {
      var m = String(settings.model || '');
      cfg.thinkingConfig = /2\.5/.test(m) ? { thinkingBudget: 0 } : { thinkingLevel: 'minimal' };
    }
    return cfg;
  }
  function geminiBody(text, mode, now, settings, openTasks) {
    return {
      contents: [{ role: 'user', parts: [{ text: geminiPrompt(text, mode, now, settings, openTasks) }] }],
      generationConfig: genConfig(settings)
    };
  }

  function isoToMs(v, defH, defM) {
    if (!v) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(v));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : defH, m[5] ? +m[5] : defM).getTime();
  }
  function normRepeat(r) {
    if (!r || typeof r !== 'object') return null;
    var f = ['daily', 'workdays', 'weekly', 'monthly', 'yearly'].indexOf(r.freq) >= 0 ? r.freq : null;
    if (!f) return null;
    return { freq: f, interval: Math.max(1, parseInt(r.interval, 10) || 1), days: Array.isArray(r.days) ? r.days.filter(function (d) { return d >= 0 && d <= 6; }) : [] };
  }
  function normTask(t, opts) {
    var company = COMPANIES.indexOf(t.company) >= 0 ? t.company : null;
    var dept = DEPTS.indexOf(t.department) >= 0 ? t.department : null;
    if (company) dept = isPersonal(company) && (!dept || subsOf(company).indexOf(dept) < 0) ? null : fitSub(company, dept);
    else if (dept) { var owner = AREAS.filter(function (a) { return a.subs.indexOf(dept) >= 0 && !a.personal; })[0] || AREAS.filter(function (a) { return a.subs.indexOf(dept) >= 0; })[0]; if (owner && owner.personal) company = owner.name; }
    var mins = parseInt(t.minutes, 10);
    return {
      title: String(t.title || '').trim(), due: isoToMs(t.due, opts.defaultHour, opts.defaultMinute), hasTime: !!t.has_time,
      company: company, department: dept, notes: String(t.notes || '').trim(), priority: t.priority ? 1 : 0,
      repeat: normRepeat(t.repeat), person: t.person ? String(t.person) : null,
      minutes: mins > 0 && mins <= 600 ? mins : null, duplicateOf: t.duplicate_of ? String(t.duplicate_of) : null,
      confident: t.confident !== false, subtasks: [], selected: true,
      tags: Array.isArray(t.tags) ? t.tags.filter(Boolean).map(function (x) { return clientName(String(x).replace(/^#/, '')); }).slice(0, 4) : [],
      waiting: !!t.waiting_on && !!t.person, when: t.when ? String(t.when) : ''
    };
  }

  function aiText(raw) {
    var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    var txt = '';
    if (data && data.candidates) {
      var c = data.candidates[0];
      txt = c && c.content && c.content.parts ? c.content.parts.map(function (p) { return p.text || ''; }).join('') : '';
    } else if (data && data.choices) {
      txt = data.choices[0] && data.choices[0].message ? data.choices[0].message.content || '' : '';
    }
    if (!txt) throw new Error('Empty AI response');
    txt = txt.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '').trim();
    var a = txt.indexOf('{'), b = txt.lastIndexOf('}');
    if (a > 0 && b > a && txt.charAt(0) !== '[') txt = txt.slice(a, b + 1);
    return txt;
  }

  // ---------- dates: the AI finds the words, the calendar does the maths ----------
  // Language models are unreliable at "which date is Friday?", so when the user's own words name a day, parseWhen decides.
  // The AI's date is kept when the words are vague ("next week"), relative to something else ("the day after Friday"), in
  // another time zone, or name several days and the AI picked one of them.
  var WDN = '(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?';
  var HEDGED = new RegExp('\\b(?:after|except|not|instead\\s+of|from|since)\\s+(?:the\\s+|next\\s+|this\\s+)?' + WDN + '\\b|\\bweeks?\\s+(?:from|after)\\b|\\bfollowing\\b|\\b(?:first|last|second|third|2nd|3rd)\\s+(?:' + WDN + '|working|business|week|day)\\b|\\bnext\\s+week\\b.*\\b' + WDN + '\\b', 'i');
  var FAR_ZONE = /\b(?:gmt|utc|ist|bst|cet|cest|aest|aedt|jst|sgt|gst|mst|mdt)\b|\b(?:india|indian|london|uk|us|new\s+york|dubai|sydney|australian?)\s+time\b/i;
  function daysIn(text, now, opts) {
    var s = String(text), out = [];
    for (var i = 0; i < 4; i++) {
      var w = parseWhen(s, now, opts);
      if (!w.day) break;
      out.push(w);
      s = blankSpans(' ' + s + ' ', w.spans).slice(1);
    }
    return out;
  }
  function settle(t, words, now, opts) {
    words = String(words || '');
    var rep = parseRepeat(words); if (rep.repeat) words = blankSpans(words, rep.spans);
    if (!words.trim() || HEDGED.test(words) || FAR_ZONE.test(words)) return;
    var w = parseWhen(words, now, opts), ai = t.due ? new Date(t.due) : null, aiTimed = !!(ai && t.hasTime);
    if (w.exact) { if (ai) { t.due = w.due.getTime(); t.hasTime = true; } return; }
    if (!w.day) {   // only a time was said: the AI's day stands, but a range starts at its first time
      if (w.range && aiTimed) { ai.setHours(w.due.getHours(), w.due.getMinutes(), 0, 0); t.due = ai.getTime(); }
      return;
    }
    if (/\b(?:next|end\s+of)\b.*\b(?:week|month)\b|weekend/.test(w.dayText)) { if (ai) return; }
    if (!ai && !/^(?:by|on|before|next|this|tomorrow|tomorow|tommorow|tommorrow|tmrw|tmr|today|tonight|in|within)\b/.test(w.dayText)) return;   // "Taco Tuesday menu": the AI saw no date in it
    var day = w.day;
    if (ai) {
      var days = daysIn(words, now, opts);
      if (days.length > 1 && days.some(function (x) { return sameDay(x.day, ai); })) return;
      if (/^next\s/.test(w.dayText) && ai.getDay() === day.getDay() && ai > addDays(startOfDay(now), 2) && Math.abs(startOfDay(ai) - day) < 7.5 * 864e5) day = startOfDay(ai);   // "next Friday": this coming one or the one after, both fair, but never tomorrow
    }
    var due = new Date(day.getTime()), timed = true;
    if (w.clock === 'strong' || (w.part && !aiTimed)) due.setHours(w.due.getHours(), w.due.getMinutes(), 0, 0);
    else if (aiTimed) due.setHours(ai.getHours(), ai.getMinutes(), 0, 0);
    else if (!ai) { due = new Date(w.due.getTime()); timed = w.hasTime; }
    else { due.setHours(opts.defaultHour, opts.defaultMinute, 0, 0); if (due <= now) due = new Date(w.due.getTime()); timed = false; }
    t.due = due.getTime(); t.hasTime = timed;
  }
  function plainWords(s) { return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9:.\/\u0900-\u097F]+/g, ' ').trim() + ' '; }
  // source: { text } for typed or spoken words; without text (audio, handwriting) the AI's own transcript is used.
  function settleDates(tasks, edits, source, transcript, now, opts) {
    var text = String(source.text || transcript || ''), all = plainWords(text);
    var segs = splitTasks(text), used = {};
    function quoted(o) { return o.when && all.indexOf(plainWords(o.when)) >= 0 ? o.when : ''; }
    function segFor(t) {
      if (tasks.length === 1 && segs.length === 1) return text;
      var best = -1, bn = 0, tw = plainWords(t.title).split(' ').filter(function (x) { return x.length > 2; });
      if (segs.length !== tasks.length) return '';
      segs.forEach(function (sg, i) { if (used[i]) return; var p = plainWords(sg), n = tw.filter(function (x) { return p.indexOf(' ' + x + ' ') >= 0; }).length; if (n > bn) { bn = n; best = i; } });
      if (best < 0) return '';
      used[best] = 1; return segs[best];
    }
    tasks.forEach(function (t) {
      var q = quoted(t), seg = segFor(t);
      if (q && seg) {   // the quote says which day; the full line may add the time
        var a = parseWhen(q, now, opts), b = parseWhen(seg, now, opts);
        if (HEDGED.test(seg) || FAR_ZONE.test(seg)) return;
        if (!a.day || (b.day && sameDay(a.day, b.day) && !a.clock && !a.part)) q = seg;
      }
      if (q || seg) settle(t, q || seg, now, opts);
    });
    edits.forEach(function (e) {
      if (!e.due) return;
      var q = quoted(e), tail = edits.length === 1 && /^[\s\S]*\b(?:to|until|till)\s+(.+)$/i.exec(text);
      if (HEDGED.test(tail ? tail[1] : q)) return;
      if (tail && parseWhen(tail[1], now, opts).day) settle(e, tail[1], now, opts);
      else if (q && parseWhen(q, now, opts).day) settle(e, q, now, opts);
    });
  }

  // Works for both Gemini and Groq (OpenAI-style) responses.
  // Pass source only for the user's own words ({ text } or {}), never for shared messages, whose "tomorrow" may be old.
  function parseGemini(raw, now, settings, source) {
    var obj = JSON.parse(aiText(raw));
    if (Array.isArray(obj)) obj = { action: 'add', tasks: obj };
    var opts = timeOpts(settings);
    var tasks = (obj.tasks || []).map(function (t) { return normTask(t, opts); }).filter(function (t) { return t.title; });
    tasks.forEach(function (t) { if (t.repeat && !t.due) t.due = firstDue(t.repeat, now || new Date(), opts); });
    var edits = (obj.edits || []).filter(function (e) { return e && e.id; }).map(function (e) {
      var out = { id: String(e.id) };
      if (e.title) out.title = String(e.title);
      if ('due' in e) { out.due = isoToMs(e.due, opts.defaultHour, opts.defaultMinute); out.hasTime = !!e.has_time; }
      if (e.done) out.done = true;
      if (e.delete) out.delete = true;
      if ('priority' in e) out.priority = e.priority ? 1 : 0;
      if ('person' in e) out.person = e.person || null;
      if (e.company && COMPANIES.indexOf(e.company) >= 0) out.company = e.company;
      if (e.department && DEPTS.indexOf(e.department) >= 0) out.department = e.department;
      if (e.notes) out.notes = String(e.notes);
      if ('repeat' in e) out.repeat = normRepeat(e.repeat);
      if (e.when) out.when = String(e.when);
      return out;
    });
    if (source) settleDates(tasks, edits, source, obj.transcript, now || new Date(), opts);
    tasks.forEach(function (t) {   // "every Friday" can't start on a Wednesday
      delete t.when;
      if (!t.due || !t.repeat || t.repeat.freq !== 'weekly' || !t.repeat.days.length) return;
      var d = new Date(t.due), g = 0;
      while (t.repeat.days.indexOf(d.getDay()) < 0 && g++ < 7) d.setDate(d.getDate() + 1);
      t.due = d.getTime();
    });
    edits.forEach(function (e) { delete e.when; });
    var action = ['add', 'edit', 'ask'].indexOf(obj.action) >= 0 ? obj.action : (edits.length ? 'edit' : 'add');
    return { action: action, tasks: tasks, edits: edits, answer: String(obj.answer || ''), answerIds: (obj.answer_ids || []).map(String), transcript: String(obj.transcript || ''), languageNote: String(obj.language_note || '') };
  }
  function parseSummary(raw) {
    var obj = JSON.parse(aiText(raw));
    var list = function (v) { return Array.isArray(v) ? v.map(function (x) { return String(x || '').trim(); }).filter(Boolean).slice(0, 12) : []; };
    var areas = Array.isArray(obj.areas) ? obj.areas.filter(function (a) { return a && a.area; }).map(function (a) { return { area: String(a.area), done: list(a.done), progress: list(a.progress), waiting: list(a.waiting), stuck: list(a.stuck), next: list(a.next) }; }) : [];
    var tm = Array.isArray(obj.tomorrow) ? list(obj.tomorrow) : [];
    return { text: String(obj.text || '').trim(), wins: String(obj.wins || '').trim(), slipped: String(obj.slipped || '').trim(), tomorrow: Array.isArray(obj.tomorrow) ? tm.join(' · ') : String(obj.tomorrow || '').trim(), tomorrowList: tm, short: list(obj.short), areas: areas };
  }

  // Groq text models in order of preference (picked from the live model list when available).
  function rankGroq(raw) {
    var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    var ids = (data.data || []).map(function (m) { return m.id; }).filter(function (id) {
      return id && !/whisper|tts|guard|orpheus|playai|vision|embed|compound|allam/i.test(id);
    });
    var pref = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.6-27b', 'meta-llama/llama-4-maverick-17b-128e-instruct'];
    var out = pref.filter(function (p) { return ids.indexOf(p) >= 0; });
    ids.forEach(function (id) { if (out.indexOf(id) < 0 && /gpt-oss|qwen|llama/i.test(id)) out.push(id); });
    return out.slice(0, 4);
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

  // Ordered list of usable models: stable Flash first, then Flash-Lite, then previews.
  function rankModels(raw) {
    var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    var names = (data.models || []).filter(function (m) {
      var n = m.name || '';
      return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0 && /gemini/.test(n) && /flash/.test(n) &&
        !/image|tts|live|audio|embed|vision|thinking|exp|robotics|computer/.test(n);
    }).map(function (m) { return m.name.replace(/^models\//, ''); });
    function ver(n) { var m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? parseFloat(m[1]) : 0; }
    function score(n) {
      var s = 0;
      if (/preview/.test(n)) s += 100;
      if (/lite/.test(n)) s += 10;
      if (/latest/.test(n)) s += 1;
      return s;
    }
    names.sort(function (a, b) { return score(a) - score(b) || ver(b) - ver(a) || a.length - b.length; });
    var out = [];
    names.forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); });
    return out.slice(0, 6);
  }

  api = {
    COMPANIES: COMPANIES, WORK: WORK, DEPTS: DEPTS, AREAS: AREAS, DEFAULT_AREAS: DEFAULT_AREAS, DEFAULT_KEYWORDS: DEFAULT_KEYWORDS,
    setAreas: setAreas, setClients: setClients, clientName: clientName, areaOf: areaOf, subsOf: subsOf, isPersonal: isPersonal, fitSub: fitSub, speechHint: speechHint, summaryPrompt: summaryPrompt,
    parseSummary: parseSummary, rankGroq: rankGroq, aiText: aiText, notePrompt: notePrompt, parseNote: parseNote,
    parseWhen: parseWhen, cleanTitle: cleanTitle, categorize: categorize, splitTasks: splitTasks,
    parseTask: parseTask, parseInput: parseInput, isChat: isChat, extractFromChat: extractFromChat,
    parseMoney: parseMoney, rankModels: rankModels, geminiBody: geminiBody, geminiPrompt: geminiPrompt, genConfig: genConfig, parseShortcuts: parseShortcuts, looksLikeCommand: looksLikeCommand, blankSpans: blankSpans, parseGemini: parseGemini, pickModel: pickModel, localIso: localIso,
    applyFixes: applyFixes, DEFAULT_FIXES: DEFAULT_FIXES, parseRepeat: parseRepeat, nextDue: nextDue, repeatLabel: repeatLabel,
    parsePriority: parsePriority, parsePerson: parsePerson
  };
  setAreas(DEFAULT_AREAS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Parser = api;
})(this);
