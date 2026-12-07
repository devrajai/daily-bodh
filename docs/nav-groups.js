/* Daily Bodh — group the drawer into collapsible sections, and shrink the long notes.
 *
 * Eleven flat items is a list you scan every time. Four groups you open on purpose is
 * shorter to read and shorter to scroll. The groups are chosen by what a visitor is
 * doing, not by what the site contains.
 *
 * Non-invasive: it reshapes the rendered drawer rather than editing index.html.
 *
 *   <script src="nav-groups.js"></script>
 */
(function () {
  'use strict';

  var GROUPS = [
    ['Daily',        ['panchang', 'horoscope', 'muhurat'], true],
    ['Your chart',   ['kundli', 'match', 'numerology'], false],
    ['Study',        ['palmistry', 'lalkitab', 'shastra', 'jyotish'], false],
    ['About',        ['reading'], false]
  ];

  function el(id) { return document.getElementById(id); }

  function groupDrawer() {
    var nav = el('tabs');
    if (!nav || nav.dataset.grouped === '1') return false;

    var btns = [].slice.call(nav.querySelectorAll('button'));
    if (btns.length < 5) return false;            // not rendered yet

    var byId = {};
    btns.forEach(function (b) {
      var id = b.getAttribute('data-t') || b.getAttribute('data-tab') || '';
      if (!id) {
        // fall back to matching the label text
        var t = (b.textContent || '').trim().toLowerCase().replace(/\s+/g, '');
        id = t;
      }
      byId[id] = b;
    });

    // nothing matched - leave the drawer exactly as it was
    var matched = 0;
    GROUPS.forEach(function (g) {
      g[1].forEach(function (k) { if (byId[k]) matched++; });
    });
    if (matched < 4) return false;

    var frag = document.createDocumentFragment();
    GROUPS.forEach(function (g, gi) {
      var name = g[0], keys = g[1], openByDefault = g[2];

      var head = document.createElement('button');
      head.type = 'button';
      head.style.cssText = 'display:flex;width:100%;align-items:center;gap:8px;' +
        'background:transparent;border:0;border-top:1px solid #eee;padding:13px 18px;' +
        'font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);' +
        'cursor:pointer;text-align:left';
      head.innerHTML = '<span style="flex:1">' + name + '</span>' +
        '<span class="caret" style="font-size:10px">' + (openByDefault ? '\u25b2' : '\u25bc') + '</span>';

      var box = document.createElement('div');
      box.style.display = openByDefault ? 'block' : 'none';

      keys.forEach(function (k) {
        var b = byId[k];
        if (b) { box.appendChild(b); }
      });

      head.onclick = function () {
        var open = box.style.display !== 'none';
        box.style.display = open ? 'none' : 'block';
        head.querySelector('.caret').textContent = open ? '\u25bc' : '\u25b2';
      };

      frag.appendChild(head);
      frag.appendChild(box);
    });

    // anything not covered by a group stays visible at the bottom
    var used = {};
    GROUPS.forEach(function (g) { g[1].forEach(function (k) { used[k] = 1; }); });
    btns.forEach(function (b) {
      var id = b.getAttribute('data-t') || b.getAttribute('data-tab') || '';
      if (!used[id] && b.parentNode === nav) frag.appendChild(b);
    });

    nav.innerHTML = '';
    nav.appendChild(frag);
    nav.dataset.grouped = '1';

    // keep the drawer scrolled to whichever tab is open
    var sel = nav.querySelector('button[aria-selected="true"]');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' });
    return true;
  }

  /* The two long notes each fill a phone screen before you reach any content.
     Keep the first sentence, put the rest behind a control. */
  function shrinkNotes() {
    // The long notes are NOT inside a <section> - the disclaimer is a .disclaimer div in
    // <main>, and the scope note is a .dfoot in the drawer. Querying only a section found
    // neither, which is why this did nothing.
    var nodes = document.querySelectorAll('.disclaimer, .dfoot, .warn, section p');
    if (!nodes.length) return;
    var ps = nodes;
    [].forEach.call(ps, function (p) {
      if (p.dataset && p.dataset.shrunk === '1') return;
      if (p.dataset.shrunk === '1') return;
      var t = (p.textContent || '').trim();
      if (t.length < 320) return;                  // only the genuinely long ones
      if (p.querySelector('button')) return;

      var full = p.innerHTML;
      // Find the first sentence end at least 80 characters in. The disclaimer opens with
      // "A note before you read." - 24 characters - so taking the FIRST '. ' cut almost
      // nothing and the guard below rejected it, leaving the note untouched.
      var cut = -1, from = 0;
      while (true) {
        var i = full.indexOf('. ', from);
        if (i < 0) break;
        if (i >= 80) { cut = i; break; }
        from = i + 2;
      }
      if (cut < 0) return;
      var head = full.slice(0, cut + 1);
      var rest = full.slice(cut + 1);

      var more = document.createElement('div');
      more.style.display = 'none';
      more.innerHTML = rest;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Read the rest';
      btn.style.cssText = 'margin-top:8px;background:none;border:0;padding:0;' +
        'color:var(--accent);font-weight:700;font-size:13px;cursor:pointer';

      btn.onclick = function () {
        var open = more.style.display !== 'none';
        more.style.display = open ? 'none' : 'block';
        btn.textContent = open ? 'Read the rest' : 'Show less';
      };

      p.innerHTML = head;
      p.appendChild(more);
      p.appendChild(btn);
      p.dataset.shrunk = '1';
    });
  }

  function run() {
    var tries = 0;
    var iv = setInterval(function () {
      var ok = groupDrawer();
      shrinkNotes();
      if (ok || ++tries > 30) clearInterval(iv);
    }, 300);
    window.addEventListener('hashchange', function () {
      setTimeout(function () { shrinkNotes(); }, 300);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
