#!/usr/bin/env python3
"""Index the astrology lesson transcripts so Sukhi can point to them.

WHAT THIS IS, AND IS NOT
  These are transcripts of a teacher's lessons. The classical rules inside them are
  public knowledge - Parashara, Phaladeepika and the rest are centuries old. But the
  explanations and the words are the teacher's. So this builds an INDEX, not a copy:
  topic, what the lesson covers, and a link to watch it. Sukhi points a reader at the
  source rather than speaking in the teacher's voice.

  That is also the honest thing for a site that shows a source beside every answer.

Output: docs/data/lesson-index.json
"""
import csv, json, os, re, sys

SRC = "/scratch/work/al/Astrology Lessons"
OUT = "docs/data/lesson-index.json"

STOP = set("""a an the and or but if of to in on at by for with from as is are was were be been
being it its this that these those he she they them his her their you your we our i me my
not no nor so than then there here which who whom what when where why how all any both each
few more most other some such only own same too very can will just should now also about
into over after before between during through because while""".split())


def safe(t):
    """Filenames came through a bad encoding, so some carry lone surrogates that json
    refuses to write. Drop them rather than losing the whole index."""
    if not isinstance(t, str):
        return t
    return t.encode("utf-8", "replace").decode("utf-8", "replace").replace("\ufffd", "")


def clean_title(name):
    # "095 - 2023-12-14 - What is Viprit Rajyog... .txt"
    m = re.match(r"^(\d+)\s*-\s*(\d{4}-\d{2}-\d{2})\s*-\s*(.+)\.txt$", name)
    if not m:
        return None
    return {"num": int(m.group(1)), "date": m.group(2), "title": safe(m.group(3).strip())}


def body(path):
    try:
        t = open(path, encoding="utf-8", errors="ignore").read()
    except Exception:
        return ""
    lines = [l for l in t.split("\n") if not l.startswith("#")]
    return re.sub(r"\s+", " ", " ".join(lines)).strip()


def keys_for(text, limit=18):
    words = re.findall(r"[a-z]{4,}", text.lower())
    counts = {}
    for w in words:
        if w in STOP:
            continue
        counts[w] = counts.get(w, 0) + 1
    return sorted(counts, key=lambda w: -counts[w])[:limit]


def main():
    if not os.path.isdir(SRC):
        print("source folder missing:", SRC); return 1
    tdir = os.path.join(SRC, "transcripts")
    files = sorted(os.listdir(tdir)) if os.path.isdir(tdir) else []

    lessons, keys, titles = [], {}, {}
    for fn in files:
        meta = clean_title(fn)
        if not meta:
            continue
        text = body(os.path.join(tdir, fn))
        if len(text) < 200:
            continue
        url = ""
        m = re.search(r"youtube\.com/watch\?v=([A-Za-z0-9_-]+)", open(
            os.path.join(tdir, fn), encoding="utf-8", errors="ignore").read(400))
        if m:
            url = "https://www.youtube.com/watch?v=" + m.group(1)

        lid = len(lessons)
        lessons.append({
            "n": meta["num"], "d": meta["date"], "t": meta["title"],
            "u": url, "w": len(text.split()),
            "gist": safe(text[:260]) + ("\u2026" if len(text) > 260 else "")
        })
        # Title words are what the lesson is ABOUT; body words are just mentioned. Keep
        # them apart so a query for "gajkesari" does not match every lesson that happens
        # to say "yoga" somewhere in the transcript.
        for k in keys_for(text + " " + meta["title"]):
            keys.setdefault(k, []).append(lid)
        for k in keys_for(meta["title"], 10):
            titles.setdefault(k, []).append(lid)

    out = {
        "note": "Index of astrology lesson transcripts. Sukhi uses this to point a reader "
                "at the lesson that covers a topic, with a link - it does not speak in the "
                "teacher's words. The classical rules discussed are centuries old; the "
                "explanations are the teacher's and remain his.",
        "count": len(lessons), "lessons": lessons, "keys": keys, "titles": titles
    }
    os.makedirs("docs/data", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    print(f"  lessons indexed: {len(lessons)}")
    print(f"  keywords: {len(keys)}")
    print(f"  wrote {OUT} ({os.path.getsize(OUT)//1024} KB)")
    for l in lessons[:3]:
        print(f"    {l['n']:3d} {l['d']} {l['t'][:58]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
