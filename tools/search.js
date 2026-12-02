/* Daily Bodh — site search.
 *
 * A search box at the top of the drawer, matching against every card heading,
 * sign, nakshatra, planet and glossary term on the site. Index is 5 KB and loads
 * only when the drawer is first opened.
 *
 * Clicking a result switches to that tab and scrolls to the card.
 *
 *   <script src="search.js"></script>
 */
(function () {
  'use strict';

  var IDX = 'search-index.json';
  var index = null;
  var loading = false;

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function ensureIndex(cb) {
    if (index) { cb(); return; }
    if (loading) { setTimeout(function () { ensureIndex(cb); }, 120); return; }
    loading = true;
    fetch(IDX)
      .then(function (r) { return r.json(); })
      .then(function (d) { index = d; loading = false; cb(); })
      .catch(function () { index = []; loading = false; cb(); });
  }

  function search(q) {
    q = q.toLowerCase().trim();
    if (!q) return [];
    var starts = [], contains = [];
    index.forEach(function (e) {
      var t = e.t.toLowerCase();
      if (t.indexOf(q) === 0) starts.push(e);
      else if (t.indexOf(q) > 0) contains.push(e);
    });
    return starts.concat(contains).slice(0, 12);
  }

  function go(e) {
    var hash = '#' + e.tab;
    if (location.hash === hash) {
      /* already there — just scroll */
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      location.hash = hash;
    }
    /* wait for the tab to render, then find the heading */
    var want = e.t.toLowerCase();
    var tries = 0;
    var iv = setInterval(function () {
      var found = null;
      var sec = el(e.tab) || document.querySelector('section');
      if (sec) {
        var hs = sec.querySelectorAll('h3, h4, .card h3');
        Array.prototype.forEach.call(hs, function (h) {
          if (!found && h.textContent.trim().toLowerCase() === want) found = h;
        });
      }
      if (found) {
        clearInterval(iv);
        found.scrollIntoView({ behavior: 'smooth', block: 'center' });
        found.style.transition = 'background .6s';
        found.style.background = '#f3eefc';
        setTimeout(function () { found.style.background = ''; }, 1600);
      } else if (++tries > 40) {
        clearInterval(iv);
      }
    }, 150);

    var drawer = el('drawer');
    if (drawer) drawer.classList.remove('open');
    var scrim = el('scrim');
    if (scrim) scrim.classList.remove('show');
  }

  function render(q) {
    var out = el('srchout');
    if (!out) return;
    if (!q.trim()) { out.innerHTML = ''; return; }
    ensureIndex(function () {
      var hits = search(q);
      if (!hits.length) {
        out.innerHTML = '<div class="muted" style="padding:8px 12px;font-size:13px">' +
          'No match for "' + esc(q) + '".</div>';
        return;
      }
      out.innerHTML = hits.map(function (e, i) {
        return '<button class="srchhit" data-i="' + i + '" style="display:block;width:100%;text-align:left;' +
          'background:none;border:none;border-bottom:1px solid #f2f0f6;padding:9px 12px;cursor:pointer">' +
          '<div style="font-size:13.5px;color:#222">' + esc(e.t) + '</div>' +
          '<div class="muted" style="font-size:11.5px;margin-top:1px">' + esc(e.tab) +
          (e.m ? ' \u00b7 ' + esc(e.m) : '') + '</div></button>';
      }).join('');
      Array.prototype.forEach.call(out.querySelectorAll('.srchhit'), function (b) {
        b.onclick = function () { go(hits[+b.getAttribute('data-i')]); };
      });
    });
  }

  function build() {
    var drawer = el('drawer');
    if (!drawer || el('srch')) return;

    var wrap = document.createElement('div');
    wrap.style.cssText = 'padding:10px 12px;border-bottom:1px solid #eee';
    wrap.innerHTML =
      '<input id="srch" type="search" placeholder="Search the site\u2026" ' +
      'autocomplete="off" style="width:100%;box-sizing:border-box;padding:8px 10px;' +
      'border:1px solid #ddd;border-radius:8px;font-size:14px">' +
      '<div id="srchout" style="margin-top:4px"></div>';

    var label = drawer.querySelector('h2, .drawer-title, [aria-label]');
    if (label && label.nextSibling) drawer.insertBefore(wrap, label.nextSibling);
    else drawer.insertBefore(wrap, drawer.firstChild);

    var inp = el('srch');
    var t = null;
    inp.oninput = function () {
      clearTimeout(t);
      var v = inp.value;
      t = setTimeout(function () { render(v); }, 120);
    };
    inp.onkeydown = function (ev) {
      if (ev.key === 'Enter') {
        ensureIndex(function () {
          var hits = search(inp.value);
          if (hits.length) go(hits[0]);
        });
      } else if (ev.key === 'Escape') {
        inp.value = ''; render('');
      }
    };
  }

  function boot() {
    build();
    /* the drawer may be built after us; retry briefly */
    var tries = 0;
    var iv = setInterval(function () {
      if (el('srch')) { clearInterval(iv); return; }
      build();
      if (++tries > 20) clearInterval(iv);
    }, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
