/* Daily Bodh — module loader.
 *
 * WHY THIS IS TAB-AWARE
 *
 * The site has ~50 add-on modules totalling over 500 KB. Loading all of them on
 * every visit meant fifty sequential HTTP requests before the page was usable —
 * fine on a desktop, painful on a phone. This loads only the modules belonging to
 * the tab you are actually looking at, plus a few shared ones, and fetches the
 * rest when you switch tabs.
 *
 * A visitor who opens the site and reads the Panchang now loads six scripts
 * instead of fifty.
 *
 * ORDER
 *
 *  - Within a tab, modules append their cards in load order, so load order is
 *    visual order. The arrays below are in display order.
 *  - mount-guard must load last: it re-mounts any module whose card a tab
 *    renderer wiped with section.innerHTML = "...".
 *  - KEEP THE GUARD'S WATCH LIST IN STEP WITH THIS FILE. It drifted once — the
 *    loader carried 34 modules while the guard watched 13, and twenty-one
 *    add-ons silently stopped appearing.
 *
 * The tag is installed at the end of <body> by .github/workflows/install-loader.yml,
 * because docs/index.html is too large to edit by hand reliably.
 */
(function () {
  'use strict';

  /* Always loaded, whatever tab you are on. */
  var SHARED = ['format.js', 'hindi.js', 'search.js', 'suki-ui.js', 'rashifal-lang.js', 'mulank-lang.js', 'panchang-lang.js', 'eclipse-ui.js', 'jaimini.js', 'k<｜begin▁of▁sentence｜>oota-detail.js', 'muhurat-search.js', 'koota-detail.js', 'festival-detail.js', 'chart-image.js', 'yogas.js', 'ashtakavarga.js', 'transit-ui.js', 'palmistry-extra.js', 'forecast-ui.js', 'report-ui.js', 'nav-groups.js', 'report-engine.js', 'chrome-ai.js'];

  /* tab id -> modules in display order */
  var TABS = {
    today:      ['myprofile.js', 'today-score.js'],
    panchang:   ['daylord.js', 'choghadiya.js', 'live-panchang.js',
                 'calendar-links.js', 'why-dates.js', 'fullmoon.js'],
    horoscope:  ['weekly.js', 'rashi-deep.js', 'nakshatras.js'],
    muhurat:    ['muhurat-picker.js'],
    kundli:     ['chart.js', 'planets.js', 'timezone.js', 'sadesati.js', 'dasha.js',
                 'house-system.js', 'houses.js', 'kp-astrology.js'],
    match:      ['rajju.js', 'zodiac-compatibility.js'],
    numerology: ['numerology-report.js', 'numerology-kit.js', 'relationship.js',
                 'cycles.js', 'number-compatibility.js', 'numerology-classical.js',
                 'numerology-lenses.js', 'numbers-check.js'],
    shastra:    ['sacred.js', 'forms.js', 'scriptures.js', 'vedas.js',
                 'kamasutra.js', 'chanakya.js', 'philosophy.js', 'love-friendship.js'],
    jyotish:    ['market-astrology.js', 'claims.js', 'glossary.js'],
    ayurveda:   ['ayurveda.js', 'garbha.js'],
    chakras:    ['chakras.js', 'meditation.js'],
    about:      ['about-calc.js'],
    vastu:      ['vastu.js']
  };

  /* Loaded on the first paint regardless of tab: the landing screen. */
  var FIRST = ['home.js', 'ask.js'];

  var loaded = {};
  var queue = Promise.resolve();

  function loadOne(src) {
    if (loaded[src]) return Promise.resolve();
    loaded[src] = true;
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = resolve;
      s.onerror = function () {
        console.warn('[Daily Bodh] could not load ' + src);
        resolve();
      };
      document.body.appendChild(s);
    });
  }

  /* Serial within a batch, so cards land in display order. */
  function loadBatch(list) {
    list.forEach(function (m) {
      queue = queue.then(function () { return loadOne(m); });
    });
    return queue;
  }

  function currentTab() {
    var h = (location.hash || '').replace('#', '');
    if (h && TABS[h]) return h;
    /* The first section has no id; treat anything unknown as Today. */
    return 'today';
  }

  function loadTab(tab) {
    var list = (TABS[tab] || []).slice();
    return loadBatch(list);
  }

  function run() {
    var haveTabs = false;
    try { haveTabs = (typeof TABS !== 'undefined' && Array.isArray(TABS)); } catch (e) { haveTabs = false; }
    if (!haveTabs) {
      console.warn('[Daily Bodh] loader.js ran before the page defined TABS. ' +
        'Move the <script src="loader.js"> tag to the end of <body>.');
    }

    loadBatch(SHARED)
      .then(function () { return loadBatch(FIRST); })
      .then(function () { return loadTab(currentTab()); })
      .then(function () { return loadOne('mount-guard.js'); })
      .then(function () {
        console.info('[Daily Bodh] ready \u00b7 ' +
          Object.keys(loaded).length + ' modules for tab "' + currentTab() + '"');
      });

    /* Fetch a tab's modules the first time it is opened. */
    window.addEventListener('hashchange', function () {
      loadTab(currentTab()).then(function () {
        /* give the tab renderer a moment, then let the guard re-check */
        setTimeout(function () {
          window.dispatchEvent(new Event('resize'));
        }, 150);
      });
    });
  }

  /* Offline support. Registered after the page is usable so it never delays the first paint. */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    // If a new worker takes control, reload once. Without this, a visitor who already
    // has an older worker keeps running the old code and a fix looks like it did nothing.
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      if (reg && reg.update) reg.update();
    }).catch(function () {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
    window.addEventListener('load', registerSW);
  } else {
    run();
    registerSW();
  }
})();
