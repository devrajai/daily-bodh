/* Daily Bodh — Sukhi, the floating companion. Clean rebuild.
 *
 * NEW FILENAME ON PURPOSE. The old service worker cached sukhii-button.js and
 * sukhii.js cache-first, so edits to them never reached a returning visitor. A new
 * name is the one thing a stale cache cannot intercept.
 *
 * Layout: a true full-screen sheet. Header pinned, input and answer fill the middle,
 * nothing wasted at the bottom.
 *
 *   <script src="suki-ui.js"></script>
 */
(function () {
  'use strict';

  var open = false;
  var loading = false;

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function ensureCore(cb) {
    if (window.DBSukhi) { cb(); return; }
    if (loading) return;
    loading = true;
    var s = document.createElement('script');
    s.src = 'sukhi.js';
    s.onload = function () { loading = false; cb(); };
    s.onerror = function () { loading = false; };
    document.head.appendChild(s);
  }

  function build() {
    if (el('sukiWrap')) return;

    var fab = document.createElement('button');
    fab.id = 'sukiFab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Open Sukhi');
    fab.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" fill="#fff"/>' +
      '<path d="M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z" fill="#fff" opacity=".8"/>' +
      '</svg>';
    fab.style.cssText = [
      'position:fixed', 'right:18px', 'bottom:88px', 'z-index:9997',
      'width:56px', 'height:56px', 'border-radius:50%', 'border:0',
      'background:linear-gradient(145deg,#7c4dff,#5b21b6)',
      'box-shadow:0 6px 20px rgba(91,33,182,.42)',
      'display:flex', 'align-items:center', 'justify-content:center',
      'cursor:pointer', 'padding:0'
    ].join(';');
    document.body.appendChild(fab);

    var wrap = document.createElement('div');
    wrap.id = 'sukiWrap';
    wrap.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:9999',
      'background:#fff', 'display:none',
      'flex-direction:column',
      'height:100dvh', 'max-height:100dvh', 'overflow:hidden'
    ].join(';');

    wrap.innerHTML =
      // header
      '<div style="flex:0 0 auto;display:flex;align-items:center;gap:10px;' +
        'padding:14px 16px;background:linear-gradient(135deg,#5b21b6,#7c4dff);color:#fff">' +
        '<div style="flex:1;min-width:0">' +
          '<div style="font-size:17px;font-weight:700;line-height:1.2">Sukhi</div>' +
          '<div style="font-size:11.5px;opacity:.85;line-height:1.2">Gita &amp; Upanishads</div>' +
        '</div>' +
        '<button id="sukiExport" type="button" aria-label="Export unanswered questions" ' +
          'title="Export questions Sukhi could not answer" ' +
          'style="width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.18);' +
          'color:#fff;font-size:14px;line-height:1;cursor:pointer;padding:0;margin-right:6px">' +
          '\u2913</button>' +
        '<button id="sukiClose" type="button" aria-label="Close" ' +
          'style="width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.18);' +
          'color:#fff;font-size:20px;line-height:1;cursor:pointer;padding:0">\u00d7</button>' +
      '</div>' +
      // scrolling body
      '<div id="sukiBody" style="flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;' +
        'padding:16px 16px 8px;display:flex;flex-direction:column"></div>' +
      // pinned composer
      '<div style="flex:0 0 auto;border-top:1px solid #eee;padding:10px 12px 14px;background:#fff">' +
        '<div id="sukiLangs" style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;' +
          '-webkit-overflow-scrolling:touch"></div>' +
        '<div style="display:flex;gap:8px;align-items:flex-end">' +
          '<textarea id="sukiIn" rows="1" placeholder="What is on your mind?" ' +
            'style="flex:1;min-height:44px;max-height:120px;resize:none;border:1px solid #ddd;' +
            'border-radius:22px;padding:11px 14px;font-size:15px;font-family:inherit;' +
            'line-height:1.4;box-sizing:border-box"></textarea>' +
          '<button id="sukiSend" type="button" ' +
            'style="flex:0 0 auto;width:46px;height:46px;border-radius:50%;border:0;' +
            'background:#5b21b6;color:#fff;font-size:18px;cursor:pointer;padding:0">\u2191</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(wrap);

    el('sukiClose').onclick = close;
    el('sukiExport').onclick = function () {
      var csv = window.DBSukhi && window.DBSukhi.exportUnanswered
        ? window.DBSukhi.exportUnanswered() : null;
      if (!csv) { alert('Nothing to export yet - Sukhi has answered everything asked so far.'); return; }
      var a = document.createElement('a');
      a.download = 'sukhi-unanswered.csv';
      a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
      a.click();
    };
    el('sukiSend').onclick = ask;
    el('sukiIn').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); }
    });
    fab.onclick = function () { open ? close() : openPanel(); };
  }

  function openPanel() {
    open = true;
    el('sukiWrap').style.display = 'flex';
    document.body.style.overflow = 'hidden';
    ensureCore(function () {
      if (window.DBSukhi && window.DBSukhi.mount) window.DBSukhi.mount(el('sukiBody'));
      paintLangs();
    });
  }

  function close() {
    open = false;
    el('sukiWrap').style.display = 'none';
    document.body.style.overflow = '';
  }

  var LANGS = [['en', 'English'], ['hi', '\u0939\u093f\u0902\u0926\u0940'],
               ['ta', '\u0ba4\u0bae\u0bbf\u0bb4\u0bcd'], ['bn', '\u09ac\u09be\u0982\u09b2\u09be'],
               ['mr', '\u092e\u0930\u093e\u0920\u0940'], ['te', '\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41'],
               ['gu', '\u0a97\u0ac1\u0a9c\u0ab0\u0abe\u0aa4\u0ac0'], ['sa', '\u0938\u0902\u0938\u094d\u0915\u0943\u0924\u092e\u094d']];

  function paintLangs() {
    var box = el('sukiLangs');
    if (!box || box.dataset.done === '1') return;
    box.dataset.done = '1';
    var cur = (window.DBSukhi && window.DBSukhi.lang) ? window.DBSukhi.lang() : 'en';
    LANGS.forEach(function (pair) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = pair[1];
      b.dataset.lang = pair[0];
      var on = pair[0] === cur;
      b.style.cssText = 'flex:0 0 auto;border-radius:16px;padding:6px 12px;font-size:13px;' +
        'border:1px solid ' + (on ? '#5b21b6' : '#e2e2e2') + ';' +
        'background:' + (on ? '#5b21b6' : '#fff') + ';' +
        'color:' + (on ? '#fff' : '#333') + ';cursor:pointer;font-family:inherit';
      b.onclick = function () {
        if (window.DBSukhi && window.DBSukhi.setLang) window.DBSukhi.setLang(pair[0]);
        [].forEach.call(box.children, function (x) {
          var sel = x.dataset.lang === pair[0];
          x.style.background = sel ? '#5b21b6' : '#fff';
          x.style.color = sel ? '#fff' : '#333';
          x.style.borderColor = sel ? '#5b21b6' : '#e2e2e2';
        });
      };
      box.appendChild(b);
    });
  }

  function ask() {
    var t = el('sukiIn');
    var v = (t.value || '').trim();
    if (!v) { t.focus(); return; }
    if (window.DBSukhi && window.DBSukhi.ask) {
      window.DBSukhi.ask(v, el('sukiBody'));
      t.value = '';
      t.style.height = 'auto';
      el('sukiBody').scrollTop = el('sukiBody').scrollHeight;
    }
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (document.body) { build(); clearInterval(iv); }
      else if (++tries > 40) clearInterval(iv);
    }, 200);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open) close();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
