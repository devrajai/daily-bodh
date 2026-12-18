/* Eclipse card for Daily Bodh.
 *
 * Data already existed in data/eclipses.json but nothing displayed it. The list is
 * computed from JPL DE421 (see tools/build_eclipses.py), so it carries the Moon's
 * latitude - the number that actually decides whether an eclipse happens at all.
 *
 * One honest limit, stated on screen: the "central" label comes from latitude alone,
 * not from the umbra path. It means geometrically central, not "visible from your city".
 */
(function () {
  'use strict';
  var D = null, loading = false;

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
    fetch('data/eclipses.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { D = d; loading = false; cb(); })
      .catch(function () { loading = false; });
  }

  function row(e, kind) {
    var d = new Date(e.date + 'T' + e.time + ':00Z');
    var ist = new Date(d.getTime() + 5.5 * 3600 * 1000);
    var dd = ('0' + ist.getUTCDate()).slice(-2);
    var mm = ('0' + (ist.getUTCMonth() + 1)).slice(-2);
    var hh = ('0' + ist.getUTCHours()).slice(-2);
    var mi = ('0' + ist.getUTCMinutes()).slice(-2);
    return '<tr>' +
      '<td style="padding:7px 6px;border-bottom:1px solid #eee;white-space:nowrap">' +
        dd + '/' + mm + '/' + ist.getUTCFullYear() + '<br>' +
        '<span style="font-size:11px;color:#888">' + hh + ':' + mi + ' IST</span></td>' +
      '<td style="padding:7px 6px;border-bottom:1px solid #eee">' +
        (e.central ? 'Central' : 'Partial') + '</td>' +
      '<td style="padding:7px 6px;border-bottom:1px solid #eee;text-align:right;' +
        'color:#666;font-size:12px">' + (e.lat > 0 ? '+' : '') + e.lat + '\u00b0</td>' +
      '</tr>';
  }

  function render(host) {
    host = host || el('eclipsehost');
    if (!host) return;
    load(function () {
      if (!D) { host.innerHTML = '<p class="muted">Eclipse data could not be loaded.</p>'; return; }
      var now = new Date();
      var solar = (D.solar || []).filter(function (e) { return new Date(e.date) >= now; }).slice(0, 8);
      var lunar = (D.lunar || []).filter(function (e) { return new Date(e.date) >= now; }).slice(0, 8);

      host.innerHTML =
        '<div class="card"><h3 style="margin-top:0">Eclipses ahead</h3>' +
        '<p class="muted" style="margin:0 0 10px;font-size:12.5px">Computed from JPL DE421. ' +
        'Times shown in IST. Latitude is the Moon\u2019s ecliptic latitude at the moment of ' +
        'alignment \u2014 the closer to zero, the more central the event.</p>' +
        '<h4 style="margin:14px 0 6px;font-size:14px">Solar</h4>' +
        '<table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>' +
        (solar.length ? solar.map(function (e) { return row(e, 'solar'); }).join('')
                      : '<tr><td class="muted">None in the computed range.</td></tr>') +
        '</tbody></table>' +
        '<h4 style="margin:16px 0 6px;font-size:14px">Lunar</h4>' +
        '<table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>' +
        (lunar.length ? lunar.map(function (e) { return row(e, 'lunar'); }).join('')
                      : '<tr><td class="muted">None in the computed range.</td></tr>') +
        '</tbody></table>' +
        '<p style="margin:14px 0 0;font-size:11.5px;color:#888;padding:8px 10px;' +
        'background:#faf8fd;border-radius:8px">"Central" here means the alignment is ' +
        'geometrically close, not that the eclipse is visible from your city. Whether you ' +
        'can see it depends on your location and the time of day. The tradition treats an ' +
        'eclipse as an inauspicious window for beginnings; that is custom, not a prediction.</p>' +
        '</div>';
    });
  }

  window.EclipseUI = { render: render };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      var h = el('eclipsehost');
      if (h) render(h);
    });
  } else {
    var h0 = el('eclipsehost');
    if (h0) render(h0);
  }
})();
