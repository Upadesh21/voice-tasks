/* Bikram Sambat (Nepali) date for a given day. Month lengths 2070–2090 BS (2013–2034 AD). */
(function () {
  'use strict';
  var M = {
    2070: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30], 2071: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], 2072: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
    2073: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31], 2074: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30], 2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
    2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], 2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31], 2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
    2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], 2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30], 2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
    2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], 2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], 2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
    2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30], 2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], 2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
    2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30], 2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], 2090: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30]
  };
  var NAMES = ['बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कात्तिक', 'मंसिर', 'पुष', 'माघ', 'फागुन', 'चैत'];
  var NAMES_EN = ['Baishakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Ashwin', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];
  var DIG = '०१२३४५६७८९';
  function np(n) { return String(n).replace(/\d/g, function (d) { return DIG[+d]; }); }
  var ANCHOR = Date.UTC(2013, 3, 14); // 1 Baishakh 2070
  function bs(date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    var days = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - ANCHOR) / 86400000);
    if (days < 0) return null;
    var y = 2070, m = 0;
    while (M[y]) {
      var len = M[y][m];
      if (days < len) return { y: y, m: m + 1, d: days + 1, month: NAMES[m], monthEn: NAMES_EN[m] };
      days -= len; m++;
      if (m === 12) { m = 0; y++; }
    }
    return null;
  }
  window.BS = {
    of: bs,
    short: function (date) { var b = bs(date); return b ? b.month + ' ' + np(b.d) : ''; },
    long: function (date) { var b = bs(date); return b ? b.month + ' ' + np(b.d) + ', ' + np(b.y) : ''; },
    latin: function (date) { var b = bs(date); return b ? b.monthEn + ' ' + b.d + ', ' + b.y : ''; }
  };
})();
