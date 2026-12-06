#!/usr/bin/env python3
"""The interpretive rule layer that turns a computed chart into report statements.

REVERSE-ENGINEERED FROM A PUBLISHED PERSONAL REPORT
---------------------------------------------------
A commercial 5-year report for one person contained statements of this shape:

  "Moon is lord of the 6th, so it acts as a functional malefic and can make the mind
   restless and doubtful."
  "Venus, being lord of the 9th for an Aquarius ascendant, also becomes the Badhaka
   planet - your own high ideals can become the obstacle."

Those are not prose flourishes. They are three fixed rules applied to the chart:

  1. House lordship        - which house does each planet rule, from the ascendant
  2. Functional nature     - benefic/malefic depends on the ASCENDANT, not the planet
  3. Badhaka               - movable ascendant: 11th lord; fixed: 9th; dual: 7th
  4. Yogakaraka            - a planet ruling both a kendra and a trikona

This module computes those. It is the layer the site was missing: kundli.js already
knows where the planets are, but not what the tradition says that MEANS.

No text is copied from any report. The rules are classical and the code is ours.
"""
import sys

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
         "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]
SIGN_LORD = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
             "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"]

MOVABLE = {0, 3, 6, 9}          # Aries, Cancer, Libra, Capricorn
FIXED = {1, 4, 7, 10}           # Taurus, Leo, Scorpio, Aquarius
DUAL = {2, 5, 8, 11}            # Gemini, Virgo, Sagittarius, Pisces

KENDRA = {1, 4, 7, 10}
TRIKONA = {1, 5, 9}
DUSTHANA = {6, 8, 12}
UPACHAYA = {3, 6, 10, 11}

# Natural benefics and malefics, before the ascendant modifies them
NATURAL_BENEFIC = {"Jupiter", "Venus", "Moon", "Mercury"}
NATURAL_MALEFIC = {"Saturn", "Mars", "Sun", "Rahu", "Ketu"}

GRAHAS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]


def house_of(planet_sign, asc_sign):
    """Whole-sign houses: the ascendant's sign is house 1."""
    return ((planet_sign - asc_sign) % 12) + 1


def lordships(asc_sign):
    """planet -> sorted list of houses it rules, from this ascendant."""
    out = {}
    for h in range(1, 13):
        sign = (asc_sign + h - 1) % 12
        lord = SIGN_LORD[sign]
        out.setdefault(lord, []).append(h)
    return out


def functional_nature(asc_sign):
    """Classical functional classification for this ascendant.

    The rules used, stated so they can be checked:
      - A planet ruling a kendra (1,4,7,10) AND a trikona (1,5,9) is a YOGAKARAKA.
      - A planet ruling only dusthanas (6,8,12) is a functional MALEFIC.
      - A planet ruling a trikona is a functional BENEFIC.
      - A planet ruling a kendra is NEUTRAL (kendradhipati dosha: it gives power but
        binds).
      - A natural benefic ruling a dusthana is compromised; a natural malefic ruling
        an upachaya (3,6,10,11) improves with time.
    """
    lord_of = lordships(asc_sign)
    out = {}
    for planet, houses in lord_of.items():
        hs = set(houses)
        has_kendra = bool(hs & KENDRA)
        has_trikona = bool(hs & TRIKONA)
        only_dusthana = hs <= DUSTHANA
        # A yogakaraka must rule a kendra AND a trikona as DIFFERENT houses. House 1 is
        # both, so a planet ruling 1 and 12 (Saturn for Aquarius) satisfied the naive test
        # with one house and came out yogakaraka. It is not: only Venus, ruling 4 and 9,
        # qualifies for Aquarius.
        diff_pair = any(k != t for k in (hs & KENDRA) for t in (hs & TRIKONA))
        if diff_pair:
            kind = "yogakaraka"
        elif only_dusthana:
            kind = "functional_malefic"
        elif has_trikona:
            kind = "functional_benefic"
        elif has_kendra:
            kind = "neutral"
        elif hs & UPACHAYA:
            kind = "mixed"
        else:
            kind = "mixed"

        # the natural nature still colours it
        natural = ("benefic" if planet in NATURAL_BENEFIC else
                   "malefic" if planet in NATURAL_MALEFIC else "neutral")
        if natural == "benefic" and only_dusthana:
            kind = "functional_malefic"
        out[planet] = {
            "houses": sorted(houses),
            "kind": kind,
            "natural": natural,
        }
    return out


def badhaka(asc_sign):
    """The Badhaka planet - the 'obstructor'.

    Classical rule: movable ascendant -> lord of the 11th; fixed -> 9th; dual -> 7th.
    The published report confirms this for Aquarius (fixed): Venus, lord of the 9th.
    """
    if asc_sign in MOVABLE:
        h = 11
    elif asc_sign in FIXED:
        h = 9
    else:
        h = 7
    sign = (asc_sign + h - 1) % 12
    return {"house": h, "planet": SIGN_LORD[sign], "sign": SIGNS[sign]}


def yogakarakas(asc_sign):
    fn = functional_nature(asc_sign)
    return sorted([p for p, v in fn.items() if v["kind"] == "yogakaraka"])


def analyse(asc_sign, placements=None):
    """Full rule report for one ascendant, optionally with actual planet positions.

    placements: {"Moon": sign_index, ...} - optional. When given, each planet also gets
    its house and whether it sits in a favourable or difficult one.
    """
    fn = functional_nature(asc_sign)
    out = {
        "ascendant": SIGNS[asc_sign],
        "badhaka": badhaka(asc_sign),
        "yogakaraka": yogakarakas(asc_sign),
        "planets": {},
    }
    for p, v in fn.items():
        row = dict(v)
        if placements and p in placements:
            h = house_of(placements[p], asc_sign)
            row["house"] = h
            row["houseQuality"] = (
                "kendra" if h in KENDRA else
                "trikona" if h in TRIKONA else
                "dusthana" if h in DUSTHANA else
                "upachaya" if h in UPACHAYA else "neutral")
        out["planets"][p] = row
    return out


def main():
    # verify against the published report's two claims
    asc = 10  # Aquarius
    a = analyse(asc)
    print(f"  ascendant: {a['ascendant']}")
    print(f"  badhaka:   {a['badhaka']['planet']} (lord of the {a['badhaka']['house']}th)")
    print(f"  yogakaraka:{a['yogakaraka'] or 'none'}")
    print()
    ok = True
    v = a["planets"]["Venus"]
    print(f"  Venus rules {v['houses']} -> {v['kind']}   (report: Badhaka, 9th lord)")
    ok &= a["badhaka"]["planet"] == "Venus" and v["houses"] == [4, 9]
    m = a["planets"]["Moon"]
    print(f"  Moon  rules {m['houses']} -> {m['kind']}   (report: functional malefic, 6th lord)")
    ok &= m["kind"] == "functional_malefic" and 6 in m["houses"]
    print()
    print("  MATCHES PUBLISHED REPORT" if ok else "  MISMATCH")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
