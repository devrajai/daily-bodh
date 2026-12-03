/* Daily Bodh — is today good for me?
 *
 * Combines Tarabala (from your birth nakshatra against today's) and Chandrabala
 * (from your Moon sign against today's Moon) into one reading, with every part
 * shown so you can see where the number came from. Also shows today's Rahu Kaal,
 * Yamaganda and Gulika.
 *
 * Needs a saved profile. If there is none, it says so and links to the form.
 *
 * Appends to the Today section.
 *   <script src="today-score.js"></script>
 */
(function () {
  'use strict';

  var PKEY = 'dailybodh.profile.v1';
  var DKEY = 'dailybodh.dasha.v1';
  var IDX = 'data/today-index.json';

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function load(k) {
    try { var r = localStorage.getItem(k); return r ? JSON.parse(r) : null; }
    catch (e) { return null; }
  }
  function ymd(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function mins(hhmm) {
    if (!hhmm || hhmm.indexOf(':') < 0) return null;
    var p = hhmm.split(':');
    return (+p[0]) * 60 + (+p[1]);
  }

  var NAMES = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
    'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra',
    'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha',
    'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];

  var SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

  /* The nine taras, in order, with their quality. */
  var TARA = [
    { n: 'Janma', q: 0, note: 'Your own star. The body is sensitive; not a day for strain.' },
    { n: 'Sampat', q: 2, note: 'Wealth and gain. Good for money matters and acquisition.' },
    { n: 'Vipat', q: -2, note: 'Danger. Avoid risk and confrontation.' },
    { n: 'Kshema', q: 2, note: 'Wellbeing and safety. Good for anything that needs to hold.' },
    { n: 'Pratyari', q: -2, note: 'Obstacle. Things meet resistance; expect delay.' },
    { n: 'Sadhaka', q: 2, note: 'Achievement. Good for pursuing a goal.' },
    { n: 'Vadha', q: -2, note: 'The hardest tara. Avoid beginnings and travel.' },
    { n: 'Mitra', q: 2, note: 'Friend. Support arrives; good for agreement.' },
    { n: 'Ati-Mitra', q: 2, note: 'Great friend. The best of the nine for most things.' }
  ];

  function taraFor(birthNak, todayNak) {
    var count = ((todayNak - birthNak + 27) % 27) + 1;
    var t = ((count - 1) % 9) + 1;
    return { num: t, name: TARA[t - 1].n, q: TARA[t - 1].q, note: TARA[t - 1].note };
  }

  /* Moon sign from the nakshatra midpoint. Exact to within a few hours of a
     sign change, which is the honest limit of deriving it from the star alone. */
  function moonSignOf(nakNum) {
    var mid = (nakNum - 0.5) * (360 / 27);
    return Math.floor(mid / 30) % 12;
  }

  function chandraFor(natalSignIdx, todaySignIdx) {
    var house = ((todaySignIdx - natalSignIdx + 12) % 12) + 1;
    var good = [1, 3, 6, 7, 10, 11], bad = [4, 8, 12];
    var q = good.indexOf(house) >= 0 ? 2 : (bad.indexOf(house) >= 0 ? -2 : 0);
    var label = good.indexOf(house) >= 0 ? 'favourable'
      : (bad.indexOf(house) >= 0 ? 'unfavourable' : 'mixed');
    return { house: house, q: q, label: label };
  }

  function inWindow(nowMin, win) {
    if (!win || win.indexOf('-') < 0) return false;
    var p = win.split('-');
    var a = mins(p[0]), b = mins(p[1]);
    if (a == null || b == null) return false;
    return nowMin >= a && nowMin < b;
  }

  function band(score) {
    if (score >= 4) return { n: 5, t: 'Very favourable' };
    if (score >= 2) return { n: 4, t: 'Favourable' };
    if (score >= 0) return { n: 3, t: 'Mixed' };
    if (score >= -2) return { n: 2, t: 'Unfavourable' };
    return { n: 1, t: 'Difficult' };
  }

  function stars(n) {
    var s = '';
    for (var i = 0; i < 5; i++) s += (i < n ? '\u2605' : '\u2606');
    return s;
  }

  function render(idx) {
    var host = el('scorehost');
    if (!host) return;

    var prof = load(PKEY) || {};
    var dash = load(DKEY) || {};
    var today = idx.days.filter(function (d) { return d.d === ymd(new Date()); })[0];

    if (!today) {
      host.innerHTML = '<div class="card"><h3>Is today good for me?</h3>' +
        '<p class="muted">Today\u2019s panchang data is not in the bundle yet \u2014 it covers ' +
        esc(idx.from) + ' to ' + esc(idx.to) + '.</p></div>';
      return;
    }

    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var nakName = NAMES[today.n - 1] || '';

    var parts = [];
    var score = 0;

    /* Tarabala — needs a birth nakshatra. */
    var tb = null;
    if (typeof dash.nak === 'number') {
      tb = taraFor(dash.nak + 1, today.n);
      score += tb.q;
      parts.push({
        h: 'Tarabala \u00b7 ' + tb.name,
        v: tb.q > 0 ? '+2' : (tb.q < 0 ? '\u22122' : '0'),
        p: 'Counted from your birth nakshatra (' + esc(NAMES[dash.nak]) + ') to today\u2019s (' +
           esc(nakName) + '). ' + esc(tb.note)
      });
    } else {
      parts.push({
        h: 'Tarabala \u00b7 not available',
        v: '\u2014',
        p: 'Add your birth nakshatra in the dasha timeline on the Kundli tab and this will fill in.'
      });
    }

    /* Chandrabala — needs a Moon sign. */
    var cb = null;
    if (prof.rashi && SIGNS.indexOf(prof.rashi) >= 0) {
      cb = chandraFor(SIGNS.indexOf(prof.rashi), moonSignOf(today.n));
      score += cb.q;
      parts.push({
        h: 'Chandrabala \u00b7 ' + cb.label,
        v: cb.q > 0 ? '+2' : (cb.q < 0 ? '\u22122' : '0'),
        p: 'Today the Moon is in ' + esc(SIGNS[moonSignOf(today.n)]) + ', which is the ' +
           cb.house + 'th from your Moon in ' + esc(prof.rashi) + '.'
      });
    } else {
      parts.push({
        h: 'Chandrabala \u00b7 not available',
        v: '\u2014',
        p: 'Add your Moon sign in the profile card above and this will fill in.'
      });
    }

    /* Rahu Kaal right now. */
    var rahuNow = inWindow(nowMin, today.r);
    if (rahuNow) {
      score -= 1;
      parts.push({ h: 'Rahu Kaal \u00b7 active now', v: '\u22121',
        p: 'It is ' + esc(window.DB ? DB.fmtWindow(today.r) : today.r) + ' right now. Traditionally avoided for beginnings.' });
    } else {
      parts.push({ h: 'Rahu Kaal', v: '0',
        p: 'Today\u2019s window is ' + esc(window.DB ? DB.fmtWindow(today.r) : today.r) + '. It is not active at this moment.' });
    }

    var b = band(score);
    var windows = [
      ['Rahu Kaal', today.r, inWindow(nowMin, today.r)],
      ['Yamaganda', today.y, inWindow(nowMin, today.y)],
      ['Gulika', today.g, inWindow(nowMin, today.g)]
    ].map(function (w) {
      return '<tr' + (w[2] ? ' style="background:#fdf2f2;font-weight:700"' : '') + '>' +
        '<td class="k" style="width:36%">' + esc(w[0]) + '</td>' +
        '<td>' + esc(w[1]) + (w[2] ? ' \u2014 <span style="color:#b91c1c">now</span>' : '') + '</td></tr>';
    }).join('');

    host.innerHTML =
      '<div class="card"><h3>Is today good for me?</h3>' +
      '<p class="muted">' + (window.DB ? DB.fmtDate(now) : '') +
      ' \u00b7 Moon in ' + esc(nakName) + '</p>' +
      '<div style="text-align:center;padding:10px 0">' +
      '<div style="font-size:26px;color:var(--accent);letter-spacing:3px">' + stars(b.n) + '</div>' +
      '<div style="font-size:15px;font-weight:700;margin-top:4px">' + esc(b.t) + '</div></div>' +
      parts.map(function (p) {
        return '<div style="padding:8px 0;border-bottom:1px solid #f2f0f6">' +
          '<div style="display:flex;justify-content:space-between;gap:10px">' +
          '<strong style="font-size:13px">' + esc(p.h) + '</strong>' +
          '<span class="muted" style="font-size:13px">' + esc(p.v) + '</span></div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:2px">' + esc(p.p) + '</div></div>';
      }).join('') +
      '<h4 style="margin-top:12px">Inauspicious windows today</h4>' +
      '<table>' + windows + '</table>' +
      '<p class="muted" style="margin-top:8px;font-size:12px">Sunrise ' + esc(today.sr) +
      ' \u00b7 sunset ' + esc(today.ss) + ' \u00b7 computed for ' + esc(idx.location) + '</p>' +
      '<div class="warn">This combines two traditional day-quality measures. It is a reading of the ' +
      'calendar, not a forecast about your day \u2014 a low score is not a warning, and a high one is ' +
      'not a promise. The Moon sign here is derived from the nakshatra, so it can be off by a few ' +
      'hours around a sign change.</div></div>';
  }

  function attach() {
    var sec = el('today') || el('home') || document.querySelector('section');
    if (!sec) return;
    var host = el('scorehost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'scorehost';
      /* after the profile card, which inserts itself at the top */
      var pf = el('pfhost');
      if (pf && pf.nextSibling) sec.insertBefore(host, pf.nextSibling);
      else if (pf) sec.appendChild(host);
      else sec.insertBefore(host, sec.firstChild);
    }
    if (host.innerHTML.trim()) return;

    fetch(IDX).then(function (r) { return r.json(); }).then(render).catch(function () {
      host.innerHTML = '<div class="card"><h3>Is today good for me?</h3>' +
        '<p class="muted">Could not load today\u2019s data. Check your connection \u2014 this card ' +
        'is the one thing on the Today tab that needs it.</p></div>';
    });
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (el('today') || el('home') || document.querySelector('section')) {
        attach(); clearInterval(iv);
      } else if (++tries > 40) clearInterval(iv);
    }, 250);
    window.addEventListener('hashchange', function () { setTimeout(attach, 200); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
