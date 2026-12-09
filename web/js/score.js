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

  // One round, scored
  round(r) {
    const t = TX.get(r.text);
    if (!t) return null;
    const qs = t.qs,
      cats = {};
    let right = 0,
      chance = 0;
    qs.forEach((q, i) => {
      const ok = this.right(q, r.ans[i]);
      right += ok;
      chance += this.chance(t, q);
      const c = (cats[q.cat] = cats[q.cat] || [0, 0]);
      c[0] += ok;
      c[1]++;
    });
    const tm = this.times(r),
      n = qs.length;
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
  // Your normal: the median of the values and their middle half ("typically lo to hi")
  normal(vals) {
    const v = vals.filter((x) => x != null).slice(-this.NORMAL_N);
    if (v.length < this.NORMAL_MIN) return null;
    return { med: this.quantile(v, 0.5), lo: this.quantile(v, 0.25), hi: this.quantile(v, 0.75), n: v.length };
  },
  // How the last NORMAL_N compare with the NORMAL_N before them: "up" only when the new median is above the old
  // typical range, "down" only when below it; otherwise the change is within what varies anyway
  trend(vals) {
    const v = vals.filter((x) => x != null),
      N = this.NORMAL_N;
    if (v.length < N + this.NORMAL_MIN * 2) return null;
    const now = this.normal(v.slice(-N)),
      before = this.normal(v.slice(-2 * N, -N));
    if (!now || !before) return null;
    return { now, before, dir: now.med > before.hi ? "up" : now.med < before.lo ? "down" : "same" };
  },
  // How many of the values v beats
  place(v, vals) {
    return vals.filter((x) => x != null && v > x).length;
  },
};
