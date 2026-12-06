/* Daily Bodh — personal report: birth form and reader.
 *
 * The chart is computed on the server from the date, time and place, then the prose is
 * written from those facts. Nothing is invented in the browser.
 *
 * If the report endpoint is not available, this says so plainly and shows the worked
 * sample instead of pretending to have generated something.
 *
 *   <script src="report-ui.js"></script>
 */
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function sectionCard(s) {
    return '<div class="card" style="margin-top:10px">' +
      '<h3>' + esc(s.title) + '</h3>' +
      '<p style="font-size:13.5px;line-height:1.75">' + esc(s.body) + '</p>' +
      (s.basedOn ? '<div class="muted" style="font-size:11.5px;margin-top:8px;' +
        'padding:7px 10px;background:#faf8fd;border-radius:8px"><strong>Based on:</strong> ' +
        esc(s.basedOn) + '</div>' : '') +
      '</div>';
  }

  function showReport(d, note) {
    var out = el('rpout');
    if (!out) return;
    if (!d || !d.sections || !d.sections.length) {
      out.innerHTML = '<p class="muted">No report came back.</p>';
      return;
    }
    out.innerHTML = (note ? '<p class="muted" style="font-size:12.5px">' + esc(note) + '</p>' : '') +
      d.sections.map(sectionCard).join('') +
      '<div class="warn" style="margin-top:12px">This describes tendencies read from a ' +
      'traditional system. It is not a prediction of events, not medical or financial ' +
      'advice, and not a reason to make a decision you would otherwise avoid. No remedies ' +
      'are sold here.</div>';
  }

  function build() {
    var sec = el('kundli');
    if (!sec || el('rphost')) return;
    var host = document.createElement('div');
    host.id = 'rphost';
    sec.appendChild(host);

    host.innerHTML =
      '<div class="card"><h3>Your personal report</h3>' +
      '<p class="muted">Enter your birth details. The chart is computed first, then the ' +
      'reading is written from those computed facts \u2014 every section names the placement ' +
      'it rests on, so you can check it against your own kundli.</p>' +
      '<label>Date of birth</label><input id="rpDate" type="date">' +
      '<label style="margin-top:8px">Time of birth</label><input id="rpTime" type="time">' +
      '<label style="margin-top:8px">Place \u2014 latitude</label>' +
      '<input id="rpLat" type="number" step="0.0001" placeholder="22.3072">' +
      '<label style="margin-top:8px">Longitude</label>' +
      '<input id="rpLon" type="number" step="0.0001" placeholder="73.1812">' +
      '<p class="muted" style="font-size:11.5px;margin-top:6px">' +
      'Vadodara is 22.3072, 73.1812 \u00b7 Delhi 28.6139, 77.2090 \u00b7 Mumbai 19.0760, 72.8777</p>' +
      '<div style="margin-top:10px"><button class="chip" id="rpGo">Generate</button></div>' +
      '<div id="rpout" style="margin-top:6px"></div>' +
      '<div class="warn">The ascendant needs an exact birth time \u2014 a few minutes moves it. ' +
      'If the time is a guess, read from the Moon instead, which the report also gives.</div>' +
      '</div>';

    el('rpGo').onclick = function () {
      var out = el('rpout');
      var date = el('rpDate').value, time = el('rpTime').value;
      var lat = parseFloat(el('rpLat').value), lon = parseFloat(el('rpLon').value);
      if (!date || !time || isNaN(lat) || isNaN(lon)) {
        out.innerHTML = '<p class="muted">Fill in the date, time and both coordinates.</p>';
        return;
      }
      out.innerHTML = '<p class="muted">Computing the chart\u2026</p>';
      fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: date, time: time, lat: lat, lon: lon, tz: 330 })
      }).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (d) {
        if (d && d.sections && d.sections.length) { showReport(d); return; }
        throw new Error('empty');
      }).catch(function () {
        // The endpoint is not deployed. Show the worked sample rather than nothing,
        // and say clearly that it is a sample.
        fetch('data/reports/sample-2002-12-13.json')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            showReport(d, 'Live generation is not switched on for this deployment. ' +
              'Below is a worked sample for 13-12-2002, 12:06, Vadodara, so you can see ' +
              'the shape and the level of detail.');
          })
          .catch(function () {
            out.innerHTML = '<p class="muted">Could not reach the report service.</p>';
          });
      });
    };
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (el('kundli')) { build(); clearInterval(iv); }
      else if (++tries > 40) clearInterval(iv);
    }, 250);
    window.addEventListener('hashchange', function () { setTimeout(build, 250); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
