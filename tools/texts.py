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

# Header lines that document a text (where its facts come from, doubts, background) and are not part of it:
# repeatable, left out of the bank and of the rev
DOC_KEYS = ("source", "note")
SOURCES = {}
DOC_LINE = re.compile(r"(?m)^(?:%s):.*\n" % "|".join(DOC_KEYS))

# Abbreviations after which a full stop does not end a sentence
ABBR = {"fx", "f.eks", "bl.a", "ca", "dvs", "osv", "mv", "nr", "kr", "km", "mio", "mia", "dr", "hr", "pga", "mht", "jf",
        "evt", "inkl", "ekskl", "kl", "t.o.m", "m.m", "o.l", "vha", "iflg", "ift", "max", "st", "pkt", "tlf", "pr"}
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
                # an abbreviation, or a name's initial ("John F. Kennedy")
                abbr = c == "." and word and (word.group(1).lower() in ABBR or re.fullmatch(r"[A-ZÆØÅ]", word.group(1)))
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


ARTICLES = {"en", "et"}  # a different article is the noun's gender, not a different frame


def odd_frame(q):
    """How the right option alone breaks the frame the wrong ones share, or None: its first word (when the wrong
    ones all start with the same word, articles aside) or its full stop (when the wrong ones all agree on it)."""
    if q["kind"] != "mc":
        return None
    right, wrong = q["opts"][q["ok"]], [o for i, o in enumerate(q["opts"]) if i != q["ok"]]
    first = lambda o: (o.split() or [""])[0].lower().strip(",.")
    fw = {first(o) for o in wrong}
    if len(fw) == 1 and first(right) not in fw and not fw <= ARTICLES:
        return f"starts with {first(right)!r}, the others with {fw.pop()!r}"
    stops = {o.rstrip().endswith(".") for o in wrong}
    if len(stops) == 1 and right.rstrip().endswith(".") not in stops:
        return "the only one " + ("without" if stops.pop() else "with") + " a full stop"
    return None


ODD_MAX = 1  # questions a text may have where only the right option avoids the text's words
COMBINE_MIN = 2  # combine questions a text (not cloze) has at least, as in the exam
COPY_MAX = 1  # questions a Let or Intro text may have (Middel and Svær: none) where the right option copies the answer's words and the wrong ones don't


def content_words(s):
    return set(re.findall(r"[a-zæøå]{4,}", s.lower()))


def copies_text(q):
    """Whether the right option repeats the words of its @ far more than any wrong option does (a reader can then
    match words instead of understanding). Short answers (a name, a number: two content words or fewer) are left
    out: they cannot be said otherwise."""
    if q["kind"] != "mc" or not q.get("ev"):
        return False
    ev = content_words(" ".join(q["ev"]))
    share = lambda o: len(content_words(o) & ev) / max(1, len(content_words(o)))
    right = q["opts"][q["ok"]]
    if len(content_words(right)) <= 2:
        return False
    return share(right) - max(share(o) for i, o in enumerate(q["opts"]) if i != q["ok"]) >= 0.5


# Words that carry no content of their own, and number words (a number can only be said one way)
STOPWORDS = set("""ikke også være have bliver blev blevet skal skulle kunne kunnet ville meget mere mest andre anden
deres dens dets hans hendes eller efter over under sådan dette disse noget nogen nogle alle alt hele selv både mens
fordi hvis hvor hvad hvem hvorfor hvordan hvornår når som igen altid aldrig bare bliver gøre gjorde gør sige siger
sagde dage året omkring cirka""".split())
NUMBER_WORDS = set("""nul to tre fire fem seks syv otte ni ti elleve tolv tretten fjorten femten seksten sytten atten
nitten tyve tredive fyrre halvtreds tres halvfjerds firs halvfems hundrede tusind million millioner milliard
milliarder halv halvdelen kvart første andet anden tredje fjerde femte sjette syvende ottende niende tiende
dobbelt""".split())


def key_words(s, names=()):
    """A sentence's content words in order: 4+ letters, no stopword, number word, digit or name."""
    out = []
    for w in re.findall(r"[A-Za-zÆØÅæøå0-9]+", s):
        lw = w.lower()
        if len(w) >= 4 and lw not in STOPWORDS and lw not in NUMBER_WORDS and not re.search(r"\d", w) and w not in names:
            out.append(lw)
    return out


def pairs(words):
    return set(zip(words, words[1:]))


def lifts_text(q, text_pairs, names):
    """Whether the right option lifts two content words in a row from its @ while no wrong option uses two in a row
    from anywhere in the text: then matching words finds the answer. Word questions are left out (the word is the
    point), and so are words the stem already gives."""
    if q["kind"] != "mc" or not q.get("ev") or q["cat"] == "word":
        return False
    stem = set(re.findall(r"[a-zæøå]+", q["q"].lower()))
    kw = lambda o: [w for w in key_words(o, names) if w not in stem]
    ev = set().union(*(pairs(key_words(e, names)) for e in q["ev"]))
    if not pairs(kw(q["opts"][q["ok"]])) & ev:
        return False
    return not any(pairs(kw(o)) & text_pairs for i, o in enumerate(q["opts"]) if i != q["ok"])


REVERSE_MARGIN = 0.25  # how much fewer of the text's words the right option may use than the fewest of the wrong ones


def odd_paraphrase(q, text_words):
    """Whether the right option alone avoids the text's words (every wrong option uses clearly more of them): then
    picking "the one said in other words" finds the answer."""
    if q["kind"] != "mc" or q["cat"] == "word" or len(q["opts"]) < 3:
        return False
    share = [len(content_words(o) & text_words) / max(1, len(content_words(o))) for o in q["opts"]]
    return share[q["ok"]] < min(s for i, s in enumerate(share) if i != q["ok"]) - REVERSE_MARGIN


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
        if m.group(1) in DOC_KEYS:  # documentation only: may repeat, never reaches the app
            meta.setdefault(m.group(1), []).append(m.group(2).strip())
        else:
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
    # the right option must not stand out by its form: all options of a question share one frame
    for i, q in enumerate(qs):
        why = odd_frame(q)
        if why:
            warns.append(f"question {i + 1}: the right option {why} (all options share one frame)")
    # the right option says it in other words; copying the answer's sentence lets a reader match instead of read
    body = " ".join(sentences)
    starts = {(re.findall(r"[A-Za-zÆØÅæøå]+", x) or [""])[0] for x in sentences}
    names = {w for w in re.findall(r"\b[A-ZÆØÅ][a-zæøå]+", body)} - starts
    text_pairs = set().union(*(pairs(key_words(x, names)) for x in sentences)) if sentences else set()
    copied = [i + 1 for i, q in enumerate(qs) if copies_text(q) or lifts_text(q, text_pairs, names)]
    copy_max = COPY_MAX if meta.get("level") in ("1", "2") else 0  # at the test's level and above, none
    if len(copied) > copy_max:
        warns.append(f"the right option copies its sentence's words in {len(copied)} questions "
                     f"({', '.join(map(str, copied))}); at most {copy_max}: say it in other words, or give a wrong "
                     "option the text's words")
    # ... but saying only the right option in other words is a tell too
    odd = [i + 1 for i, q in enumerate(qs) if odd_paraphrase(q, content_words(body))]
    if len(odd) > ODD_MAX:
        warns.append(f"the right option alone avoids the text's words in {len(odd)} questions "
                     f"({', '.join(map(str, odd))}); at most {ODD_MAX}: say one wrong option in other words too")
    # "how sure is it?" with one careful answer ("... men ...") gives itself away
    sure = [i + 1 for i, q in enumerate(qs) if q["kind"] == "mc" and re.search(r"(?i)hvor sikker|holdning til", q["q"])
            and [k for k, o in enumerate(q["opts"]) if re.search(r"\bmen\b", o)] == [q["ok"]]]
    if sure:
        warns.append(f"the right option is the only one with 'men' in question(s) {', '.join(map(str, sure))} on how "
                     "sure the text is: give a wrong option the same form")
    # the exam asks some combining in every text
    ncomb = sum(1 for q in qs if q["cat"] == "combine")
    if meta.get("genre") != "cloze" and ncomb < COMBINE_MIN:
        warns.append(f"{ncomb} combine question(s); at least {COMBINE_MIN} (a reworded stem with a second @ makes one)")
    # a combine question puts two or more places together; one @ is a find
    single = [i + 1 for i, q in enumerate(qs) if q["cat"] == "combine" and len(q.get("ev", [])) < 2]
    if single:
        warns.append(f"combine with a single @ in question(s) {', '.join(map(str, single))}: "
                     "add the second place, or make it find")
    # the right option must not give itself away by its length (guessing the longest, or the shortest, should not pay)
    mc = [q for q in qs if q["kind"] == "mc"]
    for name, test in (("longest", longest_right), ("shortest", shortest_right)):
        hits = [i + 1 for i, q in enumerate(qs) if q in mc and test(q)]
        if len(hits) > LONGEST_MAX:
            warns.append(f"the right option is the {name} in {len(hits)} of {len(mc)} multiple-choice questions "
                         f"({', '.join(map(str, hits))}); at most {LONGEST_MAX}")
    if errs:
        raise TextError(f"{tid}:\n  " + "\n  ".join(errs))
    SOURCES[tid] = len(meta.get("source", []))  # for --list only; the bank never gets them
    return {
        "id": tid,
        # the outside mark changes neither the text nor its questions, so it leaves the rev alone
        # nor do the sources and notes: they document the text, the reader never sees them
        "rev": hashlib.sha1(
            re.sub(r"(?m)^(\d+ \w+(?: \w+)?) outside \|", r"\1 |", DOC_LINE.sub("", raw)).encode("utf-8")
        ).hexdigest()[:8],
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
                  + f"  sources:{SOURCES.get(t['id'], 0)}"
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
