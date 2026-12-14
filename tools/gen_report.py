#!/usr/bin/env python3
"""Generate a personal report from computed chart facts.

THE POINT
---------
Every sentence must rest on a fact this program computed. The model is not asked to
"do astrology" - it is handed a fact sheet and told to write from it, and each section
must name the fact it rests on so a reader can check.

That is the difference between this and a prompt that says "write a love report for a
Pisces Moon": here the model cannot invent a placement, because it is given them.

Facts come from chart_facts.py, chart_rules.py and dasha_facts.py - all already
verified against a published report.
"""
import json, os, re, sys, urllib.request
from datetime import date

sys.path.insert(0, "tools")
from chart_facts import compute
from chart_rules import analyse
from dasha_facts import build as dasha_build, window as dasha_window

KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODELS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]

SECTIONS = [
    ("character", "Who this chart describes - the ascendant, the Moon and what the "
                  "strongest placement says about temperament"),
    ("love", "Love and partnership - the 7th house, its lord, Venus, and the Moon's "
             "emotional signature"),
    ("career", "Work and vocation - the 10th house, its lord, and the strongest planet "
               "in a kendra or trikona"),
    ("money", "Money and resources - the 2nd and 11th houses and their lords"),
    ("outlook", "The next five years - the running mahadasha and antardasha, and what "
                "the dasha lord rules in this chart"),
]

PROMPT = """You are writing one section of a Vedic astrology report.

THE FACTS, computed from the birth chart. Use ONLY these. Do not add any placement,
planet, sign or date that is not listed here.

{facts}

Write the "{key}" section: {brief}

Rules:
- 130 to 190 words of plain English. No lists, no headings, no emoji.
- Every claim must trace to a fact above. If the facts do not support a claim, leave it out.
- End with one line starting exactly "Based on:" naming the placements you used.
- Say "traditionally" where you are giving the classical reading rather than a certainty.
- Never predict death, illness, lifespan, or a medical outcome. Never give medical,
  legal or investment advice. Never say whether someone should marry, divorce or leave.
- No remedies, gemstones, mantras or paid rituals.
- Do not mention that you are an AI or a language model.

Return ONLY valid JSON, no markdown fence:
{{"key":"{key}","title":"2-4 word title","body":"the section","basedOn":"the facts used"}}"""


def call(prompt):
    payload = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.6, "maxOutputTokens": 1200},
    }).encode()
    for m in MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"
        try:
            req = urllib.request.Request(url, data=payload,
                                         headers={"Content-Type": "application/json", "x-goog-api-key": KEY})
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.loads(r.read())
            t = d["candidates"][0]["content"]["parts"][0]["text"].strip()
            t = re.sub(r"^```(?:json)?|```$", "", t, flags=re.M).strip()
            return json.loads(t)
        except Exception as e:
            print(f"    {m}: {type(e).__name__}")
    return None


def facts_for(date_str, time_str, lat, lon, tzmin, name=""):
    """Everything the model is allowed to know, as a compact block of text."""
    c = compute(date_str, time_str, lat, lon, tzmin)
    r = analyse(c["ascendant"]["signIndex"],
                {p: v["signIndex"] for p, v in c["planets"].items()})

    lines = []
    a = c["ascendant"]
    lines.append(f"Ascendant: {a['sign']} {a['lon']} deg, nakshatra {a['nakshatra']} pada {a['pada']}")
    lines.append("")
    lines.append("Planets (sign, house from the ascendant, nakshatra, pada):")
    for p in ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]:
        d = c["planets"].get(p)
        if not d:
            continue
        rule = r["planets"].get(p, {})
        extra = ""
        if rule:
            extra = f" | rules houses {rule.get('houses')}, classed {rule.get('kind')}"
        lines.append(f"  {p}: {d['sign']}, house {d['house']}, "
                     f"{d['nakshatra']} pada {d['pada']}{extra}")
    lines.append("")
    lines.append(f"Badhaka planet: {r['badhaka']['planet']} (lord of the {r['badhaka']['house']}th)")
    lines.append(f"Yogakaraka: {', '.join(r['yogakaraka']) or 'none'}")

    moon = c["planets"]["Moon"]["lon"]
    y, m, dd = [int(x) for x in date_str.split("-")]
    dsh = dasha_build(moon, date(y, m, dd))
    lines.append("")
    lines.append(f"Dasha at birth: {dsh['nakshatraLord']}, "
                 f"{dsh['balanceAtBirth']} years remaining")
    for row in dasha_window(dsh, y, y + 6):
        if row.get("mahadasha"):
            lines.append(f"  {row['year']}: {row['mahadasha']} mahadasha, "
                         f"{row['antardasha']} antardasha")
    return "\n".join(lines), c, r, dsh


def main():
    if not KEY:
        print("no GEMINI_API_KEY"); return 1
    # the sample chart, for testing
    args = sys.argv[1:]
    date_str = args[0] if args else "2002-12-13"
    time_str = args[1] if len(args) > 1 else "12:06"
    lat = float(args[2]) if len(args) > 2 else 22.3072
    lon = float(args[3]) if len(args) > 3 else 73.1812
    tz = int(args[4]) if len(args) > 4 else 330

    facts, c, r, dsh = facts_for(date_str, time_str, lat, lon, tz)
    print("  FACT SHEET")
    print("  " + facts.replace("\n", "\n  ")[:900])
    print()

    out = {"birth": {"date": date_str, "time": time_str, "lat": lat, "lon": lon},
           "facts": facts, "sections": []}
    for key, brief in SECTIONS:
        print(f"  generating {key} ...")
        s = call(PROMPT.format(facts=facts, key=key, brief=brief))
        if not isinstance(s, dict) or not s.get("body"):
            print("    - rejected")
            continue
        if len(s["body"]) < 200:
            print("    - too short, rejected")
            continue
        out["sections"].append(s)
        print(f"    + {key} ({len(s['body'])} chars)")

    os.makedirs("docs/data/reports", exist_ok=True)
    p = f"docs/data/reports/sample-{date_str}.json"
    json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"wrote {p}: {len(out['sections'])} sections")
    return 0


if __name__ == "__main__":
    sys.exit(main())
