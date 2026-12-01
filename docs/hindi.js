/* Daily Bodh — Hindi interface layer.
 *
 * Translates the site's chrome — tab names, buttons, common headings — not the
 * long content cards. A half-translated page is worse than an English one, so
 * this does a small job completely and says what it does not cover.
 *
 * Preference is stored on the device. No network, no account.
 *
 *   <script src="hindi.js"></script>
 */
(function () {
  'use strict';

  var KEY = 'dailybodh.lang';
  var DEV = 'Noto Sans Devanagari, Mangal, sans-serif';

  /* Only exact, whole-string matches are replaced, so this cannot mangle prose. */
  var MAP = {
    'Today': '\u0906\u091c',
    'Panchang': '\u092a\u0902\u091a\u093e\u0902\u0917',
    'Horoscope': '\u0930\u093e\u0936\u093f\u092b\u0932',
    'Muhurat': '\u092e\u0941\u0939\u0942\u0930\u094d\u0924',
    'Kundli': '\u0915\u0941\u0902\u0921\u0932\u0940',
    'Kundali match': '\u0915\u0941\u0902\u0921\u0932\u0940 \u092e\u093f\u0932\u093e\u0928',
    'Numerology': '\u0905\u0902\u0915\u0936\u093e\u0938\u094d\u0924\u094d\u0930',
    'Palmistry': '\u0939\u0938\u094d\u0924\u0930\u0947\u0916\u093e',
    'Lal Kitab': '\u0932\u093e\u0932 \u0915\u093f\u0924\u093e\u092c',
    'Shastra': '\u0936\u093e\u0938\u094d\u0924\u094d\u0930',
    'Jyotish': '\u091c\u094d\u092f\u094b\u0924\u093f\u0937',
    'Vastu': '\u0935\u093e\u0938\u094d\u0924\u0941',
    'Chakras': '\u091a\u0915\u094d\u0930',
    'Ayurveda': '\u0906\u092f\u0941\u0930\u094d\u0935\u0947\u0926',
    'Reading': '\u092a\u0920\u0928',
    'Sections': '\u0935\u093f\u092d\u093e\u0917',
    'Today for you': '\u0906\u091c \u0906\u092a\u0915\u0947 \u0932\u093f\u090f',
    'Save': '\u0938\u0939\u0947\u091c\u0947\u0902',
    'Remove': '\u0939\u091f\u093e\u090f\u0902',
    'Edit details': '\u0935\u093f\u0935\u0930\u0923 \u092c\u0926\u0932\u0947\u0902',
    'Name (optional)': '\u0928\u093e\u092e (\u0935\u0948\u0915\u0932\u094d\u092a\u093f\u0915)',
    'Birth date': '\u091c\u0928\u094d\u092e \u0924\u093f\u0925\u093f',
    'Moon sign (optional)': '\u0930\u093e\u0936\u093f (\u0935\u0948\u0915\u0932\u094d\u092a\u093f\u0915)',
    'Personal day': '\u0935\u094d\u092f\u0915\u094d\u0924\u093f\u0917\u0924 \u0926\u093f\u0928',
    'Personal month': '\u0935\u094d\u092f\u0915\u094d\u0924\u093f\u0917\u0924 \u092e\u093e\u0939',
    'Personal year': '\u0935\u094d\u092f\u0915\u094d\u0924\u093f\u0917\u0924 \u0935\u0930\u094d\u0937',
    'Is today good for me?': '\u0915\u094d\u092f\u093e \u0906\u091c \u092e\u0947\u0930\u0947 \u0932\u093f\u090f \u0936\u0941\u092d \u0939\u0948?',
    'Glossary': '\u0936\u092c\u094d\u0926\u093e\u0935\u0932\u0940',
    'How we calculate': '\u0917\u0923\u0928\u093e \u0915\u0948\u0938\u0947 \u0939\u094b\u0924\u0940 \u0939\u0948',
    'Scripture library': '\u0917\u094d\u0930\u0902\u0925 \u092a\u0941\u0938\u094d\u0924\u0915\u093e\u0932\u092f',
    'The twelve houses': '\u092c\u093e\u0930\u0939 \u092d\u093e\u0935',
    'The nine grahas': '\u0928\u094c \u0917\u094d\u0930\u0939',
    'The 27 nakshatras': '\u0938\u0924\u094d\u0924\u093e\u0908\u0938 \u0928\u0915\u094d\u0937\u0924\u094d\u0930',
    'The seven chakras': '\u0938\u093e\u0924 \u091a\u0915\u094d\u0930',
    'Relationship by mulank': '\u092e\u0942\u0932\u093e\u0902\u0915 \u0938\u0947 \u0938\u0902\u092c\u0902\u0927'
  };

  function el(id) { return document.getElementById(id); }
  function getLang() {
    try { return localStorage.getItem(KEY) || 'en'; } catch (e) { return 'en'; }
  }
  function setLang(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var original = new WeakMap();

  function walk(root, fn) {
    var it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = it.nextNode())) fn(n);
  }

  function toHindi(root) {
    walk(root, function (node) {
      var t = node.nodeValue;
      var trimmed = t.trim();
      if (!trimmed || !MAP[trimmed]) return;
      if (!original.has(node)) original.set(node, t);
      var pad = t.slice(0, t.indexOf(trimmed));
      var pad2 = t.slice(t.indexOf(trimmed) + trimmed.length);
      node.nodeValue = pad + MAP[trimmed] + pad2;
      var p = node.parentNode;
      if (p && p.style) p.style.fontFamily = DEV;
    });
    Array.prototype.forEach.call(root.querySelectorAll('input[placeholder],textarea[placeholder]'), function (i) {
      var ph = i.getAttribute('placeholder');
      if (MAP[ph]) {
        if (!i.dataset.enPh) i.dataset.enPh = ph;
        i.setAttribute('placeholder', MAP[ph]);
      }
    });
  }

  function toEnglish(root) {
    walk(root, function (node) {
      if (original.has(node)) {
        node.nodeValue = original.get(node);
        original.delete(node);
        var p = node.parentNode;
        if (p && p.style) p.style.fontFamily = '';
      }
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-en-ph]'), function (i) {
      i.setAttribute('placeholder', i.dataset.enPh);
    });
  }

  function apply(lang) {
    if (lang === 'hi') toHindi(document.body);
    else toEnglish(document.body);
    var b = el('langbtn');
    if (b) b.textContent = lang === 'hi' ? 'EN' : '\u0939\u093f\u0902';
    document.documentElement.setAttribute('lang', lang === 'hi' ? 'hi' : 'en');
  }

  function button() {
    var header = document.querySelector('header');
    if (!header || el('langbtn')) return;
    var b = document.createElement('button');
    b.id = 'langbtn';
    b.className = 'chip';
    b.style.cssText = 'margin-left:auto;font-size:12px;padding:4px 10px;min-width:42px';
    b.textContent = getLang() === 'hi' ? 'EN' : '\u0939\u093f\u0902';
    b.setAttribute('aria-label', 'Switch language');
    b.onclick = function () {
      var next = getLang() === 'hi' ? 'en' : 'hi';
      setLang(next);
      apply(next);
    };
    header.appendChild(b);
  }

  function boot() {
    button();
    if (getLang() === 'hi') {
      /* Re-run as the add-ons mount, so their headings translate too. */
      [400, 1200, 2500, 4500].forEach(function (t) {
        setTimeout(function () { if (getLang() === 'hi') apply('hi'); }, t);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
