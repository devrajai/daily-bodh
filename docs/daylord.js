/* Daily Bodh — the day's ruler and where the Moon is.
 *
 * The weekday lord with its colour, mantra and theme, plus today's Moon sign in
 * words and what the tradition says each Moon sign suits. A small daily habit
 * card, and the one thing on the site that changes every morning.
 *
 * Appends to the Panchang tab.
 *   <script src="daylord.js"></script>
 */
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var LORDS = [
    { day: 'Sunday', planet: 'Sun', sk: '\u0938\u0942\u0930\u094d\u092f', colour: 'Red and orange',
      mantra: 'Om Suryaya Namah', theme: 'Authority, visibility and the self. A day for being seen, and for matters involving the father or a superior.',
      avoid: 'Starting something you want to keep quiet.' },
    { day: 'Monday', planet: 'Moon', sk: '\u091a\u0928\u094d\u0926\u094d\u0930', colour: 'White and silver',
      mantra: 'Om Somaya Namah', theme: 'The mind, the mother and the public. A day for feeling, for family, and for anything that needs a calm head.',
      avoid: 'Making a decision while emotional.' },
    { day: 'Tuesday', planet: 'Mars', sk: '\u092e\u0902\u0917\u0932', colour: 'Red',
      mantra: 'Om Mangalaya Namah', theme: 'Energy, courage and conflict. A day for physical effort, competition and anything requiring nerve.',
      avoid: 'An argument you cannot afford to lose.' },
    { day: 'Wednesday', planet: 'Mercury', sk: '\u092c\u0941\u0927', colour: 'Green',
      mantra: 'Om Budhaya Namah', theme: 'Speech, commerce and calculation. The traditional day for trade, writing, contracts and study.',
      avoid: 'Signing something you have not read.' },
    { day: 'Thursday', planet: 'Jupiter', sk: '\u0917\u0941\u0930\u0941', colour: 'Yellow',
      mantra: 'Om Gurave Namah', theme: 'Wisdom, teachers and expansion. A day for learning, for generosity, and for beginning something you want to last.',
      avoid: 'Being stingy, even in small things.' },
    { day: 'Friday', planet: 'Venus', sk: '\u0936\u0941\u0915\u094d\u0930', colour: 'White and pink',
      mantra: 'Om Shukraya Namah', theme: 'Love, beauty and comfort. A day for relationships, art, and anything involving taste.',
      avoid: 'Neglecting the people you say matter.' },
    { day: 'Saturday', planet: 'Saturn', sk: '\u0936\u0928\u093f', colour: 'Black and deep blue',
      mantra: 'Om Shanaischaraya Namah', theme: 'Discipline, endurance and delay. A day for finishing what is tedious and for serving people who cannot repay you.',
      avoid: 'Expecting anything to move quickly.' }
  ];

  var SIGNS = [
    { s: 'Aries', suits: 'Starting things and physical effort. Impatience rises.', colour: 'Red' },
    { s: 'Taurus', suits: 'Money, comfort and steady work. Stubbornness rises.', colour: 'White' },
    { s: 'Gemini', suits: 'Conversation, writing and errands. Scattered attention.', colour: 'Green' },
    { s: 'Cancer', suits: 'Home, family and rest. Moodiness rises.', colour: 'Silver' },
    { s: 'Leo', suits: 'Leadership, performance and being seen. Pride rises.', colour: 'Gold' },
    { s: 'Virgo', suits: 'Detail, correction and health. Criticism rises.', colour: 'Green' },
    { s: 'Libra', suits: 'Agreement, partnership and aesthetics. Indecision rises.', colour: 'White' },
    { s: 'Scorpio', suits: 'Depth, research and what is hidden. Intensity rises.', colour: 'Maroon' },
    { s: 'Sagittarius', suits: 'Learning, travel and counsel. Bluntness rises.', colour: 'Yellow' },
    { s: 'Capricorn', suits: 'Work, structure and long plans. Coldness rises.', colour: 'Blue' },
    { s: 'Aquarius', suits: 'Groups, ideas and reform. Detachment rises.', colour: 'Blue' },
    { s: 'Pisces', suits: 'Rest, imagination and release. Boundaries soften.', colour: 'Sea green' }
  ];

  var NAMES = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
    'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra',
    'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha',
    'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];

  function ymd(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function moonSignOf(nakNum) {
    var mid = (nakNum - 0.5) * (360 / 27);
    return Math.floor(mid / 30) % 12;
  }

  function render(idx) {
    var host = el('daylordhost');
    if (!host) return;

    var now = new Date();
    var lord = LORDS[now.getDay()];
    var today = idx && idx.days ? idx.days.filter(function (d) { return d.d === ymd(now); })[0] : null;

    var moonBlock = '';
    if (today) {
      var sign = SIGNS[moonSignOf(today.n)];
      var nak = NAMES[today.n - 1];
      moonBlock =
        '<div style="margin-top:14px;padding-top:12px;border-top:1px solid #eee">' +
        '<h4>Where the Moon is</h4>' +
        '<p style="font-size:14px"><strong>' + esc(sign.s) + '</strong> \u00b7 nakshatra ' +
        esc(nak) + '</p>' +
        '<p style="font-size:13px;margin-top:4px"><strong>Suits:</strong> ' + esc(sign.suits) + '</p>' +
        '<p class="muted" style="font-size:12.5px;margin-top:3px">Colour of the day: ' +
        esc(sign.colour) + '. The Moon changes sign roughly every two and a quarter days.</p></div>';
    }

    host.innerHTML =
      '<div class="card"><h3>Today\u2019s ruler</h3>' +
      '<div style="display:flex;align-items:baseline;gap:10px;margin-top:4px">' +
      '<div style="font-size:22px;font-weight:700;color:var(--accent)">' + esc(lord.planet) + '</div>' +
      '<div class="muted" style="font-size:14px">' + esc(lord.sk) + ' \u00b7 ' + esc(lord.day) + '</div></div>' +
      '<p class="muted" style="font-size:12.5px;margin-top:2px">Colour: ' + esc(lord.colour) + '</p>' +
      '<p style="margin-top:8px;font-size:13.5px">' + esc(lord.theme) + '</p>' +
      '<div style="margin-top:8px;padding:8px 12px;background:#faf8fd;border-radius:8px">' +
      '<strong style="font-size:13px">Mantra</strong>' +
      '<div style="font-size:15px;margin-top:2px">' + esc(lord.mantra) + '</div></div>' +
      '<p class="muted" style="margin-top:8px;font-size:12.5px"><strong>Worth avoiding:</strong> ' +
      esc(lord.avoid) + '</p>' +
      moonBlock +
      '<div class="warn">The weekday lord is one of the oldest divisions in Jyotish \u2014 the seven ' +
      'days are named for the seven visible planets in the order they rule the hours. It describes a ' +
      'flavour, not a forecast.</div></div>';
  }

  function attach() {
    var sec = el('panchang');
    if (!sec) return;
    var host = el('daylordhost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'daylordhost';
      sec.insertBefore(host, sec.firstChild);
    }
    if (host.innerHTML.trim()) return;

    fetch('data/today-index.json')
      .then(function (r) { return r.json(); })
      .then(render)
      .catch(function () { render(null); });
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (el('panchang')) { attach(); clearInterval(iv); }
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
