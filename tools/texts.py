"""The text bank: reads the texts (texts/*.txt), checks them and writes the app's bank (web/js/textbank.js).

    python3 tools/texts.py           check the texts and write the bank
    python3 tools/texts.py --check   check only; exit code 1 if a text is wrong or the bank is out of date
    python3 tools/texts.py --list    one line per text: id, genre, level, words, LIX, questions per category

The format is described in texts/README.md. This is the one place that splits a text into blocks, sentences and words,
so the app (which only reads the bank) and the checks always agree on what sentence 12 is.
"""
import hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "texts")
OUT = os.path.join(ROOT, "web", "js", "textbank.js")

GENRES = ("fact", "info", "debate", "story", "cloze")
CATS = ("find", "combine", "interpret", "word", "text")
KINDS = ("mc", "click", "order")
NEEDS_EVIDENCE = ("find", "combine", "word")  # a mc question in these says where in the text its answer is
WORDS_RANGE = (200, 450)  # a round should fit in about five minutes
QUESTIONS_RANGE = (8, 12)

# Abbreviations after which a full stop does not end a sentence
ABBR = {"fx", "f.eks", "bl.a", "ca", "dvs", "osv", "mv", "nr", "kr", "km", "mio", "mia", "dr", "hr", "pga", "mht", "jf",
        "evt", "inkl", "ekskl", "kl", "t.o.m", "m.m", "o.l", "vha", "iflg", "ift", "max", "min", "st", "pkt", "tlf"}
GAP = re.compile(r"\{\{([^{}]+)\}\}")
WORD = re.compile(r"[0-9A-Za-zÆØÅæøåÉéÜüÖöÄä]+(?:[-'.,][0-9A-Za-zÆØÅæøåÉéÜüÖöÄä]+)*")


def plain(s):
    """A sentence as it reads: each gap shows its right word."""
    return GAP.sub(lambda m: m.group(1).split("|")[0].strip(), s)


def split_sentences(par):
    """A paragraph's sentences. A sentence ends at . ! ? (and a closing quote) before a space and a capital letter, a
    digit, a quote or a dash; not after an abbreviation. Gaps are kept whole."""
    out, start, i = [], 0, 0
    # positions inside gaps are not breaks
    inside = set()
    for m in GAP.finditer(par):
        inside.update(range(m.start(), m.end()))
    while i < len(par):
        c = par[i]
        if c in ".!?" and i not in inside:
            j = i + 1
            while j < len(par) and par[j] in "\"»”'.!?)":
                j += 1
            if j < len(par) and par[j] == " ":
                k = j
                while k < len(par) and par[k] == " ":
                    k += 1
                nxt = par[k] if k < len(par) else ""
                word = re.search(r"([\w.]+)$", par[start:i])
                abbr = c == "." and word and word.group(1).lower() in ABBR
                if nxt and (nxt.isupper() or nxt.isdigit() or nxt in "\"«»“–-{") and not abbr:
                    out.append(par[start:j].strip())
                    start, i = k, k
                    continue
        i += 1
    if par[start:].strip():
        out.append(par[start:].strip())
    return out


def words_of(s):
    return WORD.findall(plain(s))


def lix(sentences):
    ws = [w for s in sentences for w in words_of(s)]
    if not ws:
        return 0
    long = sum(1 for w in ws if len(re.sub(r"[-'.,]", "", w)) > 6)
    return round(len(ws) / len(sentences) + 100 * long / len(ws))


class TextError(Exception):
    pass


LONGEST_MAX = 3  # questions a text may have where the right option is the longest, or the shortest (by chance: about 1 in 4)


def longest_right(q):
    """Whether the right option is longer than every wrong one."""
    n = [len(o) for o in q["opts"]]
    return n[q["ok"]] > max(n[:q["ok"]] + n[q["ok"] + 1:])


def shortest_right(q):
    """Whether the right option is shorter than every wrong one."""
    n = [len(o) for o in q["opts"]]
    return n[q["ok"]] < min(n[:q["ok"]] + n[q["ok"] + 1:])


def parse(path):
    tid = os.path.splitext(os.path.basename(path))[0]
    raw = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    errs, warns = [], []
    parts = re.split(r"\n---[ \t]*\n", "\n" + raw.strip() + "\n")
    if len(parts) < 2:
        raise TextError(f"{tid}: needs a header, a line ---, and the text")
    head, body = parts[0], parts[1]
    qsrc = parts[2] if len(parts) > 2 else ""
    if len(parts) > 3:
        errs.append("more than three parts (header, text, questions): a stray --- line?")

    # header
    meta = {}
    for line in head.strip().split("\n"):
        m = re.match(r"^(\w+):\s*(.*)$", line.strip())
        if not m:
            errs.append(f"header line not 'key: value': {line!r}")
            continue
        meta[m.group(1)] = m.group(2).strip()
    for k in ("title", "genre", "level"):
        if k not in meta:
            errs.append(f"header has no {k}")
    if meta.get("genre") and meta["genre"] not in GENRES:
        errs.append(f"genre {meta['genre']!r} is not one of {GENRES}")
    if meta.get("level") and meta["level"] not in ("1", "2", "3", "4"):
        errs.append("level is 1, 2, 3 or 4")

    # body: blocks (paragraph, heading, list item), each a list of sentences
    blocks = []
    for chunk in re.split(r"\n\s*\n", body.strip()):
        lines = [l.strip() for l in chunk.strip().split("\n") if l.strip()]
        if not lines:
            continue
        if lines[0].startswith("## "):
            if len(lines) > 1:
                errs.append(f"a heading is a block of its own: {lines[0]!r}")
            blocks.append({"t": "h", "ss": [lines[0][3:].strip()]})
        elif all(l.startswith("- ") for l in lines):
            for l in lines:
                blocks.append({"t": "li", "ss": split_sentences(l[2:].strip())})
        else:
            blocks.append({"t": "p", "ss": split_sentences(" ".join(lines))})
    sentences = [s for b in blocks for s in b["ss"]]
    block_plain = [" ".join(plain(s) for s in b["ss"]) for b in blocks]
    sent_plain = [plain(s) for s in sentences]

    # gaps (a cloze text): {{right|wrong|wrong}}
    gaps = []
    for s in sentences:
        for m in GAP.finditer(s):
            opts = [o.strip() for o in m.group(1).split("|")]
            if not 3 <= len(opts) <= 4 or len(set(opts)) != len(opts) or not all(opts):
                errs.append(f"gap {m.group(0)!r} needs 3 or 4 different options")
            gaps.append(opts)
    if meta.get("genre") == "cloze" and len(gaps) < 8:
        errs.append(f"a cloze text has 8 gaps or more (has {len(gaps)})")
    if meta.get("genre") != "cloze" and gaps:
        errs.append("only a cloze text has gaps")

    def where(ev, kind):
        """The blocks (or sentences) an evidence quote is found in."""
        pool = sent_plain if kind == "sentence" else block_plain
        return [i for i, t in enumerate(pool) if ev in t]

    # questions
    qs = []
    for g, opts in enumerate(gaps):
        qs.append({"cat": "word", "kind": "gap", "g": g, "opts": opts, "ok": 0})
    nums = []
    for chunk in re.split(r"\n\s*\n", qsrc.strip()) if qsrc.strip() else []:
        lines = [l.rstrip() for l in chunk.strip().split("\n") if l.strip()]
        m = re.match(r"^(\d+)\s+(\w+)((?:\s+\w+)*)\s*\|\s*(.+)$", lines[0])
        if not m:
            errs.append(f"question line not 'N category [kind] [outside] | question': {lines[0]!r}")
            continue
        n, cat, words, stem = int(m.group(1)), m.group(2), m.group(3).split(), m.group(4).strip()
        outside = "outside" in words
        words = [w for w in words if w != "outside"]
        kind = words[0] if words else "mc"
        nums.append(n)
        tag = f"question {n}"
        if cat not in CATS:
            errs.append(f"{tag}: category {cat!r} is not one of {CATS}")
        if kind not in KINDS or len(words) > 1:
            errs.append(f"{tag}: kind {' '.join(words)!r} is not one of {KINDS} (and 'outside')")
        q = {"cat": cat, "kind": kind, "q": stem}
        if outside:
            q["outside"] = 1  # needs knowledge from outside the text: left out unless the settings say otherwise
        opts, ok, ev, items = [], [], [], []
        for l in lines[1:]:
            mark, val = l[:1], l[1:].strip()
            if mark == "+":
                ok.append(len(opts))
                opts.append(val)
            elif mark == "-":
                opts.append(val)
            elif mark == "@":
                ev.append(val)
            elif mark == "=":
                items.append(val)
            else:
                errs.append(f"{tag}: line starts with none of + - @ =: {l!r}")
        if kind == "mc":
            if len(ok) != 1:
                errs.append(f"{tag}: one right option (+), has {len(ok)}")
            if not 3 <= len(opts) <= 4:
                errs.append(f"{tag}: 3 or 4 options, has {len(opts)}")
            if len(set(opts)) != len(opts):
                errs.append(f"{tag}: two options are the same")
            if items:
                errs.append(f"{tag}: = lines are for order questions")
            if cat in NEEDS_EVIDENCE and not ev:
                errs.append(f"{tag}: a {cat} question says where its answer is (@)")
            q.update(opts=opts, ok=ok[0] if ok else 0)
        elif kind == "click":
            if opts or items:
                errs.append(f"{tag}: a click question has no options, only @ (a piece of the right sentence)")
            if len(ev) != 1:
                errs.append(f"{tag}: a click question has one @, has {len(ev)}")
            else:
                hit = where(ev[0], "sentence")
                if len(hit) != 1:
                    errs.append(f"{tag}: the @ is in {len(hit)} sentences, must be in one: {ev[0]!r}")
                else:
                    q["ok"] = hit[0]
        elif kind == "order":
            if opts:
                errs.append(f"{tag}: an order question has = lines (in the right order), not options")
            if not 3 <= len(items) <= 6:
                errs.append(f"{tag}: 3 to 6 items (=), has {len(items)}")
            q["items"] = items
        for e in ev:
            if kind != "click" and len(where(e, "block")) != 1:
                errs.append(f"{tag}: the @ is in {len(where(e, 'block'))} blocks, must be in exactly one: {e!r}")
        if ev:
            q["ev"] = ev
        qs.append(q)
    if nums != list(range(1, len(nums) + 1)):
        errs.append(f"questions are numbered 1, 2, 3 …; found {nums}")

    nwords = sum(len(words_of(s)) for s in sentences)
    if not WORDS_RANGE[0] <= nwords <= WORDS_RANGE[1]:
        warns.append(f"{nwords} words (a round fits in about five minutes at {WORDS_RANGE[0]}-{WORDS_RANGE[1]})")
    if not QUESTIONS_RANGE[0] <= len(qs) <= QUESTIONS_RANGE[1]:
        warns.append(f"{len(qs)} questions (usually {QUESTIONS_RANGE[0]}-{QUESTIONS_RANGE[1]})")
    # the right option must not give itself away by its length (guessing the longest, or the shortest, should not pay)
    mc = [q for q in qs if q["kind"] == "mc"]
    for name, test in (("longest", longest_right), ("shortest", shortest_right)):
        hits = [i + 1 for i, q in enumerate(qs) if q in mc and test(q)]
        if len(hits) > LONGEST_MAX:
            warns.append(f"the right option is the {name} in {len(hits)} of {len(mc)} multiple-choice questions "
                         f"({', '.join(map(str, hits))}); at most {LONGEST_MAX}")
    if errs:
        raise TextError(f"{tid}:\n  " + "\n  ".join(errs))
    return {
        "id": tid,
        # the outside mark changes neither the text nor its questions, so it leaves the rev alone
        "rev": hashlib.sha1(re.sub(r"(?m)^(\d+ \w+(?: \w+)?) outside \|", r"\1 |", raw).encode("utf-8")).hexdigest()[:8],
        "title": meta["title"],
        "genre": meta["genre"],
        "level": int(meta["level"]),
        "words": nwords,
        "lix": lix(sentences),
        "blocks": blocks,
        "qs": qs,
    }, warns


def load():
    texts, errors, warnings = [], [], []
    for f in sorted(os.listdir(SRC)):
        if not f.endswith(".txt"):
            continue
        try:
            t, w = parse(os.path.join(SRC, f))
            texts.append(t)
            warnings += [f"{t['id']}: {x}" for x in w]
        except TextError as e:
            errors.append(str(e))
    return texts, errors, warnings


def bank_js(texts):
    lines = ["// Generated by tools/texts.py from texts/*.txt: change the texts there and run it again.",
             "// Each text: its blocks (paragraph p, heading h, list item li) as sentences, and its questions.",
             "const TEXTBANK = ["]
    lines += ["  " + json.dumps(t, ensure_ascii=False, separators=(",", ":")) + "," for t in texts]
    lines.append("];")
    return "\n".join(lines) + "\n"


def main():
    texts, errors, warnings = load()
    for e in errors:
        print("ERROR " + e)
    for w in warnings:
        print("note  " + w)
    if "--list" in sys.argv:
        for t in texts:
            cats = {}
            for q in t["qs"]:
                cats[q["cat"]] = cats.get(q["cat"], 0) + 1
            print(f"{t['id']:<28} {t['genre']:<7} {t['level']}  {t['words']:>4} words  LIX {t['lix']:>2}  "
                  + " ".join(f"{c}:{cats.get(c, 0)}" for c in CATS)
                  + (f"  outside:{sum(1 for q in t['qs'] if q.get('outside'))}" if any(q.get("outside") for q in t["qs"]) else ""))
    if "--list" in sys.argv:
        mc = [q for t in texts for q in t["qs"] if q["kind"] == "mc"]
        for name, test in (("longest", longest_right), ("shortest", shortest_right)):
            k = sum(map(test, mc))
            print(f"the right option is the {name} in {k} of {len(mc)} multiple-choice questions"
                  f" ({100 * k // max(1, len(mc))} %; by chance about 25 %)")
    want = bank_js(texts)
    have = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
    if "--check" in sys.argv:
        if want != have:
            print("ERROR web/js/textbank.js is out of date: run python3 tools/texts.py")
            errors.append("bank")
    elif not errors:
        if want != have:
            open(OUT, "w", encoding="utf-8", newline="\n").write(want)
        print(f"{len(texts)} texts, {sum(len(t['qs']) for t in texts)} questions -> web/js/textbank.js")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
