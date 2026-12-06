/* Daily Bodh — palmistry detail entries.
 *
 * docs/data/palmistry.json carries the seven major lines, the mounts and the hand shapes.
 * palmistry-extra.json carries the detail: how each line varies, the mounts read one by one,
 * the fingers, the classical signs, the minor lines and the honest limits.
 *
 * Merged at render time so the two files stay independently regenerable.
 *
 *   <script src="palmistry-extra.js"></script>
 */
(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function lang() {
    try { return localStorage.getItem('dailybodh.mulanklang') || 'en'; } catch (e) { return 'en'; }
  }
  var DEV = 'Noto Sans Devanagari, Mangal, sans-serif';

  function render(items) {
    var sec = el('palmistry');
    if (!sec || !items || !items.length) return;
    var host = el('palmxhost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'palmxhost';
      sec.appendChild(host);
    }
    if (host.innerHTML.trim()) return;

    var L = lang();
    host.innerHTML = items.map(function (it) {
      var tr = it.translations || {};
      var body = tr[L] || tr.en || '';
      var useDev = (L !== 'en' && L !== 'ta' && L !== 'bn' && L !== 'te' && L !== 'gu');
      return '<div class="card"><h3>' + esc(it.text) + '</h3>' +
        '<p style="font-size:13.5px;line-height:1.7' +
        (useDev ? ';font-family:' + DEV : '') + '">' + esc(body) + '</p></div>';
    }).join('');
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (!el('palmistry')) { if (++tries > 40) clearInterval(iv); return; }
      clearInterval(iv);
      fetch('data/palmistry-extra.json')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.items) render(d.items); })
        .catch(function () {});
    }, 250);
    window.addEventListener('hashchange', function () {
      setTimeout(function () {
        fetch('data/palmistry-extra.json').then(function (r) { return r.json(); })
          .then(function (d) { if (d && d.items) render(d.items); }).catch(function () {});
      }, 250);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
