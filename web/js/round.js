// ---------- The round: read a text and answer its questions. This screen shows and asks; REC records what happens;
// SCORE judges it afterwards. Nothing is judged during the round.
const VARIANTS = {
  normal: { name: "Normal", about: "Læs teksten, og svar bagefter." },
  qfirst: { name: "Spørgsmål først", about: "Se spørgsmålene først, så ved du, hvad du leder efter." },
  skim: {
    name: "Overblik",
    about: "Kort tid til teksten: få overblikket, og find detaljerne, når du svarer.",
  },
  pacer: { name: "Tempo", about: "En markør går linje for linje i et jævnt tempo. Hold trit." },
};

let RS = null; // the round on screen: { t, phase, qi, picks, showText, lay, timers }

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// The questions asked in the round, after the gaps (a round may leave some out: "Som i prøven")
const askedQs = (t, r = REC.cur) => t.qs.map((q, i) => i).filter((i) => t.qs[i].kind !== "gap" && SCORE.asked(r, i));
const firstQuestion = (t, r = REC.cur) => (askedQs(t, r)[0] ?? -1);
const nextQuestion = (t, i, r = REC.cur) => (askedQs(t, r).find((j) => j > i) ?? -1);
const gapCount = (t) => t.qs.filter((q) => q.kind === "gap").length;

// A new round on the next text (or the text given). A cloze text is answered while it is read, so there is no overview
// to get first: with Overblik it is read as Normal.
function roundNew(variant, textId) {
  const S = settings();
  const pick = textId ? { text: TX.get(textId), fresh: !TX.seen().has(textId) } : TX.next(S.filter);
  if (!pick || !pick.text) return false;
  REC.start(pick.text, variant === "skim" && pick.text.genre === "cloze" ? "normal" : variant, pick.fresh);
  RS = null;
  go("#round");
  return true;
}

// The round screen: the round in progress (from memory or from storage)
function roundOpen() {
  if (!REC.cur && !REC.resume()) return go("#home");
  const r = REC.cur,
    t = TX.get(r.text);
  if (!t) {
    REC.close(false);
    return go("#home");
  }
  // where the round is, from its events
  let phase = "read",
    qi = firstQuestion(t),
    list = false; // the overview
  for (const [, c, i] of r.ev) {
    if (c === "qlist" || c === "read" || c === "qs") phase = c;
    if (c === "ov") list = true;
    if (c === "q" && phase === "qs" && t.qs[i].kind !== "gap") (qi = i), (list = false); // taken in any order
  }
  RS = { t, phase, qi, list, picks: [], showText: false, lay: layoutNow(), timers: [] };
  const a = r.ans[qi];
  if (Array.isArray(a)) RS.picks = a.slice();
  roundFrame();
  if (!REC.running()) cover(true);
  else roundGo();
}

function roundFrame() {
  const t = RS.t,
    r = REC.cur;
  const pacer = r.variant === "pacer";
  main.innerHTML = `
  <div class="round" id="round">
    <header class="rbar">
      <button class="icon" id="rquit" title="Afbryd runden" aria-label="Afbryd runden">✕</button>
      <span class="rmeta">${esc(GENRES[t.genre])} · ${esc(LEVELS[t.level])}${r.first ? "" : " · læst før"}</span>
      ${pacer ? `<span class="pace" title="Markørens fart"><button class="icon" id="slower" aria-label="Langsommere">−</button><span><b id="wpm">${r.pace}</b> ord/min</span><button class="icon" id="faster" aria-label="Hurtigere">+</button></span>` : ""}
      ${r.variant === "skim" ? `<span class="pace" title="Tiden til teksten svarer til denne fart"><b>${r.pace}</b> ord/min</span>` : ""}
      <span class="clock" id="clock">0:00</span>
      <button class="icon" id="rpause" title="Pause" aria-label="Pause">❚❚</button>
    </header>
    ${r.variant === "skim" ? `<div class="skimbar"><div id="skimfill"></div></div>` : ""}
    <div class="panes">
      <section class="pane tpane" id="tpane"><div class="text" id="text">${textHtml(t, {
        gapText: (g) => (r.ans[g] != null ? t.qs[g].opts[r.ans[g]] : "…"),
      })}</div></section>
      <section class="pane qpane" id="qpane"></section>
    </div>
    <footer class="rfoot" id="rfoot"></footer>
    <div class="cover" id="cover" hidden>
      <div class="covbox"><p class="big">Pause</p><p>Uret står stille, og teksten er skjult.</p>
      <button class="btn primary" id="resume">Fortsæt</button>
      <button class="btn" id="later">Gem til senere</button></div>
    </div>
  </div>`;
  RS.lay = layoutNow();
  $("#rquit").onclick = roundQuit;
  $("#rpause").onclick = () => {
    if (REC.running()) REC.ev("p");
    cover(true);
  };
  $("#resume").onclick = () => {
    REC.ev("r");
    cover(false);
    roundGo();
  };
  $("#later").onclick = () => go("#home");
  if (pacer) {
    $("#slower").onclick = () => pacerSpeed(-10);
    $("#faster").onclick = () => pacerSpeed(10);
  }
  $("#text").onclick = textTap;
  $("#tpane").onscroll = scrollNote;
  roundShow();
}

// Shows the round as it is now: which panes, the question, the footer
function roundShow() {
  const t = RS.t,
    r = REC.cur,
    el = $("#round");
  const q = RS.phase === "qs" && !RS.list ? t.qs[RS.qi] : null;
  el.className = `round ${RS.lay} ph-${RS.phase}${RS.showText ? " show-text" : ""}${q && q.kind === "click" ? " clickq" : ""}`;
  $("#tpane").classList.toggle("picking", !!(q && q.kind === "click"));
  const qp = $("#qpane"),
    ft = $("#rfoot");
  if (RS.phase === "qlist") {
    qp.innerHTML = stemsHtml(t, "Læs spørgsmålene først. Bagefter kommer teksten.");
    ft.innerHTML = `<button class="btn primary" id="act">Til teksten</button>`;
    $("#act").onclick = () => {
      REC.ev("read");
      RS.phase = "read";
      roundShow();
      roundGo();
    };
  } else if (RS.phase === "read" && t.genre === "cloze") {
    qp.innerHTML = `<p class="hint">Tryk på hvert hul, og vælg det ord, der passer.</p>`;
    const filled = t.qs.filter((qq, i) => qq.kind === "gap" && r.ans[i] != null).length;
    ft.innerHTML = `<span class="count">${filled} af ${gapCount(t)} huller</span><button class="btn primary" id="act">${firstQuestion(t) >= 0 ? "Til spørgsmålene" : "Færdig"}</button>`;
    $("#act").onclick = () => {
      const left = gapCount(t) - filled;
      if (left && !confirm(`Du mangler ${left} ${left === 1 ? "hul" : "huller"}. Gå videre alligevel?`)) return;
      if (firstQuestion(t) >= 0) toQuestions();
      else roundEnd();
    };
  } else if (RS.phase === "read") {
    qp.innerHTML =
      r.variant === "qfirst"
        ? stemsHtml(t, "Spørgsmålene, mens du læser:")
        : `<p class="hint">${esc(VARIANTS[r.variant].about)}</p>${paceHint(t, r)}`;
    ft.innerHTML = `<button class="btn primary" id="act">Til spørgsmålene</button>`;
    $("#act").onclick = toQuestions;
  } else questionShow();
}

// The speed of Tempo or Overblik, said plainly: how fast, where it comes from, and the overview's time
function paceHint(t, r) {
  if (r.variant !== "pacer" && r.variant !== "skim") return "";
  const from = r.paceAuto ? "følger dit læsetempo" : "fast fart, til du har et læsetempo";
  const time = r.variant === "skim" ? ` Tid til teksten: ${Math.round((t.words / r.pace) * 60)} sek.` : "";
  return `<p class="pacenow">Fart: <b><span id="pacenowv">${r.pace}</span> ord/min</b> (<span id="pacefrom">${from}</span>).${time}</p>`;
}

function stemsHtml(t, lead) {
  const qs = askedQs(t).map((i) => t.qs[i]);
  return `<p class="hint">${esc(lead)}</p><ol class="stems">${qs.map((q) => `<li>${esc(q.q)}</li>`).join("")}</ol>`;
}

function toQuestions() {
  pacerStop();
  REC.ev("qs");
  RS.phase = "qs";
  RS.qi = firstQuestion(RS.t);
  RS.list = false;
  RS.picks = [];
  RS.showText = false;
  $("#tpane").scrollTop = 0;
  roundShow();
}

// The question on screen, or the overview of them all. The questions can be taken in any order: a number in the row
// at the top (or ‹ and Næste) goes to another, an answer can be changed until the round is handed in, from the
// overview.
function questionShow() {
  if (RS.list) return overviewShow();
  const t = RS.t,
    r = REC.cur,
    i = RS.qi,
    q = t.qs[i];
  const list = askedQs(t, r),
    k = list.indexOf(i) + 1;
  // the order on screen is kept with the record, so it is the same after a reload
  const options = q.opts || q.items;
  if (options && !r.ord[i]) r.ord[i] = shuffled(options.length);
  // shown now, unless it already was (drawn again after a tap or a reload)
  const at = r.ev.filter((e) => e[1] === "q" || e[1] === "n" || e[1] === "ov").pop();
  if (!at || at[1] !== "q" || at[2] !== i) REC.ev("q", i, ...(options ? [r.ord[i]] : []));
  let body = "";
  if (q.kind === "mc")
    body = `<div class="opts">${r.ord[i]
      .map((o) => `<button class="opt${r.ans[i] === o ? " sel" : ""}" data-o="${o}">${esc(q.opts[o])}</button>`)
      .join("")}</div>`;
  else if (q.kind === "click") {
    const s = r.ans[i];
    body = `<p class="hint">Tryk på sætningen i teksten.</p>${
      s != null ? `<p class="picked">Valgt: »${esc(TX.plain(TX.sentences(t)[s]))}«</p>` : ""
    }`;
  } else if (q.kind === "order")
    body = `<p class="hint">Tryk på dem i den rigtige rækkefølge. Tryk igen for at fortryde.</p><div class="opts">${r.ord[i]
      .map((o) => {
        const p = RS.picks.indexOf(o);
        return `<button class="opt ord${p >= 0 ? " sel" : ""}" data-o="${o}"><b>${p >= 0 ? p + 1 : ""}</b>${esc(q.items[o])}</button>`;
      })
      .join("")}</div>`;
  $("#qpane").innerHTML = `${qnavHtml(list, r, i)}<p class="qnum">Spørgsmål ${k} af ${list.length}</p><p class="stem">${esc(q.q)}</p>${body}`;
  $("#qpane")
    .querySelectorAll(".opt")
    .forEach((b) => (b.onclick = () => optTap(+b.dataset.o)));
  qnavBind();
  // the chosen sentence, shown in the text
  document.querySelectorAll("#text .s.chosen").forEach((s) => s.classList.remove("chosen"));
  if (q.kind === "click" && r.ans[i] != null) $(`#text .s[data-s="${r.ans[i]}"]`).classList.add("chosen");

  const last = nextQuestion(t, i, r) < 0;
  const textBtn =
    RS.lay === "tabs" && q.kind !== "click"
      ? `<button class="btn" id="tog">${RS.showText ? "Til spørgsmålet" : "Se teksten"}</button>`
      : "";
  $("#rfoot").innerHTML = `${textBtn}<button class="btn" id="prev" aria-label="Forrige spørgsmål" title="Forrige spørgsmål"${
    k === 1 ? " disabled" : ""
  }>${ICONS.back}</button><button class="btn primary" id="act">${last ? "Oversigt" : "Næste"}</button>`;
  if (textBtn)
    $("#tog").onclick = () => {
      RS.showText = !RS.showText;
      REC.ev("txt", RS.showText ? 1 : 0);
      roundShow();
    };
  $("#prev").onclick = () => questionGo(list[k - 2]);
  $("#act").onclick = () => questionGo(last ? "list" : nextQuestion(t, i, r));
}

// The row of question numbers: answered ones filled, the one on screen marked; ☰ the overview
function qnavHtml(list, r, cur) {
  return `<nav class="qnav" aria-label="Spørgsmålene">${list
    .map(
      (j, k) =>
        `<button class="qn${j === cur ? " on" : ""}${r.ans[j] != null ? " done" : ""}" data-j="${j}" aria-label="Spørgsmål ${k + 1}${
          r.ans[j] != null ? ", besvaret" : ""
        }"${j === cur ? ' aria-current="true"' : ""}>${k + 1}</button>`
    )
    .join("")}<button class="qn all${cur == null ? " on" : ""}" data-j="list" aria-label="Oversigt" title="Oversigt">☰</button></nav>`;
}
function qnavBind() {
  $("#qpane")
    .querySelectorAll("[data-j]")
    .forEach((b) => (b.onclick = () => questionGo(b.dataset.j === "list" ? "list" : +b.dataset.j)));
}

// Leaves the question on screen (or the overview) for question j, or for the overview ("list")
function questionGo(j) {
  if (j === RS.qi && !RS.list) return;
  if (RS.showText) {
    RS.showText = false;
    REC.ev("txt", 0);
  }
  if (!RS.list) REC.ev("n", RS.qi);
  if (j === "list") {
    RS.list = true;
    REC.ev("ov");
  } else {
    RS.list = false;
    RS.qi = j;
    const a = REC.cur.ans[j];
    RS.picks = Array.isArray(a) ? a.slice() : [];
  }
  roundShow();
  $("#qpane").scrollTop = 0;
}

// The overview: every question, answered or not; one is opened with a tap, and the round is handed in here
function overviewShow() {
  const t = RS.t,
    r = REC.cur,
    list = askedQs(t, r),
    done = list.filter((j) => r.ans[j] != null).length;
  document.querySelectorAll("#text .s.chosen").forEach((s) => s.classList.remove("chosen"));
  $("#qpane").innerHTML = `${qnavHtml(list, r, null)}<p class="qnum">Oversigt</p>
    <p class="hint">Tryk på et spørgsmål for at svare eller rette, og aflever, når du er færdig.</p>
    <ol class="qlist">${list
      .map(
        (j, k) =>
          `<li><button class="qrow${r.ans[j] != null ? " done" : ""}" data-j="${j}"><b>${k + 1}</b><span>${esc(t.qs[j].q)}</span><i>${
            r.ans[j] != null ? "Besvaret" : "Mangler"
          }</i></button></li>`
      )
      .join("")}</ol>`;
  qnavBind();
  $("#rfoot").innerHTML = `<span class="count">${done} af ${list.length} besvaret</span><button class="btn primary" id="act">Aflever</button>`;
  $("#act").onclick = () => {
    const left = list.length - done;
    if (left && !confirm(`Du mangler ${left} svar. Aflever alligevel?`)) return;
    roundEnd();
  };
}

function optTap(o) {
  const i = RS.qi,
    q = RS.t.qs[i];
  if (q.kind === "mc") REC.answer(i, o);
  else {
    const p = RS.picks.indexOf(o);
    if (p >= 0) RS.picks.splice(p);
    else RS.picks.push(o);
    const done = RS.picks.length === q.items.length;
    if (done) REC.answer(i, RS.picks.slice());
    else if (REC.cur.ans[i] != null) REC.answer(i, null);
  }
  questionShow();
}

// A tap in the text: a sentence (a click question) or a gap (a cloze text)
function textTap(e) {
  if (!REC.running()) return;
  const gap = e.target.closest(".gap");
  if (gap && RS.phase === "read") return gapMenu(gap);
  const q = RS.phase === "qs" && !RS.list && RS.t.qs[RS.qi];
  if (q && q.kind === "click") {
    const s = e.target.closest(".s");
    if (!s) return;
    REC.answer(RS.qi, +s.dataset.s);
    questionShow();
  }
}

function gapMenu(btn) {
  const g = +btn.dataset.g,
    r = REC.cur,
    q = RS.t.qs[g];
  document.querySelectorAll(".gapmenu").forEach((m) => m.remove());
  if (!r.ord[g]) r.ord[g] = shuffled(q.opts.length);
  REC.ev("q", g, r.ord[g]);
  const m = document.createElement("div");
  m.className = "gapmenu";
  m.innerHTML = r.ord[g].map((o) => `<button data-o="${o}"${r.ans[g] === o ? ' class="sel"' : ""}>${esc(q.opts[o])}</button>`).join("");
  const pane = $("#tpane"),
    b = btn.getBoundingClientRect(),
    p = pane.getBoundingClientRect();
  m.style.top = b.bottom - p.top + pane.scrollTop + 4 + "px";
  m.style.left = Math.max(8, Math.min(b.left - p.left, p.width - 180)) + "px";
  pane.appendChild(m);
  m.onclick = (e) => {
    const o = e.target.closest("button");
    if (!o) return;
    e.stopPropagation();
    REC.answer(g, +o.dataset.o);
    btn.textContent = q.opts[+o.dataset.o];
    btn.classList.add("filled");
    m.remove();
    roundShow();
  };
  setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
}

function roundEnd() {
  roundStop();
  const r = REC.close(true);
  go("#review/" + r.id);
}

function roundQuit() {
  if (!confirm("Afbryd runden? Den gemmes, men tæller ikke med, og teksten er ikke længere ny.")) return;
  roundStop();
  REC.close(false);
  go("#home");
}

// ---------- The clock, the overview's time, the pacer, the scroll
function roundGo() {
  roundStop();
  const tick = () => {
    if (!REC.cur || !$("#clock")) return roundStop();
    const tm = SCORE.times(REC.cur, Date.now());
    $("#clock").textContent = clock(tm.active);
    if (REC.cur.variant === "skim" && RS.phase === "read" && $("#skimfill")) {
      const limit = (RS.t.words / REC.cur.pace) * 60000;
      $("#skimfill").style.width = Math.max(0, 100 - (100 * tm.read) / limit) + "%";
      if (tm.read >= limit) {
        REC.ev("skimEnd");
        toQuestions();
      }
    }
  };
  tick();
  RS.timers.push(setInterval(tick, 250));
  if (REC.cur.variant === "pacer" && RS.phase === "read") pacerStart();
}
function roundStop() {
  if (RS) RS.timers.forEach(clearInterval), (RS.timers = []);
  pacerStop();
}
function cover(on) {
  const c = $("#cover");
  if (c) c.hidden = !on;
  if (on) roundStop();
}
const clock = (ms) => {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};

function scrollNote() {
  const p = $("#tpane"),
    now = Date.now();
  const v = Math.round((1000 * p.scrollTop) / Math.max(1, p.scrollHeight - p.clientHeight));
  clearTimeout(RS.scT);
  if (now - (RS.scAt || 0) >= 1000 && Math.abs(v - (RS.scV ?? -100)) >= 20 && REC.running()) {
    RS.scAt = now;
    RS.scV = v;
    REC.ev("sc", v);
  } else RS.scT = setTimeout(scrollNote, 1000);
}

// The pacer: a mark goes line by line at the chosen speed (words a minute)
let PACE = null;
function pacerLines() {
  const lines = [];
  let top = null;
  for (const w of document.querySelectorAll("#text .w")) {
    if (top == null || Math.abs(w.offsetTop - top) > 4) lines.push([]), (top = w.offsetTop);
    lines[lines.length - 1].push(w);
  }
  return lines;
}
function pacerStart() {
  pacerStop();
  const lines = pacerLines();
  PACE = { lines, i: PACE ? PACE.i : 0, t: null };
  const step = () => {
    document.querySelectorAll("#text .w.pl").forEach((w) => w.classList.remove("pl"));
    if (PACE.i >= lines.length) return;
    const line = lines[PACE.i];
    line.forEach((w) => w.classList.add("pl"));
    const p = $("#tpane");
    const y = line[0].offsetTop - p.clientHeight * 0.3;
    if (Math.abs(p.scrollTop - y) > 8) p.scrollTo({ top: y, behavior: "smooth" });
    PACE.t = setTimeout(() => {
      PACE.i++;
      step();
    }, (line.length / REC.cur.pace) * 60000);
  };
  PACE.t = setTimeout(step, 600);
}
function pacerStop() {
  if (PACE && PACE.t) clearTimeout(PACE.t), (PACE.t = null);
}
function pacerSpeed(d) {
  const r = REC.cur;
  r.pace = Math.max(80, Math.min(600, r.pace + d));
  REC.ev("pace", r.pace);
  $("#wpm").textContent = r.pace;
  if ($("#pacenowv")) $("#pacenowv").textContent = r.pace;
  if ($("#pacefrom")) $("#pacefrom").textContent = "justeret af dig";
  // Kept for the next round: the fixed speed, or, when following your læsetempo, the percentage of it this gives
  const S = settings();
  const lim = PACE_SLIDERS.pacer[r.paceAuto ? "auto" : "fixed"];
  if (!r.paceAuto) S.pacerWpm = Math.max(lim.min, Math.min(lim.max, r.pace));
  else {
    const a = SCORE.autoPace("pacer");
    if (a) S.pacerPct = Math.max(lim.min, Math.min(lim.max, Math.round((r.pace / a.base) * 20) * 5));
  }
  saveSettings(S);
}

// The screen turned or resized across the layouts' border
window.addEventListener("resize", () => {
  if (!RS || !REC.cur || !$("#round") || layoutNow() === RS.lay) return;
  REC.ev("lay", layoutNow());
  const p = $("#tpane"),
    f = p.scrollTop / Math.max(1, p.scrollHeight);
  const keep = PACE ? PACE.i : 0;
  roundStop();
  RS.showText = false;
  roundFrame();
  $("#tpane").scrollTop = f * $("#tpane").scrollHeight;
  if (REC.running()) {
    if (PACE) PACE.i = keep;
    roundGo();
  } else cover(true);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && REC.cur && $("#round") && REC.running()) {
    REC.ev("hid");
    cover(true);
  }
});
