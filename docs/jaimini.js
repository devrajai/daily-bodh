/* Jaimini Chara dasha and the antardasha breakdown, in the browser.
 *
 * Chara dasha gives each SIGN a period, where Vimshottari gives each PLANET one. The
 * length comes from where the sign's lord sits, so two charts with the same ascendant
 * but different placements get different timelines. That is the point of it.
 *
 * The rule is arithmetic, not interpretation:
 *   odd-footed signs count zodiacally, even-footed in reverse,
 *   period = signs from the sign to its lord, counting the lord's sign but not its own.
 */
(function () {
  'use strict';
  var SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo',
               'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  var LORD = ['Mars','Venus','Mercury','Moon','Sun','Mercury',
              'Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
  var ODD_FOOTED = [0,1,2,6,7,8];

  function yearsFor(sign, pl) {
    var lord = LORD[sign], ls = pl[lord];
    if (ls == null) return 12;
    if (ls === sign) return 12;
    // JS ka % negative de sakta hai (-4 % 12 = -4, not 8). +12 se wrap karo, warna
    // period negative aa jaata hai - jo maine pehle run mein dekha: "Sagittarius -4y".
    if (ODD_FOOTED.indexOf(sign) >= 0) return (((ls - sign) + 12) % 12) || 12;
    return (((sign - ls) + 12) % 12) || 12;
  }

  function charaDasha(ascSign, pl) {
    var seq = [], sign = ascSign, forward = ODD_FOOTED.indexOf(ascSign) >= 0;
    for (var i = 0; i < 12; i++) {
      seq.push({ sign: SIGNS[sign], signIndex: sign, years: yearsFor(sign, pl) });
      sign = (sign + (forward ? 1 : -1) + 12) % 12;
    }
    var t = 0;
    seq.forEach(function (r) { r.from = t; r.to = t + r.years; t += r.years; });
    return { ascendant: SIGNS[ascSign], total: t,
             direction: forward ? 'zodiacal' : 'reverse', periods: seq };
  }

  /* Vimshottari antardasha inside a mahadasha. The order starts from the mahadasha lord
     and runs the same sequence as the dasha itself; each sub-period is proportional. */
  var ORDER = ['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
  var YEARS = { Ketu:7, Venus:20, Sun:6, Moon:10, Mars:7, Rahu:18, Jupiter:16, Saturn:19, Mercury:17 };

  function antardasha(lord, startDate) {
    if (ORDER.indexOf(lord) < 0) return [];
    var total = YEARS[lord], i0 = ORDER.indexOf(lord), t = 0, out = [];
    for (var i = 0; i < 9; i++) {
      var sub = ORDER[(i0 + i) % 9];
      var len = total * YEARS[sub] / 120;
      var from = new Date(startDate.getTime() + t * 365.2425 * 86400000);
      var to = new Date(startDate.getTime() + (t + len) * 365.2425 * 86400000);
      out.push({ lord: sub, years: Math.round(len * 100) / 100, from: from, to: to });
      t += len;
    }
    return out;
  }

  window.Jaimini = { charaDasha: charaDasha, antardasha: antardasha, SIGNS: SIGNS, ORDER: ORDER };
})();
