// ---------- A round's record: what happened, as events in time. Nothing is judged here (score.js does that).
// An event is [ms since the start, code, ...]:
//   qlist / read / qs   a phase begins: the questions shown first, the text, the questions
//   q i order           question i is shown (order: the options or items in the order on screen)
//   a i answer          an answer is chosen (score.js says what an answer is); null takes it back
//   n i                 question i is left (for another one, or the overview: the questions may be taken in any order)
//   ov                  the overview of the questions is shown
//   txt 1|0             the text is shown or hidden while answering (on a narrow screen)
//   sc permille         how far down the text is scrolled, at most once a second
//   p / r               pause / go on;  hid: the page was hidden (the clock stops; "r" when you go on)
//   lost                the page was gone (closed or reloaded) without a pause; the time since the event before is lost
//   pace wpm            the pacer's speed is changed;  skimEnd: the overview's time ran out
//   lay split|tabs      the layout changed (the screen turned or resized)
//   end
// pace: the speed of Tempo or Overblik, words a minute (paceAuto: it followed your læsetempo)
// skip: the questions left out of the round ("Som i prøven"), by index; a round without it asked them all.
const REC = {
  cur: null,
  start(text, variant, fresh) {
    const S = settings();
    this.cur = {
      id: "r" + Date.now().toString(36),
      v: DATA_V,
      build: APP_BUILD,
      text: text.id,
      rev: text.rev,
      first: fresh,
      variant,
      pace: variant === "pacer" || variant === "skim" ? paceNow(variant, S).wpm : null,
      paceAuto: (variant === "pacer" || variant === "skim") && paceNow(variant, S).auto, // the speed followed your læsetempo
      start: Date.now(),
      layout: layoutNow(),
      font: S.font,
      screen: [window.innerWidth, window.innerHeight],
      skip: S.testOnly ? text.qs.map((q, i) => (TX.notInTest(q) ? i : -1)).filter((i) => i >= 0) : [],
      ev: [],
      ans: {},
      ord: {},
    };
    this.ev(variant === "qfirst" ? "qlist" : "read");
    return this.cur;
  },
  ev(code, ...args) {
    const e = [Date.now() - this.cur.start, code, ...args];
    this.cur.ev.push(e);
    store.set("current", this.cur);
  },
  answer(i, a) {
    if (a == null) delete this.cur.ans[i];
    else this.cur.ans[i] = a;
    this.ev("a", i, a == null ? null : a);
  },
  last() {
    const e = this.cur.ev;
    return e.length ? e[e.length - 1][1] : null;
  },
  running() {
    return SCORE.times(this.cur).running;
  },
  // Go on with the round kept in storage (after a reload or a break)
  resume() {
    this.cur = store.get("current");
    if (!this.cur) return null;
    if (this.running()) this.ev("lost");
    return this.cur;
  },
  // Ends the round and moves it from "current" to the rounds. With no room for it there, it stays in "current" and the
  // next close tries again: so a finished round stays finished, and a round is never kept twice.
  close(done) {
    this.ev("end");
    const r = this.cur;
    r.done = r.done || done;
    r.end = Date.now();
    const rounds = store.get("rounds", []).filter((x) => x.id !== r.id);
    rounds.push(r);
    const saved = store.set("rounds", rounds);
    store.del("current"); // after the round is saved; if it was not, this copy may have taken the room it needs
    if (!saved && !store.set("rounds", rounds) && store.set("current", r))
      alert("Der er ikke plads i browseren til at gemme runden i din statistik. Eksportér dine data under Indstillinger nu, så du har en kopi.");
    this.cur = null;
    return r;
  },
};
