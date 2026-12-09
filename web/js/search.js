// ---------- The search drill: find words in a text you have read, as fast as you can (scanning, as when a question
// asks for something that stands in the text). A drill's record: each word, the time it took and the wrong taps.
const SEARCH_N = 10;
let SR = null;
const bare = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

// The words to find: names, numbers and long words that stand once in the text, not first in a sentence
function searchTargets(t) {
  const toks = [];
  let wi = 0;
  for (const s of TX.sentences(t)) {
    let first = true;
    for (const part of s.split(/(\{\{[^{}]+\}\})/)) {
      if (part.startsWith("{{")) continue;
      for (const w of part.split(/\s+/).filter(Boolean)) toks.push({ w: bare(w), wi: wi++, first }), (first = false);
    }
  }
  const count = {};
  toks.forEach((x) => (count[x.w] = (count[x.w] || 0) + 1));
  const good = (x, n) => x.w && count[x.w] === 1 && (/\d/.test(x.w) || (/^\p{Lu}/u.test(x.w) && !x.first) || x.w.length >= n);
  let pool = toks.filter((x) => good(x, 9));
  if (pool.length < SEARCH_N) pool = toks.filter((x) => good(x, 7));
  return shuffled(pool.length)
    .slice(0, SEARCH_N)
    .map((i) => pool[i]);
}

function searchOpen() {
  const ids = [...new Set(store.get("rounds", []).map((r) => r.text))].filter((id) => TX.get(id));
  if (!ids.length) {
    main.innerHTML = `${topBar("Søg")}<section class="card"><p>Søg-øvelsen bruger tekster, du har læst. Læs en tekst først.</p></section>`;
    return;
  }
  const t = TX.get(ids[Math.floor(Math.random() * ids.length)]);
  const targets = searchTargets(t);
  SR = {
    t,
    targets,
    k: 0,
    at: Date.now(),
    miss: 0,
    away: false,
    rec: { id: "s" + Date.now().toString(36), kind: "search", v: DATA_V, build: APP_BUILD, text: t.id, rev: t.rev,
      start: Date.now(), layout: layoutNow(), font: settings().font, targets: [] },
  };
  main.innerHTML = `
  <div class="round search tabs">
    <header class="rbar"><button class="icon" id="squit" aria-label="Stop">✕</button>
      <span class="find">Find: <b id="target"></b></span><span class="clock" id="sk"></span></header>
    <div class="panes"><section class="pane tpane" id="tpane"><div class="text" id="text">${textHtml(t, {
      gapText: (g) => t.qs[g].opts[0],
    })}</div></section></div>
  </div>`;
  $("#squit").onclick = () => go("#home");
  $("#text").onclick = searchTap;
  searchShow();
}

function searchShow() {
  const x = SR.targets[SR.k];
  $("#target").textContent = x.w;
  $("#sk").textContent = `${SR.k + 1} af ${SR.targets.length}`;
  SR.at = Date.now();
  SR.miss = 0;
  SR.away = false;
}

function searchTap(e) {
  const w = e.target.closest(".w");
  if (!w || !SR) return;
  const x = SR.targets[SR.k];
  if (+w.dataset.w !== x.wi) {
    SR.miss++;
    flash(w, "no");
    return;
  }
  flash(w, "yes");
  SR.rec.targets.push({ w: x.w, wi: x.wi, ms: Date.now() - SR.at, miss: SR.miss, away: SR.away || undefined });
  SR.k++;
  if (SR.k < SR.targets.length) return searchShow();
  SR.rec.end = Date.now();
  const drills = store.get("drills", []);
  drills.push(SR.rec);
  store.set("drills", drills);
  searchResult(SR.rec);
  SR = null;
}

function flash(el, how) {
  el.classList.add(how);
  setTimeout(() => el.classList.remove(how), 450);
}

// How the drill went (SCORE.drill), and where it lies among your drills before it
function searchResult(d) {
  const s = SCORE.drill(d);
  const before = store
    .get("drills", [])
    .filter((x) => x.id !== d.id)
    .map((x) => SCORE.drill(x))
    .sort((a, b) => a.start - b.start)
    .map((x) => x.med)
    .filter((x) => x != null)
    .slice(-SCORE.NORMAL_N);
  const nm = SCORE.normal(before);
  const sec = (ms) => r1(ms == null ? null : ms / 1000);
  let place;
  if (s.med == null) place = "Siden var skjult under hele øvelsen, så den tæller ikke med.";
  else if (before.length < SCORE.NORMAL_MIN)
    place = `Når du har lavet ${SCORE.NORMAL_MIN} øvelser, kan du se, hvordan en øvelse ligger i forhold til dine andre.`;
  else place = `Hurtigere end ${SCORE.place(s.med, before, true)} af dine ${before.length} øvelser før denne.`;
  main.innerHTML = `${topBar("Søg")}
  <section class="card result">
    <p class="big">${sec(s.med)} sek. pr. ord</p>
    <p class="sub">${s.n} ord · ${s.miss} forkerte tryk${s.text ? ` · ${esc(s.text.title)}` : ""}</p>
    <p class="place">${place}</p>
    ${nm ? `<p class="sub">Dit normale: ${sec(nm.med)} sek. pr. ord, typisk ${sec(nm.lo)}–${sec(nm.hi)}.</p>` : ""}
  </section>
  <div class="actions"><button class="btn primary" id="again">Igen</button><button class="btn" data-go="#stats">Statistik</button><button class="btn" id="home">Forsiden</button></div>`;
  $("#again").onclick = () => (location.hash === "#search" ? searchOpen() : go("#search"));
  $("#home").onclick = () => go("#home");
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden && SR) SR.away = true;
});
