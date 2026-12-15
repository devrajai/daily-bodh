/* Daily Bodh — language picker for the daily rashifal.
 *
 * The daily horoscope has 13,152 entries but only 4 templates, 7 planets, 5 bands and
 * 12 houses. data/rashifal-lang.json translates those 19 things, which covers three years
 * in five languages without translating a single day individually.
 *
 * The picker is collapsed by default - a row of six language buttons on every visit is
 * noise. It opens on tap, remembers the choice, and closes again.
 *
 * Non-invasive: it observes the Horoscope section and rewrites text in place, so nothing
 * in index.html has to change.
 *
 *   <script src="rashifal-lang.js"></script>
 */
(function () {
  'use strict';

  var KEY = 'dailybodh.rashilang';
  var MAP = null;
  var LANG = 'en';
  var OPEN = false;

  var LANGS = [
    ['en', 'English'],
    ['hi', '\u0939\u093f\u0902\u0926\u0940'],
    ['ta', '\u0ba4\u0bae\u0bbf\u0bb4\u0bcd'],
    ['bn', '\u09ac\u09be\u0982\u09b2\u09be'],
    ['mr', '\u092e\u0930\u093e\u0920\u0940'],
    ['te', '\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41'],
    ['gu', '\u0a97\u0ac1\u0a9c\u0ab0\u0abe\u0aa4\u0ac0'],
    ['sa', '\u0938\u0902\u0938\u094d\u0915\u0943\u0924\u092e\u094d']
  ];

  var DEV = 'Noto Sans Devanagari, Mangal, sans-serif';
  var TAM = 'Noto Sans Tamil, Latha, sans-serif';
  var BEN = 'Noto Sans Bengali, Vrinda, sans-serif';
  var TEL = 'Noto Sans Telugu, Gautami, sans-serif';
  var GUJ = 'Noto Sans Gujarati, Shruti, sans-serif';
  function fontFor(l) {
    return l === 'ta' ? TAM : l === 'bn' ? BEN : l === 'te' ? TEL : l === 'gu' ? GUJ
      : (l === 'hi' || l === 'mr' || l === 'sa') ? DEV : '';
  }

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function getLang() { try { return localStorage.getItem(KEY) || 'en'; } catch (e) { return 'en'; } }
  function setLang(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  /* "Mixed results (Sun (1st), Mars (9th))" -> translated string */
  function translateHeading(text) {
    if (!MAP || LANG === 'en') return text;
    var t = String(text).trim();
    var open = t.indexOf('(');

    /* A template with no planet list, e.g. "A steady, balanced day". */
    if (open < 0) {
      var only = MAP.templates[t];
      return (only && only[LANG]) ? only[LANG] : t;
    }

    var head = t.slice(0, open).trim();
    var body = t.slice(open + 1, t.lastIndexOf(')'));

    var tpl = MAP.templates[head] || (MAP.areas && MAP.areas[head]) || (MAP.phrases && MAP.phrases[head]) || (MAP.sadesati && MAP.sadesati[head]);
    var outHead = (tpl && tpl[LANG]) ? tpl[LANG] : head;
    var hWord = (MAP.house && MAP.house[LANG]) ? MAP.house[LANG] : 'house';

    /* Each segment is either "Sun (1st)" or a bare "Moon". */
    var parts = body.split(',').map(function (seg) {
      var x = seg.trim();
      var withHouse = x.match(/^([A-Za-z]+)\s*\((\d+)(?:st|nd|rd|th)\)$/);
      if (withHouse) {
        var pn = MAP.planets[withHouse[1]];
        var p = (pn && pn[LANG]) ? pn[LANG] : withHouse[1];
        return p + ' (' + withHouse[2] + ' ' + hWord + ')';
      }
      var bare = MAP.planets[x];
      return (bare && bare[LANG]) ? bare[LANG] : x;
    });

    return outHead + ' (' + parts.join(', ') + ')';
  }

  function translateBand(text) {
    if (!MAP || LANG === 'en') return text;
    var b = MAP.bands[String(text).trim()];
    return (b && b[LANG]) ? b[LANG] : text;
  }

  /* Walk the Horoscope section and translate the heading/band text nodes. */
  function apply() {
    var sec = el('horoscope');
    if (!sec || !MAP) return;
    var f = fontFor(LANG);

    var walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, null);
    var n, edits = [];
    while ((n = walker.nextNode())) {
      var t = n.nodeValue;
      if (!t || t.length < 4) continue;
      var trimmed = t.trim();
      if (trimmed.indexOf('(') > 0 && /[A-Za-z]/.test(trimmed) && trimmed.length < 90) {
        var tr = translateHeading(trimmed);
        if (tr !== trimmed) edits.push([n, t.replace(trimmed, tr)]);
      } else if (MAP.bands[trimmed]) {
        var tb = translateBand(trimmed);
        if (tb !== trimmed) edits.push([n, t.replace(trimmed, tb)]);
      }
    }
    edits.forEach(function (e) {
      e[0].nodeValue = e[1];
      if (f && e[0].parentNode && e[0].parentNode.style) e[0].parentNode.style.fontFamily = f;
    });
  }

  function buildPicker() {
    var sec = el('horoscope');
    if (!sec || el('rlang')) return;

    var wrap = document.createElement('div');
    wrap.id = 'rlang';
    wrap.style.cssText = 'margin:0 0 10px';

    var btn = document.createElement('button');
    btn.className = 'chip';
    btn.style.cssText = 'font-size:12.5px;display:flex;align-items:center;gap:6px';
    btn.setAttribute('aria-expanded', 'false');
    var current = LANGS.filter(function (x) { return x[0] === LANG; })[0] || LANGS[0];
    btn.innerHTML = '<span>Language: <b>' + esc(current[1]) + '</b></span>' +
      '<span style="font-size:10px;opacity:.7">\u25bc</span>';

    var list = document.createElement('div');
    list.style.cssText = 'display:none;margin-top:8px;border:1px solid #e6e0ee;' +
      'border-radius:10px;overflow:hidden;background:#fff';

    LANGS.forEach(function (l) {
      var row = document.createElement('button');
      row.style.cssText = 'display:block;width:100%;text-align:left;background:none;border:none;' +
        'border-bottom:1px solid #f2f0f6;padding:11px 14px;cursor:pointer;font-size:14px' +
        (l[0] === LANG ? ';font-weight:700;color:var(--accent)' : '');
      if (l[0] !== 'en') row.style.fontFamily = fontFor(l[0]);
      row.textContent = l[1] + (l[0] === LANG ? '  \u2713' : '');
      row.onclick = function () {
        setLang(l[0]);
        LANG = l[0];
        render();
        list.style.display = 'none';
        OPEN = false;
        btn.setAttribute('aria-expanded', 'false');
        apply();
      };
      list.appendChild(row);
    });

    btn.onclick = function () {
      OPEN = !OPEN;
      list.style.display = OPEN ? 'block' : 'none';
      btn.setAttribute('aria-expanded', OPEN ? 'true' : 'false');
    };

    wrap.appendChild(btn);
    wrap.appendChild(list);
    sec.insertBefore(wrap, sec.firstChild);
  }

  function render() {
    var btn = el('rlang') && el('rlang').querySelector('button');
    if (btn) {
      var cur = LANGS.filter(function (x) { return x[0] === LANG; })[0] || LANGS[0];
      btn.innerHTML = '<span>Language: <b>' + esc(cur[1]) + '</b></span>' +
        '<span style="font-size:10px;opacity:.7">\u25bc</span>';
      if (LANG !== 'en') btn.style.fontFamily = fontFor(LANG);
    }
    apply();
  }

  function boot() {
    LANG = getLang();
    fetch('data/rashifal-lang.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        MAP = d;
        buildPicker();
        /* the tab renders its cards after us, so translate on every change */
        var sec = el('horoscope');
        if (sec) {
          try {
            new MutationObserver(function () {
              if (LANG !== 'en') apply();
            }).observe(sec, { childList: true, subtree: true });
          } catch (e) {}
        }
        [500, 1500, 3000].forEach(function (t) {
          setTimeout(function () { buildPicker(); if (LANG !== 'en') apply(); }, t);
        });
      })
      .catch(function () {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
