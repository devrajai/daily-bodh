/* Transit calendar - when each planet changes sign, for the next two years.
 *
 * The ephemeris already held this; nothing showed it. "When does Saturn leave my sign"
 * is one of the most common questions, and the answer was sitting in data/ephemeris.json
 * unread.
 *
 * Signs change on a specific day, so this walks the daily longitudes, finds where the
 * sign index steps, and reports the date. Times are not given because the ephemeris is
 * daily - the day is exact, the hour is not, and pretending otherwise would be worse.
 */
(function () {
  'use strict';
  var D = null, loading = false;
  var SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo',
               'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function load(cb) {
    if (D) { cb(); return; }
    if (loading) return;
    loading = true;
    fetch('data/ephemeris.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { D = d; loading = false; cb(); })
      .catch(function () { loading = false; });
  }

  function decode(d) {
    var raw = atob(d.lon), n = d.bodies.length, out = {};
    d.bodies.forEach(function (b, j) {
      out[b] = [];
      for (var i = 0; i < d.days; i++) {
        var lo = raw.charCodeAt((i * n + j) * 2) | (raw.charCodeAt((i * n + j) * 2 + 1) << 8);
        out[b].push(lo / 100);
      }
    });
    return out;
  }

  function ingresses(lons, start, months) {
    var rows = [], limit = months * 30.44;
    for (var i = 1; i < lons.length && i < limit; i++) {
      var s0 = Math.floor(lons[i - 1] / 30), s1 = Math.floor(lons[i] / 30);
      if (s0 !== s1) {
        var dt = new Date(start.getTime() + i * 86400000);
        rows.push({ at: dt, from: SIGNS[s0], to: SIGNS[s1] });
      }
    }
    return rows;
  }

  function render(host, months) {
    host = host || el('transithost');
    if (!host) return;
    months = months || 24;
    load(function () {
      if (!D) { host.innerHTML = '<p class="muted">Ephemeris could not be loaded.</p>'; return; }
      var L = decode(D);
      var start = new Date(D.from + 'T00:00:00Z');
      var today = new Date();
      var offset = Math.max(0, Math.floor((today - start) / 86400000));
      var order = ['Saturn', 'Jupiter', 'Rahu', 'Mars', 'Venus', 'Mercury', 'Sun'];
      var html = '<div class="card"><h3 style="margin-top:0">Sign changes ahead</h3>' +
        '<p class="muted" style="margin:0 0 12px;font-size:12.5px">When each planet enters ' +
        'a new sign, next ' + months + ' months. Dates are exact to the day; the hour is ' +
        'not given because the ephemeris is daily.</p>';

      order.forEach(function (p) {
        if (!L[p]) return;
        var slice = L[p].slice(offset);
        var rows = ingresses(slice, today, months);
        if (!rows.length) return;
        html += '<h4 style="margin:14px 0 6px;font-size:14px">' + esc(p) + '</h4>' +
          '<table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>';
        rows.slice(0, 6).forEach(function (r) {
          var dd = ('0' + r.at.getDate()).slice(-2);
          var mm = ('0' + (r.at.getMonth() + 1)).slice(-2);
          html += '<tr><td style="padding:6px;border-bottom:1px solid #eee;white-space:nowrap">' +
            dd + '/' + mm + '/' + r.at.getFullYear() + '</td>' +
            '<td style="padding:6px;border-bottom:1px solid #eee">' + esc(r.from) +
            ' \u2192 <strong>' + esc(r.to) + '</strong></td></tr>';
        });
        html += '</tbody></table>';
      });
      html += '<p style="margin:14px 0 0;font-size:11.5px;color:#888;padding:8px 10px;' +
        'background:#faf8fd;border-radius:8px">Rahu moves backwards through the signs, so ' +
        'its dates read right to left. This is astronomy, not a forecast - what the ' +
        'tradition says about a transit is a separate reading.</p></div>';
      host.innerHTML = html;
    });
  }

  window.TransitUI = { render: render };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { var h = el('transithost'); if (h) render(h); });
  } else { var h0 = el('transithost'); if (h0) render(h0); }
})();
