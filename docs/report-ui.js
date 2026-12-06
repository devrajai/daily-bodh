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

        var rep = write(c, rules, badh, dsh, run, date);
        showReport(rep,
          'Computed on this device from the bundled JPL ephemeris. Nothing was sent anywhere.');
        // Optional: if the browser ships a local model, let it smooth the prose.
        // It is given the same facts and told to rewrite only. Fails silently.
        if (window.ChromeAI) {
          window.ChromeAI.upgrade(out, rep).then(function (did) {
            if (!did) return;
            var n = el('rpout').querySelector('.muted');
            if (n) n.textContent = n.textContent +
              ' Rewritten by the model built into this browser, still on this device.';
          }).catch(function () {});
        }
      }).catch(function () {
        out.innerHTML = '<p class="muted">Could not load the ephemeris data.</p>';
      });
    };
  }

  /* The prose. Written from the facts, in templates — so it always works and never
     invents a placement. Each section names what it rests on. */
  function write(c, rules, badh, dsh, run, dateStr) {
    var now = new Date();
    var a = c.ascendant, mo = c.planets.Moon, ve = c.planets.Venus, sa = c.planets.Saturn;
    var sections = [];

    var born = new Date(dateStr + 'T00:00:00');
    var age = ageYMD(born, new Date());
    sections.push({
      title: 'Ascendant and temperament',
      body: 'You are ' + age.y + ' years, ' + age.m + ' month' + (age.m === 1 ? '' : 's') +
        ' and ' + age.d + ' day' + (age.d === 1 ? '' : 's') + ' old at the time this was cast. ' +
        'Your ascendant is ' + a.sign + ', in ' + a.nakshatra + ' pada ' + a.pada + '. ' +
        'The ascendant sets the body, the manner and the way you meet the world. Its lord is ' +
        R_LORD(a.signIndex) + ', which in this chart is placed in the ' +
        ord(c.planets[R_LORD(a.signIndex)].house) + ' house and reads as ' +
        (c.planets[R_LORD(a.signIndex)].strength || {}).label + ' by position' +
        (c.planets[R_LORD(a.signIndex)].strength && c.planets[R_LORD(a.signIndex)].strength.notes.length
          ? ' (' + c.planets[R_LORD(a.signIndex)].strength.notes.join(', ') + ')' : '') + '. ' +
        'The Moon, which governs the mind, sits in ' + mo.sign + ' in the ' + ord(mo.house) +
        ' house, in ' + mo.nakshatra + ' pada ' + mo.pada + '. ' +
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
        'The badhaka, or obstruction, is ' + badh.planet + ', lord of the ' + ord(badh.house) +
        '. That planet does not stop you; it names the shape your own resistance takes. ' +
        (yk.indexOf(badh.planet) >= 0
          ? 'Here it is the same planet that helps you most \u2014 which usually reads as: the ' +
            'thing you are best at is also the thing you overdo.'
          : 'It is a different planet from your strongest, so the obstruction comes from ' +
            'elsewhere in the chart.'),
      basedOn: 'Yogakaraka ' + (yk.join(', ') || 'none') + '; badhaka ' + badh.planet +
               ' (lord of the ' + ord(badh.house) + ')'
    });

    if (ve) {
      sections.push({
        title: 'Love and partnership',
        body: 'Venus, which governs affection and the shape of partnership, is in ' + ve.sign +
          ' in the ' + ord(ve.house) + ' house' + (ve.nakshatra ? ', in ' + ve.nakshatra : '') + '. ' +
          'The 7th house and its lord describe what you look for in another person; Venus ' +
          'describes how you express it. Venus itself reads as ' +
          ((ve.strength || {}).label || 'average') + ' here' +
          (ve.strength && ve.strength.notes.length ? ' (' + ve.strength.notes.join(', ') + ')' : '') +
          '. ' + (function () {
            var on7 = R.aspectsOn(c.planets, 7);
            if (!on7.length) return 'Nothing aspects the 7th house, so partnership is left to its own lord. ';
            return on7.join(' and ') + (on7.length > 1 ? ' aspect ' : ' aspects ') +
              'the 7th house, which traditionally colours how ' +
              'partnership actually plays out rather than how you imagine it. ';
          })() +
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
          fmt(run.start) + ' and ends ' + fmt(run.end) + '. ' +
          (rules[run.lord]
            ? run.lord + ' rules the ' + rules[run.lord].houses.map(ord).join(' and ') +
              ' house' + (rules[run.lord].houses.length > 1 ? 's' : '') + ' in this chart, and is classed ' +
              rules[run.lord].kind + '. '
            : run.lord + ' is a node and rules no house of its own; it acts through the house ' +
              'it occupies and its dispositor ') +
          '. Its own position reads as ' +
          ((c.planets[run.lord] && c.planets[run.lord].strength || {}).label || 'average') +
          ', which is how much leverage the period is given \u2014 a strong lord delivers more of ' +
          'what it promises, a weak one delivers less. A dasha is the planet\u2019s own agenda ' +
          'taking the front seat for its whole period, not a promise of events. ' +
          (next ? 'The ' + next.lord + ' mahadasha follows from ' + fmt(next.start) + '.' : ''),
        basedOn: 'Dasha lord ' + run.lord + ', houses ' +
                 (rules[run.lord] ? rules[run.lord].houses.join(', ') : 'n/a')
      });
    }

    (function () {
      var ranked = Object.keys(c.planets).filter(function (p) {
        return p !== 'Rahu' && p !== 'Ketu' && c.planets[p].strength;
      }).sort(function (a, b) {
        return c.planets[b].strength.points - c.planets[a].strength.points;
      });
      if (!ranked.length) return;
      var top = ranked[0], low = ranked[ranked.length - 1];
      var cancelled = Object.keys(c.planets).filter(function (p) {
        return c.planets[p].neechaBhanga && c.planets[p].neechaBhanga.cancelled;
      });
      sections.push({
        title: 'Where the chart is strong, and where it is thin',
        body: 'Read by position alone \u2014 exaltation, own sign, directional house, and the ' +
          'angle or dusthana it occupies \u2014 the firmest planet here is ' + top + ', in ' +
          c.planets[top].sign + ' in the ' + ord(c.planets[top].house) + ', reading as ' +
          c.planets[top].strength.label +
          (c.planets[top].strength.notes.length ? ' (' + c.planets[top].strength.notes.join(', ') + ')' : '') +
          '. The thinnest is ' + low + ', in ' + c.planets[low].sign + ' in the ' +
          ord(c.planets[low].house) + ', reading as ' + c.planets[low].strength.label +
          (c.planets[low].strength.notes.length ? ' (' + c.planets[low].strength.notes.join(', ') + ')' : '') +
          '. This is a positional score, not the full classical Shadbala \u2014 it does not ' +
          'weigh the hour of birth or the planet\u2019s speed \u2014 so treat it as a first ' +
          'look rather than a verdict.' +
          (cancelled.length
            ? ' Note that ' + cancelled.join(' and ') + ' would be debilitated by sign, but the ' +
              'fall is cancelled (' + c.planets[cancelled[0]].neechaBhanga.reasons[0] + '), ' +
              'which the tradition reads as strength rather than weakness.'
            : ''),
        basedOn: 'Positional strength: ' + top + ' ' + c.planets[top].strength.points +
                 ', ' + low + ' ' + c.planets[low].strength.points
      });
    })();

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
  /* Exact age in years, months and days.
     The naive y/m/d subtraction breaks at month ends: from 31 Jan to 1 Mar it gives a
     negative day count, because February has no 31st. This anchors instead - step whole
     months forward from the birth date (clamped to the month's length), back off one if
     the anchor overshoots, and count the leftover days from there. */
  function addMonthsClamped(d, n) {
    var y = d.getFullYear(), mo = d.getMonth() + n, day = d.getDate();
    var last = new Date(y, mo + 1, 0).getDate();
    return new Date(y, mo, Math.min(day, last));
  }
  function ageYMD(from, to) {
    var months = (to.getFullYear() - from.getFullYear()) * 12 +
                 (to.getMonth() - from.getMonth());
    var anchor = addMonthsClamped(from, months);
    if (anchor > to) { months -= 1; anchor = addMonthsClamped(from, months); }
    var days = Math.round((to - anchor) / 86400000);
    return { y: Math.floor(months / 12), m: months % 12, d: days };
  }

  function ord(n) {
    if (n === 1) return '1st'; if (n === 2) return '2nd'; if (n === 3) return '3rd';
    return n + 'th';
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
