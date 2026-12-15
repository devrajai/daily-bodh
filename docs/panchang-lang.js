/* Daily Bodh - panchang terms in Hindi.
 *
 * Poora panchang 114 shabdon se banta hai: 30 tithi, 27 yoga, 11 karana, 27 nakshatra,
 * 7 vara, 12 masa. Inhe ek baar translate karna kaafi hai - har din, aage ya peeche,
 * apne aap cover ho jaata hai. Daily data ko chhoona hi nahi padta.
 *
 *   <script src="panchang-lang.js"></script>
 */
(function () {
  'use strict';

  var MAP = null, loading = false;
  var KEY = 'dailybodh.lang';

  function lang() {
    try { return localStorage.getItem(KEY) || 'en'; } catch (e) { return 'en'; }
  }

  function load(cb) {
    if (MAP) { cb(); return; }
    if (loading) return;
    loading = true;
    fetch('data/panchang-lang.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      MAP = d; loading = false; cb();
    }).catch(function () { loading = false; });
  }

  /* Ek term ka Hindi roop, ya wahi term agar nahi mila */
  function tr(term) {
    if (!MAP || !term) return term;
    var t = String(term).trim();
    for (var group in MAP) {
      if (group === 'note') continue;
      var hit = MAP[group][t];
      if (hit && hit.hi) return hit.hi;
    }
    return term;
  }

  /* Poora vaakya translate karo - Sade Sati ke notes poore sentence hote hain, ek shabd
     nahi. Har group ke andar exact match dekha jaata hai. */
  function trSentence(text) {
    if (!MAP || !text) return text;
    var t = String(text).trim();
    for (var group in MAP) {
      if (group === 'note') continue;
      var hit = MAP[group][t];
      if (hit && hit.hi) return hit.hi;
    }
    return text;
  }

  function apply() {
    if (lang() !== 'hi') return;
    load(function () {
      // panchang card ke andar ke text nodes par chalo
      var hosts = document.querySelectorAll('#panchanghost, #daylordhost, #choghost');
      [].forEach.call(hosts, function (host) {
        if (!host || host.dataset.panchTranslated === '1') return;
        var walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, null);
        var n;
        while ((n = walker.nextNode())) {
          var raw = n.nodeValue;
          if (!raw || raw.length > 60) continue;
          var trimmed = raw.trim();
          if (!trimmed) continue;
          var hi = tr(trimmed);
          if (hi !== trimmed) n.nodeValue = raw.replace(trimmed, hi);
        }
        host.dataset.panchTranslated = '1';
      });
    });
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      apply();
      if (++tries > 30) clearInterval(iv);
    }, 400);
    window.addEventListener('hashchange', function () { setTimeout(apply, 400); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
