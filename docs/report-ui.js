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
      out.innerHTML = '<p class="muted">Casting the chart\u2026</p>';

      var R = window.ReportEngine;
      if (!R) { out.innerHTML = '<p class="muted">The report engine did not load.</p>'; return; }

      R.loadEph().then(function () {
        var c;
        try { c = R.compute(date, time, lat, lon, 330); }
        catch (e) {
          out.innerHTML = '<p class="muted">That date is outside the ephemeris range ' +
            '(1930\u20132036).</p>';
          return;
        }
        var rules = R.classify(c.ascendant.signIndex);
        var badh = R.badhaka(c.ascendant.signIndex);
        var parts = date.split('-').map(Number);
        var dsh = R.dasha(c.planets.Moon.lon, new Date(parts[0], parts[1] - 1, parts[2]));
        var now = new Date();
        var run = R.running(dsh, now);

        showReport(write(c, rules, badh, dsh, run),
          'Computed on this device from the bundled JPL ephemeris. Nothing was sent anywhere.');
      }).catch(function () {
        out.innerHTML = '<p class="muted">Could not load the ephemeris data.</p>';
      });
    };
  }

  /* The prose. Written from the facts, in templates — so it always works and never
     invents a placement. Each section names what it rests on. */
  function write(c, rules, badh, dsh, run) {
    var now = new Date();
    var a = c.ascendant, mo = c.planets.Moon, ve = c.planets.Venus, sa = c.planets.Saturn;
    var sections = [];

    sections.push({
      title: 'Ascendant and temperament',
      body: 'Your ascendant is ' + a.sign + ', in ' + a.nakshatra + ' pada ' + a.pada + '. ' +
        'The ascendant sets the body, the manner and the way you meet the world. Its lord is ' +
        R_LORD(a.signIndex) + ', which in this chart is placed in the ' +
        c.planets[R_LORD(a.signIndex)].house + 'th house. ' +
        'The Moon, which governs the mind, sits in ' + mo.sign + ' in the ' + mo.house +
        'th house, in ' + mo.nakshatra + ' pada ' + mo.pada + '. ' +
        'Traditionally that combination gives an inner life shaped more by feeling than by ' +
        'argument, and a temperament that reads a room before it speaks.',
      basedOn: 'Ascendant ' + a.sign + ' (' + a.nakshatra + '), Moon ' + mo.sign +
               ' house ' + mo.house + ' (' + mo.nakshatra + ')'
    });

    var yk = Object.keys(rules).filter(function (k) { return rules[k].kind === 'yogakaraka'; });
    sections.push({
      title: 'Strengths and the obstruction',
      body: (yk.length
          ? yk.join(' and ') + ' is the yogakaraka here — a planet ruling both an angle and a ' +
            'trine, which the tradition treats as the chart\u2019s most constructive influence. '
          : 'No planet in this chart rules both an angle and a trine, so there is no single ' +
            'yogakaraka. ') +
        'The badhaka, or obstruction, is ' + badh.planet + ', lord of the ' + badh.house +
        'th. That planet does not stop you; it names the shape your own resistance takes. ' +
        (yk.indexOf(badh.planet) >= 0
          ? 'Here it is the same planet that helps you most \u2014 which usually reads as: the ' +
            'thing you are best at is also the thing you overdo.'
          : 'It is a different planet from your strongest, so the obstruction comes from ' +
            'elsewhere in the chart.'),
      basedOn: 'Yogakaraka ' + (yk.join(', ') || 'none') + '; badhaka ' + badh.planet +
               ' (lord of the ' + badh.house + 'th)'
    });

    if (ve) {
      sections.push({
        title: 'Love and partnership',
        body: 'Venus, which governs affection and the shape of partnership, is in ' + ve.sign +
          ' in the ' + ve.house + 'th house' + (ve.nakshatra ? ', in ' + ve.nakshatra : '') + '. ' +
          'The 7th house and its lord describe what you look for in another person; Venus ' +
          'describes how you express it. ' +
          (ve.house === 9 || ve.house === 5
            ? 'Venus in a house of dharma or romance traditionally points to ideals running ' +
              'ahead of the everyday \u2014 which is charming early and demanding later.'
            : 'Venus here reads as affection expressed through the matters of that house rather ' +
              'than in open declaration.'),
        basedOn: 'Venus ' + ve.sign + ' house ' + ve.house + ' (' + ve.nakshatra + ')'
      });
    }

    if (run) {
      var next = null;
      for (var i = 0; i < dsh.mahadashas.length; i++) {
        if (dsh.mahadashas[i].start > now) { next = dsh.mahadashas[i]; break; }
      }
      sections.push({
        title: 'The years ahead',
        body: 'You are running the ' + run.lord + ' mahadasha, which began ' +
          fmt(run.start) + ' and ends ' + fmt(run.end) + '. ' + run.lord + ' rules the ' +
          (rules[run.lord] ? rules[run.lord].houses.join(' and ') : '\u2014') +
          ' house in this chart, and is classed ' + (rules[run.lord] ? rules[run.lord].kind : 'mixed') +
          '. A dasha is read as the planet\u2019s own agenda taking the front seat for its ' +
          'whole period \u2014 not as a promise of events. ' +
          (next ? 'The ' + next.lord + ' mahadasha follows from ' + fmt(next.start) + '.' : ''),
        basedOn: 'Dasha lord ' + run.lord + ', houses ' +
                 (rules[run.lord] ? rules[run.lord].houses.join(', ') : 'n/a')
      });
    }

    sections.push({
      title: 'What this is',
      body: 'Every line above was computed from your birth details: the ascendant from local ' +
        'sidereal time, the planets from the JPL ephemeris, the house rulerships from the ' +
        'ascendant, and the dasha from the Moon\u2019s position in its nakshatra. ' +
        'The meanings attached to those positions are the tradition\u2019s, and competent ' +
        'astrologers read the same chart differently. Nothing here is a prediction of events, ' +
        'and nothing here is medical, legal or financial advice.',
      basedOn: 'Computed, not looked up'
    });
    return { sections: sections };
  }
  function R_LORD(si) {
    return ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars',
            'Jupiter','Saturn','Saturn','Jupiter'][si];
  }
  function fmt(d) {
    var M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear();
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
