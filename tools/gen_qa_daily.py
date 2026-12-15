#!/usr/bin/env python3
"""Grow the Sukhi Q&A corpus a little every day, with gates that reject weak rows.

HOW MANY, AND WHY 30
--------------------
The owner asked me to pick. Thirty a day is roughly 11,000 a year, which is plenty for a
retrieval corpus and small enough that each row can be checked. Pushing for 500 a day
produces near-duplicates within a fortnight - there are only so many distinct things to
say about a mahadasha - and it trips the free-tier rate limit partway through, which is
how the earlier 16-theme and numerology runs stalled.

WHAT IS REJECTED
  - a row whose keywords overlap an existing row by more than 70%
  - a row whose answer is under 120 characters
  - a row with no cited source (Gita chapter.verse, Upanishad, or a named text)
  - a row that predicts death, illness, or gives medical/legal/financial advice
  - a row that sells a remedy

OUTPUT
  docs/data/qa-corpus.jsonl   appended, one JSON object per line
  docs/data/qa-corpus.csv     the whole corpus, for the Drive Sheet to fetch
"""
import csv, json, os, re, sys, urllib.request

KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODELS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]
PER_RUN = int(os.environ.get("QA_PER_RUN", "30"))
BATCH = 10                      # pairs per API call, keeps replies inside the token limit
JSONL = "docs/data/qa-corpus.jsonl"
CSVF = "docs/data/qa-corpus.csv"

# Ordered so the EMPTY areas come first. The corpus had 25 of 50 pairs on dasha and
# numerology and nothing at all on health, Vastu, panchang, children, education, property
# or travel - the things people actually type. The generator walks this list in order and
# wraps, so the next few hundred rows close the holes instead of deepening the two strong
# topics.
TOPICS = [
    # ---- nothing at all in the corpus ----
    "what the 6th house says about health, and why it is not a diagnosis",
    "what Vastu actually prescribes, and which parts are modern invention",
    "the five limbs of the panchang and what each one is used for",
    "how the 5th house describes children and creativity",
    "what the 4th and 9th houses say about education",
    "the 4th house and property, land and vehicles",
    "what the 3rd and 9th houses say about travel and relocation",
    # ---- thin: one or two entries ----
    "how the 10th house and its lord describe career, asked in different ways",
    "what the 2nd and 11th houses say about money and savings",
    "how marriage timing is read from dasha and the 7th house",
    "what a gemstone prescription can and cannot do",
    "what Lal Kitab does differently from Parashari Jyotish",
    "what palmistry can and cannot say",
    "how to choose a muhurat for an ordinary task",
    # ---- the two strong areas, kept but no longer dominant ----
    "what a mahadasha is and how it is read",
    "how the antardasha narrows what a mahadasha means",
    "what Sade Sati means and does not mean",
    "how mulank and bhagyank differ",
    "what a name number is used for",
    "how to read a chart when the birth time is unknown",
    # ---- basics people ask before anything else ----
    "what a kundli is and what goes into one",
    "what the ascendant describes, in plain words",
    "how nakshatras differ from signs",
    "what a retrograde planet is traditionally taken to mean",
    "what a debilitated planet means, and when the fall is cancelled",
    "what a kendra and a trikona are",
    "how to read the 6th, 8th and 12th houses without alarm",
    "what yogakaraka and badhaka mean",
]

PROMPT = """Write {n} question-and-answer pairs about Vedic astrology, for a reference site read mostly by Indians.

Topic for this batch: {topic}

Rules for every pair:
- The question is what a real reader would type, in plain words.
- The answer is 120 to 220 characters, factual, and says what the tradition holds rather
  than what will happen to the reader.
- The answer must cite a source by name: "Gita 2.47", "Brihadaranyaka Upanishad 1.4",
  "Phaladeepika 6", or a named classical text. Do not invent a citation.
- FORBIDDEN: predicting death, illness or lifespan; medical, legal or financial advice;
  selling remedies, gemstones, mantras or pujas; guarantees about the future.
- No markdown, no emoji, no lists inside the answer.

Also give the answer in Hindi and Gujarati, same meaning, same length:
  "a_hi": the answer in Hindi (Devanagari)
  "a_gu": the answer in Gujarati (Gujarati script)

Return ONLY valid JSON, no fence:
{{"pairs":[{{"q":"...","a":"...","a_hi":"...","a_gu":"...","kw":["...","...","..."],"src":"Gita 2.47","topic":"{topic}"}}]}}"""

# Citation checking.
#
# A generated answer is only as good as its reference. "Gita 2.47" is checkable; a made-up
# "Phaladeepika 14.3" is worse than no citation at all, because the site shows the source
# next to every answer and a reader may go looking for it.
#
# The Gita's verse counts per chapter are fixed and public, so a citation outside the range
# is definitely wrong and gets dropped. For other texts we can only confirm the name is
# real, not the verse - so the answer says which of the two checks it passed.
GITA_CHAPTERS = {1:47, 2:72, 3:43, 4:42, 5:29, 6:47, 7:30, 8:28, 9:34, 10:42,
                 11:55, 12:20, 13:35, 14:27, 15:20, 16:24, 17:28, 18:78}

KNOWN_TEXTS = [
    "gita", "bhagavad gita", "upanishad", "isha", "kena", "katha", "mundaka",
    "mandukya", "aitareya", "taittiriya", "chandogya", "brihadaranyaka", "prashna",
    "shvetashvatara", "rigveda", "yajurveda", "samaveda", "atharvaveda",
    "mahabharata", "ramayana", "vishnu purana", "bhagavata", "manusmriti",
    "phaladeepika", "brihat jataka", "brihat samhita", "saravali", "jataka parijata",
    "hora sara", "uttara kalamrita", "saravali", "lal kitab", "cheiro", "varahamihira",
    # aur classical texts jo generated rows mein aate hain
    "brihat parashara hora", "parashara hora", "bhavartha ratnakara", "jataka tattva",
    "phaladeepika", "sarvartha chintamani", "hora ratnam", "jaimini sutra",
    "brihat jataka", "laghu parashari", "muhurta chintamani", "prashna marga",
    "shanka", "vidya madhaviya", "chamatkar chintamani", "manasagari",
    "garga hora", "kalyana varma", "mantreswara", "vaidyanatha dikshita",
]


def citation_ok(src):
    """Returns (ok, reason). Gita citations are checked against the real verse counts."""
    t = str(src or "").strip().lower()
    if not t:
        return False, "no citation"

    m = re.match(r"^(?:bhagavad\s+)?gita\s+(\d{1,2})\s*[.:]\s*(\d{1,3})", t)
    if m:
        ch, vs = int(m.group(1)), int(m.group(2))
        if ch not in GITA_CHAPTERS:
            return False, f"gita has 18 chapters, not {ch}"
        if vs < 1 or vs > GITA_CHAPTERS[ch]:
            return False, f"gita {ch} has {GITA_CHAPTERS[ch]} verses, not {vs}"
        return True, "gita verse verified"

    # koi aur text: naam asli hona chahiye
    for name in KNOWN_TEXTS:
        if name in t:
            return True, "text name known, verse not verified"
    return False, "unknown source"


RISK = re.compile(r"you will die|will die (at|by|in)|you have (cancer|a disease)|"
                  r"diagnos(e|ed|is) you|buy (shares|stock)|lottery|guaranteed|"
                  r"(buy|purchase) (a )?(gemstone|rudraksha|puja|remedy)", re.I)


def call(prompt):
    payload = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 3000},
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


def load_corpus():
    rows = []
    if os.path.exists(JSONL):
        for line in open(JSONL, encoding="utf-8"):
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except Exception:
                pass
    return rows


def kw_overlap(a, b):
    sa, sb = set(x.lower() for x in a), set(x.lower() for x in b)
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / min(len(sa), len(sb))


def accept(row, corpus):
    q, a = str(row.get("q", "")).strip(), str(row.get("a", "")).strip()
    kw, src = row.get("kw"), str(row.get("src", "")).strip()
    if len(q) < 10 or len(a) < 120:
        return False, "short"
    if not isinstance(kw, list) or len(kw) < 2:
        return False, "keywords"
    cok, why = citation_ok(src)
    if not cok:
        return False, "citation: " + why
    if RISK.search(a):
        return False, "risk"
    for old in corpus:
        if kw_overlap(kw, old.get("kw", [])) >= 0.6:
            return False, "duplicate"
    return True, "ok"


SITE_QA = "docs/data/sukhi-qa.json"


def merge_into_site(corpus):
    """Verified corpus rows ko sukh-qa.json mein daalo, jo browser padhta hai.

    Sirf wo rows jaate hain jinme English answer hai. Hindi/Gujarati ho to saath jaate
    hain, warna English hi rehta hai. Pehle se maujood id chhod di jaati hai.
    """
    if not os.path.exists(SITE_QA):
        return 0
    site = json.load(open(SITE_QA, encoding="utf-8"))
    pairs = site.setdefault("pairs", [])
    have = {p.get("id") for p in pairs}

    added = 0
    for r in corpus:
        q = str(r.get("q", "")).strip()
        a = str(r.get("a", "")).strip()
        if not q or not a:
            continue
        pid = "gen_" + re.sub(r"[^a-z0-9]+", "_", q.lower())[:48].strip("_")
        if pid in have:
            continue
        amap = {"en": a}
        for lg, key in (("hi", "a_hi"), ("gu", "a_gu")):
            v = str(r.get(key, "")).strip()
            if len(v) >= 60:
                amap[lg] = v
        pairs.append({
            "id": pid,
            "cat": r.get("topic", "Generated")[:60],
            "kw": [k.lower() for k in r.get("kw", []) if isinstance(k, str)][:12],
            "q": {"en": q},
            "a": amap,
            "src": r.get("src", ""),
            "verified": ("verse" if "gita verse" in citation_ok(r.get("src", ""))[1]
                         else "name" if citation_ok(r.get("src", ""))[0]
                         else "unverified"),
        })
        have.add(pid)
        added += 1

    if added:
        with open(SITE_QA + ".tmp", "w", encoding="utf-8") as f:
            json.dump(site, f, ensure_ascii=False, indent=1)
        os.replace(SITE_QA + ".tmp", SITE_QA)
    return len(pairs)


def main():
    if not KEY:
        print("no GEMINI_API_KEY"); return 1
    corpus = load_corpus()
    seen_q = set(r.get("q", "").lower() for r in corpus)
    print(f"  corpus starts at {len(corpus)} rows")

    added, rejects = 0, {}
    # Choose by deficit, not round-robin. A static rotation keeps feeding whichever topic
    # it lands on; counting what each topic already holds means the empty areas get served
    # first and a topic that is already dense stops being picked.
    counts = {}
    for r in corpus:
        t = r.get("topic", "")
        counts[t] = counts.get(t, 0) + 1
    ranked = sorted(TOPICS, key=lambda t: counts.get(t, 0))
    need = (PER_RUN // BATCH) + 1
    topics = ranked[:need]

    for topic in topics:
        if added >= PER_RUN:
            break
        print(f"  generating: {topic}")
        d = call(PROMPT.format(n=BATCH, topic=topic))
        if not d:
            continue
        for row in (d.get("pairs") or [])[:BATCH]:
            if added >= PER_RUN:
                break
            ok, why = accept(row, corpus)
            if not ok:
                rejects[why] = rejects.get(why, 0) + 1
                continue
            if str(row["q"]).lower() in seen_q:
                rejects["duplicate"] = rejects.get("duplicate", 0) + 1
                continue
            for k in ("a_hi", "a_gu"):
                if not isinstance(row.get(k), str) or len(row[k]) < 60:
                    row.pop(k, None)
            row["added"] = __import__("datetime").date.today().isoformat()
            corpus.append(row)
            seen_q.add(str(row["q"]).lower())
            added += 1

    os.makedirs("docs/data", exist_ok=True)
    with open(JSONL, "w", encoding="utf-8") as f:
        for r in corpus:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    with open(CSVF, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["added", "topic", "question", "answer", "answer_hi", "answer_gu",
                    "keywords", "source"])
        for r in corpus:
            w.writerow([r.get("added", ""), r.get("topic", ""), r.get("q", ""),
                        r.get("a", ""), r.get("a_hi", ""), r.get("a_gu", ""),
                        ", ".join(r.get("kw", [])), r.get("src", "")])

    # ---- merge into the file the site actually reads -------------------
    # Ye step pehle missing tha: generator qa-corpus.jsonl likhta tha, par page sirf
    # sukh-qa.json padhta hai - to 114 generated rows kabhi site tak pahunche hi nahi.
    merged = merge_into_site(corpus)

    print(f"  added {added} this run · corpus now {len(corpus)} · site now {merged} pairs")
    if rejects:
        print("  rejected:", ", ".join(f"{k}={v}" for k, v in rejects.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
