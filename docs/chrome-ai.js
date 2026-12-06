/* Daily Bodh — optional on-device AI upgrade.
 *
 * Chrome ships a small model (Gemini Nano) that runs locally in the browser. Where it
 * exists, the report's template prose is handed to it to be rewritten more naturally.
 * Where it does not, nothing changes: the templates are already on screen.
 *
 * Three rules this follows:
 *   - It never blocks. The template report is shown first, and upgraded in place if the
 *     model is available and fast enough.
 *   - It never invents. The model is given the same facts the templates used and told to
 *     rewrite, not to add. Anything it returns is length-checked before replacing text.
 *   - It fails silently. No model, no download, an error, a timeout - all fall back to
 *     the template with no message.
 *
 *   <script src="chrome-ai.js"></script>
 */
(function () {
  'use strict';

  var TIMEOUT_MS = 12000;

  function api() {
    if (typeof window.LanguageModel !== 'undefined') return window.LanguageModel;
    if (window.ai && window.ai.languageModel) return window.ai.languageModel;
    return null;
  }

  function available() {
    var a = api();
    if (!a) return Promise.resolve('unavailable');
    if (typeof a.availability === 'function') {
      return a.availability().catch(function () { return 'unavailable'; });
    }
    if (typeof a.capabilities === 'function') {
      return a.capabilities().then(function (c) {
        return (c && c.available) ? 'available' : 'unavailable';
      }).catch(function () { return 'unavailable'; });
    }
    return Promise.resolve('unavailable');
  }

  function withTimeout(p, ms) {
    return Promise.race([
      p,
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })
    ]);
  }

  /* Rewrite one section. The prompt gives the model the facts and the draft, and forbids
     adding anything - it is a rewriter, not an author. */
  function rewrite(session, title, body, basedOn) {
    var prompt =
      'Rewrite the passage below so it reads naturally, in the same voice and length.\n' +
      'Rules: keep every fact exactly as stated. Do not add any placement, planet, house, ' +
      'date or claim that is not already in the passage. Do not add advice, remedies, ' +
      'gemstones or predictions. Keep it within 25% of the original length. Return only ' +
      'the rewritten passage, no preamble.\n\n' +
      'Heading: ' + title + '\n' +
      'Facts it rests on: ' + basedOn + '\n\n' +
      'Passage:\n' + body;
    return withTimeout(session.prompt(prompt), TIMEOUT_MS);
  }

  /* Upgrade a rendered report in place. `host` holds .card elements in order. */
  function upgrade(host, report) {
    if (!host || !report || !report.sections) return Promise.resolve(false);
    return available().then(function (state) {
      if (state !== 'available' && state !== 'readily' && state !== 'downloadable') {
        return false;
      }
      var a = api();
      var createOpts = { systemPrompt:
        'You rewrite Vedic astrology text plainly. You never invent placements or dates. ' +
        'You never give medical, legal or financial advice.' };
      return a.create(createOpts).then(function (session) {
        var cards = host.querySelectorAll('.card');
        var chain = Promise.resolve();
        report.sections.forEach(function (sec, i) {
          chain = chain.then(function () {
            var card = cards[i + 1];              // card 0 is the note
            if (!card) return;
            var p = card.querySelector('p');
            if (!p) return;
            return rewrite(session, sec.title, sec.body, sec.basedOn || '')
              .then(function (txt) {
                if (!txt || typeof txt !== 'string') return;
                var t = txt.trim();
                // refuse a rewrite that dropped most of the content or ballooned it
                if (t.length < sec.body.length * 0.5) return;
                if (t.length > sec.body.length * 1.8) return;
                p.textContent = t;
                p.style.transition = 'opacity .4s';
              })
              .catch(function () {});
          });
        });
        return chain.then(function () {
          if (session.destroy) { try { session.destroy(); } catch (e) {} }
          return true;
        });
      });
    }).catch(function () { return false; });
  }

  window.ChromeAI = { available: available, upgrade: upgrade };
})();
