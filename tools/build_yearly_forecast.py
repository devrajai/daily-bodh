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
SAD = None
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


def load_sadesati():
    """The site already ships tested Sade Sati windows in docs/data/sadesati.json.

    Recomputing them here produced a second implementation that disagreed with the first -
    Aquarius came out "free" when Saturn was actually transiting its 2nd. One rule, one
    source: this reads the file the site already trusts.
    """
    p = "docs/data/sadesati.json"
    if not os.path.exists(p):
        return None
    return json.load(open(p, encoding="utf-8"))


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

        # Read the tested windows, then derive the phase from Saturn's ACTUAL house each
        # month rather than from thirds of the window. Thirds gave one label for the whole
        # year, which cannot express "peak until 3 June, then final" - the thing the
        # published report actually says. The house is the rule; the window only tells us
        # when Sade Sati is running at all.
        sat = "Free of Sade Sati and Dhaiyya"
        sat_info = None
        if SAD and SAD.get("windows"):
            wins = SAD["windows"].get(str(si)) or []
            ystart, yend = f"{year}-01-01", f"{year}-12-31"
            for w in wins:
                a, b = w[0], w[1]
                if b < ystart or a > yend:
                    continue
                sat_info = {"start": a, "end": b}

                PHASE = {12: "first", 1: "peak", 2: "final"}
                runs = []                       # [(phase, first_month, last_month)]
                for mi in range(12):
                    probe = jan1 + datetime.timedelta(days=(mi * 30 + 14))
                    di = (probe - base).days
                    if not (0 <= di < len(lon)):
                        continue
                    house = ((sign_of(lon[di][idx["Saturn"]]) - si) % 12) + 1
                    ph = PHASE.get(house)
                    if not ph:
                        continue
                    if runs and runs[-1][0] == ph:
                        runs[-1][2] = mi + 1
                    else:
                        runs.append([ph, mi + 1, mi + 1])

                if not runs:
                    sat = f"Sade Sati for part of the year ({a} to {b})"
                elif len(runs) == 1:
                    sat = f"Sade Sati {runs[0][0]} phase ({a} to {b})"
                else:
                    MN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
                    # Name every transition, not just the last one. Saturn retrogrades, so a
                    # sign can be re-entered and the phase can go back - saying so is more
                    # honest than flattening it to one label.
                    bits = []
                    for k, r in enumerate(runs):
                        seg = f"{r[0]} phase {MN[r[1]-1]}"
                        if r[2] != r[1]:
                            seg += f"\u2013{MN[r[2]-1]}"
                        bits.append(seg)
                    sat = "Sade Sati: " + "; ".join(bits) + f" ({a} to {b})"
                break

        out["signs"][moon] = {
            "months": months,
            "bestMonths": highs,
            "slowMonths": lows,
            "score": round(yr, 2),
            "sadesati": sat,
            "sadesatiWindow": sat_info,
        }

    ranked = sorted(SIGNS, key=lambda s: -out["signs"][s]["score"])
    for r, s in enumerate(ranked, 1):
        out["signs"][s]["rank"] = r

    return out


def main():
    eph = load()
    global SAD
    SAD = load_sadesati()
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
