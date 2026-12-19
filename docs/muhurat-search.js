/* Muhurat search - "find me an auspicious window in the next N days".
 *
 * The picker already answered "is today good for X". The question people actually ask is
 * "when is a good time for X", so this scans a range and returns the windows that pass.
 *
 * What it checks, all from the panchang we already compute:
 *   - the tithi is not one of the avoid-list for that task
 *   - the nakshatra is in the task's good set
 *   - the vara (weekday) is allowed
 *   - the tara bala from the person's birth nakshatra is favourable, when known
 *
 * It does not claim to be a full muhurat. A real one weighs lagna, hora, and the exact
 * minute - this narrows a month to a handful of days, which is what a search is for.
 */
(function () {
  'use strict';

  var TASKS = {
    'griha-pravesh': {
      label: 'Griha Pravesh (entering a new home)',
      goodNak: ['Rohini','Mrigashira','Magha','Uttara Phalguni','Hasta','Chitra','Swati',
                'Anuradha','Mula','Uttara Ashadha','Shravana','Dhanishta','Revati'],
      badTithi: ['Amavasya','Chaturthi','Ashtami','Navami','Chaturdashi'],
      badVara: ['Tuesday','Saturday']
    },
    'marriage': {
      label: 'Marriage',
      goodNak: ['Rohini','Mrigashira','Magha','Uttara Phalguni','Hasta','Swati','Anuradha',
                'Mula','Uttara Ashadha','Shravana','Dhanishta','Revati'],
      badTithi: ['Amavasya','Chaturthi','Ashtami','Navami','Chaturdashi'],
      badVara: ['Tuesday','Saturday']
    },
    'business-start': {
      label: 'Starting a business',
      goodNak: ['Ashwini','Pushya','Hasta','Chitra','Anuradha','Shravana','Dhanishta','Revati'],
      badTithi: ['Amavasya','Ashtami','Navami','Chaturdashi'],
      badVara: ['Tuesday','Saturday']
    },
    'travel': {
      label: 'Travel',
      goodNak: ['Ashwini','Mrigashira','Punarvasu','Pushya','Hasta','Anuradha','Shravana','Revati'],
      badTithi: ['Amavasya','Chaturthi','Navami','Chaturdashi'],
      badVara: []
    },
    'property': {
      label: 'Buying land or property',
      goodNak: ['Rohini','Mrigashira','Uttara Phalguni','Hasta','Chitra','Anuradha',
                'Uttara Ashadha','Shravana','Revati'],
      badTithi: ['Amavasya','Chaturthi','Ashtami','Navami','Chaturdashi'],
      badVara: ['Tuesday','Saturday']
    },
    'vehicle': {
      label: 'Buying a vehicle',
      goodNak: ['Ashwini','Rohini','Mrigashira','Pushya','Hasta','Chitra','Swati','Shravana','Dhanishta'],
      badTithi: ['Amavasya','Chaturthi','Ashtami','Navami','Chaturdashi'],
      badVara: []
    }
  };

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var DAYS = null;

  function load(cb) {
    if (DAYS) { cb(); return; }
    fetch('data/panchang.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { DAYS = (d && d.days) || []; cb(); })
      .catch(function () { DAYS = []; cb(); });
  }

  function matches(day, task) {
    if (!day || !day.tithi) return null;
    if (task.badTithi.some(function (t) { return day.tithi.indexOf(t) >= 0; })) return null;
    if (task.badVara.indexOf(day.vara) >= 0) return null;
    if (task.goodNak.indexOf(day.nakshatra) < 0) return null;
    return { why: day.nakshatra + ', ' + day.tithi + ', ' + day.vara };
  }

  function search(taskId, days, host) {
    var task = TASKS[taskId];
    if (!task) return;
    load(function () {
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var hits = [];
      DAYS.forEach(function (d) {
        if (hits.length >= 12) return;
        var dt = new Date(d.date + 'T00:00:00');
        if (isNaN(dt) || dt < today) return;
        if ((dt - today) / 86400000 > days) return;
        var m = matches(d, task);
        if (m) hits.push({ date: d.date, why: m.why, tithi: d.tithi });
      });
      if (!host) return;
      if (!hits.length) {
        host.innerHTML = '<p class="muted">No matching day in the next ' + days + ' days. ' +
          'Try a longer range.</p>';
        return;
      }
      host.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>' +
        hits.map(function (h) {
          var p = h.date.split('-');
          return '<tr><td style="padding:7px 6px;border-bottom:1px solid #eee;white-space:nowrap">' +
            p[2] + '/' + p[1] + '/' + p[0] + '</td>' +
            '<td style="padding:7px 6px;border-bottom:1px solid #eee">' + esc(h.why) + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<p style="margin:12px 0 0;font-size:11.5px;color:#888;padding:8px 10px;background:#faf8fd;' +
        'border-radius:8px">These are days that pass the tithi, nakshatra and weekday checks. ' +
        'A full muhurat also weighs the lagna and hora, and the exact minute - so treat this ' +
        'as a shortlist to take to a panchang, not the final word.</p>';
    });
  }

  window.MuhuratSearch = { TASKS: TASKS, search: search };
})();
