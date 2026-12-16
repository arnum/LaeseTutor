"""Blind solving: test a text's questions on a reader who has not seen the key.

  python3 tools/blind.py make OUT [text-id ...]   writes OUT/batch.md (texts with numbered sentences, options shuffled,
                                                   no key) and OUT/key.json; all texts when no id is given
  python3 tools/blind.py check OUT                 compares OUT/answers*.txt with the key

Give batch.md (and nothing else) to the solver, who writes one line per question, tab-separated:
  text-id  Q3 or G3  answer (letter, S-number, or letters in order)  sure|unsure  other defensible options  comment
check lists every answer that differs from the key, and every right answer the solver was unsure of or could defend
another option for. Each of those is a question to fix (see texts/README.md) and solve blind again.
"""
import glob
import json
import os
import random
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
import texts as T  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..", "texts")
L = "ABCDEFG"


def make(out, ids):
    os.makedirs(out, exist_ok=True)
    ids = ids or sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(ROOT, "*.txt")))
    rnd, key, lines = random.Random(), {}, []

    def shuffled(n):
        order = list(range(n))
        rnd.shuffle(order)
        return order

    for tid in ids:
        t = T.parse(os.path.join(ROOT, tid + ".txt"))[0]
        k = key[tid] = {}
        lines.append(f"\n\n=============== TEXT {tid} ===============\nTitle: {t['title']}\n")
        n = {"s": 0, "g": 0}

        def gap(m):
            opts = m.group(1).split("|")
            order = shuffled(len(opts))
            n["g"] += 1
            k[f"G{n['g']}"] = L[order.index(0)]
            return f"[G{n['g']}: " + " / ".join(f"{L[j]}) {opts[o]}" for j, o in enumerate(order)) + "]"

        body = []
        for bl in t["blocks"]:
            if bl["t"] != "p":
                lines.append("\n## " + " ".join(bl["ss"]))
                continue
            para = []
            for s in bl["ss"]:
                n["s"] += 1
                body.append(s)
                para.append(f"[S{n['s']}] " + T.GAP.sub(gap, s))
            lines.append("\n" + " ".join(para))
        lines.append("\n(Choose the word for each gap.)" if t["genre"] == "cloze" else "\nQUESTIONS")
        for i, q in enumerate(t["qs"], 1):
            if q["kind"] == "mc":
                order = shuffled(len(q["opts"]))
                k[f"Q{i}"] = L[order.index(q["ok"])]
                lines.append(f"\nQ{i}. {q['q']}\n" + "\n".join(f"  {L[j]}) {q['opts'][o]}" for j, o in enumerate(order)))
            elif q["kind"] == "click":
                k[f"Q{i}"] = "S%d" % next(j + 1 for j, s in enumerate(body) if q["ev"][0] in s)
                lines.append(f"\nQ{i}. {q['q']}\n  (Answer with a sentence number, S1, S2, ...)")
            elif q["kind"] == "order":
                order = shuffled(len(q["items"]))
                k[f"Q{i}"] = "".join(L[order.index(j)] for j in range(len(order)))
                lines.append(f"\nQ{i}. {q['q']}\n" + "\n".join(f"  {L[j]}) {q['items'][o]}" for j, o in enumerate(order))
                             + "\n  (Answer with the letters in order)")
    open(os.path.join(out, "batch.md"), "w", encoding="utf-8").write("".join(lines))
    json.dump(key, open(os.path.join(out, "key.json"), "w"), indent=0)
    print(f"{len(ids)} texts -> {out}/batch.md (key in key.json: keep it from the solver)")


def check(out):
    key = json.load(open(os.path.join(out, "key.json")))
    wrong, doubt, seen = [], [], set()
    for f in sorted(glob.glob(os.path.join(out, "answers*.txt"))):
        for line in open(f, encoding="utf-8"):
            c = [x.strip() for x in line.rstrip("\n").split("\t")]
            if len(c) < 4 or c[1] not in key.get(c[0], {}):
                continue
            seen.add((c[0], c[1]))
            right = key[c[0]][c[1]]
            note = " | ".join(x for x in c[3:] if x not in ("", "-"))
            if c[2].upper().replace(" ", "") != right:
                wrong.append(f"{c[0]} {c[1]}: key {right}, solver {c[2]} :: {note}")
            elif c[3] == "unsure" or any(x not in ("", "-") for x in c[4:6]):
                doubt.append(f"{c[0]} {c[1]}: {note}")
    missing = [f"{t} {i}" for t in key for i in key[t] if (t, i) not in seen]
    for title, items in (("differs from the key", wrong), ("right, but doubted", doubt), ("not answered", missing)):
        print(f"{title}: {len(items)}")
        for x in items:
            print("  " + x)


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "make":
        make(sys.argv[2], sys.argv[3:])
    elif len(sys.argv) == 3 and sys.argv[1] == "check":
        check(sys.argv[2])
    else:
        print(__doc__)
