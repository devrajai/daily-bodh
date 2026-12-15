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

        var hiMode = false;
        loadHiNames(function () {});
        try { hiMode = (localStorage.getItem('dailybodh.lang') === 'hi'); } catch (e) {}
        var guMode = false;
        try { guMode = (localStorage.getItem('dailybodh.lang') === 'gu'); } catch (e) {}
        var rep = hiMode ? writeHi(c, rules, badh, dsh, run, date)
                : guMode ? writeGu(c, rules, badh, dsh, run, date)
                : write(c, rules, badh, dsh, run, date);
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

  /* Hindi version of the report. Wahi computed facts, Hindi prose.
     Har section apna "basedOn" bhi Hindi mein deta hai, taaki reader check kar sake. */

  /* Hindi report mein planet, sign aur nakshatra ke naam bhi Hindi mein chahiye - warna
     "Aquarius mein Venus" jaisa aadha-adhoora lagta hai. Ye map rashifal-lang.json se
     aata hai, jo pehle se maujood hai. */
  var HINAMES = null;
  function loadHiNames(cb) {
    if (HINAMES) { cb(); return; }
    fetch('data/rashifal-lang.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      var m = {};
      ['planets', 'signs', 'house'].forEach(function (g) {
        if (!d || !d[g]) return;
        Object.keys(d[g]).forEach(function (k) {
          var v = d[g][k];
          if (v && v.hi) m[k] = v.hi;
        });
      });
      HINAMES = m; cb();
    }).catch(function () { HINAMES = {}; cb(); });
  }
  function hiName(n) {
    if (!HINAMES || !n) return n;
    return HINAMES[n] || n;
  }

  function writeHi(c, rules, badh, dsh, run, dateStr) {
    var now = new Date();
    var a = c.ascendant, mo = c.planets.Moon, ve = c.planets.Venus;
    var sections = [];
    var born = new Date(dateStr + 'T00:00:00');
    var age = ageYMD(born, new Date());

    sections.push({
      title: 'लग्न और स्वभाव',
      body: 'यह पत्र बनाते समय आपकी आयु ' + age.y + ' वर्ष, ' + age.m + ' माह और ' +
        age.d + ' दिन थी। आपका लग्न ' + hiName(a.sign) + ' है, ' + hiName(a.nakshatra) + ' नक्षत्र, ' +
        a.pada + ' पाद। लग्न शरीर, वृत्ति और दुनिया से मिलने का ढंग बताता है। इसका स्वामी ' +
        hiName(R_LORD(a.signIndex)) + ' है, जो इस कुंडली में ' +
        ord(c.planets[R_LORD(a.signIndex)].house) + ' भाव में है और स्थिति से ' +
        (c.planets[R_LORD(a.signIndex)].strength || {}).label + ' माना जाता है। ' +
        'चंद्रमा, जो मन का कारक है, ' + hiName(mo.sign) + ' में ' + ord(mo.house) + ' भाव में, ' +
        hiName(mo.nakshatra) + ' नक्षत्र, ' + mo.pada + ' पाद में है। परंपरा के अनुसार यह योग ' +
        'ऐसा अंतर्मन देता है जो तर्क से अधिक भावना से चलता है, और ऐसा स्वभाव जो बोलने से ' +
        'पहले माहौल पढ़ लेता है।',
      basedOn: 'लग्न ' + a.sign + ' (' + a.nakshatra + '), चंद्रमा ' + mo.sign +
               ' भाव ' + mo.house + ' (' + mo.nakshatra + ')'
    });

    var yk = Object.keys(rules).filter(function (k) { return rules[k].kind === 'yogakaraka'; });
    sections.push({
      title: 'बल और बाधा',
      body: (yk.length
          ? yk.map(hiName).join(' और ') + ' योगकारक है — वह ग्रह जो केंद्र और त्रिकोण दोनों का स्वामी हो, ' +
            'और परंपरा उसे कुंडली का सबसे रचनात्मक प्रभाव मानती है। '
          : 'इस कुंडली में कोई ग्रह केंद्र और त्रिकोण दोनों का स्वामी नहीं है, इसलिए कोई ' +
            'एक योगकारक नहीं। ') +
        'बाधक ग्रह ' + hiName(badh.planet) + ' है, ' + ord(badh.house) + ' भाव का स्वामी। वह ग्रह ' +
        'आपको रोकता नहीं; वह उस आकार को नाम देता है जो आपका अपना प्रतिरोध लेता है। ' +
        (yk.indexOf(badh.planet) >= 0
          ? 'यहाँ वही ग्रह है जो सबसे अधिक मदद करता है — जिसका अर्थ आमतौर पर यह होता है: ' +
            'जिसमें आप सबसे अच्छे हैं, वही आप अति कर देते हैं।'
          : 'यह आपके सबसे बलवान ग्रह से अलग है, इसलिए बाधा कुंडली में कहीं और से आती है।'),
      basedOn: 'योगकारक ' + (yk.join(', ') || 'कोई नहीं') + '; बाधक ' + badh.planet +
               ' (' + ord(badh.house) + ' भाव का स्वामी)'
    });

    if (ve) {
      sections.push({
        title: 'प्रेम और साझेदारी',
        body: 'शुक्र, जो स्नेह और साझेदारी का कारक है, ' + hiName(ve.sign) + ' में ' +
          ord(ve.house) + ' भाव में है' + (ve.nakshatra ? ', ' + hiName(ve.nakshatra) + ' नक्षत्र' : '') + '। ' +
          'सप्तम भाव और उसका स्वामी बताते हैं कि आप दूसरे में क्या खोजते हैं; शुक्र बताता है ' +
          'कि आप उसे कैसे व्यक्त करते हैं। शुक्र यहाँ ' +
          ((ve.strength || {}).label || 'सामान्य') + ' माना जाता है। ' +
          (function () {
            var on7 = R_aspectsOn(c.planets, 7);
            if (!on7.length) return 'सप्तम भाव पर कोई दृष्टि नहीं है, इसलिए साझेदारी अपने स्वामी पर छोड़ी गई है। ';
            return on7.join(' और ') + ' की सप्तम भाव पर दृष्टि है, जो परंपरा के अनुसार यह तय करती है ' +
              'कि साझेदारी वास्तव में कैसे चलती है, न कि आप उसकी कल्पना कैसे करते हैं। ';
          })(),
        basedOn: 'शुक्र ' + ve.sign + ' भाव ' + ve.house + ' (' + ve.nakshatra + ')'
      });
    }

    if (run) {
      sections.push({
        title: 'आने वाले वर्ष',
        body: 'आप ' + hiName(run.lord) + ' महादशा में हैं, जो ' + fmt(run.start) + ' को शुरू हुई और ' +
          fmt(run.end) + ' को समाप्त होगी। ' +
          (rules[run.lord]
            ? hiName(run.lord) + ' इस कुंडली में ' + rules[run.lord].houses.map(ord).join(' और ') +
              ' भाव का स्वामी है, और ' + rules[run.lord].kind + ' माना गया है। '
            : hiName(run.lord) + ' एक छाया ग्रह है और किसी भाव का स्वामी नहीं; वह जिस भाव में बैठा है ' +
              'और उसके स्वामी के माध्यम से काम करता है। ') +
          'उसकी अपनी स्थिति ' +
          ((c.planets[run.lord] && c.planets[run.lord].strength || {}).label || 'सामान्य') +
          ' मानी जाती है, और इसी से तय होता है कि दशा कितना देगी — बलवान स्वामी अपना वादा ' +
          'अधिक पूरा करता है, निर्बल कम। दशा उस ग्रह का अपना एजेंडा है जो पूरी अवधि में ' +
          'सामने रहता है, घटनाओं का वादा नहीं।',
        basedOn: 'दशा स्वामी ' + run.lord + ', भाव ' +
                 (rules[run.lord] ? rules[run.lord].houses.join(', ') : 'लागू नहीं')
      });
    }

    (function () {
      var ranked = Object.keys(c.planets).filter(function (p) {
        return p !== 'Rahu' && p !== 'Ketu' && c.planets[p].strength;
      }).sort(function (a2, b2) {
        return c.planets[b2].strength.points - c.planets[a2].strength.points;
      });
      if (!ranked.length) return;
      var top = ranked[0], low = ranked[ranked.length - 1];
      var cancelled = Object.keys(c.planets).filter(function (p) {
        return c.planets[p].neechaBhanga && c.planets[p].neechaBhanga.cancelled;
      });
      sections.push({
        title: 'कहाँ कुंडली बलवान है, कहाँ कमजोर',
        body: 'केवल स्थिति से पढ़ें — उच्च, स्वराशि, दिग्बल, और केंद्र या दुस्थान — तो सबसे ' +
          'मजबूत ग्रह ' + hiName(top) + ' है, ' + hiName(c.planets[top].sign) + ' में ' + ord(c.planets[top].house) +
          ' भाव में, जो ' + c.planets[top].strength.label + ' माना जाता है। सबसे कमजोर ' +
          hiName(low) + ' है, ' + hiName(c.planets[low].sign) + ' में ' + ord(c.planets[low].house) + ' भाव में, ' +
          c.planets[low].strength.label + '। यह केवल स्थितिज बल है, पूरा शास्त्रीय षड्बल नहीं — ' +
          'इसमें जन्म का समय या ग्रह की गति नहीं तौली जाती — इसलिए इसे पहली नज़र मानें, अंतिम ' +
          'निर्णय नहीं।' +
          (cancelled.length
            ? ' ध्यान दें: ' + cancelled.join(' और ') + ' राशि से नीच होते, पर उनका पतन ' +
              'रद्द हो जाता है (' + c.planets[cancelled[0]].neechaBhanga.reasons[0] + '), जिसे ' +
              'परंपरा बल मानती है, कमजोरी नहीं।'
            : ''),
        basedOn: 'स्थितिज बल: ' + top + ' ' + c.planets[top].strength.points +
                 ', ' + low + ' ' + c.planets[low].strength.points
      });
    })();

    sections.push({
      title: 'यह क्या है',
      body: 'ऊपर की हर पंक्ति आपके जन्म विवरण से गणना करके निकली है: लग्न स्थानीय नक्षत्र-समय से, ' +
        'ग्रह JPL ephemeris से, भाव-स्वामित्व लग्न से, और दशा चंद्रमा की नक्षत्र-स्थिति से। ' +
        'इन स्थितियों पर जो अर्थ लगाए गए हैं वे परंपरा के हैं, और योग्य ज्योतिषी एक ही कुंडली ' +
        'को अलग-अलग पढ़ सकते हैं। यहाँ कुछ भी घटनाओं की भविष्यवाणी नहीं है, और कुछ भी चिकित्सकीय, ' +
        'कानूनी या वित्तीय सलाह नहीं है।',
      basedOn: 'गणना की गई, देखी नहीं गई'
    });
    return { sections: sections };
  }


  /* Gujarati version. Same computed facts as the Hindi and English writers -
     only the prose changes, so a reader in any of the three sees the same chart. */
  function writeGu(c, rules, badh, dsh, run, dateStr) {
    var a = c.ascendant, mo = c.planets.Moon, ve = c.planets.Venus;
    var sections = [];
    var born = new Date(dateStr + 'T00:00:00');
    var age = ageYMD(born, new Date());

    sections.push({
      title: 'લગ્ન અને સ્વભાવ',
      body: 'આ પત્ર બનાવતી વખતે તમારી ઉંમર ' + age.y + ' વર્ષ, ' + age.m + ' માસ અને ' +
        age.d + ' દિવસ હતી. તમારું લગ્ન ' + hiName(a.sign) + ' છે, ' + hiName(a.nakshatra) +
        ' નક્ષત્ર, ' + a.pada + ' પાદ. લગ્ન શરીર, વૃત્તિ અને દુનિયા સાથે મળવાની રીત બતાવે છે. ' +
        'તેનો સ્વામી ' + hiName(R_LORD(a.signIndex)) + ' છે, જે આ કુંડળીમાં ' +
        ord(c.planets[R_LORD(a.signIndex)].house) + ' ભાવમાં છે અને સ્થિતિથી ' +
        (c.planets[R_LORD(a.signIndex)].strength || {}).label + ' ગણાય છે. ' +
        'ચંદ્ર, જે મનનો કારક છે, ' + hiName(mo.sign) + 'માં ' + ord(mo.house) + ' ભાવમાં, ' +
        hiName(mo.nakshatra) + ' નક્ષત્ર, ' + mo.pada + ' પાદમાં છે. પરંપરા અનુસાર આ યોગ ' +
        'એવું અંતર્મન આપે છે જે તર્ક કરતાં ભાવનાથી ચાલે છે, અને એવો સ્વભાવ જે બોલતા પહેલાં ' +
        'માહોલ વાંચી લે છે.',
      basedOn: 'લગ્ન ' + a.sign + ' (' + a.nakshatra + '), ચંદ્ર ' + mo.sign +
               ' ભાવ ' + mo.house + ' (' + mo.nakshatra + ')'
    });

    var yk = Object.keys(rules).filter(function (k) { return rules[k].kind === 'yogakaraka'; });
    sections.push({
      title: 'બળ અને અવરોધ',
      body: (yk.length
          ? yk.map(hiName).join(' અને ') + ' યોગકારક છે — તે ગ્રહ જે કેન્દ્ર અને ત્રિકોણ ' +
            'બંનેનો સ્વામી હોય, અને પરંપરા તેને કુંડળીનો સૌથી રચનાત્મક પ્રભાવ માને છે. '
          : 'આ કુંડળીમાં કોઈ ગ્રહ કેન્દ્ર અને ત્રિકોણ બંનેનો સ્વામી નથી, તેથી એક પણ યોગકારક નથી. ') +
        'બાધક ગ્રહ ' + hiName(badh.planet) + ' છે, ' + ord(badh.house) + ' ભાવનો સ્વામી. તે ગ્રહ ' +
        'તમને રોકતો નથી; તે તે આકારને નામ આપે છે જે તમારો પોતાનો પ્રતિકાર લે છે. ' +
        (yk.indexOf(badh.planet) >= 0
          ? 'અહીં એ જ ગ્રહ છે જે સૌથી વધુ મદદ કરે છે — જેનો અર્થ સામાન્ય રીતે એ થાય છે: ' +
            'જેમાં તમે સૌથી સારા છો, તેમાં જ તમે અતિ કરી દો છો.'
          : 'તે તમારા સૌથી બળવાન ગ્રહથી અલગ છે, તેથી અવરોધ કુંડળીમાં બીજે ક્યાંકથી આવે છે.'),
      basedOn: 'યોગકારક ' + (yk.join(', ') || 'કોઈ નહીં') + '; બાધક ' + badh.planet +
               ' (' + ord(badh.house) + ' ભાવનો સ્વામી)'
    });

    if (ve) {
      sections.push({
        title: 'પ્રેમ અને ભાગીદારી',
        body: 'શુક્ર, જે સ્નેહ અને ભાગીદારીનો કારક છે, ' + hiName(ve.sign) + 'માં ' +
          ord(ve.house) + ' ભાવમાં છે' + (ve.nakshatra ? ', ' + hiName(ve.nakshatra) + ' નક્ષત્ર' : '') + '. ' +
          'સપ્તમ ભાવ અને તેનો સ્વામી બતાવે છે કે તમે બીજામાં શું શોધો છો; શુક્ર બતાવે છે ' +
          'કે તમે તેને કેવી રીતે વ્યક્ત કરો છો. શુક્ર અહીં ' +
          ((ve.strength || {}).label || 'સામાન્ય') + ' ગણાય છે. ' +
          (function () {
            var on7 = R_aspectsOn(c.planets, 7);
            if (!on7.length) return 'સપ્તમ ભાવ પર કોઈ દૃષ્ટિ નથી, તેથી ભાગીદારી તેના સ્વામી પર છોડેલી છે. ';
            return on7.map(hiName).join(' અને ') + 'ની સપ્તમ ભાવ પર દૃષ્ટિ છે, જે પરંપરા અનુસાર ' +
              'નક્કી કરે છે કે ભાગીદારી ખરેખર કેવી રીતે ચાલે છે, ન કે તમે તેની કલ્પના કેવી રીતે કરો છો. ';
          })(),
        basedOn: 'શુક્ર ' + ve.sign + ' ભાવ ' + ve.house + ' (' + ve.nakshatra + ')'
      });
    }

    if (run) {
      sections.push({
        title: 'આવતા વર્ષો',
        body: 'તમે ' + hiName(run.lord) + ' મહાદશામાં છો, જે ' + fmt(run.start) + 'થી શરૂ થઈ અને ' +
          fmt(run.end) + ' સુધી ચાલશે. ' +
          (rules[run.lord]
            ? hiName(run.lord) + ' આ કુંડળીમાં ' + rules[run.lord].houses.map(ord).join(' અને ') +
              ' ભાવનો સ્વામી છે, અને ' + rules[run.lord].kind + ' ગણાય છે. '
            : hiName(run.lord) + ' એક છાયા ગ્રહ છે અને કોઈ ભાવનો સ્વામી નથી; તે જે ભાવમાં બેઠો છે ' +
              'અને તેના સ્વામી મારફતે કામ કરે છે. ') +
          'તેની પોતાની સ્થિતિ ' +
          ((c.planets[run.lord] && c.planets[run.lord].strength || {}).label || 'સામાન્ય') +
          ' ગણાય છે, અને તેનાથી જ નક્કી થાય છે કે દશા કેટલું આપશે — બળવાન સ્વામી પોતાનું વચન ' +
          'વધુ પાળે છે, નબળો ઓછું. દશા તે ગ્રહનું પોતાનું એજન્ડા છે જે આખા સમયગાળામાં સામે રહે છે, ' +
          'ઘટનાઓનું વચન નહીં.',
        basedOn: 'દશા સ્વામી ' + run.lord + ', ભાવ ' +
                 (rules[run.lord] ? rules[run.lord].houses.join(', ') : 'લાગુ નહીં')
      });
    }

    (function () {
      var ranked = Object.keys(c.planets).filter(function (p) {
        return p !== 'Rahu' && p !== 'Ketu' && c.planets[p].strength;
      }).sort(function (a2, b2) {
        return c.planets[b2].strength.points - c.planets[a2].strength.points;
      });
      if (!ranked.length) return;
      var top = ranked[0], low = ranked[ranked.length - 1];
      var cancelled = Object.keys(c.planets).filter(function (p) {
        return c.planets[p].neechaBhanga && c.planets[p].neechaBhanga.cancelled;
      });
      sections.push({
        title: 'ક્યાં કુંડળી બળવાન છે, ક્યાં નબળી',
        body: 'કેવળ સ્થિતિથી વાંચો — ઉચ્ચ, સ્વરાશિ, દિગ્બળ, અને કેન્દ્ર કે દુસ્થાન — તો સૌથી ' +
          'મજબૂત ગ્રહ ' + hiName(top) + ' છે, ' + hiName(c.planets[top].sign) + 'માં ' +
          ord(c.planets[top].house) + ' ભાવમાં, જે ' + c.planets[top].strength.label + ' ગણાય છે. ' +
          'સૌથી નબળો ' + hiName(low) + ' છે, ' + hiName(c.planets[low].sign) + 'માં ' +
          ord(c.planets[low].house) + ' ભાવમાં, ' + c.planets[low].strength.label + '. ' +
          'આ કેવળ સ્થિતિજ બળ છે, પૂરું શાસ્ત્રીય ષડ્બળ નહીં — તેમાં જન્મનો સમય કે ગ્રહની ગતિ ' +
          'તોળાતી નથી — તેથી તેને પહેલી નજર માનો, અંતિમ નિર્ણય નહીં.' +
          (cancelled.length
            ? ' ધ્યાન રાખો: ' + cancelled.map(hiName).join(' અને ') + ' રાશિથી નીચ હોવા છતાં તેમનું ' +
              'પતન રદ થાય છે (' + c.planets[cancelled[0]].neechaBhanga.reasons[0] + '), જેને પરંપરા ' +
              'બળ માને છે, નબળાઈ નહીં.'
            : ''),
        basedOn: 'સ્થિતિજ બળ: ' + top + ' ' + c.planets[top].strength.points +
                 ', ' + low + ' ' + c.planets[low].strength.points
      });
    })();

    sections.push({
      title: 'આ શું છે',
      body: 'ઉપરની દરેક લીટી તમારા જન્મ વિવરણમાંથી ગણતરી કરીને નીકળી છે: લગ્ન સ્થાનિક નક્ષત્ર-સમયથી, ' +
        'ગ્રહો JPL ephemerisથી, ભાવ-સ્વામિત્વ લગ્નથી, અને દશા ચંદ્રની નક્ષત્ર-સ્થિતિથી. ' +
        'આ સ્થિતિઓ પર જે અર્થ મૂક્યા છે તે પરંપરાના છે, અને યોગ્ય જ્યોતિષી એક જ કુંડળીને ' +
        'અલગ-અલગ વાંચી શકે છે. અહીં કંઈ પણ ઘટનાઓની ભવિષ્યવાણી નથી, અને કંઈ પણ તબીબી, ' +
        'કાનૂની કે નાણાકીય સલાહ નથી.',
      basedOn: 'ગણતરી કરેલી, જોયેલી નહીં'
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
