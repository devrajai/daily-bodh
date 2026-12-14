#!/usr/bin/env python3
"""Generate palmistry detail with Gemini and commit it as static data.

The site already has the seven major lines, the mounts and the hand shapes. What it lacks
is the detail a reader actually wants: how a line varies, what each mount means on its
own, the fingers, and the classical signs.

Written from the general classical system in the model's own words. No text is copied
from any book - the source PDFs are in copyright and badly OCR'd.

Output shape matches docs/data/palmistry.json so the site merges it directly:
  {"items":[{"id","text","translations":{"en","hi","ta","bn","mr","te","gu","sa"}}]}
"""
import json, os, re, sys, urllib.request

KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODELS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]
OUT = "docs/data/palmistry-extra.json"
LANGS = {"hi": "Hindi", "ta": "Tamil", "bn": "Bengali", "mr": "Marathi",
         "te": "Telugu", "gu": "Gujarati", "sa": "Sanskrit"}

TOPICS = [
    ("palmx-life", "How the Line of Life varies: long, short, broken, chained, forked, "
                   "branches rising, branches falling, and what each is traditionally read as"),
    ("palmx-head", "How the Line of Head varies: straight, curved, sloping, short, long, "
                   "broken, double, and its start joined to or separate from the Life line"),
    ("palmx-heart", "How the Line of Heart varies: long, short, straight, curved, chained, "
                    "broken, forked at the end, and where it ends under which finger"),
    ("palmx-fate", "How the Line of Fate varies: strong, faint, broken, absent, double, "
                   "starting from different points on the hand"),
    ("palmx-mounts", "Each mount read separately: Jupiter, Saturn, Apollo, Mercury, Venus, "
                     "Moon, upper Mars, lower Mars - what a raised, flat or marked mount means"),
    ("palmx-fingers", "The five fingers: thumb, index, middle, ring, little - length, "
                      "straightness, flexibility and what each is read for"),
    ("palmx-signs", "The classical signs found on the palm: star, cross, triangle, square, "
                    "grille, island, dot, fork - and where they are read as favourable or not"),
    ("palmx-other", "The minor lines: marriage, travel, intuition, children, money - what "
                    "they are read for and the honest limits of each"),
    ("palmx-timing", "How timing is estimated along the lines, and why palmists disagree "
                     "about it"),
    ("palmx-limit", "What palmistry cannot do: it is not medical, does not predict death, "
                    "and hands change - stated plainly for a reader deciding how much weight to give it"),
]

PROMPT = """You are writing reference entries for a Vedic palmistry page read mostly by Indians.

Write ONE entry about: {topic}

Rules:
- Write in your own words from the general classical palmistry system. Do NOT reproduce text
  from any book. Do not name or quote Cheiro or any author as a source.
- 120 to 180 words. Plain English, no lists, no emoji, no headings inside the text.
- Be concrete: say what a given feature is traditionally read as, not vague praise.
- Never predict death, illness, lifespan or medical conditions.
- Keep an honest tone: this is a traditional system of interpretation, not a measurement.

Return ONLY valid JSON, no markdown fence:
{{"id":"{tid}","text":"short title, 2-5 words","en":"the entry","hi":"the same entry in Hindi Devanagari",
"ta":"...Tamil script","bn":"...Bengali script","mr":"...Marathi Devanagari",
"te":"...Telugu script","gu":"...Gujarati script","sa":"...Sanskrit Devanagari"}}"""


def call(prompt):
    payload = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.6, "maxOutputTokens": 3000},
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


def valid(e, tid):
    if not isinstance(e, dict):
        return False
    if not isinstance(e.get("text"), str) or len(e["text"]) < 4:
        return False
    en = e.get("en")
    if not isinstance(en, str) or len(en) < 120:
        return False
    low = en.lower()
    # Reject a prediction, not the words themselves. The "what palmistry cannot do" entry
    # legitimately says it does not predict death, and a blunt blocklist threw it away.
    if re.search(r"you will die|will die (at|by|in)|you have (cancer|a disease)|"
                 r"diagnos(e|ed|is) you|your lifespan is", low):
        return False
    # A death/illness word is only allowed when it is being ruled out.
    for w in ("death", "cancer", "illness"):
        if w in low and not re.search(r"(not|never|cannot|can't|no)\W+(\w+\W+){0,4}" + w, low):
            return False
    for k in LANGS:
        if not isinstance(e.get(k), str) or len(e[k]) < 40:
            return False
    return True


def main():
    if not KEY:
        print("no GEMINI_API_KEY"); return 1
    rows = []
    if os.path.exists(OUT):
        try:
            rows = json.load(open(OUT, encoding="utf-8")).get("items", [])
        except Exception:
            rows = []
    have = {r.get("id") for r in rows}

    for tid, topic in TOPICS:
        if tid in have:
            print(f"  {tid}: already done")
            continue
        print(f"  generating {tid} ...")
        e = call(PROMPT.format(topic=topic, tid=tid))
        if not valid(e, tid):
            print(f"    - rejected by validation")
            continue
        e["id"] = tid
        tr = {"en": e.pop("en")}
        for k in LANGS:
            tr[k] = e.pop(k, "")
        rows.append({"id": tid, "text": e["text"], "translations": tr})
        print(f"    + {tid}  ({len(tr['en'])} chars)")

    os.makedirs("docs/data", exist_ok=True)
    json.dump({"items": rows}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"wrote {OUT}: {len(rows)} entries")
    return 0


if __name__ == "__main__":
    sys.exit(main())
