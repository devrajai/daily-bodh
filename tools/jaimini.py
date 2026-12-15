#!/usr/bin/env python3
"""Jaimini Chara Dasha - the sign-based timeline, a different system from Vimshottari.

WHY IT IS DIFFERENT
  Vimshottari counts years from the Moon's nakshatra and gives each PLANET a period.
  Jaimini gives each SIGN a period, and its length comes from where that sign's lord sits.

THE RULE
  - Odd-footed signs (Aries, Taurus, Gemini, Libra, Scorpio, Sagittarius) count zodiacally.
  - Even-footed signs (Cancer, Leo, Virgo, Capricorn, Aquarius, Pisces) count in reverse.
  - The period of a sign = the number of signs from it to its lord, counting the lord's
    sign but not the sign itself. If the lord is in the same sign, the period is 12.
  - The sequence runs from the ascendant, in the direction of the ascendant's own foot.

Everything is arithmetic on sign positions. Nothing here is interpretation.
"""
import sys

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
         "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]
LORD = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
        "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"]
ODD_FOOTED = {0, 1, 2, 6, 7, 8}      # Aries Taurus Gemini Libra Scorpio Sagittarius


def years_for(sign, placements):
    """Sign -> lord -> period in years, by the Jaimini count."""
    lord = LORD[sign]
    if lord not in placements:
        return 12
    lord_sign = placements[lord]
    if lord_sign == sign:
        return 12
    if sign in ODD_FOOTED:
        return ((lord_sign - sign) % 12) or 12
    return ((sign - lord_sign) % 12) or 12


def chara_dasha(asc_sign, placements):
    """Full 12-sign sequence from the ascendant, with start and end years from birth."""
    seq, sign = [], asc_sign
    forward = asc_sign in ODD_FOOTED
    for _ in range(12):
        seq.append({"sign": SIGNS[sign], "signIndex": sign,
                    "years": years_for(sign, placements)})
        sign = (sign + (1 if forward else -1)) % 12

    t = 0.0
    for row in seq:
        row["from"] = round(t, 2)
        row["to"] = round(t + row["years"], 2)
        t += row["years"]
    return {"ascendant": SIGNS[asc_sign], "totalYears": round(t, 2),
            "direction": "zodiacal" if forward else "reverse", "periods": seq}


def main():
    sys.path.insert(0, "tools")
    from chart_facts import compute
    c = compute("2002-12-13", "12:06", 22.3072, 73.1812, 330)
    place = {p: v["signIndex"] for p, v in c["planets"].items()}
    d = chara_dasha(c["ascendant"]["signIndex"], place)
    print(f"  ascendant {d['ascendant']}, direction {d['direction']}")
    print(f"  total {d['totalYears']} years")
    for r in d["periods"]:
        print(f"    {r['sign']:<12} {r['years']:2d}y   from birth {r['from']:>5} -> {r['to']:>5}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
