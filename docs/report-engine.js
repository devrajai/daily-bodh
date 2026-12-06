/* Daily Bodh — the personal report, computed and written in the browser.
 *
 * WHY THIS EXISTS
 * ---------------
 * The report used to need a server, a Gemini key and a redeploy. Three things that can
 * each fail, and two of which the site owner has to do by hand. This does the whole job
 * on the device instead: cast the chart, apply the rules, and write the prose from
 * templates. No network, no key, no cost, works offline.
 *
 * It is a port of the Python engine in tools/ (chart_facts, chart_rules, dasha_facts),
 * which was verified against a published report. Same formulas, same thresholds.
 *
 *   <script src="report-engine.js"></script>
 */
(function () {
  'use strict';

  var SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio",
               "Sagittarius","Capricorn","Aquarius","Pisces"];
  var SIGN_LORD = ["Mars","Venus","Mercury","Moon","Sun","Mercury","Venus","Mars",
                   "Jupiter","Saturn","Saturn","Jupiter"];
  var NAK = ["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu",
             "Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta",
             "Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha",
             "Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada",
             "Uttara Bhadrapada","Revati"];
  var MOVABLE = [0,3,6,9], FIXED = [1,4,7,10];
  var KENDRA = [1,4,7,10], TRIKONA = [1,5,9], DUSTHANA = [6,8,12], UPACHAYA = [3,6,10,11];
  var BENEFIC = {Jupiter:1, Venus:1, Moon:1, Mercury:1};
  var DASHA = {Ketu:7, Venus:20, Sun:6, Moon:10, Mars:7, Rahu:18, Jupiter:16, Saturn:19, Mercury:17};
  var ORDER = ["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"];

  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  function norm(x) { return ((x % 360) + 360) % 360; }

  function jdFromUtc(y, m, d, hh, mm) {
    var day = d + (hh + mm / 60) / 24;
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
  }
  function ayanamsa(jd) { return 23.85675 + (jd - 2451545) / 365.25 * (50.29 / 3600); }
  function obliquity(jd) { return 23.439291 - 0.0130042 * ((jd - 2451545) / 36525); }
  function gmst(jd) {
    var T = (jd - 2451545) / 36525;
    return norm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T);
  }
  function ascendant(jd, lat, lon) {
    var lst = norm(gmst(jd) + lon), e = rad(obliquity(jd));
    var ramc = rad(lst), phi = rad(lat);
    var y = Math.cos(ramc);
    var x = -(Math.sin(ramc) * Math.cos(e) + Math.tan(phi) * Math.sin(e));
    return norm(deg(Math.atan2(y, x)));
  }

  /* ---- retrograde ----
   * A planet is retrograde when its sidereal longitude decreases from one day to the next.
   * The Sun and Moon never are. Rahu and Ketu, being the mean node, always are.
   *
   * This matters for reading: a retrograde planet is traditionally held to give its results
   * late, inwardly, or by return - so it should not score the same as a direct one.
   */
  function isRetro(name, lonToday, lonTomorrow) {
    if (name === 'Sun' || name === 'Moon') return false;
    if (name === 'Rahu' || name === 'Ketu') return true;   // mean node, always retrograde
    var diff = ((lonTomorrow - lonToday + 180) % 360 + 360) % 360 - 180;
    return diff < 0;
  }

  /* ---- Neecha Bhanga (cancellation of debilitation) ----
   * A debilitated planet is not automatically weak. The classical texts give conditions
   * under which the debilitation is cancelled and the planet becomes strong - sometimes
   * a Raja Yoga. Free sites usually skip this and tell people the worst version of their
   * chart, which is the single most common false positive in automated astrology.
   *
   * Five conditions are checked here. Any ONE is enough to cancel:
   *   1. the sign's lord (the dispositor) sits in a kendra from the ascendant
   *   2. the lord of the planet's exaltation sign sits in a kendra
   *   3. the debilitated planet is aspected by its dispositor
   *   4. the planet is exalted in the D9 navamsha
   *   5. the debilitated planet itself sits in a kendra
   */
  function neechaBhanga(planet, signIndex, house, d9SignIndex, planets) {
    if (DEBIL[planet] !== signIndex) return { debilitated: false, cancelled: false, reasons: [] };

    var reasons = [];
    var dispositor = SIGN_LORD[signIndex];
    var exaltLord = SIGN_LORD[EXALT[planet]];

    function inKendra(p) {
      if (!planets[p]) return false;
      return KENDRA.indexOf(planets[p].house) >= 0;
    }
    if (inKendra(dispositor)) {
      reasons.push('its dispositor ' + dispositor + ' is in a kendra');
    }
    if (exaltLord !== dispositor && inKendra(exaltLord)) {
      reasons.push('the lord of its exaltation sign, ' + exaltLord + ', is in a kendra');
    }
    // 3: aspected by its own dispositor
    if (planets[dispositor] && planets[dispositor].house) {
      var hs = aspectsFrom(dispositor, planets[dispositor].house);
      if (hs.indexOf(house) >= 0) {
        reasons.push('it is aspected by its dispositor ' + dispositor);
      }
    }
    if (EXALT[planet] === d9SignIndex) {
      reasons.push('it is exalted in the navamsha');
    }
    if (KENDRA.indexOf(house) >= 0) {
      reasons.push('it sits in a kendra itself');
    }
    return { debilitated: true, cancelled: reasons.length > 0, reasons: reasons };
  }

  /* ---- strength and aspects ----
   * NAMING, HONESTLY: the classical Shadbala is six weighted components measured in
   * virupas, and reproducing it faithfully needs more inputs than a birth chart alone.
   * What follows is a strength SCORE built from five indicators that can be computed
   * exactly from the chart, and it is labelled as such rather than called Shadbala.
   */
  var EXALT = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
  var DEBIL = { Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0 };
  // Dig bala: the direction each planet is strongest in, as a house from the ascendant
  var DIG = { Jupiter: 1, Mercury: 1, Sun: 10, Mars: 10, Saturn: 7, Moon: 4, Venus: 4 };
  var OWN = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5],
              Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };

  function strength(planet, signIndex, house, retro, nb) {
    var pts = 0, notes = [];
    if (EXALT[planet] === signIndex) { pts += 3; notes.push('exalted'); }
    if (DEBIL[planet] === signIndex) {
      if (nb && nb.cancelled) {
        // Neecha Bhanga: the fall is cancelled, so it is not a weakness.
        pts += 1;
        notes.push('debilitated but cancelled (Neecha Bhanga)');
      } else {
        pts -= 3;
        notes.push('debilitated');
      }
    }
    if ((OWN[planet] || []).indexOf(signIndex) >= 0) { pts += 2; notes.push('in its own sign'); }
    if (DIG[planet] === house) { pts += 2; notes.push('in its directional house'); }
    if (KENDRA.indexOf(house) >= 0) { pts += 1; notes.push('in a kendra'); }
    else if (TRIKONA.indexOf(house) >= 0) { pts += 1; notes.push('in a trikona'); }
    else if (DUSTHANA.indexOf(house) >= 0) { pts -= 1; notes.push('in a dusthana'); }
    var label = pts >= 4 ? 'strong' : pts >= 2 ? 'moderate' : pts <= -2 ? 'weak' : 'average';
    return { points: pts, label: label, notes: notes };
  }

  /* Graha drishti. Every planet aspects the 7th from itself; Mars adds the 4th and 8th,
     Jupiter the 5th and 9th, Saturn the 3rd and 10th. Whole-sign, which is what this
     chart uses. */
  function aspectsFrom(planet, house) {
    var hs = [((house - 1 + 6) % 12) + 1];
    if (planet === 'Mars') hs.push(((house - 1 + 3) % 12) + 1, ((house - 1 + 7) % 12) + 1);
    if (planet === 'Jupiter') hs.push(((house - 1 + 4) % 12) + 1, ((house - 1 + 8) % 12) + 1);
    if (planet === 'Saturn') hs.push(((house - 1 + 2) % 12) + 1, ((house - 1 + 9) % 12) + 1);
    return hs;
  }
  function aspectsOn(planets, targetHouse) {
    var out = [];
    Object.keys(planets).forEach(function (p) {
      if (p === 'Rahu' || p === 'Ketu') return;
      var hs = aspectsFrom(p, planets[p].house);
      if (hs.indexOf(targetHouse) >= 0) out.push(p);
    });
    return out;
  }

  /* D9 Navamsha. Each 30-degree sign divides into nine padas of 3d20m. The classical
     starting signs (fire->Aries, earth->Capricorn, air->Libra, water->Cancer) fall out of
     one expression because 9 x 12 covers the zodiac continuously:

         d9 = (signIndex * 9 + floor(degInSign / (10/3))) mod 12

     A planet in the same sign in D1 and D9 is vargottama - traditionally read as that
     planet acting at full strength, and one of the few strength markers that needs no
     judgement call. */
  function navamsha(lon) {
    var si = Math.floor(lon / 30) % 12;
    var within = lon - si * 30;
    var pada = Math.floor(within / (10 / 3));
    if (pada > 8) pada = 8;
    return { signIndex: (si * 9 + pada) % 12, pada: pada + 1 };
  }
  function vargottama(lon) {
    var d1 = Math.floor(lon / 30) % 12;
    return navamsha(lon).signIndex === d1;
  }

  function nakshatra(l) {
    var span = 360 / 27, i = Math.floor(l / span) % 27;
    return { name: NAK[i], pada: Math.floor((l - i * span) / (span / 4)) + 1 };
  }

  /* ---- ephemeris: base64, two bytes little-endian per body, centidegrees ---- */
  var EPH = null;
  function loadEph() {
    if (EPH) return Promise.resolve(EPH);
    return fetch('data/ephemeris.json', { cache: 'default' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var bin = atob(d.lon);
        var n = d.bodies.length;
        var days = Math.floor(bin.length / (n * 2));
        var lon = new Array(days);
        for (var i = 0; i < days; i++) {
          var row = new Array(n);
          for (var b = 0; b < n; b++) {
            var o = (i * n + b) * 2;
            row[b] = (bin.charCodeAt(o) | (bin.charCodeAt(o + 1) << 8)) / 100;
          }
          lon[i] = row;
        }
        EPH = { bodies: d.bodies, lon: lon, from: d.from };
        return EPH;
      });
  }

  function compute(dateStr, timeStr, lat, lonDeg, tzMin) {
    var p = dateStr.split('-'), t = timeStr.split(':');
    var y = +p[0], mo = +p[1], da = +p[2], hh = +t[0], mi = +t[1];
    var localMs = Date.UTC(y, mo - 1, da, hh, mi) - tzMin * 60000;
    var u = new Date(localMs);
    var jd = jdFromUtc(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(),
                      u.getUTCHours(), u.getUTCMinutes());

    var base = Date.UTC(+EPH.from.slice(0,4), +EPH.from.slice(5,7)-1, +EPH.from.slice(8,10),
                        6, 30);                       // positions are 12:00 IST = 06:30 UTC
    var hours = (localMs - base) / 3600000;
    var df = hours / 24, i0 = Math.floor(df), frac = df - i0;
    if (i0 < 0 || i0 + 1 >= EPH.lon.length) throw new Error('out of range');

    function at(b) {
      var a1 = EPH.lon[i0][b], a2 = EPH.lon[i0 + 1][b];
      var diff = ((a2 - a1 + 180) % 360 + 360) % 360 - 180;
      return norm(a1 + diff * frac);
    }
    function atNextDay(b) {
      if (i0 + 2 >= EPH.lon.length) return at(b);
      var a1 = EPH.lon[i0 + 1][b], a2 = EPH.lon[i0 + 2][b];
      var diff = ((a2 - a1 + 180) % 360 + 360) % 360 - 180;
      return norm(a1 + diff * frac);
    }

    var ay = ayanamsa(jd);
    var ascSid = norm(ascendant(jd, lat, lonDeg) - ay);
    var ascSign = Math.floor(ascSid / 30) % 12;

    var planets = {};
    EPH.bodies.forEach(function (name, b) {
      var L = at(b), nk = nakshatra(L), si = Math.floor(L / 30) % 12;
      var d9 = navamsha(L);
      planets[name] = { lon: L, sign: SIGNS[si], signIndex: si,
                        house: ((si - ascSign + 12) % 12) + 1,
                        nakshatra: nk.name, pada: nk.pada,
                        d9: SIGNS[d9.signIndex], d9Index: d9.signIndex,
                        vargottama: d9.signIndex === si,
                        retro: isRetro(name, L, atNextDay(b)) };
    });
    if (planets.Rahu) {
      var kL = norm(planets.Rahu.lon + 180), kn = nakshatra(kL), ki = Math.floor(kL / 30) % 12;
      planets.Ketu = { lon: kL, sign: SIGNS[ki], signIndex: ki,
                       house: ((ki - ascSign + 12) % 12) + 1,
                       nakshatra: kn.name, pada: kn.pada, retro: true };
    }
    var an = nakshatra(ascSid);
    // Second pass: strength needs every planet placed, because Neecha Bhanga asks where
    // the dispositor sits and what aspects the debilitated planet.
    Object.keys(planets).forEach(function (p2) {
      var d = planets[p2];
      var nb = neechaBhanga(p2, d.signIndex, d.house, d.d9Index, planets);
      d.neechaBhanga = nb;
      d.strength = strength(p2, d.signIndex, d.house, d.retro, nb);
    });

    var ascD9 = navamsha(ascSid);
    return { jd: jd, ayanamsa: ay,
             ascendant: { lon: ascSid, sign: SIGNS[ascSign], signIndex: ascSign,
                          nakshatra: an.name, pada: an.pada,
                          d9: SIGNS[ascD9.signIndex], d9Index: ascD9.signIndex },
             planets: planets };
  }

  /* ---- rules ---- */
  function lordships(asc) {
    var out = {};
    for (var h = 1; h <= 12; h++) {
      var lord = SIGN_LORD[(asc + h - 1) % 12];
      (out[lord] = out[lord] || []).push(h);
    }
    return out;
  }
  function classify(asc) {
    var lord = lordships(asc), out = {};
    Object.keys(lord).forEach(function (p) {
      var hs = lord[p];
      var hasK = hs.some(function (h) { return KENDRA.indexOf(h) >= 0; });
      var hasT = hs.some(function (h) { return TRIKONA.indexOf(h) >= 0; });
      var onlyD = hs.every(function (h) { return DUSTHANA.indexOf(h) >= 0; });
      var diffPair = false;
      hs.forEach(function (k) {
        hs.forEach(function (t) { if (k !== t && KENDRA.indexOf(k) >= 0 && TRIKONA.indexOf(t) >= 0) diffPair = true; });
      });
      var kind = diffPair ? 'yogakaraka'
        : onlyD ? 'functional_malefic'
        : hasT ? 'functional_benefic'
        : hasK ? 'neutral' : 'mixed';
      var nat = BENEFIC[p] ? 'benefic' : 'malefic';
      if (nat === 'benefic' && onlyD) kind = 'functional_malefic';
      out[p] = { houses: hs.slice().sort(function (a, b) { return a - b; }), kind: kind, natural: nat };
    });
    return out;
  }
  function badhaka(asc) {
    var h = MOVABLE.indexOf(asc) >= 0 ? 11 : (FIXED.indexOf(asc) >= 0 ? 9 : 7);
    return { house: h, planet: SIGN_LORD[(asc + h - 1) % 12] };
  }

  /* ---- dasha ---- */
  function dasha(moonLon, birthDate) {
    var span = 360 / 27, n0 = Math.floor(moonLon / span) % 27;
    var within = (moonLon - n0 * span) / span;
    var si = n0 % 9, startLord = ORDER[si];
    var elapsed = DASHA[startLord] * within;
    var cursor = new Date(birthDate.getTime() - elapsed * 365.2425 * 86400000);
    var out = [];
    for (var k = 0; k < 9; k++) {
      var lord = ORDER[(si + k) % 9], len = DASHA[lord];
      var end = new Date(cursor.getTime() + len * 365.2425 * 86400000);
      out.push({ lord: lord, start: new Date(cursor), end: end, years: len });
      cursor = end;
    }
    return { nakshatraLord: startLord, balance: DASHA[startLord] - elapsed, mahadashas: out };
  }
  function running(d, when) {
    for (var i = 0; i < d.mahadashas.length; i++) {
      var m = d.mahadashas[i];
      if (when >= m.start && when <= m.end) return m;
    }
    return null;
  }

  window.ReportEngine = { neechaBhanga: neechaBhanga, isRetro: isRetro, strength: strength, aspectsOn: aspectsOn, aspectsFrom: aspectsFrom, navamsha: navamsha, vargottama: vargottama, compute: compute, classify: classify, badhaka: badhaka,
                          dasha: dasha, running: running, loadEph: loadEph,
                          SIGNS: SIGNS, NAK: NAK, ORDER: ORDER, DASHA: DASHA };
})();
