/* Daily Bodh — the year ahead, per Moon sign.
 *
 * Reads data/forecast-<year>.json, which tools/build_yearly_forecast.py computes from the
 * bundled JPL ephemeris and the tested Sade Sati windows. Nothing here is written by hand
 * and nothing is fetched from an API.
 *
 * Shows the twelve signs ranked, each with a twelve-month strip and its Sade Sati status.
 * Sign names follow the language picked in the horoscope or numerology picker.
 *
 *   <script src="forecast-ui.js"></script>
 */
(function () {
  'use strict';

  var YEARS = [2027];
  var DATA = {};
  var SIGNS = {};

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function lang() {
    try {
      return localStorage.getItem('dailybodh.rashilang')
          || localStorage.getItem('dailybodh.mulanklang') || 'en';
    } catch (e) { return 'en'; }
  }
  function signName(s) {
    var L = lang();
    if (L === 'en') return s;
    var m = SIGNS[s];
    return (m && m[L]) ? m[L] : s;
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function strip(months) {
    return '<span style="display:inline-flex;gap:2px">' + months.map(function (m) {
      var c = m.level === 'High' ? '#15803d' : (m.level === 'Low' ? '#c2410c' : '#c9c4d4');
      var t = m.level === 'High' ? 'Favourable' : (m.level === 'Low' ? 'Go slow' : 'Steady');
      return '<span title="' + MONTHS[m.m - 1] + ': ' + t + '" style="display:inline-block;' +
        'width:9px;height:15px;border-radius:2px;background:' + c + '"></span>';
    }).join('') + '</span>';
  }

  function monthNames(list) {
    if (!list || !list.length) return '\u2014';
    return list.map(function (m) { return MONTHS[m - 1]; }).join(', ');
  }

  function render(year) {
    var d = DATA[year];
    var host = el('fchost');
    if (!host || !d) return;

    var order = Object.keys(d.signs).sort(function (a, b) {
      return d.signs[a].rank - d.signs[b].rank;
    });

    var rows = order.map(function (s) {
      var v = d.signs[s];
      return '<tr>' +
        '<td style="text-align:center;width:8%"><b>' + v.rank + '</b></td>' +
        '<td style="width:26%;font-size:13px"><b>' + esc(signName(s)) + '</b></td>' +
        '<td style="width:24%">' + strip(v.months) + '</td>' +
        '<td class="muted" style="font-size:11.5px">' + esc(monthNames(v.bestMonths)) + '</td>' +
        '</tr>' +
        '<tr><td></td><td colspan="3" class="muted" style="font-size:11px;padding-bottom:8px">' +
        esc(v.sadesati) + '</td></tr>';
    }).join('');

    host.innerHTML =
      '<div class="card"><h3>The year ahead \u00b7 ' + year + '</h3>' +
      '<p class="muted">All twelve Moon signs ranked for the year, each with a month-by-month ' +
      'strip and its Saturn status. Computed from the bundled JPL ephemeris, not written by hand.</p>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;margin:8px 0">' +
      '<span><span style="display:inline-block;width:9px;height:9px;background:#15803d;border-radius:2px"></span> Favourable</span>' +
      '<span><span style="display:inline-block;width:9px;height:9px;background:#c9c4d4;border-radius:2px"></span> Steady</span>' +
      '<span><span style="display:inline-block;width:9px;height:9px;background:#c2410c;border-radius:2px"></span> Go slow</span>' +
      '</div>' +
      '<table style="width:100%">' +
      '<tr><td class="k" style="text-align:center">#</td><td class="k">Sign</td>' +
      '<td class="k">Months</td><td class="k">Best</td></tr>' +
      rows + '</table>' +
      '<div class="warn">A Moon-sign forecast describes the weather of the year for everyone ' +
      'born under that sign. Your own chart, with its running dasha, decides how much of that ' +
      'weather reaches you \u2014 two people of the same sign can live the same year very ' +
      'differently. Read it as timing, not as a verdict.</div></div>';
  }

  function build() {
    var sec = el('horoscope');
    if (!sec || el('fchost')) return;
    var host = document.createElement('div');
    host.id = 'fchost';
    sec.appendChild(host);
    render(YEARS[0]);
  }

  function boot() {
    Promise.all([
      fetch('data/rashifal-lang.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      Promise.all(YEARS.map(function (y) {
        return fetch('data/forecast-' + y + '.json')
          .then(function (r) { return r.ok ? r.json() : null; })
          .catch(function () { return null; });
      }))
    ]).then(function (res) {
      if (res[0] && res[0].signs) SIGNS = res[0].signs;
      res[1].forEach(function (d, i) { if (d) DATA[YEARS[i]] = d; });
      if (!Object.keys(DATA).length) return;

      var tries = 0;
      var iv = setInterval(function () {
        if (el('horoscope')) { build(); clearInterval(iv); }
        else if (++tries > 40) clearInterval(iv);
      }, 250);
      window.addEventListener('hashchange', function () { setTimeout(build, 250); });
    }).catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
