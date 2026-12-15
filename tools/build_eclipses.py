#!/usr/bin/env python3
"""Solar and lunar eclipses, computed from DE421 - not copied from a list.

WHY THIS NEEDED A NEW EPHEMERIS
  An eclipse is not just an alignment in longitude. The Moon's orbit is tilted about 5
  degrees to the ecliptic, so most new moons pass above or below the Sun. Whether an
  eclipse happens depends on the Moon's LATITUDE at that moment, and the bundled
  ephemeris.json holds only longitudes. So this reads DE421 directly.

THE TEST
  A new moon with |latitude| under ~1.5 deg gives a solar eclipse somewhere on Earth;
  a full moon with the same limit gives a lunar eclipse. The exact limits vary with
  distance, which is why the output carries the latitude and lets the reader see how
  central the event is rather than asserting a type.

Output: docs/data/eclipses.json
"""
import json, os, sys, datetime as dt

from skyfield.api import load
from skyfield import almanac

START = dt.datetime(2026, 1, 1)
END = dt.datetime(2032, 1, 1)
OUT = "docs/data/eclipses.json"
LAT_LIMIT = 1.6          # degrees; beyond this no eclipse of any kind is possible


def main():
    ts = load.timescale()
    eph = load("de421.bsp")
    earth, sun, moon = eph["earth"], eph["sun"], eph["moon"]

    t0, t1 = ts.utc(START.year, START.month, START.day), ts.utc(END.year, END.month, END.day)

    out = {"note": "Solar and lunar eclipses 2026-2031, computed from JPL DE421. "
                   "Latitude is the Moon's ecliptic latitude at greatest alignment: the "
                   "closer to zero, the more central the eclipse. Times are UTC.",
           "source": "JPL DE421 via skyfield", "solar": [], "lunar": []}

    # new moons -> possible solar eclipses; full moons -> possible lunar
    for kind, phase, bucket in (("solar", 0, "solar"), ("lunar", 180, "lunar")):
        f = almanac.moon_phases(eph)
        times, phases = almanac.find_discrete(t0, t1, f)
        for t, p in zip(times, phases):
            # 0=new, 2=full in skyfield's encoding
            if kind == "solar" and p != 0:
                continue
            if kind == "lunar" and p != 2:
                continue
            lat = earth.at(t).observe(moon).apparent().ecliptic_latlon()[0].degrees
            lon_m = earth.at(t).observe(moon).apparent().ecliptic_latlon()[1].degrees
            lon_s = earth.at(t).observe(sun).apparent().ecliptic_latlon()[1].degrees
            sep = abs((lon_m - lon_s + 180) % 360 - 180)
            if abs(lat) > LAT_LIMIT:
                continue
            out[bucket].append({
                "date": t.utc_strftime("%Y-%m-%d"),
                "time": t.utc_strftime("%H:%M"),
                "lat": round(lat, 3),
                "sep": round(sep, 3),
                "central": bool(abs(lat) < 0.6),
            })

    os.makedirs("docs/data", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)

    print(f"  solar eclipses: {len(out['solar'])}")
    for e in out["solar"][:4]:
        print(f"    {e['date']} {e['time']} UTC  lat {e['lat']:+.2f}  "
              f"{'central' if e['central'] else 'partial'}")
    print(f"  lunar eclipses: {len(out['lunar'])}")
    for e in out["lunar"][:4]:
        print(f"    {e['date']} {e['time']} UTC  lat {e['lat']:+.2f}  "
              f"{'central' if e['central'] else 'partial'}")
    print(f"  wrote {OUT} ({os.path.getsize(OUT)//1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
