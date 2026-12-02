#!/usr/bin/env python3
"""Write today's panchang into docs/index.html as real HTML.

The page is almost entirely JavaScript: the static HTML carries about 240 words,
so a crawler or anyone with scripts blocked sees an empty shell. This inserts a
small visible block with the date, tithi, nakshatra, sunrise and Rahu Kaal, so the
page has meaningful content before a single script runs.

Idempotent: the block is delimited and replaced on each run.

Standalone script rather than inline in a workflow — see tools/patch_head.py for
why content at column 1 inside a YAML block scalar breaks the workflow file.
"""

import datetime
import json
import pathlib
import sys

START = "<!-- prerender:start -->"
END = "<!-- prerender:end -->"

MONTHS = ["January", "February", "March", "April", "May", "June",
          "July", "August", "September", "October", "November", "December"]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def esc(s: str) -> str:
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def main() -> int:
    idx_path = pathlib.Path("docs/data/today-index.json")
    full_path = pathlib.Path("docs/data/panchang.json")
    html_path = pathlib.Path("docs/index.html")

    for p in (idx_path, full_path, html_path):
        if not p.exists():
            print(f"missing {p}", file=sys.stderr)
            return 1

    today = datetime.date.today().isoformat()
    idx = json.loads(idx_path.read_text(encoding="utf-8"))
    full = json.loads(full_path.read_text(encoding="utf-8"))

    row = next((d for d in idx["days"] if d["d"] == today), None)
    detail = next((d for d in full["days"] if d["d"] == today), None)

    if not row or not detail:
        print(f"no panchang for {today} (covers {idx['from']} to {idx['to']})")
        return 0

    dt = datetime.date.fromisoformat(today)
    heading = f"{WEEKDAYS[dt.weekday()]} {dt.day} {MONTHS[dt.month - 1]} {dt.year}"

    block = (
        f'\n{START}\n'
        f'<div class="card" id="prerender">\n'
        f'  <h3>Today\u2019s panchang</h3>\n'
        f'  <p><strong>{esc(heading)}</strong></p>\n'
        f'  <table>\n'
        f'    <tr><td class="k" style="width:40%">Tithi</td><td>{esc(detail["tithi"])}</td></tr>\n'
        f'    <tr><td class="k">Nakshatra</td><td>{esc(detail["nakshatra"])}</td></tr>\n'
        f'    <tr><td class="k">Yoga</td><td>{esc(detail.get("yoga", "\u2014"))}</td></tr>\n'
        f'    <tr><td class="k">Karana</td><td>{esc(detail.get("karana", "\u2014"))}</td></tr>\n'
        f'    <tr><td class="k">Sunrise</td><td>{esc(row.get("sr", "\u2014"))}</td></tr>\n'
        f'    <tr><td class="k">Sunset</td><td>{esc(row.get("ss", "\u2014"))}</td></tr>\n'
        f'    <tr><td class="k">Rahu Kaal</td><td>{esc(row.get("r", "\u2014"))}</td></tr>\n'
        f'  </table>\n'
        f'  <p class="muted">Computed for {esc(idx.get("location", "Delhi"))} from the JPL DE421 '
        f'ephemeris. Panchang, kundli, matching, numerology and Vastu \u2014 free, no account, '
        f'nothing collected.</p>\n'
        f'</div>\n'
        f'{END}\n'
    )

    s = html_path.read_text(encoding="utf-8")

    if START in s and END in s:
        pre, rest = s.split(START, 1)
        _, post = rest.split(END, 1)
        s = pre + block.strip() + post
        action = "replaced"
    else:
        body_at = s.find("<body")
        if body_at < 0:
            print("no <body> in index.html", file=sys.stderr)
            return 1
        # search only after <body>: "<section" also appears inside a CSS comment
        at = s.find("<section", body_at)
        if at < 0:
            print("no <section> in index.html", file=sys.stderr)
            return 1
        # place it just inside the first section
        close = s.find(">", at)
        s = s[:close + 1] + block + s[close + 1:]
        action = "inserted"

    html_path.write_text(s, encoding="utf-8")

    # verify
    check = html_path.read_text(encoding="utf-8")
    assert START in check and END in check, "markers missing after write"
    assert heading in check, "date missing after write"
    body = check[check.find("<body"):]
    import re
    text = re.sub(r"<script.*?</script>", "", body, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    words = len(text.split())
    print(f"{action}: {heading} \u00b7 {detail['tithi']} \u00b7 {detail['nakshatra']}")
    print(f"static HTML now carries {words} visible words")
    return 0


if __name__ == "__main__":
    sys.exit(main())
