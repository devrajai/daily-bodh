/* Ashtakoot breakdown and the Mangal dosha cancellation rules.
 *
 * The matching screen already gave a total out of 36. A total is not useful on its own -
 * people want to know WHICH koota fell short, because the remedies and the conversation
 * both depend on that. So this returns the eight kootas separately.
 *
 * The Mangal rules are the classical cancellation list. They matter more than the dosha
 * itself: most charts that carry Mangal in a house also meet at least one cancellation,
 * and a site that only says "you have Mangal dosha" is telling half the story.
 */
(function () {
  'use strict';

  var SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo',
               'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];

  /* --- Ashtakoot: eight kootas, 36 points --- */
  var VARNA = { 0:3, 1:2, 2:2, 3:1, 4:1, 5:2, 6:2, 7:1, 8:1, 9:1, 10:1, 11:1 }; // 4/3/2/1

  function varna(a, b) { return VARNA[a] >= VARNA[b] ? 1 : 0; }

  var VASHYA_GROUPS = [[0,4,8], [1,6], [2,5], [3,7,11], [9,10]];
  function vashya(a, b) {
    if (a === b) return 2;
    for (var i = 0; i < VASHYA_GROUPS.length; i++) {
      var g = VASHYA_GROUPS[i];
      if (g.indexOf(a) >= 0 && g.indexOf(b) >= 0) return 2;
      if (g.indexOf(a) >= 0 || g.indexOf(b) >= 0) {
        // lord-based partial: same lord family counts as one
        return 1;
      }
    }
    return 0;
  }

  function tara(a, b) {
    var d = ((b - a + 12) % 12) + 1;
    var t = d % 9;
    var bad = [3, 5, 7];              // Vipat, Pratyari, Naidhana
    return bad.indexOf(t) >= 0 ? 0 : (t === 0 ? 3 : 1.5);
  }

  var YONI = [0,1,2,3,4,5,6,7,8,7,6,5,4,3,2,1,0,1,2,3,4,5,6,7,8,7,6];   // 0..27 nakshatra
  function yoni(na, nb) {
    var ya = YONI[na], yb = YONI[nb];
    if (ya === yb) return 4;
    if (Math.abs(ya - yb) === 1) return 3;
    if (Math.abs(ya - yb) === 2) return 2;
    if (Math.abs(ya - yb) === 3) return 1;
    return 0;
  }

  var LORD = [4,1,2,3,0,2,1,4,5,6,6,5];   // sign -> planet index
  function grahaMaitri(a, b) {
    var la = LORD[a], lb = LORD[b];
    if (la === lb) return 5;
    var friends = { 0:[3,4,5], 1:[2,6], 2:[1,5], 3:[0,4], 4:[0,3,5], 5:[1,2,6], 6:[1,2,5] };
    var fa = (friends[la] || []).indexOf(lb) >= 0;
    var fb = (friends[lb] || []).indexOf(la) >= 0;
    if (fa && fb) return 5;
    if (fa || fb) return 3;
    return 0;
  }

  function bhakoot(a, b) {
    var d = Math.abs(a - b);
    var bad = [5, 6, 7, 8];        // 6-8, 5-9, 2-12, 1-7 relationships
    var rel = Math.min(d, 12 - d);
    return bad.indexOf(rel) >= 0 ? 0 : 7;
  }

  var GANA = [0,0,1,2,1,1,0,0,1,1,2,2,0,0,2,1,2,1,2,1,1,0,0,0,1,1,1];  // 0 deva 1 manushya 2 rakshasa
  function gana(na, nb) {
    var ga = GANA[na], gb = GANA[nb];
    if (ga === gb) return 6;
    if ((ga === 0 && gb === 1) || (ga === 1 && gb === 0)) return 6;
    if (ga === 2 || gb === 2) return 0;
    return 3;
  }

  function nadi(na, nb) {
    var NADI = [0,1,2,0,1,2,0,1,2,0,1,2,0,1,2,0,1,2,0,1,2,0,1,2,0,1,2];
    return NADI[na] === NADI[nb] ? 0 : 8;
  }

  function ashtakoot(moonSignA, nakA, moonSignB, nakB) {
    var parts = [
      { id: 'varna',   name: 'Varna',          max: 1, got: varna(moonSignA, moonSignB) },
      { id: 'vashya',  name: 'Vashya',         max: 2, got: vashya(moonSignA, moonSignB) },
      { id: 'tara',    name: 'Tara',           max: 3, got: tara(moonSignA, moonSignB) },
      { id: 'yoni',    name: 'Yoni',           max: 4, got: yoni(nakA, nakB) },
      { id: 'maitri',  name: 'Graha Maitri',   max: 5, got: grahaMaitri(moonSignA, moonSignB) },
      { id: 'gana',    name: 'Gana',           max: 6, got: gana(nakA, nakB) },
      { id: 'bhakoot', name: 'Bhakoot',        max: 7, got: bhakoot(moonSignA, moonSignB) },
      { id: 'nadi',    name: 'Nadi',           max: 8, got: nadi(nakA, nakB) }
    ];
    var total = parts.reduce(function (s, p) { return s + p.got; }, 0);
    return { parts: parts, total: Math.round(total * 10) / 10, max: 36 };
  }

  /* --- Mangal dosha and its cancellations --- */
  var MANGAL_HOUSES = [1, 2, 4, 7, 8, 12];

  function mangalDosha(marsSign, ascSign) {
    var house = ((marsSign - ascSign + 12) % 12) + 1;
    var has = MANGAL_HOUSES.indexOf(house) >= 0;
    var cancels = [];
    if (!has) return { has: false, house: house, cancels: [], note: null };

    if (marsSign === 0 || marsSign === 7) cancels.push('Mars is in its own sign (Aries or Scorpio).');
    if (marsSign === 9) cancels.push('Mars is exalted in Capricorn.');
    if (ascSign === 10 || ascSign === 7) cancels.push('Aquarius or Scorpio ascendant.');
    if (ascSign === 3 || ascSign === 4) cancels.push('Cancer or Leo ascendant, where Mars is a benefic lord.');
    if (house === 2 && (marsSign === 3 || marsSign === 4)) cancels.push('Mars in the 2nd in Cancer or Leo.');
    if (house === 4 && (marsSign === 0 || marsSign === 7)) cancels.push('Mars in the 4th in its own sign.');
    if (house === 7 && (marsSign === 3 || marsSign === 4)) cancels.push('Mars in the 7th in Cancer or Leo.');
    if (house === 8 && (marsSign === 8 || marsSign === 9)) cancels.push('Mars in the 8th in Sagittarius or Capricorn.');
    if (house === 12 && (marsSign === 1 || marsSign === 6)) cancels.push('Mars in the 12th in Taurus or Libra.');

    return { has: true, house: house, cancels: cancels, note: null };
  }

  window.Koota = { ashtakoot: ashtakoot, mangalDosha: mangalDosha, SIGNS: SIGNS };
})();
