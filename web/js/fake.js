// ---------- An artificial history, for trying the statistics and the model on a local server only (localhost): it
// makes rounds and search drills as raw records, the way REC and the search drill write them, with a reader who gets
// a little better each week. It replaces the rounds and drills on this device (localhost has its own storage, apart
// from the published app's). Each record has fake: true, so it can never be taken for a real one.
const FAKE_ON = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
let FAKE = { weeks: 10, days: 4, wpm: 160, gain: 2 };

const FAKE_SLIDERS = {
  weeks: { min: 2, max: 30, step: 1, label: "Uger tilbage", unit: "" },
  days: { min: 1, max: 7, step: 1, label: "Træningsdage pr. uge", unit: "" },
  wpm: { min: 80, max: 300, step: 10, label: "Læsetempo i starten", unit: "ord/min" },
  gain: { min: 0, max: 6, step: 0.5, label: "Fremgang pr. uge", unit: "%" },
};

function fakeHtml() {
  if (!FAKE_ON) return "";
  const sl = (k) => {
    const d = FAKE_SLIDERS[k];
    return `<label class="slide"><span>${d.label}: <b id="fk-${k}">${FAKE[k]}</b> ${d.unit}</span><input type="range" data-fk="${k}" min="${d.min}" max="${d.max}" step="${d.step}" value="${FAKE[k]}"></label>`;
  };
  return `<section class="card">
    <h2>Kunstig historik (kun localhost)</h2>
    <p class="sub">Erstatter runderne og søg-øvelserne her.</p>
    ${Object.keys(FAKE_SLIDERS).map(sl).join("")}
    <div class="actions left"><button class="btn" id="fake">Lav kunstig historik</button></div>
    <p class="sub" id="fakemsg"></p>
  </section>`;
}

function bindFake() {
  if (!FAKE_ON || !$("#fake")) return;
  main.querySelectorAll("[data-fk]").forEach(
    (el) => (el.oninput = () => ((FAKE[el.dataset.fk] = +el.value), ($("#fk-" + el.dataset.fk).textContent = el.value)))
  );
  $("#fake").onclick = () => {
    const n = store.get("rounds", []).length + store.get("drills", []).length;
    if (n && !confirm(`Erstatte de ${n} runder og søg-øvelser i denne browser med en kunstig historik?`)) return;
    const h = fakeHistory(FAKE);
    store.set("rounds", h.rounds);
    store.set("drills", h.drills);
    store.del("current");
    $("#fakemsg").textContent = `Lavet: ${h.rounds.length} runder og ${h.drills.length} søg-øvelser over ${FAKE.weeks} uger.`;
  };
}

// The reader: a reading speed that grows by gain % a week, and a chance of a right answer by level, technique and
// time; each round varies around both
function fakeHistory(o) {
  const rnd = Math.random,
    pick = (a) => a[Math.floor(rnd() * a.length)],
    norm = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const weighted = (w) => {
    let x = rnd() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(w)) if ((x -= v) <= 0) return k;
    return Object.keys(w)[0];
  };
  const SPEED = { 1: 1.25, 2: 1.1, 3: 1, 4: 0.85 }, // the levels: reading speed against Middel
    RIGHT = { 1: 0.9, 2: 0.82, 3: 0.72, 4: 0.6 }, // and the chance of a right answer at the start
    VAR_RIGHT = { normal: 0, qfirst: 0.03, skim: -0.12, pacer: -0.05 };
  const day0 = new Date();
  day0.setHours(0, 0, 0, 0);
  day0.setDate(day0.getDate() - 7 * o.weeks + 1);
  const read = new Set(),
    rounds = [],
    drills = [];
  let k = 0;
  for (let d = 0; d < 7 * o.weeks; d++) {
    if (rnd() > o.days / 7) continue;
    const week = d / 7,
      grow = (1 + o.gain / 100) ** week,
      better = Math.min(0.15, 0.012 * week);
    let t = day0.getTime() + d * 864e5 + (15 + rnd() * 5) * 36e5;
    const n = weighted({ 1: 4, 2: 3, 3: 2, 5: 1 });
    for (let j = 0; j < +n; j++) {
      // the level: mostly Middel, more Svær later, Let early, Intro now and then
      const level = +weighted({ 1: 0.5, 2: Math.max(0.5, 3 - week / 3), 3: 5, 4: 1 + week / 3 });
      const variant = weighted({ normal: 5, qfirst: 2, skim: 1.5, pacer: 1.5 });
      const pool = TEXTBANK.filter((x) => x.level === level && !read.has(x.id));
      const text = pool.length ? pick(pool) : pick(TEXTBANK.filter((x) => x.level === level));
      const r = fakeRound(text, variant, t, !read.has(text.id), k++, {
        wpm: o.wpm * grow * SPEED[level] * Math.exp(0.15 * norm()),
        right: Math.max(0.2, Math.min(0.97, RIGHT[level] + better + VAR_RIGHT[variant] + 0.08 * norm())),
        testOnly: rnd() < 0.3,
        pick,
        rnd,
      });
      read.add(text.id);
      rounds.push(r);
      t = r.end + (1 + rnd() * 10) * 6e4;
    }
    if (rnd() < 0.4 && read.size) drills.push(fakeDrill(TX.get(pick([...read])), t, k++, Math.max(0.5, 1 - 0.03 * week), rnd));
  }
  return { rounds, drills };
}

function fakeRound(text, variant, start, fresh, k, o) {
  const ev = [],
    ans = {};
  let ms = 0;
  const at = (dt, ...e) => ev.push([(ms += Math.round(dt)), ...e]);
  const skip = o.testOnly ? text.qs.map((q, i) => (TX.notInTest(q) ? i : -1)).filter((i) => i >= 0) : [];
  const answer = (q, i) => {
    const ok = o.rnd() < o.right;
    if (q.kind === "order") return ok ? q.items.map((x, j) => j) : q.items.map((x, j) => j).reverse();
    if (q.kind === "click") return ok ? q.ok : (q.ok + 1) % TX.sentences(text).length;
    return ok ? q.ok : o.pick(q.opts.map((x, j) => j).filter((j) => j !== q.ok));
  };
  const pace = variant === "pacer" ? Math.round((o.wpm * 1.1) / 10) * 10 : variant === "skim" ? Math.round((o.wpm * 2) / 25) * 25 : null;
  const readMs = (text.words / (pace || o.wpm)) * 6e4;
  ev.push([0, variant === "qfirst" ? "qlist" : "read"]);
  if (variant === "qfirst") at(15e3 + o.rnd() * 2e4, "read");
  const gaps = text.qs.map((q, i) => i).filter((i) => text.qs[i].kind === "gap" && !skip.includes(i));
  gaps.forEach((i) => at(readMs / (gaps.length + 1), "a", i, (ans[i] = answer(text.qs[i], i))));
  at(gaps.length ? readMs / (gaps.length + 1) : readMs, variant === "skim" ? "skimEnd" : "qs");
  if (variant === "skim") at(0, "qs");
  text.qs.forEach((q, i) => {
    if (q.kind === "gap" || skip.includes(i)) return;
    at(300, "q", i, (q.opts || q.items || []).map((x, j) => j));
    at(8e3 + o.rnd() * 25e3, "a", i, (ans[i] = answer(q, i)));
    at(500 + o.rnd() * 2e3, "n", i);
  });
  at(1e3, "end");
  return {
    id: "f" + start.toString(36) + k,
    fake: true,
    v: DATA_V,
    build: APP_BUILD,
    text: text.id,
    rev: text.rev,
    first: fresh,
    variant,
    pace,
    paceAuto: false,
    start,
    layout: "split",
    font: 1,
    screen: [1280, 800],
    skip,
    ev,
    ans,
    ord: {},
    done: true,
    end: start + ms,
  };
}

function fakeDrill(t, start, k, f, rnd) {
  return {
    id: "fs" + start.toString(36) + k,
    fake: true,
    kind: "search",
    v: DATA_V,
    build: APP_BUILD,
    text: t.id,
    rev: t.rev,
    start,
    layout: "split",
    font: 1,
    targets: searchTargets(t).map((x) => ({ w: x.w, wi: x.wi, ms: Math.round((1500 + rnd() * 4000) * f), miss: rnd() < 0.15 ? 1 : 0 })),
  };
}
