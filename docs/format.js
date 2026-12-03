/* Daily Bodh — one place that decides how a date and a time look.
 *
 * dd/mm/yy and 12-hour, as asked. Modules call DB.fmtDate / DB.fmtTime rather than
 * building strings themselves, so the format is changed in one file, not fifteen.
 *
 *   <script src="format.js"></script>
 */
(function () {
  'use strict';
  window.DB = window.DB || {};

  /* 2026-12-02 or a Date -> 02/12/26 */
  window.DB.fmtDate = function (v) {
    if (v == null || v === '') return '';
    var d = (v instanceof Date) ? v
      : new Date(String(v).length === 10 ? String(v) + 'T00:00:00' : v);
    if (isNaN(d.getTime())) return String(v);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
  };

  /* 08:13 or 17:39 -> 8:13 am / 5:39 pm */
  window.DB.fmtTime = function (v) {
    if (v == null || v === '') return '';
    var m = String(v).match(/^(\d{1,2}):(\d{2})/);
    if (!m) return String(v);
    var h = +m[1], mi = m[2], ap = h >= 12 ? 'pm' : 'am';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + mi + ' ' + ap;
  };

  /* "08:13-09:32" -> "8:13 am – 9:32 am" */
  window.DB.fmtWindow = function (w) {
    if (!w || String(w).indexOf('-') < 0) return w || '';
    var p = String(w).split('-');
    return window.DB.fmtTime(p[0]) + ' \u2013 ' + window.DB.fmtTime(p[1]);
  };
})();
