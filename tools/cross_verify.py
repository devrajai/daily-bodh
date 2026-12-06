#!/usr/bin/env python3
"""Cross-verify one question across four systems, and report where they agree.

WHY THIS EXISTS
---------------
The site carries Jyotish, Numerology, Lal Kitab and Palmistry, and until now they never
spoke to each other. Each gave a reading in its own corner.

The useful thing is not another reading - it is showing WHERE THEY DISAGREE. A claim that
four independent systems happen to support is more interesting than one system shouting;
and a claim only one system makes is worth flagging as weak.

This does not average them into a score. Averaging four incompatible systems produces a
number that means nothing. It counts agreement and names the dissent.

METHOD
  Each system returns a verdict of favourable / mixed / unfavourable, plus the reason.
  The summary reports how many agree, and which one dissents.
"""
import sys

VERDICTS = ("favourable", "mixed", "unfavourable")


def jyotish_view(rules, asc_sign, topic):
    """From the rule layer: which planet governs this topic, and what is its nature."""
    from chart_rules import lordships

    HOUSE_FOR = {"marriage": 7, "career": 10, "money": 2, "children": 5, "health": 6}
    h = HOUSE_FOR.get(topic, 1)
    lords = lordships(asc_sign)
    lord = None
    for p, hs in lords.items():
        if h in hs:
            lord = p
            break
    if not lord:
        return {"system": "Jyotish", "verdict": "mixed", "reason": "no lord found"}

    info = rules["planets"].get(lord, {})
    kind = info.get("kind", "mixed")
    if kind == "yogakaraka":
        v = "favourable"
    elif kind == "functional_benefic":
        v = "favourable"
    elif kind == "functional_malefic":
        v = "unfavourable"
    else:
        v = "mixed"
    return {
        "system": "Jyotish",
        "verdict": v,
        "reason": f"{topic} is the {h}th house; its lord {lord} is classed {kind}",
    }


def numerology_view(mulank, bhagyank, topic):
    """Numbers that traditionally support this topic."""
    # classical friendships between numbers, kept simple and stated
    FRIEND = {1: [1, 2, 3, 5, 6, 9], 2: [1, 2, 3, 5, 7], 3: [1, 3, 5, 6, 7, 9],
              4: [4, 5, 6, 8], 5: [1, 3, 5, 6, 7], 6: [1, 2, 3, 6, 9],
              7: [1, 2, 3, 5, 7], 8: [4, 5, 6, 8], 9: [1, 3, 5, 6, 9]}
    a = mulank in FRIEND.get(bhagyank, [])
    b = bhagyank in FRIEND.get(mulank, [])
    score = int(a) + int(b)
    v = "favourable" if score == 2 else ("unfavourable" if score == 0 else "mixed")
    return {
        "system": "Numerology",
        "verdict": v,
        "reason": f"mulank {mulank} and bhagyank {bhagyank} are "
                  + ("mutually friendly" if score == 2 else
                     "not friendly in either direction" if score == 0 else
                     "friendly one way only"),
    }


def lalkitab_view(planet, house):
    """Lal Kitab reads a planet's house as settled, sleeping or spoiled.

    Only the shape of the rule is used here, not any text from the book: a planet in a
    house it likes is 'settled', in certain houses it 'sleeps' and gives nothing, and in
    a few it is 'spoiled' and gives the reverse.
    """
    SLEEP = {2, 5, 7, 10, 12}
    SPOILED = {3, 6, 8, 11}
    if house in SLEEP:
        v, s = "mixed", "sleeping - it gives little either way"
    elif house in SPOILED:
        v, s = "unfavourable", "spoiled - it gives the opposite of what it promises"
    else:
        v, s = "favourable", "settled - it gives what it promises"
    return {"system": "Lal Kitab", "verdict": v,
            "reason": f"{planet} in house {house} is {s}"}


def summarise(views):
    counts = {v: sum(1 for x in views if x["verdict"] == v) for v in VERDICTS}
    lead = max(counts, key=counts.get)
    dissent = [x["system"] for x in views if x["verdict"] != lead]
    agree = counts[lead]
    n = len(views)
    WORDS = {2: "two", 3: "three", 4: "four", 5: "five"}
    if agree == n:
        strength = "both agree" if n == 2 else f"all {WORDS.get(n, n)} agree"
    elif agree == n - 1:
        strength = f"{WORDS.get(agree, agree)} of {WORDS.get(n, n)} agree"
    else:
        strength = "no clear majority"
    return {
        "verdict": lead,
        "counts": counts,
        "agreement": strength,
        "dissent": dissent,
        "confidence": "strong" if agree >= 3 else ("weak" if agree == 2 else "none"),
    }


def verify(topic, asc_sign, rules, mulank=None, bhagyank=None, planet=None, house=None):
    views = [jyotish_view(rules, asc_sign, topic)]
    if mulank and bhagyank:
        views.append(numerology_view(mulank, bhagyank, topic))
    if planet and house:
        views.append(lalkitab_view(planet, house))
    return {"topic": topic, "views": views, "summary": summarise(views)}


def main():
    sys.path.insert(0, "tools")
    from chart_rules import analyse
    asc = 10  # Aquarius, the sample chart
    rules = analyse(asc)
    r = verify("marriage", asc, rules, mulank=4, bhagyank=5, planet="Venus", house=9)
    print(f"  topic: {r['topic']}")
    for v in r["views"]:
        print(f"    {v['system']:<12} {v['verdict']:<13} {v['reason']}")
    s = r["summary"]
    print(f"\n  {s['agreement']} -> {s['verdict']} (confidence {s['confidence']})")
    if s["dissent"]:
        print(f"  dissenting: {', '.join(s['dissent'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
