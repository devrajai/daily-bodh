#!/usr/bin/env python3
"""Build a searchable index from the public-domain scripture texts on Drive.

WHY THIS, AND NOT "TRAINING"
----------------------------
A static site cannot train a model, and making Sukhi remember users would break the one
promise that makes it safe. What it CAN do is search the actual books. That is better
than a generated summary anyway: the answer comes from the text, with a citation the
reader can check.

WHAT IT DOES
  - fetches each text from its Drive id
  - splits on chapter/verse markers where the text has them
  - keeps passages of 200-900 characters
  - builds a keyword index: word -> [passage ids], so the browser search is instant
  - writes docs/data/scripture-index.json

Run weekly; the texts do not change, so most runs are no-ops.
"""
import json, os, re, sys, urllib.request

TEXTS = [
    ("vishnu-purana", "Vishnu Purana (Wilson, 1866)", "1P3yRkkchYInhc4gKCyQvFdsbZpEQ9-tA"),
    ("ramayana-1",    "Ramayana Vol 1 (Griffith, 1870)", "1Bn9WtpvzgM9tLJQgRuDCh_F3F_8WpWIm"),
    ("rigveda",       "Rigveda (Griffith, 1897)", "1sMZbWHiTnE6Z5oVZmVlldIW2u830mHyv"),
    ("yajurveda",     "Yajurveda (Griffith, 1899)", "12-s2HA1QW5el2cVwDfdmddhI22_Q8Qgm"),
    ("mahabharata",   "Mahabharata (Ganguli) \u2014 contains the Bhagavad Gita",
     "1SFdSxLZad9GQscz9SSFcXTTsay9Umzpr"),
]

OUT = "docs/data/scripture-index.json"
MAX_PASSAGES = 2500          # ~2.5 MB; loaded lazily, only when Sukhi searches
MIN_LEN, MAX_LEN = 200, 900
PER_TEXT = 500              # was 200 - the whole point is more of the book, not a sample

# words too common to be useful as search keys
STOP = set("""a an the and or but if of to in on at by for with from as is are was were be been
being it its this that these those he she they them his her their you your we our i me my
not no nor so than then there here which who whom what when where why how all any both each
few more most other some such only own same too very can will just should now""".split())


def fetch(drive_id):
    url = f"https://drive.google.com/uc?export=download&id={drive_id}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read()
    return raw.decode("utf-8", "ignore")


def clean(t):
    t = re.sub(r"\r", "\n", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    t = re.sub(r"[ \t]{2,}", " ", t)
    return t.strip()


def passages(text):
    """Split on likely verse or chapter markers, then merge to a readable size."""
    # markers: "CHAPTER I.", "Section I.", or a bare verse number at line start
    parts = re.split(r"\n(?=(?:CHAPTER|Chapter|SECTION|Section)\s+[IVXLC\d]+)", text)
    out, buf = [], ""
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if len(p) > MAX_LEN:
            # break long blocks on sentence ends
            sents = re.split(r"(?<=[.!?])\s+", p)
            for s in sents:
                if len(buf) + len(s) < MAX_LEN:
                    buf += " " + s
                else:
                    if len(buf) >= MIN_LEN:
                        out.append(buf.strip())
                    buf = s
        else:
            if len(buf) + len(p) < MAX_LEN:
                buf += "\n" + p
            else:
                if len(buf) >= MIN_LEN:
                    out.append(buf.strip())
                buf = p
    if len(buf) >= MIN_LEN:
        out.append(buf.strip())
    return out


COMMON = set("""the and of to in that is was he she it his her for with as on at by from this
which be are not but they them their have has had were will would can could shall should may
might do did does there then when what who how all any""".split())


def readable(p):
    """OCR kachra pakadta hai. Asli English prose mein function words hote hain; scan
    kharab hone par woh gayab ho jaate hain aur 'nram^^ ^r ^nyrtt' jaisa bacha rehta hai."""
    toks = [w.lower() for w in re.findall(r"[A-Za-z]+", p)]
    if len(toks) < 25:
        return False
    ratio = sum(1 for w in toks if w in COMMON) / len(toks)
    if ratio < 0.13:
        return False
    # French apparatus aur footnote noise: bahut saare non-ASCII ya odd tokens
    odd = sum(1 for w in re.findall(r"\S+", p) if re.search(r"[^A-Za-z0-9.,;:!?'\"()\-]", w))
    if odd / max(1, len(re.findall(r"\S+", p))) > 0.10:
        return False
    return True


def keys_for(p):
    words = re.findall(r"[a-z]{4,}", p.lower())
    return sorted({w for w in words if w not in STOP})[:24]


def main():
    idx = {"note": "Searchable passages from public-domain translations on Drive. "
                   "Each entry carries its text and source so an answer can be checked.",
           "texts": [], "passages": [], "keys": {}}
    total = 0
    for slug, title, did in TEXTS:
        if total >= MAX_PASSAGES:
            break
        try:
            raw = clean(fetch(did))
        except Exception as e:
            print(f"  {slug}: fetch failed ({type(e).__name__})")
            continue
        ps = passages(raw)
        # take a spread across the whole book, not just the opening
        step = max(1, len(ps) // PER_TEXT)
        picked = ps[::step][:PER_TEXT]
        added = 0
        dropped = 0
        for p in picked:
            if total >= MAX_PASSAGES:
                break
            if not readable(p):
                dropped += 1
                continue
            pid = len(idx["passages"])
            idx["passages"].append({"t": p, "s": title, "slug": slug})
            for k in keys_for(p):
                idx["keys"].setdefault(k, []).append(pid)
            total += 1
            added += 1
        idx["texts"].append({"slug": slug, "title": title, "passages": added})
        print(f"  {slug}: {len(ps)} found, {added} indexed, {dropped} dropped as OCR noise")

    os.makedirs("docs/data", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False, separators=(",", ":"))
    print(f"wrote {OUT}: {total} passages, {len(idx['keys'])} keys, "
          f"{os.path.getsize(OUT)//1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
