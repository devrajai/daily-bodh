/* Daily Bodh — language picker for the mulank (numerology) guide.
 *
 * numerology-guide.json holds the English text; numerology-lang.json holds the same
 * strings translated. This builds a reverse map English -> target language and rewrites
 * any matching text node inside the Numerology section.
 *
 * Matching on the exact source string rather than on DOM position, so it keeps working
 * if the cards are rearranged or restyled.
 *
 * Collapsed by default, like the horoscope picker. Choice is remembered on the device.
 *
 *   <script src="mulank-lang.js"></script>
 */
(function () {
  'use strict';

  var KEY = 'dailybodh.mulanklang';
  var FIELDS = ['colours', 'pros', 'cons', 'career', 'love', 'money', 'health', 'remedies'];
  var REV = {};          // english string -> {lang: translated}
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

  /* Flatten one number's translatable strings, in the same order the generator used. */
  function stringsFor(num) {
    var out = [];
    FIELDS.forEach(function (f) {
      var v = num[f];
      if (typeof v === 'string' && v.trim()) out.push(v);
      else if (Array.isArray(v)) v.forEach(function (x) { if (typeof x === 'string' && x.trim()) out.push(x); });
    });
    return out;
  }

  function buildMap(guide, trans) {
    REV = {};
    var nums = (guide && guide.numbers) || {};
    Object.keys(nums).forEach(function (k) {
      var src = stringsFor(nums[k]);
      Object.keys(trans || {}).forEach(function (lg) {
        var arr = (trans[lg] || {})[k];
        if (!Array.isArray(arr) || arr.length !== src.length) return;
        for (var i = 0; i < src.length; i++) {
          if (!REV[src[i]]) REV[src[i]] = {};
          REV[src[i]][lg] = arr[i];
        }
      });
    });
    return Object.keys(REV).length;
  }

  function apply() {
    if (LANG === 'en' || !Object.keys(REV).length) return;
    var sec = el('numerology');
    if (!sec) return;
    var f = fontFor(LANG);

    var walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, null);
    var n, edits = [];
    while ((n = walker.nextNode())) {
      var t = n.nodeValue;
      if (!t) continue;
      var trimmed = t.trim();
      if (trimmed.length < 6 || trimmed.length > 300) continue;
      var hit = REV[trimmed];
      if (hit && hit[LANG]) edits.push([n, t.replace(trimmed, hit[LANG])]);
    }
    edits.forEach(function (e) {
      e[0].nodeValue = e[1];
      if (f && e[0].parentNode && e[0].parentNode.style) e[0].parentNode.style.fontFamily = f;
    });
  }

  function buildPicker() {
    var sec = el('numerology');
    if (!sec || el('mlang')) return;

    var wrap = document.createElement('div');
    wrap.id = 'mlang';
    wrap.style.cssText = 'margin:0 0 10px';

    var btn = document.createElement('button');
    btn.className = 'chip';
    btn.style.cssText = 'font-size:12.5px;display:flex;align-items:center;gap:6px';
    btn.setAttribute('aria-expanded', 'false');

    var list = document.createElement('div');
    list.style.cssText = 'display:none;margin-top:8px;border:1px solid #e6e0ee;' +
      'border-radius:10px;overflow:hidden;background:#fff';

    function label() {
      var cur = LANGS.filter(function (x) { return x[0] === LANG; })[0] || LANGS[0];
      btn.innerHTML = '<span>Language: <b>' + esc(cur[1]) + '</b></span>' +
        '<span style="font-size:10px;opacity:.7">\u25bc</span>';
      if (LANG !== 'en') btn.style.fontFamily = fontFor(LANG);
    }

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
        label();
        list.style.display = 'none';
        OPEN = false;
        btn.setAttribute('aria-expanded', 'false');
        apply();
        /* the cards may not be mounted yet; retry shortly */
        [250, 900, 2000].forEach(function (t) { setTimeout(apply, t); });
      };
      list.appendChild(row);
    });

    btn.onclick = function () {
      OPEN = !OPEN;
      list.style.display = OPEN ? 'block' : 'none';
      btn.setAttribute('aria-expanded', OPEN ? 'true' : 'false');
    };

    label();
    wrap.appendChild(btn);
    wrap.appendChild(list);
    sec.insertBefore(wrap, sec.firstChild);
  }

  function boot() {
    LANG = getLang();
    Promise.all([
      fetch('data/numerology-guide.json').then(function (r) { return r.ok ? r.json() : null; }),
      fetch('data/numerology-lang.json').then(function (r) { return r.ok ? r.json() : null; })
    ]).then(function (res) {
      var n = buildMap(res[0], res[1]);
      if (!n) return;                      // no translations yet - stay quiet
      buildPicker();
      var sec = el('numerology');
      if (sec) {
        try {
          new MutationObserver(function () { if (LANG !== 'en') apply(); })
            .observe(sec, { childList: true, subtree: true });
        } catch (e) {}
      }
      if (LANG !== 'en') [500, 1500, 3000].forEach(function (t) { setTimeout(apply, t); });
    }).catch(function () {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
