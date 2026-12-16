// ---------- The score: the only place that judges an answer and says how a round went.
// Everything here is computed from the rounds' records (what happened, as events in time), never stored, so a change
// here scores the whole history again. What is still open about the scoring is in TUNING.md.
const SCORE = {
  NORMAL_N: 10, // "your normal": your last this many first readings
  NORMAL_MIN: 3, // fewer first readings than this: no normal yet
  STOPS: ["p", "hid", "lost"], // events that stop the clock (a pause, the page hidden, gone); "r" starts it again

  // The chance of a right answer by guessing
  chance(t, q) {
    if (q.kind === "click") return 1 / TX.sentences(t).length;
    if (q.kind === "order") {
      let f = 1;
      for (let i = 2; i <= q.items.length; i++) f *= i;
      return 1 / f;
    }
    return 1 / q.opts.length; // mc, gap
  },
  // an answer: an option's index (mc, gap; the index in the file, not on screen), a sentence's index (click), the items'
  // indices in the order chosen (order)
  right(q, a) {
    if (a == null) return false;
    if (q.kind === "order") return Array.isArray(a) && a.length === q.items.length && a.every((x, i) => x === i);
    return a === q.ok;
  },

  // The time: active (pauses, the page hidden and time lost to a reload left out), and reading (until the questions)
  times(r, now) {
    let run = true,
      last = 0,
      active = 0,
      read = 0,
      phase = "read";
    const add = (d) => {
      active += d;
      if (phase === "read") read += d;
    };
    for (const [t, c] of r.ev) {
      if (run && c !== "lost") add(t - last); // "lost": the page was gone (a reload), nothing was done meanwhile
      last = t;
      if (this.STOPS.includes(c)) run = false;
      else if (c === "r") run = true;
      else if (c === "qlist" || c === "read" || c === "qs") phase = c;
    }
    if (now != null && run) add(now - r.start - last);
    return { active, read, running: run, phase };
  },

  // The time on each question (ms, the clock running, from shown to left), by index: only the questions after the
  // text, in the question phase; the overview and the gaps of a cloze text count for none
  qTimes(r) {
    const out = {};
    let cur = null,
      run = true,
      last = 0,
      phase = null;
    for (const [t, c, i] of r.ev) {
      if (run && cur != null && c !== "lost") out[cur] = (out[cur] || 0) + (t - last);
      last = t;
      if (this.STOPS.includes(c)) run = false;
      else if (c === "r") run = true;
      else if (c === "qlist" || c === "read" || c === "qs") (phase = c), (cur = null);
      else if (c === "q" && phase === "qs") cur = i;
      else if (c === "n" || c === "ov" || c === "end") cur = null;
    }
    return out;
  },
  // Per category: right or not, and the seconds, of each question after the text in the first readings (oldest
  // first); not the cloze texts, where a gap is filled while reading and has no time of its own
  byCategory() {
    const rounds = Object.fromEntries(store.get("rounds", []).map((r) => [r.id, r]));
    const out = {};
    for (const s of this.firsts()) {
      if (s.text.genre === "cloze") continue;
      const r = rounds[s.id],
        tm = this.qTimes(r);
      s.text.qs.forEach((q, i) => {
        if (q.kind === "gap" || !this.asked(r, i)) return;
        (out[q.cat] = out[q.cat] || []).push({ ok: this.right(q, r.ans[i]), sec: tm[i] ? tm[i] / 1000 : null });
      });
    }
    return out;
  },

  // Whether question i was asked in the round (a round may leave some out: "Som i prøven")
  asked(r, i) {
    return !(r.skip || []).includes(i);
  },

  // One round, scored
  round(r) {
    const t = TX.get(r.text);
    if (!t) return null;
    const qs = t.qs,
      cats = {};
    let right = 0,
      chance = 0,
      n = 0;
    qs.forEach((q, i) => {
      if (!this.asked(r, i)) return;
      n++;
      const ok = this.right(q, r.ans[i]);
      right += ok;
      chance += this.chance(t, q);
      const c = (cats[q.cat] = cats[q.cat] || [0, 0]);
      c[0] += ok;
      c[1]++;
    });
    const tm = this.times(r);
    const comp = (right - chance) / (n - chance); // understanding: 1 all right, 0 what guessing gives
    const wpmRound = tm.active > 0 ? t.words / (tm.active / 60000) : null;
    const wpmRead = t.genre !== "cloze" && tm.read > 0 ? t.words / (tm.read / 60000) : null;
    return {
      id: r.id,
      text: t,
      start: r.start,
      variant: r.variant,
      done: !!r.done,
      n,
      right,
      comp,
      activeMs: tm.active,
      readMs: tm.read,
      wpmRead,
      wpmRound,
      eff: wpmRound == null ? null : wpmRound * Math.max(0, comp), // effective speed: words read and understood a minute
      cats,
    };
  },

  // The finished rounds that were the first reading of their text, scored, oldest first (by the records, not the
  // stored flag, so rounds imported from another device count right)
  firsts(level) {
    const seen = new Set(),
      out = [];
    for (const r of store.get("rounds", []).slice().sort((a, b) => a.start - b.start)) {
      const was = seen.has(r.text);
      seen.add(r.text);
      if (was || !r.done) continue;
      const s = this.round(r);
      if (s && (!level || s.text.level === +level)) out.push(s);
    }
    return out;
  },

  quantile(xs, p) {
    const s = xs.slice().sort((a, b) => a - b);
    if (!s.length) return null;
    const i = (s.length - 1) * p,
      lo = Math.floor(i);
    return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo);
  },
  // The speed of Tempo and Overblik when they follow your own reading: your normal læsetempo (first readings; a cloze
  // text has none) times a percentage set in Indstillinger (the defaults here: the pacer a little faster than you
  // read, the overview twice as fast; TUNING.md)
  PACE_PCT: { pacer: 120, skim: 200 },
  autoPace(variant, pct = this.PACE_PCT[variant]) {
    const nm = this.normal(this.firsts().filter((x) => this.ownPace(x)).map((x) => x.wpmRead));
    if (!nm) return null;
    const step = variant === "pacer" ? 10 : 25;
    const wpm = Math.round((nm.med * pct) / 100 / step) * step;
    return { wpm: Math.max(80, Math.min(900, wpm)), base: Math.round(nm.med), pct };
  },
  // The training calendar: the last `weeks` weeks, Monday first, each day with the finished rounds and the search
  // drills begun on it (local time); days after today are marked future
  calendar(weeks = 20) {
    const key = (t) => new Date(t).toDateString(),
      count = {};
    const add = (t, k) => ((count[key(t)] = count[key(t)] || { rounds: 0, drills: 0 })[k]++);
    for (const r of store.get("rounds", [])) if (r.done) add(r.start, "rounds");
    for (const d of store.get("drills", [])) add(d.start, "drills");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const first = new Date(today);
    first.setDate(first.getDate() - ((first.getDay() + 6) % 7) - 7 * (weeks - 1)); // the Monday weeks-1 weeks back
    const out = [];
    for (let w = 0; w < weeks; w++) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(first);
        d.setDate(first.getDate() + w * 7 + i);
        const c = count[d.toDateString()] || { rounds: 0, drills: 0 };
        week.push({ date: d.getTime(), ...c, n: c.rounds + c.drills, future: d > today });
      }
      out.push(week);
    }
    const past = out.flat().filter((d) => !d.future),
      last28 = past.slice(-28);
    return { weeks: out, days28: last28.filter((d) => d.n).length };
  },
  // Whether the Intro texts belong in your normal (TUNING.md): after each first reading your normal with them and
  // without them, and per level the first readings' median effective speed and understanding
  introCompare() {
    const all = this.firsts(),
      withI = [],
      without = [],
      rest = [];
    all.forEach((s, i) => {
      if (s.text.level >= LEVEL_MIN) rest.push(s.eff);
      withI.push(this.normal(all.slice(0, i + 1).map((x) => x.eff))?.med ?? null);
      without.push(s.text.level >= LEVEL_MIN ? this.normal(rest)?.med ?? null : without[i - 1] ?? null);
    });
    const levels = Object.keys(LEVELS).map((l) => {
      const xs = all.filter((s) => s.text.level === +l);
      return { level: +l, n: xs.length, eff: this.quantile(xs.map((x) => x.eff), 0.5), comp: this.quantile(xs.map((x) => Math.max(0, x.comp)), 0.5) };
    });
    return { rows: all, withI, without, levels, nIntro: all.length - all.filter((s) => s.text.level >= LEVEL_MIN).length };
  },
  // "Efter evne": the level your understanding is at now, as a staircase over your first readings (oldest first),
  // starting at the test's level. Only Normal and Spørgsmål først count (Overblik and Tempo press the understanding
  // down on purpose), and only rounds at the level you are at. After ABILITY.n of them: the median understanding at
  // or above ABILITY.up moves you a level up, at or below ABILITY.down a level down (never below LEVEL_MIN).
  ABILITY: { n: 3, up: 0.8, down: 0.5 },
  // A round read at your own pace: Normal or Spørgsmål først (Tempo and Overblik set the pace and press the
  // understanding down on purpose)
  ownPace(s) {
    return s.variant === "normal" || s.variant === "qfirst";
  },
  ability() {
    // computed once per change of the rounds: the screens ask for it many times while they render
    const rs = store.get("rounds", []),
      key = rs.length + ":" + (rs.length ? rs[rs.length - 1].end : "");
    if (this._ab && this._ab.key === key) return this._ab.v;
    const A = this.ABILITY,
      top = Math.max(...Object.keys(LEVELS).map(Number));
    let level = LEVEL_TEST,
      win = [];
    for (const s of this.firsts()) {
      if (s.text.level !== level || !this.ownPace(s)) continue;
      win.push(Math.max(0, s.comp));
      if (win.length < A.n) continue;
      const med = this.quantile(win.slice(-A.n), 0.5);
      if (med >= A.up && level < top) (level++, (win = []));
      else if (med <= A.down && level > LEVEL_MIN) (level--, (win = []));
    }
    const last = win.slice(-A.n);
    const v = { level, n: last.length, med: last.length ? this.quantile(last, 0.5) : null };
    this._ab = { key, v };
    return v;
  },
  // Your normal: the median of the last n values and their middle half ("typically lo to hi")
  normal(vals, n = this.NORMAL_N) {
    const v = vals.filter((x) => x != null).slice(-n);
    if (v.length < this.NORMAL_MIN) return null;
    return { med: this.quantile(v, 0.5), lo: this.quantile(v, 0.25), hi: this.quantile(v, 0.75), n: v.length };
  },
  // How a newer set of values compares with an older one (all of each): "up" only when the new median is above the
  // old typical range, "down" only when below it; otherwise the change is within what varies anyway
  compare(now, before) {
    const a = this.normal(now, Infinity),
      b = this.normal(before, Infinity);
    if (!a || !b) return null;
    return { now: a, before: b, dir: a.med > b.hi ? "up" : a.med < b.lo ? "down" : "same" };
  },
  // The last NORMAL_N against the NORMAL_N before them
  trend(vals) {
    const v = vals.filter((x) => x != null),
      N = this.NORMAL_N;
    if (v.length < N + this.NORMAL_MIN * 2) return null;
    return this.compare(v.slice(-N), v.slice(-2 * N, -N));
  },
  // A time's week (ISO, as Danish calendars number them): { y, w, mon } (mon: the Monday's midnight, in ms)
  week(t) {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    const mon = new Date(d);
    mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); // the week's Thursday decides its year
    const jan4 = new Date(d.getFullYear(), 0, 4);
    const w = 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
    return { y: d.getFullYear(), w, mon: mon.getTime() };
  },
  // The rows by week, oldest first: { y, w, mon, rows, vals } (val gives a row's value)
  weeks(rows, val) {
    const out = [];
    for (const r of rows.slice().sort((a, b) => a.start - b.start)) {
      const k = this.week(r.start);
      let g = out[out.length - 1];
      if (!g || g.mon !== k.mon) out.push((g = { ...k, rows: [], vals: [] }));
      g.rows.push(r);
      if (val(r) != null) g.vals.push(val(r));
    }
    return out;
  },
  // The last week with rows against the week before it (null when that week has none, or either has too few)
  weekCompare(weeks) {
    const a = weeks[weeks.length - 1],
      b = weeks[weeks.length - 2];
    if (!a || !b || Math.round((a.mon - b.mon) / 86400000) !== 7) return null;
    const c = this.compare(a.vals, b.vals);
    return c && { ...c, a, b };
  },
  // How many of the values v beats (lower: lower is better, as for a time)
  place(v, vals, lower) {
    return vals.filter((x) => x != null && (lower ? v < x : v > x)).length;
  },

  // ---- The model (a proposal, shown on #debug). The effective speed of each first reading, on a log scale,
  // is your level at that point plus a factor for each thing about the round: its genre, its level, its technique,
  // "Som i prøven" and the text's length. Each factor is learned from all the rounds at once (no cells of genre x
  // technique), and pulled towards no difference (lamF) until the rounds show one. Your level is a line through the
  // rounds, pulled towards straight (lamT), so it follows your progress and a factor cannot take it up.
  // The reference round, whose factors are all 1: Fagtekst, Middel, Normal, all questions, the median length.
  FIT_REF: { genre: "fact", level: String(LEVEL_TEST), variant: "normal", test: "all" },
  FIT_AXES: {
    genre: (s) => s.text.genre,
    level: (s) => String(s.text.level),
    variant: (s) => s.variant || "normal",
    test: (s) => (s.skip && s.skip.length ? "test" : "all"),
  },
  fit(o = {}) {
    const lamT = o.lamT ?? 300,
      lamF = o.lamF ?? 0.5;
    const skips = Object.fromEntries(store.get("rounds", []).map((r) => [r.id, r.skip]));
    const all = this.firsts().map((s) => ({ ...s, skip: skips[s.id] }));
    const rows = all.filter((s) => s.eff > 0); // nothing understood: no speed to take the log of
    const n = rows.length,
      out = { n, dropped: all.length - n, rows, lamT, lamF };
    if (n < 6) return out;
    // the columns: one level per round, then the factors (each axis but its reference), then the length
    const facs = [];
    for (const [ax, f] of Object.entries(this.FIT_AXES))
      for (const k of [...new Set(rows.map(f))].sort())
        if (k !== this.FIT_REF[ax]) facs.push({ ax, key: k, n: rows.filter((s) => f(s) === k).length });
    const lw = rows.map((s) => Math.log(s.text.words)),
      lw0 = this.quantile(lw, 0.5);
    const p = n + facs.length + 1;
    const X = rows.map((s, i) => {
      const x = new Array(p).fill(0);
      x[i] = 1;
      facs.forEach((c, j) => (x[n + j] = this.FIT_AXES[c.ax](s) === c.key ? 1 : 0));
      x[p - 1] = lw[i] - lw0;
      return x;
    });
    const y = rows.map((s) => Math.log(s.eff));
    // A = X'X + the penalties; b = X'y
    const A = Array.from({ length: p }, () => new Array(p).fill(0)),
      b = new Array(p).fill(0);
    X.forEach((x, i) => {
      const nz = x.map((v, j) => (v ? j : -1)).filter((j) => j >= 0);
      for (const j of nz) {
        b[j] += x[j] * y[i];
        for (const k of nz) A[j][k] += x[j] * x[k];
      }
    });
    const XtX = A.map((r) => r.slice());
    for (let i = 0; i + 2 < n; i++) {
      const d = [
        [i, 1],
        [i + 1, -2],
        [i + 2, 1],
      ];
      for (const [j, a] of d) for (const [k, c] of d) A[j][k] += lamT * a * c;
    }
    for (let j = n; j < p; j++) A[j][j] += lamF;
    const Ai = this.inverse(A);
    if (!Ai) return out;
    const beta = Ai.map((r) => r.reduce((a, v, k) => a + v * b[k], 0));
    const fitted = X.map((x) => x.reduce((a, v, k) => a + v * beta[k], 0));
    const rss = y.reduce((a, v, i) => a + (v - fitted[i]) ** 2, 0);
    let edf = 0; // the model's effective number of parameters: the trace of A^-1 X'X
    for (let j = 0; j < p; j++) for (let k = 0; k < p; k++) edf += Ai[j][k] * XtX[k][j];
    const s2 = rss / Math.max(1, n - edf),
      se = (j) => Math.sqrt(s2 * Ai[j][j]);
    const Z = 1.96;
    const fac = (j) => ({ eff: Math.exp(beta[j]), lo: Math.exp(beta[j] - Z * se(j)), hi: Math.exp(beta[j] + Z * se(j)) });
    out.factors = facs.map((c, j) => ({ ...c, ...fac(n + j) }));
    const L2 = Math.LN2; // the length: the factor for a text twice as long
    out.length = { eff: Math.exp(beta[p - 1] * L2), lo: Math.exp((beta[p - 1] - Z * se(p - 1)) * L2), hi: Math.exp((beta[p - 1] + Z * se(p - 1)) * L2), words: Math.round(Math.exp(lw0)) };
    // per round: your level (the reference round's effective speed at that point) and the round's own speed taken to
    // the reference round (its factors divided out)
    out.level = rows.map((s, i) => fac(i));
    out.adj = rows.map((s, i) => Math.exp(y[i] - (fitted[i] - beta[i])));
    out.edf = edf;
    out.spread = Math.exp(Math.sqrt(s2)); // what varies from round to round, as a factor (1.2: about ±20 %)
    return out;
  },
  // The inverse of a square matrix (Gauss-Jordan); null when it has none
  inverse(M) {
    const n = M.length,
      a = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, k) => (k === i ? 1 : 0))]);
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[piv][c])) piv = r;
      if (Math.abs(a[piv][c]) < 1e-12) return null;
      [a[c], a[piv]] = [a[piv], a[c]];
      const d = a[c][c];
      for (let k = 0; k < 2 * n; k++) a[c][k] /= d;
      for (let r = 0; r < n; r++) {
        if (r === c || !a[r][c]) continue;
        const f = a[r][c];
        for (let k = 0; k < 2 * n; k++) a[r][k] -= f * a[c][k];
      }
    }
    return a.map((r) => r.slice(n));
  },
  // How many first readings in each pair of values of two axes (FIT_AXES): { [a]: { [b]: n } }
  cells(rows, ax, bx) {
    const out = {};
    for (const s of rows) {
      const a = this.FIT_AXES[ax](s),
        b = this.FIT_AXES[bx](s);
      (out[a] = out[a] || {})[b] = (out[a][b] || 0) + 1;
    }
    return out;
  },
  // Each genre against itself: every first reading's effective speed as an index, 100 = the median of the genre's
  // first NORMAL_MIN rounds; the rounds before that have none. { [genre]: [{ i, idx, med }] } (i: the round's place;
  // med: the median of the genre's last NORMAL_MIN indices)
  genreIndex(rows) {
    const out = {};
    const by = {};
    rows.forEach((s, i) => (by[s.text.genre] = by[s.text.genre] || []).push({ i, v: s.eff }));
    for (const [g, xs] of Object.entries(by)) {
      if (xs.length <= this.NORMAL_MIN) continue;
      const base = this.quantile(xs.slice(0, this.NORMAL_MIN).map((x) => x.v), 0.5);
      if (!base) continue;
      const pts = xs.slice(this.NORMAL_MIN).map((x) => ({ i: x.i, idx: (100 * x.v) / base }));
      pts.forEach((p, k) => (p.med = this.quantile(pts.slice(Math.max(0, k + 1 - this.NORMAL_MIN), k + 1).map((x) => x.idx), 0.5)));
      out[g] = pts;
    }
    return out;
  },

  // A search drill: the median time a word took (words where the page was hidden left out), and the wrong taps
  drill(d) {
    const ms = d.targets.filter((x) => !x.away).map((x) => x.ms);
    return {
      id: d.id,
      start: d.start,
      text: TX.get(d.text),
      med: ms.length ? this.quantile(ms, 0.5) : null,
      miss: d.targets.reduce((a, x) => a + x.miss, 0),
      n: d.targets.length,
    };
  },
};
