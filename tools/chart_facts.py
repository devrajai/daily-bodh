#!/usr/bin/env python3
"""Compute a birth chart's facts from date, time and place.

Produces the raw material a report is written from: sidereal longitudes, the ascendant,
each planet's sign, house, nakshatra and pada, then the rule layer from chart_rules.py.

METHOD (all standard, stated so it can be checked)
  - Julian Day from the local time and its UTC offset
  - GMST from the standard polynomial, then LST = GMST + geographic longitude
  - Obliquity from the IAU mean formula
  - Ascendant = atan2(cos(RAMC), -(sin(RAMC)cos(e) + tan(lat)sin(e)))
  - Lahiri ayanamsa: 23.85675 deg at J2000, precessing at 50.29 arcsec/year
  - Planet longitudes: read from docs/data/ephemeris.json and interpolated linearly
    between the two surrounding noon values

Verified against a published chart: 13-12-2002, 12:06, Vadodara -> Aquarius ascendant,
Pisces Moon.
"""
import base64, json, math, os, struct, sys
from datetime import datetime, timedelta, timezone

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
         "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]
NAK = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu",
       "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta",
       "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha",
       "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada",
       "Uttara Bhadrapada", "Revati"]


def jd_from_utc(dt):
    y, m = dt.year, dt.month
    d = dt.day + (dt.hour + dt.minute / 60.0 + dt.second / 3600.0) / 24.0
    if m <= 2:
        y -= 1; m += 12
    A = y // 100
    B = 2 - A + A // 4
    return int(365.25 * (y + 4716)) + int(30.6001 * (m + 1)) + d + B - 1524.5


def ayanamsa(jd):
    """Lahiri. 23.85675 deg at J2000, 50.29 arcsec per year."""
    return 23.85675 + (jd - 2451545.0) / 365.25 * (50.29 / 3600.0)


def obliquity(jd):
    T = (jd - 2451545.0) / 36525.0
    return 23.439291 - 0.0130042 * T


def gmst(jd):
    T = (jd - 2451545.0) / 36525.0
    g = (280.46061837 + 360.98564736629 * (jd - 2451545.0)
         + 0.000387933 * T * T - T * T * T / 38710000.0)
    return g % 360.0


def ascendant(jd, lat, lon):
    """Tropical ascendant in degrees, then converted to sidereal by the caller."""
    lst = (gmst(jd) + lon) % 360.0
    e = math.radians(obliquity(jd))
    ramc = math.radians(lst)
    phi = math.radians(lat)
    y = math.cos(ramc)
    x = -(math.sin(ramc) * math.cos(e) + math.tan(phi) * math.sin(e))
    asc = math.degrees(math.atan2(y, x)) % 360.0
    return asc


def load_eph():
    p = "docs/data/ephemeris.json"
    d = json.load(open(p, encoding="utf-8"))
    bodies = d["bodies"]
    n = len(bodies)
    raw = base64.b64decode(d["lon"])
    days = len(raw) // (n * 2)
    lon = []
    for i in range(days):
        vals = struct.unpack_from("<" + "H" * n, raw, i * n * 2)
        lon.append([v / 100.0 for v in vals])
    # The file's note says positions are at 12:00 IST, which is 06:30 UTC. Using 12:00
    # UTC here shifted every interpolated longitude by 5.5 hours - about 3 degrees of Moon.
    base = datetime(*[int(x) for x in d["from"].split("-")], 6, 30, tzinfo=timezone.utc)
    return bodies, lon, base


def nakshatra(lon_deg):
    """27 equal divisions of 13d20m; four padas each."""
    span = 360.0 / 27.0
    idx = int(lon_deg // span) % 27
    within = lon_deg - idx * span
    pada = int(within // (span / 4)) + 1
    return NAK[idx], pada


def compute(date_str, time_str, lat, lon_deg, utc_offset_min):
    y, m, d = [int(x) for x in date_str.split("-")]
    hh, mm = [int(x) for x in time_str.split(":")]
    local = datetime(y, m, d, hh, mm)
    utc = local - timedelta(minutes=utc_offset_min)
    jd = jd_from_utc(utc)

    bodies, lon, base = load_eph()
    # interpolate between the two surrounding noon values
    hours = (utc.replace(tzinfo=timezone.utc) - base).total_seconds() / 3600.0
    day_f = hours / 24.0
    i0 = int(math.floor(day_f))
    frac = day_f - i0
    if i0 < 0 or i0 + 1 >= len(lon):
        raise SystemExit("birth date outside the ephemeris range")

    def at(bi):
        a = lon[i0][bi]
        b = lon[i0 + 1][bi]
        # handle the 360 wrap
        diff = (b - a + 180) % 360 - 180
        return (a + diff * frac) % 360.0

    ay = ayanamsa(jd)
    asc_sid = (ascendant(jd, lat, lon_deg) - ay) % 360.0
    asc_sign = int(asc_sid // 30) % 12

    planets = {}
    for bi, name in enumerate(bodies):
        L = at(bi)
        nk, pd = nakshatra(L)
        planets[name] = {
            "lon": round(L, 2),
            "sign": SIGNS[int(L // 30) % 12],
            "signIndex": int(L // 30) % 12,
            "house": ((int(L // 30) % 12) - asc_sign) % 12 + 1,
            "nakshatra": nk,
            "pada": pd,
        }
    # Ketu is always opposite Rahu
    if "Rahu" in planets:
        r = planets["Rahu"]
        kL = (r["lon"] + 180) % 360
        nk, pd = nakshatra(kL)
        planets["Ketu"] = {
            "lon": round(kL, 2), "sign": SIGNS[int(kL // 30) % 12],
            "signIndex": int(kL // 30) % 12,
            "house": ((int(kL // 30) % 12) - asc_sign) % 12 + 1,
            "nakshatra": nk, "pada": pd,
        }

    return {
        "jd": round(jd, 4),
        "ayanamsa": round(ay, 3),
        "ascendant": {"lon": round(asc_sid, 2), "sign": SIGNS[asc_sign],
                      "signIndex": asc_sign,
                      "nakshatra": nakshatra(asc_sid)[0], "pada": nakshatra(asc_sid)[1]},
        "planets": planets,
    }


def main():
    # the published chart: 13-12-2002, 12:06 IST, Vadodara
    r = compute("2002-12-13", "12:06", 22.3072, 73.1812, 330)
    print(f"  jd:        {r['jd']}")
    print(f"  ayanamsa:  {r['ayanamsa']} deg")
    print(f"  ascendant: {r['ascendant']['sign']} ({r['ascendant']['lon']} deg)")
    print(f"  Moon:      {r['planets']['Moon']['sign']} · {r['planets']['Moon']['nakshatra']} pada {r['planets']['Moon']['pada']}")
    print()
    ok = r["ascendant"]["sign"] == "Aquarius"
    print("  ASCENDANT MATCHES REPORT (Aquarius)" if ok else
          f"  MISMATCH - got {r['ascendant']['sign']}, expected Aquarius")
    ok2 = r["planets"]["Moon"]["sign"] == "Pisces"
    print("  MOON MATCHES REPORT (Pisces)" if ok2 else
          f"  MOON MISMATCH - got {r['planets']['Moon']['sign']}, expected Pisces")
    return 0 if (ok and ok2) else 1


if __name__ == "__main__":
    sys.exit(main())
