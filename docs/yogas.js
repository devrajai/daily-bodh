/* Classical yogas - the named combinations, as rules over computed positions.
 *
 * Each yoga here is a rule, not a sentence. That matters: the site already had Neecha
 * Bhanga as a rule, and the moment a second copy of a rule exists in prose, the two
 * drift. So a yoga is defined once, tested against a constructed chart, and the text is
 * produced from the rule firing.
 *
 * Only combinations whose definition is not disputed are included. A yoga that different
 * schools define differently is left out rather than picked arbitrarily.
 */
(function () {
  'use strict';

  var KENDRA = [1, 4, 7, 10];
  var TRIKONA = [1, 5, 9];
  var DUSTHANA = [6, 8, 12];

  function housesFrom(asc, signIdx) { return ((signIdx - asc + 12) % 12) + 1; }

  function ownSign(p, s) {
    var L = { Sun:[4], Moon:[3], Mars:[0,7], Mercury:[2,5], Jupiter:[8,11],
              Venus:[1,6], Saturn:[9,10] };
    return (L[p] || []).indexOf(s) >= 0;
  }
  function exalted(p, s) {
    var E = { Sun:0, Moon:1, Mars:9, Mercury:5, Jupiter:3, Venus:11, Saturn:6 };
    return E[p] === s;
  }

  /* Each entry: id, name, rule(placements, asc), text */
  var YOGAS = [
    {
      id: 'gaja-kesari',
      name: 'Gaja Kesari',
      rule: function (pl, asc) {
        var j = pl.Jupiter, m = pl.Moon;
        if (j == null || m == null) return null;
        var d = Math.abs(((j - m + 12) % 12));
        return (d === 0 || d === 3 || d === 6 || d === 9)
          ? 'Jupiter is in a kendra from the Moon.' : null;
      },
      text: 'Jupiter in a kendra from the Moon. The tradition reads this as judgement ' +
            'tempered by feeling - the ability to weigh a situation without losing the ' +
            'human part of it.'
    },
    {
      id: 'chandra-mangala',
      name: 'Chandra Mangala',
      rule: function (pl) {
        var m = pl.Moon, ma = pl.Mars;
        if (m == null || ma == null) return null;
        return m === ma ? 'Mars and the Moon share a sign.' : null;
      },
      text: 'Mars and the Moon together. Read as drive joined to feeling: the capacity ' +
            'to act on what one cares about, and the risk of acting before thinking.'
    },
    {
      id: 'budha-aditya',
      name: 'Budha Aditya',
      rule: function (pl) {
        var s = pl.Sun, me = pl.Mercury;
        if (s == null || me == null) return null;
        return s === me ? 'Mercury is with the Sun.' : null;
      },
      text: 'Mercury with the Sun. Traditionally sharpens analysis and expression; also ' +
            'the combination where a planet close to the Sun is said to be combust.'
    },
    {
      id: 'panch-mahapurusha',
      name: 'Pancha Mahapurusha',
      rule: function (pl, asc) {
        var found = [];
        ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].forEach(function (p) {
          var s = pl[p];
          if (s == null) return;
          var h = housesFrom(asc, s);
          if (KENDRA.indexOf(h) >= 0 && (ownSign(p, s) || exalted(p, s))) {
            found.push(p + ' in the ' + h + 'th in its own or exaltation sign');
          }
        });
        return found.length ? found.join('; ') : null;
      },
      text: 'One of the five planets in a kendra in its own sign or exaltation. Each has ' +
            'its own name in the texts - Ruchaka, Bhadra, Hamsa, Malavya, Sasa - and all ' +
            'five are read as a strong, self-directed temperament.'
    },
    {
      id: 'kemadruma',
      name: 'Kemadruma',
      rule: function (pl) {
        var m = pl.Moon;
        if (m == null) return null;
        var near = ['Sun', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].filter(function (p) {
          var s = pl[p];
          if (s == null) return false;
          var d = (s - m + 12) % 12;
          return d === 0 || d === 1 || d === 11;      // same, 2nd, or 12th from the Moon
        });
        return near.length === 0
          ? 'No planet beside the Moon in the 2nd, 12th or same sign.' : null;
      },
      text: 'No planet in the second, twelfth or same sign as the Moon. The texts read ' +
            'this as a mind that has to find its own footing. It is also one of the most ' +
            'frequently cancelled combinations, so it should not be read alone.'
    },
    {
      id: 'dhana',
      name: 'Dhana yoga',
      rule: function (pl, asc) {
        var l2 = (asc + 1) % 12, l11 = (asc + 10) % 12;
        var lords = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
        var L = { 0:'Mars',1:'Venus',2:'Mercury',3:'Moon',4:'Sun',5:'Mercury',
                  6:'Venus',7:'Mars',8:'Jupiter',9:'Saturn',10:'Saturn',11:'Jupiter' };
        var p2 = L[l2], p11 = L[l11];
        if (p2 === p11) return null;
        var s2 = pl[p2], s11 = pl[p11];
        if (s2 == null || s11 == null) return null;
        var d = Math.abs(((s2 - s11 + 12) % 12));
        return (d === 0 || d === 6)
          ? 'The lords of the 2nd and 11th are together or opposite.' : null;
      },
      text: 'The lords of the 2nd (what you hold) and the 11th (what comes in) in the same ' +
            'sign or opposite each other. Traditionally read as a capacity to accumulate, ' +
            'not as a promise of wealth.'
    }
  ];

  function find(placements, ascSign) {
    var out = [];
    YOGAS.forEach(function (y) {
      var why = null;
      try { why = y.rule(placements, ascSign); } catch (e) { why = null; }
      if (why) out.push({ id: y.id, name: y.name, why: why, text: y.text });
    });
    return out;
  }

  window.Yogas = { YOGAS: YOGAS, find: find, housesFrom: housesFrom };
})();
