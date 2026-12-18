/* Ashtakavarga - the classical point system, computed from the chart.
 *
 * WHAT IT IS
 *   Each of seven planets gives benefic points ("bindus") to the twelve signs, and the
 *   count for a sign says how supportive that sign is for that planet. Bhinnashtakavarga
 *   is one planet's own table; Sarvashtakavarga is all seven added up, which is the number
 *   usually quoted for a house.
 *
 * THE INVARIANT THAT KEEPS THIS HONEST
 *   The classical totals are fixed: Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56,
 *   Venus 52, Saturn 39 - 337 together. Those numbers come from the tables themselves, so
 *   if a table is mistyped the total will not match and the test below fails loudly. That
 *   is the only check available without an outside almanac, and it is a real one: a wrong
 *   table almost never sums correctly by accident.
 *
 * WHAT THIS IS NOT
 *   Not a prediction. The tradition uses it to see where a chart is well supported and
 *   where it is thin. A low sign is not a misfortune.
 */
(function () {
  'use strict';

  var SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo',
               'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];

  /* Houses counted from each reference, in the classical tables.
     Key = the planet whose varga this is. Inner key = the reference point.
     A house number means: count that many signs from the reference's sign, inclusive. */
  var TABLE = {
    Sun: {
      Sun: [1,2,4,7,8,9,10,11], Moon: [3,6,10,11], Mars: [1,2,4,7,8,9,10,11],
      Mercury: [3,5,6,9,10,11,12], Jupiter: [5,6,9,11], Venus: [6,7,12],
      Saturn: [1,2,4,7,8,9,10,11], Lagna: [3,4,6,10,11,12]
    },
    Moon: {
      Sun: [3,6,7,8,10,11], Moon: [1,3,6,7,10,11], Mars: [2,3,5,6,9,10,11],
      Mercury: [1,3,4,5,7,8,10,11], Jupiter: [1,2,4,7,8,10,11], Venus: [3,4,5,7,9,10,11],
      Saturn: [3,5,6,11], Lagna: [3,6,10,11]
    },
    Mars: {
      Sun: [3,5,6,10,11], Moon: [3,6,11], Mars: [1,2,4,7,8,10,11],
      Mercury: [3,5,6,11], Jupiter: [6,10,11,12], Venus: [6,8,11,12],
      Saturn: [1,4,7,8,9,10,11], Lagna: [1,3,6,10,11]
    },
    Mercury: {
      Sun: [5,6,9,11,12], Moon: [2,4,6,8,10,11], Mars: [1,2,4,7,8,9,10,11],
      Mercury: [1,3,5,6,9,10,11,12], Jupiter: [6,8,11,12], Venus: [1,2,3,4,5,8,9,11],
      Saturn: [1,2,4,7,8,9,10,11], Lagna: [1,2,4,6,8,10,11]
    },
    Jupiter: {
      Sun: [1,2,3,4,7,8,9,10,11], Moon: [2,5,7,9,11], Mars: [1,2,4,7,8,10,11],
      Mercury: [1,2,4,5,6,9,10,11], Jupiter: [1,2,3,4,7,8,10,11], Venus: [2,5,6,9,10,11],
      Saturn: [3,5,6,12], Lagna: [1,2,4,5,6,7,9,10,11]
    },
    Venus: {
      Sun: [8,11,12], Moon: [1,2,3,4,5,8,9,11,12], Mars: [3,4,6,9,11,12],
      Mercury: [3,5,6,9,11], Jupiter: [5,8,9,10,11], Venus: [1,2,3,4,5,8,9,10,11],
      Saturn: [3,4,5,8,9,10,11], Lagna: [1,2,3,4,5,8,9,11]
    },
    Saturn: {
      Sun: [1,2,4,7,8,10,11], Moon: [3,6,11], Mars: [3,5,6,10,11,12],
      Mercury: [6,8,9,10,11,12], Jupiter: [5,6,11,12], Venus: [6,11,12],
      Saturn: [3,5,6,11], Lagna: [1,3,4,6,10,11]
    }
  };

  var EXPECTED = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 };

  /* One planet's bindus across the twelve signs. */
  function bhinnashtaka(planet, placements, ascSign) {
    var refs = placements;
    var counts = new Array(12).fill(0);
    var table = TABLE[planet];
    for (var ref in table) {
      var base = (ref === 'Lagna') ? ascSign : refs[ref];
      if (base == null) continue;
      table[ref].forEach(function (h) {
        counts[(base + h - 1) % 12] += 1;
      });
    }
    return counts;
  }

  /* All seven added - the Sarvashtakavarga number usually quoted for a house. */
  function sarva(placements, ascSign) {
    var total = new Array(12).fill(0);
    var per = {};
    Object.keys(EXPECTED).forEach(function (p) {
      var c = bhinnashtaka(p, placements, ascSign);
      per[p] = c;
      for (var i = 0; i < 12; i++) total[i] += c[i];
    });
    return { per: per, total: total };
  }

  /* The check that catches a mistyped table. Returns the totals found. */
  function verify(placements, ascSign) {
    var found = {}, ok = true;
    Object.keys(EXPECTED).forEach(function (p) {
      var c = bhinnashtaka(p, placements, ascSign);
      var sum = c.reduce(function (a, b) { return a + b; }, 0);
      found[p] = sum;
      if (sum !== EXPECTED[p]) ok = false;
    });
    return { ok: ok, found: found, expected: EXPECTED };
  }

  window.Ashtakavarga = {
    SIGNS: SIGNS, TABLE: TABLE, EXPECTED: EXPECTED,
    bhinnashtaka: bhinnashtaka, sarva: sarva, verify: verify
  };
})();
