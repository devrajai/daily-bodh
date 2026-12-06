#!/usr/bin/env python3
"""Vimshottari dasha from birth data, as facts a report can be written from.

THE SYSTEM
  A 120-year cycle of nine planetary periods. The starting period is set by the Moon's
  nakshatra at birth; how much of it remains is set by how far the Moon has travelled
  through that nakshatra.

      Ketu 7 · Venus 20 · Sun 6 · Moon 10 · Mars 7 · Rahu 18 · Jupiter 16 · Saturn 19
      · Mercury 17      (sums to 120)

  Each mahadasha divides into nine antardashas in the same order, each proportional to
  the sub-planet's own length. That two-level structure is what a 5-year report narrates.

Everything here is arithmetic on the Moon's longitude. Nothing is interpreted.
"""
import sys
from datetime import date, timedelta

ORDER = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"]
YEARS = {"Ketu": 7, "Venus": 20, "Sun": 6, "Moon": 10, "Mars": 7,
         "Rahu": 18, "Jupiter": 16, "Saturn": 19, "Mercury": 17}
TOTAL = 120
YEAR_DAYS = 365.2425


def lord_of_nakshatra(idx0):
    """Nakshatras cycle through the nine lords in order, starting with Ketu."""
    return ORDER[idx0 % 9]


def add_years(d, years):
    return d + timedelta(days=years * YEAR_DAYS)


def build(moon_lon, birth_date):
    """Return the mahadasha sequence from birth, with antardashas for each."""
    span = 360.0 / 27.0
    nak0 = int(moon_lon // span) % 27
    within = (moon_lon - nak0 * span) / span        # 0..1 through the nakshatra

    start_lord = lord_of_nakshatra(nak0)
    si = ORDER.index(start_lord)

    # the first period is already part-elapsed at birth
    first_full = YEARS[start_lord]
    elapsed = first_full * within
    remaining = first_full - elapsed

    out = []
    cursor = birth_date - timedelta(days=elapsed * YEAR_DAYS)

    for k in range(9):
        lord = ORDER[(si + k) % 9]
        length = YEARS[lord]
        start = cursor
        end = add_years(start, length)

        # antardashas: nine sub-periods, each proportional to the sub-lord's length
        sub = []
        sc = start
        for j in range(9):
            sl = ORDER[(ORDER.index(lord) + j) % 9]
            sub_len = length * YEARS[sl] / TOTAL
            se = add_years(sc, sub_len)
            sub.append({"lord": sl, "start": sc.isoformat(), "end": se.isoformat()})
            sc = se

        out.append({
            "lord": lord, "start": start.isoformat(), "end": end.isoformat(),
            "years": length, "antardashas": sub,
        })
        cursor = end

    return {
        "nakshatraIndex": nak0,
        "nakshatraLord": start_lord,
        "balanceAtBirth": round(remaining, 3),
        "mahadashas": out,
    }


def window(d, from_year, to_year):
    """Which mahadasha and antardasha covers each year in the range."""
    rows = []
    for y in range(from_year, to_year + 1):
        probe = date(y, 7, 1).isoformat()
        md = None
        for m in d["mahadashas"]:
            if m["start"] <= probe <= m["end"]:
                md = m
                break
        if not md:
            rows.append({"year": y, "mahadasha": None})
            continue
        ad = None
        for a in md["antardashas"]:
            if a["start"] <= probe <= a["end"]:
                ad = a
                break
        rows.append({
            "year": y,
            "mahadasha": md["lord"],
            "antardasha": ad["lord"] if ad else None,
            "adStart": ad["start"] if ad else None,
            "adEnd": ad["end"] if ad else None,
        })
    return rows


def main():
    sys.path.insert(0, "tools")
    from chart_facts import compute
    r = compute("2002-12-13", "12:06", 22.3072, 73.1812, 330)
    moon = r["planets"]["Moon"]["lon"]
    d = build(moon, date(2002, 12, 13))

    print(f"  Moon at {moon} deg -> nakshatra #{d['nakshatraIndex'] + 1}, "
          f"lord {d['nakshatraLord']}")
    print(f"  balance of first dasha at birth: {d['balanceAtBirth']} years")
    print()
    print("  mahadashas:")
    for m in d["mahadashas"]:
        print(f"    {m['lord']:<9} {m['start']} -> {m['end']}  ({m['years']}y)")
    print()
    print("  the five years a report would cover:")
    for row in window(d, 2026, 2031):
        if row["mahadasha"]:
            print(f"    {row['year']}  {row['mahadasha']:<9} / {row['antardasha']:<9} "
                  f"({row['adStart']} to {row['adEnd']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
