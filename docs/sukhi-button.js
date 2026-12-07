/* Daily Bodh — floating button for Sukhi.
 *
 * A round button fixed to the bottom-right of every screen. Tapping it opens a
 * full-height panel with Sukhi inside, so the companion is one tap away from any
 * tab rather than buried on the Shastra screen.
 *
 * Loads sukhii.js on first open, so the 25 KB module costs nothing until it is
 * actually used.
 *
 *   <script src="sukhi-button.js"></script>
 */
(function () {
  'use strict';

  var open = false;
  var loaded = false;

  function el(id) { return document.getElementById(id); }

  function buildPanel() {
    var p = document.createElement('div');
    p.id = 'sukhipanel';
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-label', 'Sukhi');
    p.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:9998',
      'background:#fdfcfa',
      'display:none',
      'flex-direction:column',
      'height:100dvh', 'max-height:100dvh',
      'overflow:hidden'
    ].join(';');

    p.innerHTML =
      '<div style="position:sticky;top:0;z-index:2;background:#4c1d95;color:#fff;' +
      'display:flex;align-items:center;gap:10px;padding:12px 14px">' +
      '<span style="font-size:17px;font-weight:700">Sukhi</span>' +
      '<span style="font-size:12px;opacity:.75">\u0938\u0941\u0916\u0940</span>' +
      '<button id="sukhiclose" aria-label="Close" style="margin-left:auto;background:rgba(255,255,255,.18);' +
      'border:none;color:#fff;width:34px;height:34px;border-radius:50%;font-size:19px;line-height:1;' +
      'cursor:pointer">\u00d7</button></div>' +
      '<div id="sukhibody" style="flex:1;display:flex;flex-direction:column;min-height:0;' +
      'overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 14px 24px"></div>';

    document.body.appendChild(p);
    el('sukhiclose').onclick = close;
    return p;
  }

  function ensureSukhi(cb) {
    if (window.DBSukhi) { cb(); return; }
    var s = document.createElement('script');
    s.src = 'sukhi.js';
    s.async = false;
    s.onload = function () { loaded = true; cb(); };
    s.onerror = function () {
      el('sukhibody').innerHTML =
        '<div class="card"><h3>Sukhi</h3><p class="muted">Could not load. Check your connection.</p></div>';
    };
    document.body.appendChild(s);
  }

  function openPanel() {
    var p = el('sukhipanel') || buildPanel();
    p.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    open = true;
    var fab = el('sukhifab');
    if (fab) fab.style.display = 'none';
    ensureSukhi(function () {
      var body = el('sukhibody');
      if (body && !body.innerHTML.trim()) window.DBSukhi.mount(body);
    });
  }

  function close() {
    var p = el('sukhipanel');
    if (p) p.style.display = 'none';
    document.body.style.overflow = '';
    open = false;
    var fab = el('sukhifab');
    if (fab) fab.style.display = 'flex';
  }

  function buildFab() {
    if (el('sukhifab')) return;
    var b = document.createElement('button');
    b.id = 'sukhifab';
    b.setAttribute('aria-label', 'Ask Sukhi');
    b.title = 'Ask Sukhi';
    b.style.cssText = [
      'position:fixed', 'right:16px', 'bottom:84px', 'z-index:9997',
      'width:58px', 'height:58px', 'border-radius:50%',
      'border:none', 'cursor:pointer',
      'background:linear-gradient(140deg,#6d28d9,#a855f7)',
      'box-shadow:0 6px 20px rgba(76,29,149,.42)',
      'display:flex', 'align-items:center', 'justify-content:center',
      'padding:0'
    ].join(';');

    /* sparkle glyph, drawn so it needs no image file */
    b.innerHTML =
      '<svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M12 2.5l1.7 4.6 4.6 1.7-4.6 1.7L12 15.1l-1.7-4.6-4.6-1.7 4.6-1.7L12 2.5z" fill="#fff"/>' +
      '<path d="M18.5 14.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3z" fill="#fff" opacity=".85"/>' +
      '<path d="M5.6 15.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z" fill="#fff" opacity=".7"/>' +
      '</svg>';

    b.onclick = openPanel;
    document.body.appendChild(b);
  }

  function boot() {
    buildFab();
    /* Escape closes the panel */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open) close();
    });
    /* Build the panel lazily on first open, but wire the fab immediately */
    var tries = 0;
    var iv = setInterval(function () {
      if (el('sukhifab')) { clearInterval(iv); return; }
      buildFab();
      if (++tries > 20) clearInterval(iv);
    }, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
