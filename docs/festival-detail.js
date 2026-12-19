/* What the panchang says about each festival day.
 *
 * festivals.json holds a name and a date, nothing more. The panchang holds the tithi,
 * nakshatra and vara for every day. Joining the two tells a reader what the day IS in
 * the calendar - which is the part that can be computed and checked.
 *
 * What this deliberately does NOT do: tell the story. A festival's katha differs by region
 * and by family, and writing one from memory would put an invented version on the page.
 * The tithi and the month are facts; the story is the reader's own tradition.
 */
(function () {
  'use strict';
  var FEST = null, PAN = null, loading = false;

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function load(cb) {
    if (FEST && PAN) { cb(); return; }
    if (loading) return;
    loading = true;
    var a = fetch('data/festivals.json').then(function (r) { return r.ok ? r.json() : null; });
    var b = fetch('data/panchang.json').then(function (r) { return r.ok ? r.json() : null; });
    Promise.all([a, b]).then(function (res) {
      // festivals.json is an object with a "festivals" array inside, not a bare array.
      FEST = (res[0] && res[0].festivals) || [];
      PAN = res[1]; loading = false; cb();
    }).catch(function () { loading = false; });
  }

  function panFor(dateStr) {
    if (!PAN || !PAN.days) return null;
    for (var i = 0; i < PAN.days.length; i++) {
      if (PAN.days[i].d === dateStr) return PAN.days[i];
    }
    return null;
  }

  function upcoming(limit) {
    if (!FEST) return [];
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var out = [];
    for (var i = 0; i < FEST.length && out.length < (limit || 12); i++) {
      var f = FEST[i];
      var dt = new Date(f.d + 'T00:00:00');
      if (isNaN(dt) || dt < today) continue;
      if (f.k && f.k !== 'festival') continue;
      out.push(f);
    }
    return out;
  }

  function render(host, limit) {
    host = host || el('festivalhost');
    if (!host) return;
    load(function () {
      var list = upcoming(limit);
      if (!list.length) { host.innerHTML = '<p class="muted">No festival data.</p>'; return; }
      host.innerHTML = '<div class="card"><h3 style="margin-top:0">Festivals ahead</h3>' +
        '<p class="muted" style="margin:0 0 10px;font-size:12.5px">Each with the tithi and ' +
        'nakshatra the panchang gives for that day. The story behind a festival differs by ' +
        'region and family, so it is not written here.</p>' +
        '<table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>' +
        list.map(function (f) {
          var p = f.d.split('-');
          var pd = panFor(f.d);
          var detail = pd
            ? [pd.tithi, pd.nakshatra, pd.vara].filter(Boolean).join(' \u00b7 ')
            : '';
          return '<tr><td style="padding:8px 6px;border-bottom:1px solid #eee;' +
            'white-space:nowrap;vertical-align:top">' + p[2] + '/' + p[1] + '/' + p[0] + '</td>' +
            '<td style="padding:8px 6px;border-bottom:1px solid #eee"><strong>' + esc(f.n) +
            '</strong>' + (detail ? '<br><span style="font-size:11.5px;color:#888">' +
            esc(detail) + '</span>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    });
  }

  window.FestivalDetail = { render: render, upcoming: upcoming, panFor: panFor };
})();
