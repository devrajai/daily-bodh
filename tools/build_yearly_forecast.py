#!/usr/bin/env python3
"""Build a Moon-sign yearly forecast from the bundled JPL ephemeris.

HOW THE COMMERCIAL REPORTS DO IT
--------------------------------
A published "Moon Sign Forecast" is not written by hand per sign. It is computed: take the
slow planets' sign positions through the year, read each one from the twelve Moon signs,
score the house it falls in, and roll that up into months and a yearly rating. Saturn's
Sade Sati is the same computation over three consecutive signs.

This does that from docs/data/ephemeris.json, which is JPL DE421-derived and already
verified on the site. Nothing is copied from any published report - the method is
classical and the numbers are ours.

FAVOURABLE HOUSES FROM THE MOON (classical gochar)
  Saturn   3, 6, 11          (and Sade Sati / Dhaiyya are the exceptions)
  Jupiter  2, 5, 7, 9, 11
  Rahu     3, 6, 10, 11
  Mars     3, 6, 11
  Sun      3, 6, 10, 11

Output: docs/data/forecast-<year>.json
"""
import base64, json, os, struct, sys
from collections import defaultdict

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
         "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]

# house from the Moon sign that is held favourable, per body
GOOD = {
    "Saturn":  [3, 6, 11],
    "Jupiter": [2, 5, 7, 9, 11],
    "Rahu":    [3, 6, 10, 11],
    "Mars":    [3, 6, 11],
    "Sun":     [3, 6, 10, 11],
}
# rough weight: the slow planets colour a whole season, the fast ones a few days
WEIGHT = {"Saturn": 3.0, "Jupiter": 2.0, "Rahu": 1.5, "Mars": 0.8, "Sun": 0.5}


def load():
    """Return (from_date, bodies, lon) where lon[day][body] is a sidereal longitude in degrees.

    ephemeris.json stores longitudes as base64: two bytes little-endian per body, in
    centidegrees, in the order of 'bodies'. Decoding here keeps the site's data format
    untouched and makes the rest of this file read in plain degrees.
    """
    p = "docs/data/ephemeris.json"
    if not os.path.exists(p):
        print("missing", p, file=sys.stderr); sys.exit(1)
    d = json.load(open(p, encoding="utf-8"))
    bodies = d["bodies"]
    n = len(bodies)
    raw = base64.b64decode(d["lon"])
    days = len(raw) // (n * 2)
    lon = []
    for i in range(days):
        vals = struct.unpack_from("<" + "H" * n, raw, i * n * 2)
        lon.append([v / 100.0 for v in vals])
    return d["from"], bodies, lon


def sign_of(lon):
    return int(lon // 30) % 12


def build(eph, year):
    start, bodies, lon = eph
    idx = {b: i for i, b in enumerate(bodies)}
    y, m, d = [int(x) for x in start.split("-")]

    # find the day index for Jan 1 of the year
    import datetime
    base = datetime.date(y, m, d)
    jan1 = datetime.date(year, 1, 1)
    off = (jan1 - base).days
    if off < 0 or off + 365 > len(lon):
        print(f"{year} is outside the ephemeris", file=sys.stderr); sys.exit(1)

    days = 366 if (year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)) else 365

    # Score per MONTH, not per day. Averaging every day of the year cancels the good against
    # the bad and compresses every sign into "Avg". An astrologer reads where the slow planet
    # sits for the month, so that is what this does: a snapshot at the 15th of each month.
    score = {sg: [0.0] * 12 for sg in SIGNS}
    for mi in range(12):
        probe = jan1 + datetime.timedelta(days=(mi * 30 + 14))
        di = (probe - base).days
        if di < 0 or di >= len(lon):
            continue
        row = lon[di]
        for body, houses in GOOD.items():
            if body not in idx:
                continue
            bs = sign_of(row[idx[body]])
            w = WEIGHT[body]
            for si, moon in enumerate(SIGNS):
                house = ((bs - si) % 12) + 1
                # Balanced so that a neutral year scores zero. Favourable houses are only
                # 3-5 of 12, so a plain +w/-w made every sign negative and the ranking
                # meaningless. Weighting by the opposite count gives expected value zero:
                #   (F/12)*w*(12-F) + ((12-F)/12)*(-w*F) = 0
                F = len(houses)
                score[moon][mi] += (w * (12 - F)) if house in houses else (-w * F)

    out = {"year": year, "source": "docs/data/ephemeris.json (JPL DE421)", "signs": {}}

    for si, moon in enumerate(SIGNS):
        months = []
        for mi in range(12):
            v = score[moon][mi]
            level = "High" if v >= 2.0 else ("Low" if v <= -2.0 else "Avg")
            months.append({"m": mi + 1, "level": level, "v": round(v, 2)})

        highs = [x["m"] for x in months if x["level"] == "High"]
        lows = [x["m"] for x in months if x["level"] == "Low"]
        yr = sum(x["v"] for x in months) / 12

        # Saturn's house from the Moon sign names the Sade Sati phase exactly:
        #   12th = first phase, 1st = peak, 2nd = final. 4th and 8th are Dhaiyya.
        # Sampled monthly so a mid-year sign change is caught rather than averaged away.
        sat_houses = []
        if "Saturn" in idx:
            for mi in range(12):
                probe = jan1 + datetime.timedelta(days=(mi * 30 + 14))
                di = (probe - base).days
                if 0 <= di < len(lon):
                    sat_houses.append(((sign_of(lon[di][idx["Saturn"]]) - si) % 12) + 1)
        sh = set(sat_houses)
        if sh == {1}:
            sat = "Sade Sati peak phase all year"
        elif sh == {12}:
            sat = "Sade Sati first phase all year"
        elif sh == {2}:
            sat = "Sade Sati final phase all year"
        elif sh and sh <= {12, 1, 2}:
            names = {12: "first", 1: "peak", 2: "final"}
            order = sorted(sh, key=lambda h: [12, 1, 2].index(h))
            sat = "Sade Sati through the year: " + ", then ".join(
                names[h] + " phase" for h in order)
        elif sh == {4}:
            sat = "Shani Dhaiyya all year"
        elif sh == {8}:
            sat = "Ashtama Shani all year"
        elif sh and sh <= {4, 8}:
            sat = "Shani Dhaiyya for part of the year"
        else:
            sat = "Free of Sade Sati and Dhaiyya"

        out["signs"][moon] = {
            "months": months,
            "bestMonths": highs,
            "slowMonths": lows,
            "score": round(yr, 2),
            "sadesati": sat,
        }

    ranked = sorted(SIGNS, key=lambda s: -out["signs"][s]["score"])
    for r, s in enumerate(ranked, 1):
        out["signs"][s]["rank"] = r

    return out


def main():
    eph = load()
    years = [int(a) for a in sys.argv[1:]] or [2027]
    for year in years:
        d = build(eph, year)
        p = f"docs/data/forecast-{year}.json"
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"wrote {p}")
        for s in sorted(SIGNS, key=lambda x: d["signs"][x]["rank"]):
            v = d["signs"][s]
            print(f"  {v['rank']:2d}. {s:<12} score {v['score']:+.2f}  "
                  f"high {v['bestMonths']}  | {v['sadesati']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
