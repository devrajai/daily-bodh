#!/usr/bin/env python3
"""Translate the mulank guide into the other Indian languages with Gemini.

numerology-guide.json holds 9 numbers x 11 fields = 171 short strings. Translating them
once gives every language permanently, because the output is committed as static data.
No API at runtime, no key in the page.

Hindi already exists in the source for some fields; this fills ta, bn, mr and te.
Nothing is overwritten and the run is resumable: languages already present are skipped.
"""
import json, os, sys, urllib.request

KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODELS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]
SRC = "docs/data/numerology-guide.json"
OUT = "docs/data/numerology-lang.json"
LANGS = {"ta": "Tamil", "bn": "Bengali", "mr": "Marathi", "te": "Telugu", "gu": "Gujarati", "sa": "Sanskrit"}

# Fields worth translating. mantra is Sanskrit - leave it alone.
FIELDS = ["colours", "pros", "cons", "career", "love", "money", "health", "remedies"]


def call(prompt):
    payload = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 4096},
    }).encode()
    for m in MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"
        try:
            req = urllib.request.Request(url, data=payload,
                                         headers={"Content-Type": "application/json", "x-goog-api-key": KEY})
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.loads(r.read())
            t = d["candidates"][0]["content"]["parts"][0]["text"].strip()
            t = t.replace("```json", "").replace("```", "").strip()
            return json.loads(t)
        except Exception as e:
            print(f"    {m}: {type(e).__name__}")
    return None


def strings_for(num):
    """Every translatable string for one number, in a stable order."""
    out = []
    for f in FIELDS:
        v = num.get(f)
        if isinstance(v, str) and v.strip():
            out.append(v)
        elif isinstance(v, list):
            out.extend([x for x in v if isinstance(x, str) and x.strip()])
    return out


def main():
    if not KEY:
        print("no GEMINI_API_KEY"); return 1
    if not os.path.exists(SRC):
        print("missing", SRC); return 1

    src = json.load(open(SRC, encoding="utf-8"))["numbers"]
    res = {}
    if os.path.exists(OUT):
        try:
            res = json.load(open(OUT, encoding="utf-8"))
        except Exception:
            res = {}

    for code, name in LANGS.items():
        if code in res and len(res[code]) >= len(src):
            print(f"  {code}: already done, skipping")
            continue
        res.setdefault(code, {})
        for key in sorted(src, key=int):
            if key in res[code]:
                continue
            items = strings_for(src[key])
            if not items:
                continue
            prompt = (
                f"Translate each of these {len(items)} short numerology phrases into {name}. "
                f"Return ONLY a JSON array of {len(items)} strings, same order, no commentary, "
                f"no markdown fence. Keep the meaning; keep it short like the original. "
                f"These describe the personality traits of number {key}.\n\n"
                + json.dumps(items, ensure_ascii=False)
            )
            got = call(prompt)
            if isinstance(got, list) and len(got) == len(items):
                res[code][key] = got
                print(f"  {code} #{key}: {len(got)} strings")
            else:
                print(f"  {code} #{key}: rejected (shape mismatch)")

    os.makedirs("docs/data", exist_ok=True)
    json.dump(res, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    total = sum(len(v) for v in res.values())
    print(f"wrote {OUT}: {total} number-blocks across {len(res)} languages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
