/* Daily Bodh — muhurat by activity.
 *
 * Pick what you are about to do and get the next three days the tradition holds
 * favourable for it, with the reason for each and a clean window inside the day.
 *
 * The rules are the classical ones: weekday lordship and nakshatra category.
 * The card says plainly that this ranks days, it does not guarantee outcomes.
 *
 * Appends to the Muhurat tab.
 *   <script src="muhurat-picker.js"></script>
 */
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var NAMES = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
    'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra',
    'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha',
    'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* The five classical nakshatra categories. */
  var FIXED = [4, 12, 21, 26];          // Rohini, U.Phalguni, U.Ashadha, U.Bhadrapada
  var MOVABLE = [7, 15, 22, 23, 24];    // Punarvasu, Swati, Shravana, Dhanishta, Shatabhisha
  var SOFT = [5, 14, 17, 27];           // Mrigashira, Chitra, Anuradha, Revati
  var SHARP = [6, 9, 18, 19];           // Ardra, Ashlesha, Jyeshtha, Mula

  function category(n) {
    if (FIXED.indexOf(n) >= 0) return 'fixed';
    if (MOVABLE.indexOf(n) >= 0) return 'movable';
    if (SOFT.indexOf(n) >= 0) return 'soft';
    if (SHARP.indexOf(n) >= 0) return 'sharp';
    return 'mixed';
  }

  var CATNAME = {
    fixed: 'fixed \u2014 good for foundations and permanence',
    movable: 'movable \u2014 good for travel and change',
    soft: 'soft \u2014 good for relationships and art',
    sharp: 'sharp \u2014 good for removal and conflict',
    mixed: 'mixed \u2014 neither strongly good nor bad'
  };

  var ACTS = [
    { id: 'travel', label: 'Travel or a journey',
      want: ['movable', 'soft'], goodDays: [1, 3, 5], badDays: [0, 2],
      why: 'Movable nakshatras are the traditional choice for setting out.' },
    { id: 'business', label: 'Start a business or venture',
      want: ['fixed', 'soft'], goodDays: [4, 5], badDays: [2, 6],
      why: 'Fixed nakshatras are held to give what is begun a lasting base.' },
    { id: 'gold', label: 'Buy gold, silver or a vehicle',
      want: ['fixed', 'soft'], goodDays: [1, 5], badDays: [2, 0],
      why: 'Fixed stars for durable goods; Friday for the things Venus rules.' },
    { id: 'contract', label: 'Sign a contract or agreement',
      want: ['soft', 'fixed'], goodDays: [3, 4], badDays: [2, 6],
      why: 'Soft nakshatras favour agreement; Wednesday is Mercury\u2019s day for paperwork.' },
    { id: 'medical', label: 'Surgery or medical treatment',
      want: ['sharp'], goodDays: [2, 6], badDays: [],
      why: 'Sharp nakshatras are the classical choice for cutting and removal.' },
    { id: 'marriage', label: 'Marriage or engagement',
      want: ['soft', 'fixed'], goodDays: [4, 5, 1], badDays: [2, 6],
      why: 'Soft and fixed stars together \u2014 tenderness that endures.' },
    { id: 'griha', label: 'Housewarming or moving home',
      want: ['fixed'], goodDays: [1, 3, 4], badDays: [2, 6],
      why: 'Fixed nakshatras for a foundation you intend to keep.' },
    { id: 'study', label: 'Begin study or a course',
      want: ['soft', 'movable'], goodDays: [3, 4], badDays: [6],
      why: 'Mercury and Jupiter days for learning; soft stars for receptivity.' }
  ];

  function ymd(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function fmtDate(s) {
    var p = s.split('-');
    var mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (+p[2]) + ' ' + mo[(+p[1]) - 1] + ' ' + p[0];
  }
  function mins(t) {
    if (!t || t.indexOf(':') < 0) return null;
    var p = t.split(':');
    return (+p[0]) * 60 + (+p[1]);
  }
  function hhmm(m) {
    if (m == null) return '';
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }

  /* The longest gap in the day outside Rahu Kaal, Yamaganda and Gulika. */
  function cleanWindow(day) {
    var sr = mins(day.sr), ss = mins(day.ss);
    if (sr == null || ss == null) return null;
    var blocks = [day.r, day.y, day.g].filter(Boolean).map(function (w) {
      var p = w.split('-');
      return [mins(p[0]), mins(p[1])];
    }).filter(function (b) { return b[0] != null && b[1] != null; })
      .sort(function (a, b) { return a[0] - b[0]; });

    var best = null, cursor = sr;
    blocks.forEach(function (b) {
      if (b[0] > cursor && (!best || b[0] - cursor > best[1] - best[0])) best = [cursor, b[0]];
      if (b[1] > cursor) cursor = b[1];
    });
    if (cursor < ss && (!best || ss - cursor > best[1] - best[0])) best = [cursor, ss];
    return best;
  }

  function scoreDay(act, day) {
    var dt = new Date(day.d + 'T00:00:00');
    var wd = dt.getDay();
    var cat = category(day.n);
    var s = 0, reasons = [];

    if (act.goodDays.indexOf(wd) >= 0) { s += 2; reasons.push(DAYS[wd] + ' favours this'); }
    if (act.badDays.indexOf(wd) >= 0) { s -= 3; reasons.push(DAYS[wd] + ' is avoided for this'); }
    if (act.want.indexOf(cat) >= 0) { s += 2; reasons.push(NAMES[day.n - 1] + ' is ' + cat); }
    else if (cat === 'sharp' && act.want.indexOf('sharp') < 0) { s -= 2; reasons.push('sharp nakshatra \u2014 avoided for auspicious beginnings'); }
    else { s -= 1; reasons.push(cat + ' nakshatra \u2014 not the classical choice'); }

    return { score: s, reasons: reasons, wd: wd, cat: cat };
  }

  function render(idx, actId) {
    var host = el('muhurathost2');
    if (!host) return;
    var act = ACTS.filter(function (a) { return a.id === actId; })[0] || ACTS[0];

    var today = ymd(new Date());
    var upcoming = idx.days.filter(function (d) { return d.d >= today; }).slice(0, 45);
    var scored = upcoming.map(function (d) {
      var r = scoreDay(act, d);
      return { day: d, s: r.score, reasons: r.reasons, wd: r.wd };
    }).filter(function (x) { return x.s >= 2; }).slice(0, 3);

    var opts = ACTS.map(function (a) {
      return '<option value="' + a.id + '"' + (a.id === act.id ? ' selected' : '') + '>' + esc(a.label) + '</option>';
    }).join('');

    var list = scored.length ? scored.map(function (x) {
      var w = cleanWindow(x.day);
      return '<div style="padding:11px 0;border-bottom:1px solid #eee">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline">' +
        '<strong style="font-size:14px;color:var(--accent)">' + fmtDate(x.day.d) + '</strong>' +
        '<span class="muted" style="font-size:12.5px">' + esc(DAYS[x.wd]) + '</span></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:2px">Nakshatra: ' +
        esc(NAMES[x.day.n - 1]) + '</div>' +
        (w ? '<div style="margin-top:5px;font-size:13px"><strong>Clean window:</strong> ' +
          hhmm(w[0]) + '\u2013' + hhmm(w[1]) + '</div>' : '') +
        '<div class="muted" style="font-size:12.5px;margin-top:4px">' +
        x.reasons.map(esc).join(' \u00b7 ') + '</div></div>';
    }).join('') : '<p class="muted">No strongly favourable day in the next six weeks for this. ' +
      'The classical answer to that is to wait, or to choose the least objectionable day rather ' +
      'than the best one.</p>';

    host.innerHTML =
      '<div class="card"><h3>Muhurat by activity</h3>' +
      '<p class="muted">Pick what you are about to begin. The list below ranks the coming weeks by ' +
      'weekday lord and nakshatra category \u2014 the two things the tradition actually uses for this.</p>' +
      '<label>What are you starting?</label>' +
      '<select id="muhact">' + opts + '</select>' +
      '<p class="muted" style="margin-top:8px;font-size:12.5px">' + esc(act.why) + '</p>' +
      '<h4 style="margin-top:12px">Next favourable days</h4>' +
      list +
      '<div class="warn">This ranks days; it does not promise outcomes. A muhurat is traditionally ' +
      'chosen by removing the inauspicious rather than by finding the lucky \u2014 which is why the ' +
      'clean window shown here simply avoids Rahu Kaal, Yamaganda and Gulika. For a wedding or a ' +
      'housewarming, most families still consult an astrologer who will weigh the full chart.</div></div>';

    el('muhact').onchange = function () { render(idx, el('muhact').value); };
  }

  function attach() {
    var sec = el('muhurat');
    if (!sec) return;
    var host = el('muhurathost2');
    if (!host) {
      host = document.createElement('div');
      host.id = 'muhurathost2';
      sec.appendChild(host);
    }
    if (host.innerHTML.trim()) return;
    fetch('data/today-index.json')
      .then(function (r) { return r.json(); })
      .then(function (d) { render(d, 'travel'); })
      .catch(function () {
        host.innerHTML = '<div class="card"><h3>Muhurat by activity</h3>' +
          '<p class="muted">Could not load the panchang data. This card needs a connection.</p></div>';
      });
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (el('muhurat')) { attach(); clearInterval(iv); }
      else if (++tries > 40) clearInterval(iv);
    }, 250);
    window.addEventListener('hashchange', function () { setTimeout(attach, 200); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
