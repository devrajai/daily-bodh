#!/usr/bin/env python3
"""Generate extra Sukhi themes with Gemini and commit them as static data.

WHY THIS EXISTS
---------------
The Gemini API is free today. This turns that free access into permanent assets: it asks
Gemini for scripture-grounded themes, validates the shape, and writes them to
docs/data/sukhi-extra.json. The site reads that file at runtime and needs no API key,
no network call, and no account. If Gemini ever becomes paid, nothing here breaks - the
generated content is already in the repo.

GUARDRAILS
----------
- Verse references must be from the Gita or a named Upanishad, or the row is dropped.
- Every field the site needs must be present and non-empty, or the row is dropped.
- A row that duplicates a hand-written theme is dropped.
- Nothing is overwritten: existing rows are kept and only new ids are appended.
"""
import json, os, re, sys, urllib.request

KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODELS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]
OUT = "docs/data/sukhi-extra.json"
CORE = "docs/sukhi.js"

TOPICS = [
    ("career", "career confusion, hating your job, fear of being stuck"),
    ("moneyworry", "money anxiety, debt shame, feeling poor compared to others"),
    ("marriage", "pressure to marry, fear of marriage, an arranged match you are unsure about"),
    ("inlaws", "difficulty with in-laws, feeling like an outsider in your own home"),
    ("parenting", "fear of being a bad parent, exhaustion after a baby"),
    ("healthfear", "fear about your health, waiting for test results"),
    ("addiction", "struggling with drink, smoking, or screens and feeling ashamed"),
    ("loneliness_old", "growing apart from old friends, friendships that faded"),
    ("purpose", "not knowing what you are for, feeling your life is pointless"),
    ("forgiveness", "someone hurt you and you cannot let it go"),
    ("betrayal_self", "you betrayed someone and they will not forgive you"),
    ("bodyimage", "hating how you look, comparison about bodies"),
    ("sleep", "cannot sleep, mind will not stop at night"),
    ("firstjob", "first job, feeling like a fraud, fear of being found out"),
    ("moving_away", "leaving home for work or study, homesickness"),
    ("oldage", "watching parents age, fear of losing them"),
]

SCHEMA = """Return ONLY valid JSON, no markdown fence, no commentary. Shape:
{"themes":[{"id":"lowercase_no_spaces","kw":["phrase","phrase","phrase","phrase","phrase"],
"title":"short English title","titleHi":"same title in Hindi Devanagari",
"verses":[{"ref":"Gita 2.47","sa":"the Sanskrit line in Devanagari","en":"plain English meaning, one sentence","hi":"same meaning in Hindi Devanagari"},{"ref":"...","sa":"...","en":"...","hi":"..."}],
"say":"2-3 sentences of plain, warm, non-preachy reflection. No emoji. No lists.","sayHi":"same reflection in Hindi Devanagari"}]}"""


def call(prompt):
    payload = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.8, "maxOutputTokens": 4096},
    }).encode()
    for m in MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={KEY}"
        try:
            req = urllib.request.Request(url, data=payload,
                                         headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.loads(r.read())
            txt = d["candidates"][0]["content"]["parts"][0]["text"]
            txt = re.sub(r"^```(?:json)?|```$", "", txt.strip(), flags=re.M).strip()
            return json.loads(txt)
        except Exception as e:
            print(f"  {m}: {type(e).__name__}")
    return None


def valid(t, existing):
    if not isinstance(t, dict):
        return False
    tid = str(t.get("id", "")).strip().lower()
    if not re.fullmatch(r"[a-z][a-z0-9_]{2,24}", tid) or tid in existing:
        return False
    for k in ("title", "titleHi", "say", "sayHi"):
        if not isinstance(t.get(k), str) or len(t[k]) < 10:
            return False
    if not isinstance(t.get("kw"), list) or len(t["kw"]) < 4:
        return False
    vs = t.get("verses")
    if not isinstance(vs, list) or len(vs) != 2:
        return False
    for v in vs:
        if not all(isinstance(v.get(k), str) and len(v[k]) > 3 for k in ("ref", "sa", "en", "hi")):
            return False
        # must cite a real source, not an invented one
        if not re.search(r"(Gita|Upanishad|Upanisad)", v["ref"], re.I):
            return False
    return True


def main():
    if not KEY:
        print("no GEMINI_API_KEY"); return 1
    existing = set()
    if os.path.exists(OUT):
        try:
            for t in json.load(open(OUT, encoding="utf-8")).get("themes", []):
                existing.add(t.get("id"))
        except Exception:
            pass
    if os.path.exists(CORE):
        existing |= set(re.findall(r"id: '([a-z_]+)'", open(CORE, encoding="utf-8").read()))

    rows = []
    if os.path.exists(OUT):
        try:
            rows = json.load(open(OUT, encoding="utf-8")).get("themes", [])
        except Exception:
            rows = []

    added = 0
    for tid, desc in TOPICS:
        if tid in existing:
            continue
        print(f"  generating {tid} ...")
        prompt = (f"Write 1 theme for a Vedic scripture companion app, about: {desc}.\n"
                  f"Use id '{tid}'. Cite two real verses from the Bhagavad Gita or a named "
                  f"Upanishad - they must genuinely exist and genuinely relate. Never invent a verse.\n"
                  f"{SCHEMA}")
        d = call(prompt)
        if not d:
            continue
        for t in (d.get("themes") or [])[:1]:
            if valid(t, existing):
                t["id"] = tid
                rows.append(t); existing.add(tid); added += 1
                print(f"    + {tid}")
            else:
                print(f"    - {tid} rejected by validation")

    os.makedirs("docs/data", exist_ok=True)
    json.dump({"generated": len(rows), "themes": rows}, open(OUT, "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"wrote {OUT}: {len(rows)} themes ({added} new)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
