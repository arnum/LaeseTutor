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
  // text has none) times a factor: the pacer a little faster than you read, the overview twice as fast (TUNING.md)
  PACE_FACTOR: { pacer: 1.1, skim: 2 },
  autoPace(variant) {
    const nm = this.normal(this.firsts().map((x) => x.wpmRead));
    if (!nm) return null;
    const step = variant === "pacer" ? 10 : 25;
    const wpm = Math.round((nm.med * this.PACE_FACTOR[variant]) / step) * step;
    return { wpm: Math.max(80, Math.min(900, wpm)), base: Math.round(nm.med) };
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
