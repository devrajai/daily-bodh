/* Daily Bodh — module loader.
 *
 * One script tag for every add-on, instead of one per module.
 *
 * The tag is installed at the end of <body> by .github/workflows/install-loader.yml,
 * because docs/index.html is too large to edit by hand reliably.
 *
 * Order matters, twice over:
 *
 *  1. The main page declares `const TABS` in its inline script. A classic
 *     <script> that runs BEFORE that one sees `typeof TABS === "undefined"` -
 *     no error, just undefined - so every module that checks
 *     `if (typeof TABS !== 'undefined')` quietly skips registering its tab.
 *     Loading after the inline script avoids this entirely.
 *
 *  2. Modules append their cards in load order, so load order IS visual order.
 *
 * mount-guard.js must be the very LAST entry: it re-mounts any module whose
 * card was wiped by a tab renderer doing section.innerHTML = "...".
 * KEEP THE GUARD'S LIST IN STEP WITH THIS ONE — it drifted badly once, and
 * twenty-one modules silently stopped appearing because of it.
 *
 * Not loaded on purpose:
 *   numerology-advanced.js  - renderers need repairing first
 *   numerology-sources.js   - the sources card was removed from the tab
 *   mulank.js               - superseded by the fuller 1-9 guide
 */
(function () {
  'use strict';

  var MODULES = [
    'myprofile.js',             // Today tab: saved birth details, first thing shown
    'today-score.js',           // Today tab: Tarabala + Chandrabala combined
    'home.js',                  // Today landing page (registers itself first)
    'ask.js',                   // Ask screen
    'choghadiya.js',            // Choghadiya, Hora, Panchak on the Panchang tab
    'live-panchang.js',         // Panchang times for the chosen place, not Delhi
    'calendar-links.js',        // Panchang tab: subscribe to the festival calendar
    'why-dates.js',             // Panchang tab: why festivals fall on two dates
    'fullmoon.js',              // Panchang tab: the full moon by sign and by mulank
    'daylord.js',               // Panchang tab: the day's ruler and where the Moon is
    'rajju.js',                 // Rajju and Vedha on the Matching screen
    'muhurat-picker.js',        // Muhurat tab: next favourable days by activity
    'vastu.js',                 // Vastu reference tab
    'chakras.js',               // Chakras, kundalini, reiki, crystals (own tab)
    'meditation.js',            // Meditation timer and methods (Chakras tab)
    'ayurveda.js',              // Ayurveda: doshas, tastes, dinacharya (own tab)
    'garbha.js',                // Ayurveda tab: conception and pregnancy in the texts
    'sacred.js',                // Shastra tab: Jyotirlingas, deity stories, daily story
    'forms.js',                 // Shastra tab: Bhairav, Hanuman forms, rishis, festivals
    'scriptures.js',            // Shastra tab: full texts held in Drive
    'vedas.js',                 // Shastra tab: Rigveda and Vishnu Purana
    'kamasutra.js',             // Shastra tab: the Kamasutra, described and linked
    'chanakya.js',              // Shastra tab: Chanakya Niti on trust, speech and conduct
    'philosophy.js',            // Shastra tab: Osho, Stoics, Buddhists, Gibran on relationship
    'love-friendship.js',       // Shastra tab: love and friendship in philosophy and psychology
    'market-astrology.js',      // Jyotish tab: financial astrology as history, no timings
    'claims.js',                // Jyotish tab: log predictions and see the hit rate
    'glossary.js',              // Jyotish tab: every term in one line
    'about-calc.js',            // How we calculate, privacy, credits (own tab)
    'weekly.js',                // This week's reading on the Horoscope tab
    'rashi-deep.js',            // Horoscope tab: the twelve signs in depth
    'nakshatras.js',            // Horoscope tab: the 27 lunar mansions
    'timezone.js',              // Historical Indian UTC offset on the Kundli screen
    'planets.js',               // Kundli tab: nine grahas and their effect in each house
    'sadesati.js',              // Kundli tab: Sade Sati phase and windows
    'dasha.js',                 // Kundli tab: Vimshottari dasha timeline
    'house-system.js',          // Kundli tab: which house system, and why
    'houses.js',                // Kundli tab: the twelve houses explained
    'kp-astrology.js',          // Kundli tab: KP, and how it differs

    /* --- Numerology tab, in display order --- */
    'numerology-report.js',     // 1. full report (uses the page's own form)
    'numerology-kit.js',        // 2. the 1-9 guide
    'relationship.js',          // 2b. relationships by number, and by evidence
    'cycles.js',                // 3. personal year, month, day
    'number-compatibility.js',  // 4. compare two numbers
    'numerology-classical.js',  // 5. exaltation, odd/even, the paradox
    'numerology-lenses.js',     // 6. Cheiro beside Bullinger
    'numbers-check.js',         // 7. LAST: check a mobile / vehicle / house number

    'hindi.js',                 // Language toggle for the interface chrome
    'mount-guard.js'            // Very last: re-mounts anything a tab render wiped
  ];

  function loadOne(src) {
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { resolve({ src: src, ok: true }); };
      s.onerror = function () { resolve({ src: src, ok: false }); };
      document.body.appendChild(s);
    });
  }

  function run() {
    var haveTabs = false;
    try { haveTabs = (typeof TABS !== 'undefined' && Array.isArray(TABS)); } catch (e) { haveTabs = false; }
    if (!haveTabs) {
      console.warn('[Daily Bodh] loader.js ran before the page defined TABS. ' +
        'Move the <script src="loader.js"> tag to the end of <body>, after the main ' +
        'inline script, or the add-on tabs will not register.');
    }

    var p = Promise.resolve();
    MODULES.forEach(function (m) {
      p = p.then(function () { return loadOne(m); });
    });
    p.then(function () {
      var loaded = MODULES.filter(function (m) {
        var id = m.replace('.js', '');
        return !!document.getElementById(id);
      });
      if (loaded.length) {
        console.info('[Daily Bodh] add-ons loaded: ' + loaded.join(', '));
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();
