/* Daily Bodh — claims tracker.
 *
 * Log a prediction, mark later whether it happened, and see the running accuracy.
 * Stored on the device only. The point is to make "should I trust this?" a number
 * rather than an argument.
 *
 * Appends to the Jyotish tab, beside the financial astrology history.
 *   <script src="claims.js"></script>
 */
(function () {
  'use strict';

  var KEY = 'dailybodh.claims.v1';

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function load() {
    try { var r = localStorage.getItem(KEY); return r ? JSON.parse(r) : []; }
    catch (e) { return []; }
  }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }

  function stats(list) {
    var done = list.filter(function (c) { return c.outcome === 'right' || c.outcome === 'wrong'; });
    var right = done.filter(function (c) { return c.outcome === 'right'; }).length;
    return {
      total: list.length,
      judged: done.length,
      right: right,
      pending: list.filter(function (c) { return c.outcome === 'pending'; }).length,
      pct: done.length ? Math.round((right / done.length) * 100) : null
    };
  }

  function render() {
    var host = el('claimshost');
    if (!host) return;
    var list = load().slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    var st = stats(list);

    var summary = st.pct === null
      ? '<p class="muted">No claims judged yet. Add one, then mark it once the date has passed.</p>'
      : '<div style="text-align:center;padding:10px 0">' +
        '<div style="font-size:30px;font-weight:700;color:var(--accent)">' + st.pct + '%</div>' +
        '<div class="muted" style="font-size:12.5px">' + st.right + ' right of ' + st.judged +
        ' judged \u00b7 ' + st.pending + ' pending</div></div>';

    var rows = list.map(function (c, i) {
      var badge = c.outcome === 'right' ? '<span style="color:#15803d;font-weight:700">right</span>'
        : c.outcome === 'wrong' ? '<span style="color:#b91c1c;font-weight:700">wrong</span>'
        : '<span class="muted">pending</span>';
      return '<div style="padding:9px 0;border-bottom:1px solid #eee">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">' +
        '<span class="muted" style="font-size:12px">' + esc(c.date || '') +
        (c.source ? ' \u00b7 ' + esc(c.source) : '') + '</span>' + badge + '</div>' +
        '<div style="font-size:13.5px;margin-top:3px">' + esc(c.text) + '</div>' +
        '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">' +
        '<button class="chip" data-i="' + i + '" data-o="right" style="font-size:11.5px">Right</button>' +
        '<button class="chip" data-i="' + i + '" data-o="wrong" style="font-size:11.5px">Wrong</button>' +
        '<button class="chip" data-i="' + i + '" data-o="pending" style="font-size:11.5px">Pending</button>' +
        '<button class="chip" data-i="' + i + '" data-o="del" style="font-size:11.5px">Delete</button>' +
        '</div></div>';
    }).join('');

    host.innerHTML =
      '<div class="card"><h3>Claims tracker</h3>' +
      '<p class="muted">Log a prediction when you see it, then mark it once the date has passed. ' +
      'After a few weeks you will know whether the source is worth following \u2014 which is a ' +
      'question no amount of argument settles.</p>' +
      '<label>Date the claim was made</label>' +
      '<input id="clDate" type="date">' +
      '<label style="margin-top:8px">Source (optional)</label>' +
      '<input id="clSrc" placeholder="Channel or astrologer">' +
      '<label style="margin-top:8px">The prediction, exactly as made</label>' +
      '<textarea id="clText" rows="2" placeholder="e.g. Nifty will fall below 24,000 by Friday"></textarea>' +
      '<div style="margin-top:10px"><button class="chip" id="clAdd">Add claim</button></div>' +
      '<h4 style="margin-top:16px">Accuracy</h4>' + summary +
      (rows ? '<h4 style="margin-top:12px">Logged claims</h4>' + rows : '') +
      '<div class="warn">Two rules make this honest. Write the prediction <strong>exactly</strong> as ' +
      'it was made, before you know the outcome \u2014 otherwise memory edits it. And mark it wrong ' +
      'when it is wrong, not "roughly right", because roughly right is what everyone claims ' +
      'afterwards. Stored on this device only.</div></div>';

    var add = el('clAdd');
    if (add) add.onclick = function () {
      var t = (el('clText').value || '').trim();
      if (!t) { el('clText').focus(); return; }
      var d = el('clDate').value || new Date().toISOString().slice(0, 10);
      var list2 = load();
      list2.push({ date: d, source: (el('clSrc').value || '').trim(), text: t, outcome: 'pending' });
      save(list2); render();
    };

    Array.prototype.forEach.call(host.querySelectorAll('button[data-o]'), function (b) {
      b.onclick = function () {
        var i = +b.getAttribute('data-i'), o = b.getAttribute('data-o');
        var list3 = load().slice().sort(function (a, c) { return (c.date || '').localeCompare(a.date || ''); });
        if (o === 'del') list3.splice(i, 1);
        else list3[i].outcome = o;
        save(list3); render();
      };
    });
  }

  function attach() {
    var sec = el('jyotish') || el('shastra');
    if (!sec) return;
    var host = el('claimshost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'claimshost';
      sec.appendChild(host);
    }
    if (!host.innerHTML.trim()) render();
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (el('jyotish') || el('shastra')) { attach(); clearInterval(iv); }
      else if (++tries > 40) clearInterval(iv);
    }, 250);
    window.addEventListener('hashchange', function () { setTimeout(attach, 200); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
