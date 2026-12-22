"""The checks that keep LaeseTutor sound. Run before a build; the deploy runs them too.

    python3 tools/check.py            everything: the static checks and a headless run of the app (under a minute)
    python3 tools/check.py --static   the static checks only (seconds, no browser)

Static:
  - the texts: every text parses and checks out, and the bank (web/js/textbank.js) is up to date (tools/texts.py)
  - the scripts: every script in web/js is loaded by index.html and every script index.html loads exists; each parses
    (node --check, when node is there)
  - the stored data: every key the code stores is in the data registry (DATA_KEYS in web/js/data.js), and only
    data.js touches localStorage
  - the build: APP_BUILD is a date and a letter (2026-12-09a)
Headless (Playwright for Python, and Chrome or Edge; on Windows: pip install playwright): in a wide and a narrow window, a round with each technique and a cloze
text is read and answered to the end, a round is paused and continued after a reload, the review and the statistics
open, a search drill is played, and export -> reset -> import -> export gives the same data. Then the cases that must
not lose a round (trouble_run). No one's own data is needed: the run makes its own.
Exit code 1 if anything fails.
"""
import json, os, re, shutil, socket, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
JS = os.path.join(WEB, "js")
FAILS = []


def report(ok, what, detail=""):
    print(("ok    " if ok else "FAIL  ") + what + (": " + detail if detail and not ok else ""))
    if not ok:
        FAILS.append(what)


def run(*cmd):
    env = dict(os.environ, PYTHONIOENCODING="utf-8")
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    return r.returncode, (r.stdout + r.stderr).strip()


# ---------------------------------------------------------------- static
def check_texts():
    code, out = run(sys.executable, "tools/texts.py", "--check")
    errs = [l for l in out.split("\n") if l.startswith("ERROR")]
    report(code == 0, "the texts and the bank", "\n".join(errs)[:800])


def check_scripts():
    html = open(os.path.join(WEB, "index.html"), encoding="utf-8").read()
    loaded = re.findall(r'<script src="js/([\w.]+)"', html)
    files = sorted(f for f in os.listdir(JS) if f.endswith(".js"))
    missing = [f for f in loaded if f not in files]
    unloaded = [f for f in files if f not in loaded]
    report(not missing and not unloaded, "index.html loads every script", f"missing {missing}, not loaded {unloaded}")
    node = shutil.which("node")
    if not node:
        print("skip  the scripts parse (node is not installed here; the deploy checks it)")
        return
    bad = []
    for f in files:
        code, out = run(node, "--check", os.path.join(JS, f))
        if code:
            bad.append(f + ": " + out.split("\n")[-1])
    report(not bad, "the scripts parse", "; ".join(bad))


def check_data():
    src = open(os.path.join(JS, "data.js"), encoding="utf-8").read()
    block = re.search(r"const DATA_KEYS = \{(.*?)\n\};", src, re.S).group(1)
    keys = set(re.findall(r"^\s+(\w+): \{", block, re.M))
    used, touch = set(), []
    for f in os.listdir(JS):
        if not f.endswith(".js") or f == "textbank.js":
            continue
        s = open(os.path.join(JS, f), encoding="utf-8").read()
        used |= set(re.findall(r"store\.(?:get|set|del)\(\"(\w+)\"", s))
        if f != "data.js" and "localStorage" in s:
            touch.append(f)
    report(used <= keys, "every stored key is in DATA_KEYS", f"not listed: {sorted(used - keys)}")
    report(not touch, "only data.js touches localStorage", ", ".join(touch))


def check_build():
    s = open(os.path.join(JS, "build.js"), encoding="utf-8").read()
    report(bool(re.search(r'APP_BUILD = "\d{4}-\d\d-\d\d[a-z]"', s)), "APP_BUILD is a date and a letter")


# ---------------------------------------------------------------- headless
def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


# Plays the round on screen to the end, through the page as a reader would: the first option, the items in the order
# shown, a sentence, each gap's first choice
PLAY = """async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (el) => el && el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  for (let step = 0; step < 60 && location.hash === "#round"; step++) {
    await wait(30);
    const act = document.querySelector("#act");
    if (RS.phase === "qlist" || (RS.phase === "read" && RS.t.genre !== "cloze")) { click(act); continue; }
    if (RS.phase === "read") {
      for (const g of document.querySelectorAll("#text .gap")) {
        click(g); await wait(10);
        click(document.querySelector(".gapmenu button")); await wait(10);
      }
      click(document.querySelector("#act")); continue;
    }
    const q = RS.t.qs[RS.qi];
    if (q.kind === "mc") click(document.querySelector("#qpane .opt"));
    else if (q.kind === "order") for (let i = 0; i < q.items.length; i++) click(document.querySelectorAll("#qpane .opt:not(.sel)")[0]);
    else if (q.kind === "click") click(document.querySelector("#text .s"));
    await wait(10);
    click(document.querySelector("#act"));
  }
  return location.hash;
}"""


def headless():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        report(False, "headless run", "needs Playwright for Python (pip install playwright)")
        return
    port = free_port()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--directory", WEB],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    url = f"http://127.0.0.1:{port}/index.html"
    try:
        with sync_playwright() as p:
            b = launch(p)
            for name, size in (("wide", {"width": 1280, "height": 800}), ("narrow", {"width": 390, "height": 664})):
                app_run(b, url, name, size)
            trouble_run(b, url)
            b.close()
    finally:
        srv.terminate()


# The browser: $CHROME, else the runner's Chrome (/usr/bin/google-chrome), else the Chrome or Edge installed (Windows),
# else Playwright's own (python -m playwright install chromium)
def launch(p):
    chrome = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
    if chrome:
        return p.chromium.launch(executable_path=chrome, args=["--no-sandbox"])
    for channel in ("chrome", "msedge"):
        try:
            return p.chromium.launch(channel=channel)
        except Exception:
            pass
    return p.chromium.launch()


# A phone's screen (the narrow window: 390 x 664, what Safari shows of an iPhone 15) holds the whole page
def fits(pg, what):
    over = pg.evaluate("document.documentElement.scrollHeight - window.innerHeight")
    if pg.viewport_size["width"] < 500:
        report(over <= 0, what, f"{over}px too tall")


def app_run(b, url, name, size):
    ctx = b.new_context(viewport=size, service_workers="block")
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(url)
    try:
        pg.wait_for_selector("#new", timeout=10000)
    except Exception:
        raise SystemExit(f"FAIL [{name}] the home screen did not appear; page errors:\n  " + "\n  ".join(errs or ["(none)"]))
    tag = f"[{name}] "
    n_texts = pg.evaluate("TX.unread(settings().filter).length")
    report(pg.evaluate("settings().filter.level") == "auto" and pg.evaluate("SCORE.ability().level") == pg.evaluate("LEVEL_TEST")
           and f"{n_texts} ulæste" in pg.inner_text("body"),
           tag + "the home screen opens with Efter evne chosen, at the test's level before any round")
    fits(pg, tag + "the home screen fits one screen")

    # the new round's choices, on their own screen
    pg.click("[data-go='#setup']")
    pg.wait_for_selector("#start")
    pg.click(".choice[data-g='variant'][data-v='pacer']")
    pg.click(".seg [data-v='3']")
    pg.click(".choice[data-g='genre'][data-v='debate']")
    report(pg.evaluate("JSON.stringify([settings().variant, settings().filter])") == '["pacer",{"level":"3","genre":"debate"}]'
           and pg.inner_text(".startbar .sub").startswith(
               "%d ulæste" % pg.evaluate("TX.unread({level: '3', genre: 'debate'}).length")),
           tag + "the technique, level and kind are chosen on the new round's screen")
    report(pg.locator("#pacesl").count() == 1, tag + "Tempo's speed slider is on the new round's screen")
    pg.click(".seg [data-v='auto']")
    report(pg.evaluate("settings().filter.level") == "auto"
           and pg.evaluate("TX.unread({level: 'auto', genre: 'debate'}).every((t) => t.level === TX.auto('debate').level)")
           and pg.evaluate("TX.auto('debate').want === SCORE.ability().level"),
           tag + "Efter evne picks texts at the level SCORE.ability() finds, or the nearest one with unread texts")
    pg.click(".choice[data-g='variant'][data-v='normal']")
    report(pg.locator("#pacesl").count() == 0, tag + "Normal has no speed slider")
    pg.click(".levelx [data-v='']")
    pg.click(".choice[data-g='genre'][data-v='']")
    pg.click(".top .back")
    pg.wait_for_selector("#new")

    # a round with each technique, then a cloze text, a text with a click question and one with an order question
    # (each one not read yet)
    unseen = "TEXTBANK.find((t) => !TX.seen().has(t.id) && %s)"
    plan = [("normal", None, ""), ("qfirst", None, ""), ("skim", None, ""), ("pacer", None, ""),
            ("normal", "t.genre === 'cloze'", "a cloze text"),
            ("normal", "t.qs.some((q) => q.kind === 'click')", "a click question"),
            ("normal", "t.qs.some((q) => q.kind === 'order')", "an order question")]
    played = 0
    for variant, want, what in plan:
        tid = pg.evaluate("(%s || {}).id" % (unseen % want)) if want else None
        if want and not tid:
            report(False, tag + f"an unread text with {what} to play")
            continue
        played += 1
        pg.evaluate(f"roundNew({json.dumps(variant)}, {json.dumps(tid)})")
        pg.wait_for_selector("#round")
        end = pg.evaluate(PLAY)
        ok = end.startswith("#review/")
        if ok:
            pg.wait_for_selector(".result .big")
            ok = "rigtige" in pg.inner_text(".result .big")
        report(ok, tag + f"a {variant} round{' on ' + tid if tid else ''} is played to the review", end)
    # "Som i prøven", chosen on the new round's screen: the round leaves out the questions the test does not ask,
    # keeps which, and is scored on the rest
    pg.click("#home")
    pg.wait_for_selector("#new")
    pg.click("[data-go='#setup']")
    pg.wait_for_selector("#start")
    pg.click(".choice[data-g='test'][data-v='1']")
    tid = pg.evaluate("(%s || {}).id" % (unseen % "t.qs.some((q) => q.outside)"))
    only = pg.evaluate("settings().testOnly")
    pg.click(".top .back")
    pg.wait_for_selector("#new")
    report(only is True and "Som i prøven" in pg.inner_text(".nrhead"),
           tag + "Som i prøven is chosen on the new round's screen and shown on the home screen")
    if tid:
        played += 1
        pg.evaluate(f"roundNew('normal', {json.dumps(tid)})")
        pg.wait_for_selector("#round")
        end = pg.evaluate(PLAY)
        r = pg.evaluate("""(() => { const r = store.get('rounds', []).slice(-1)[0], t = TX.get(r.text), s = SCORE.round(r);
            const want = t.qs.map((q, i) => (TX.notInTest(q) ? i : -1)).filter((i) => i >= 0);
            const asked = t.qs.filter((q, i) => !want.includes(i)).length;
            return { ok: JSON.stringify(r.skip) === JSON.stringify(want) && want.length > 0 && s.n === asked,
                     skip: r.skip, n: s.n, asked }; })()""")
        report(end.startswith("#review/") and r["ok"], tag + f"a Som i prøven round on {tid} leaves out the questions the test does not ask", str(r))
    else:
        report(False, tag + "an unread text with an outside question to play")
    pg.evaluate("(() => { const S = settings(); S.testOnly = false; saveSettings(S); })()")

    # the questions in any order: skip the first, see the overview, go back to it, hand in
    tid = pg.evaluate("(%s || {}).id" % (unseen % "t.genre !== 'cloze'"))
    played += 1
    pg.evaluate(f"roundNew('normal', {json.dumps(tid)})")
    pg.wait_for_selector("#round")
    pg.click("#act")  # to the questions
    pg.wait_for_selector(".qnav")
    pg.click("#act")  # Næste without an answer
    second = pg.inner_text(".qnum").startswith("Spørgsmål 2 af")
    pg.click(".qn.all")
    pg.wait_for_selector(".qlist")
    missing = pg.locator(".qrow:not(.done)").count()
    total = pg.locator(".qrow").count()
    pg.click(".qrow >> nth=0")
    pg.wait_for_selector(".stem")
    back = pg.inner_text(".qnum").startswith("Spørgsmål 1 af")
    report(second and missing == total and back, tag + "a question can be skipped, and reached again from the overview",
           f"second {second}, {missing} of {total} missing, back {back}")
    end = pg.evaluate(PLAY)
    r = pg.evaluate("""(() => { const r = store.get('rounds', []).slice(-1)[0], t = TX.get(r.text);
        const asked = t.qs.filter((q, i) => q.kind !== 'gap' && SCORE.asked(r, i)).length;
        return { asked, answered: Object.keys(r.ans).length, ov: r.ev.some((e) => e[1] === 'ov') }; })()""")
    report(end.startswith("#review/") and r["answered"] == r["asked"] and r["ov"],
           tag + "the round with a skipped question is handed in from the overview, all answered", str(r))

    n = pg.evaluate("store.get('rounds', []).length")
    firsts = pg.evaluate("SCORE.firsts().length")
    report(n == played and firsts == played, tag + "each round is kept, each a first reading", f"{played} played, {n} rounds, {firsts} firsts")
    times = pg.evaluate("store.get('rounds', []).map((r) => SCORE.times(r).active)")
    report(all(t > 0 for t in times), tag + "each round has its time", str(times))

    # pause, reload, go on
    pg.evaluate("roundNew('normal')")
    pg.wait_for_selector("#round")
    pg.click("#rpause")
    report(pg.is_visible("#cover"), tag + "the pause covers the text")
    pg.reload()
    pg.wait_for_selector("#round")
    report(pg.is_visible("#cover"), tag + "after a reload the round waits under the cover")
    pg.click("#later")
    pg.wait_for_selector("#cont")
    fits(pg, tag + "the home screen with a round in progress fits one screen")
    pg.click("#cont")
    pg.wait_for_selector("#round")
    pg.click("#resume")
    end = pg.evaluate(PLAY)
    report(end.startswith("#review/"), tag + "the continued round is played to the end", end)
    ev = pg.evaluate("store.get('rounds', []).slice(-1)[0].ev.map((e) => e[1])")
    report("p" in ev and "r" in ev, tag + "the pause is in the record", " ".join(ev))

    # statistics and the search drill, through the home screen's tiles and the back button
    pg.click("#home")
    pg.wait_for_selector(".tiles")
    pg.click(".tile[data-go='#stats']")
    pg.wait_for_selector("#chart svg")
    dots = pg.locator("#chart .gm").count()
    report(dots == played + 1, tag + "the statistics show each first reading, marked by its genre", f"{dots} dots for {played + 1} rounds")
    pg.click(".glegend [data-g] >> nth=0")
    report(pg.get_attribute("#chart", "data-hl") not in (None, "") and pg.locator(".glegend [aria-pressed='true']").count() == 1,
           tag + "a genre in the legend is picked out in the chart")
    report(pg.locator("text=Tid pr. spørgsmål").count() == 1, tag + "the statistics show the time per question for each category")
    today = pg.locator("#cal rect.cal.today")
    report(today.count() == 1 and "c0" not in (today.get_attribute("class") or ""),
           tag + "the training calendar marks today as a day with training")
    # the model (a proposal, #debug): it opens on these rounds, with its charts or with what it lacks
    pg.evaluate("go('#debug')")
    pg.wait_for_selector(".top h1:has-text('Model')")
    shown = pg.locator(".card").count() >= 1 and (pg.locator("#lamT").count() == 1 or "mindst 6" in pg.inner_text("main"))
    report(shown, tag + "the model opens on the rounds", pg.inner_text("main")[:200])
    report("Intro i dit normale?" in pg.inner_text("main") and pg.locator("#introchart .ipt").count() == played + 1,
           tag + "the model page shows your normal with and without Intro")
    fake = pg.evaluate("""(() => { const h = fakeHistory({ weeks: 4, days: 4, wpm: 160, gain: 2 });
        const ss = h.rounds.map((r) => SCORE.round(r));
        // a round can be all wrong (understanding 0, so effective speed 0), but never unscored
        const bad = ss.map((x, i) => (x && Number.isFinite(x.eff) && x.eff >= 0 && x.n > 0 ? "" : h.rounds[i].text + ":" + JSON.stringify(x && { eff: x.eff, n: x.n }))).filter(Boolean);
        return [FAKE_ON, h.rounds.length, !bad.length, h.drills.every((d) => SCORE.drill(d).n > 0), bad.slice(0, 3).join(" ")]; })()""")
    report(fake[1] > 0 and fake[2] and fake[3], tag + "an artificial history (localhost only) scores like real rounds",
           f"on localhost {fake[0]}, {fake[1]} rounds, all scored {fake[2]}, drills {fake[3]} {fake[4]}")
    # an artificial round has the same fields and event codes as a real one (fake.js copies REC's format)
    same = pg.evaluate("""(() => { const real = store.get('rounds', []).find((r) => !r.fake);
        const f = fakeHistory({ weeks: 2, days: 7, wpm: 160, gain: 0 }).rounds[0];
        const keys = (o) => Object.keys(o).filter((k) => k !== 'fake').sort().join(',');
        const codes = ['qlist','read','qs','q','a','n','ov','txt','sc','p','r','hid','lost','pace','skimEnd','lay','end'];
        const missing = Object.keys(real).filter((k) => !(k in f));
        return [missing, f.ev.every((e) => codes.includes(e[1]))]; })()""")
    report(not same[0] and same[1], tag + "an artificial round has a real round's fields and event codes", str(same))
    # Efter evne's staircase: three rounds at Middel all right move it up, three at Svær all wrong move it down again
    stair = pg.evaluate("""(() => { const keep = store.get('rounds', []);
        const o = (right) => ({ wpm: 180, right, testOnly: false, pick: (a) => a[0], rnd: () => 0.5 });
        const at = (lv) => TEXTBANK.filter((t) => t.level === lv && t.genre !== 'cloze');
        let t = Date.now() - 864e5, k = 0;
        const rs = [];
        at(3).slice(0, 3).forEach((x) => rs.push(fakeRound(x, 'normal', (t += 6e5), true, k++, o(1))));
        store.set('rounds', rs.slice());
        const up = SCORE.ability().level;
        at(4).slice(0, 3).forEach((x) => rs.push(fakeRound(x, 'normal', (t += 6e5), true, k++, o(0))));
        store.set('rounds', rs.slice());
        const down = SCORE.ability().level;
        store.set('rounds', keep);
        return [up, down]; })()""")
    report(stair == [4, 3], tag + "Efter evne moves up after three good rounds and down after three poor ones", str(stair))
    pg.evaluate("go('#stats')")
    pg.wait_for_selector("#chart svg")
    pg.click(".top .back")
    pg.wait_for_selector(".tile[data-go='#search']")
    pg.click(".tile[data-go='#search']")
    pg.wait_for_selector("#target")
    pg.evaluate("""() => { for (let i = 0; i < 20 && SR; i++) {
        const x = SR.targets[SR.k]; document.querySelector(`#text .w[data-w="${x.wi}"]`).click(); } }""")
    report(pg.evaluate("store.get('drills', []).length") == 1, tag + "a search drill is played and kept")
    report("sek. pr. ord" in pg.inner_text(".result .big"), tag + "the drill's result is shown")
    pg.click(".actions [data-go='#stats']")
    pg.wait_for_selector("#schart svg")
    report(pg.locator("#schart circle.dot").count() == 1 and pg.locator("table.tbl td:has-text('Uge')").count() == 2,
           tag + "the statistics show the drill, and both measures week by week")

    # export -> reset -> import -> export
    a = pg.evaluate("JSON.stringify({ r: dataExport().rounds, d: dataExport().drills })")
    pg.evaluate("dataReset()")
    report(pg.evaluate("store.get('rounds', []).length") == 0, tag + "reset empties the statistics")
    pg.evaluate(f"dataImport({{ app: 'LaeseTutor', dataV: DATA_V, rounds: JSON.parse({json.dumps(a)}).r, drills: JSON.parse({json.dumps(a)}).d }})")
    c = pg.evaluate("JSON.stringify({ r: dataExport().rounds, d: dataExport().drills })")
    report(a == c, tag + "export -> import gives the same data")

    pg.evaluate("go('#home')")
    pg.click(".hero [data-go='#settings']")
    pg.wait_for_selector("#exp")
    report(not errs, tag + "no errors on the page", "; ".join(errs[:5]))
    ctx.close()


# What must not lose a round or its data: each case in a page of its own data. A case that throws fails alone, and the others run
def trouble_run(b, url):
    for case in (resume_overview, skim_cloze, storage_full, two_tabs, cancel_new,
                 same_question, import_bad, stored_bad):
        ctx = b.new_context(viewport={"width": 1280, "height": 800}, service_workers="block")
        ctx.set_default_timeout(5000)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(url)
        pg.wait_for_selector("#new")
        what = "[trouble] " + case.__doc__
        try:
            ok, detail = case(ctx, pg, url)
        except Exception as e:
            ok, detail = False, str(e).split("\n")[0]
        report(ok and not errs, what, "; ".join([str(detail)] + errs[:2]))
        ctx.close()


TEXT_ID = "TEXTBANK.find((t) => t.genre %s 'cloze' && t.level === LEVEL_TEST).id"


def resume_overview(ctx, pg, url):
    """a round left at the overview, after the last question, goes on at the overview"""
    pg.evaluate(f"roundNew('normal', {TEXT_ID % '!=='})")
    pg.click("#act")  # to the questions
    pg.click(".qn:not(.all) >> nth=-1")
    pg.click("#act")  # Oversigt
    pg.wait_for_selector(".qlist")
    pg.reload()
    pg.click("#resume")
    return pg.locator(".qlist").count() == 1 and pg.inner_text("#act") == "Aflever", pg.inner_text("#rfoot")


def skim_cloze(ctx, pg, url):
    """a cloze text chosen with Overblik has no time limit: its gaps can be filled, and it counts as Normal"""
    pg.on("dialog", lambda d: d.accept())
    pg.evaluate(f"roundNew('skim', {TEXT_ID % '==='})")
    pg.wait_for_selector("#round")
    pg.evaluate("REC.cur.start -= 600000")  # ten minutes pass
    pg.wait_for_timeout(600)  # the clock has ticked
    pg.click("#text .gap >> nth=0")
    pg.click(".gapmenu button >> nth=0")
    filled = pg.locator("#text .gap.filled").count()
    end = pg.evaluate(PLAY)
    r = pg.evaluate("(({ variant, done }) => [variant, done])(store.get('rounds', []).slice(-1)[0])")
    return filled == 1 and end.startswith("#review/") and r == ["normal", True], [filled, end, r]


def storage_full(ctx, pg, url):
    """a finished round there is no room for is said so, kept, and saved as finished once there is room"""
    said = []
    pg.on("dialog", lambda d: (said.append(d.type), d.accept()))
    pg.evaluate("""() => { const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) { if (k === "laes.rounds") throw new Error("full"); set.call(this, k, v); }; }""")
    pg.evaluate(f"roundNew('normal', {TEXT_ID % '!=='})")
    pg.wait_for_selector("#round")
    id = pg.evaluate("REC.cur.id")
    end = pg.evaluate(PLAY)
    told = "alert" in said
    pg.goto(url)  # there is room again
    pg.reload()
    pg.click("#new")
    pg.wait_for_selector("#round")
    kept = pg.evaluate("store.get('rounds', []).map((r) => [r.id, r.done])")
    return told and end.startswith("#review/") and kept == [[id, True]], [said, end, kept]


def two_tabs(ctx, pg, url):
    """rounds finished in two tabs are all kept"""
    fin = "(() => { REC.start(TEXTBANK[0], 'normal', true); return REC.close(true).id; })()"
    ids = [pg.evaluate(fin)]
    other = ctx.new_page()
    other.goto(url)
    other.wait_for_selector("#new")  # it has read the rounds
    for p in (pg, other, pg):
        p.wait_for_timeout(5)  # an id is its time
        ids.append(p.evaluate(fin))
    kept = [p.evaluate("store.get('rounds', []).map((r) => r.id)") for p in (pg, other)]
    return kept == [ids, ids], f"{[len(k) for k in kept]} of {len(ids)}"


def cancel_new(ctx, pg, url):
    """no to reading a text again keeps the round in progress"""
    pg.evaluate("""() => { const S = settings(); S.filter = { level: "4", genre: "cloze" }; saveSettings(S);
        const o = { wpm: 180, right: 1, testOnly: false, pick: (a) => a[0], rnd: () => 0.5 };
        store.set("rounds", TEXTBANK.filter((t) => t.level === 4 && t.genre === "cloze").map((t, k) => fakeRound(t, "normal", Date.now() - 1e9 + k * 1e6, true, k, o))); }""")
    pg.evaluate(f"roundNew('normal', {TEXT_ID % '!=='})")
    pg.wait_for_selector("#round")
    id = pg.evaluate("REC.cur.id")
    pg.click("#rpause")
    pg.click("#later")
    pg.wait_for_selector("#cont")
    said = []
    pg.on("dialog", lambda d: (said.append(d.message), d.dismiss() if "igen" in d.message else d.accept()))
    pg.click("#new")
    cur = pg.evaluate("(store.get('current') || {}).id")
    return any("igen" in m for m in said) and cur == id, [len(said), cur]


def same_question(ctx, pg, url):
    """a question returned to from the overview has its time counted, also after a reload"""
    pg.evaluate(f"roundNew('normal', {TEXT_ID % '!=='})")
    pg.click("#act")  # to the questions
    pg.click(".qn.all")
    pg.click(".qrow >> nth=0")  # the question it came from
    pg.wait_for_selector(".stem")
    pg.evaluate("REC.cur.start -= 20000")  # twenty seconds on it
    pg.click(".qn >> nth=1")
    sec = pg.evaluate("SCORE.qTimes(REC.cur)[askedQs(RS.t)[0]] / 1000")
    pg.click(".qn.all")
    pg.click(".qrow >> nth=1")
    pg.wait_for_selector(".stem")
    pg.reload()
    pg.click("#resume")
    num = pg.inner_text(".qnum")
    return 20 <= sec < 25 and num.startswith("Spørgsmål 2 af"), [sec, num]


def import_bad(ctx, pg, url):
    """an import takes the good records of a file, leaves the broken ones out and says how many"""
    pg.evaluate("go('#settings')")
    pg.wait_for_selector("#exp")
    file = pg.evaluate("""() => { const h = fakeHistory({ weeks: 3, days: 7, wpm: 160, gain: 0 }), [a, b] = h.rounds, d = h.drills[0] || fakeDrill(TX.get(a.text), 1, 1, 1, Math.random);
        const less = (r, k, id) => { const c = { ...r, id }; delete c[k]; return c; };
        const bad = [null, { id: "x1" }, less(a, "ev", "x2"), less(a, "start", "x3"), less(a, "ans", "x4"), { ...a, id: "x5", variant: "nope" },
            { ...a, id: "x6", ev: [5] }, { ...a, id: '"><b>x7' }, { ...a, id: "x8", skip: 3 }];
        return { n: bad.length + 1, good: [a.id, b.id], d: d.id, text: JSON.stringify({ app: "LaeseTutor", dataV: DATA_V, rounds: [a, ...bad, b, b], drills: [d, less(d, "targets", "x9")] }) }; }""")
    def load(text):
        pg.set_input_files("#imp", {"name": "a.json", "mimeType": "application/json", "buffer": text.encode()})
        pg.wait_for_timeout(200)
        return pg.inner_text("#msg")
    said = load(file["text"])
    junk = [load("{ not json"), load("null")]
    kept = pg.evaluate("[store.get('rounds', []).map((r) => r.id), store.get('drills', []).map((r) => r.id)]")
    pg.evaluate("go('#stats')")
    pg.wait_for_selector("#chart svg")
    pg.evaluate("go('#home')")
    pg.wait_for_selector("#new")
    return (kept == [file["good"], [file["d"]]] and f"2 nye runder, 1 nye" in said and f"{file['n']} ødelagte" in said
            and all(j.startswith("Filen er ikke en eksport") for j in junk)), [kept, said, junk]


def stored_bad(ctx, pg, url):
    """stored rounds that cannot be read are said so, set aside and exported, and new rounds are kept"""
    said = []
    pg.on("dialog", lambda d: (said.append(d.type), d.accept()))
    pg.evaluate("localStorage.setItem('laes.rounds', '[{\"id\":\"a\"},{\"id')")
    pg.goto(url)
    pg.reload()
    pg.wait_for_selector("#new")
    pg.evaluate("(() => { REC.start(TEXTBANK[0], 'normal', true); REC.close(true); })()")
    pg.reload()
    pg.wait_for_selector("#new")
    n = pg.evaluate("store.get('rounds', []).length")
    aside = pg.evaluate("(dataExport().broken || []).map((x) => [x.key, x.raw])")
    return said == ["alert"] and n == 1 and aside == [["rounds", '[{"id":"a"},{"id']], [said, n, aside]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    check_texts()
    check_scripts()
    check_data()
    check_build()
    if "--static" not in sys.argv:
        headless()
    print(f"\n{len(FAILS)} failed" if FAILS else "\nall checks pass")
    sys.exit(1 if FAILS else 0)
