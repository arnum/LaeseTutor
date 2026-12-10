// ---------- Settings: the font size, the speeds of the techniques, and the data (export, import, reset)
const FONTS = [0.92, 1, 1.12, 1.26]; // the text's size, times the normal
const DEFAULTS = { font: 1, variant: "normal", filter: { level: "auto", genre: "" }, pacerWpm: 200, skimWpm: 400, paceAuto: false, testOnly: false, pacerPct: SCORE.PACE_PCT.pacer, skimPct: SCORE.PACE_PCT.skim };
// The sliders: the fixed speed (words a minute) and, when following your læsetempo, the percentage of it
const SLIDERS = {
  pacerWpm: { min: 80, max: 600, step: 10, label: "Tempo: markørens fart", unit: "ord/min" },
  skimWpm: { min: 100, max: 900, step: 25, label: "Overblik: tid til teksten, svarende til", unit: "ord/min" },
  pacerPct: { min: 100, max: 200, step: 5, label: "Tempo: markørens fart", unit: "% af dit læsetempo" },
  skimPct: { min: 120, max: 400, step: 10, label: "Overblik: tid til teksten, svarende til", unit: "% af dit læsetempo" },
};
const slider = (k, v) => {
  const d = SLIDERS[k];
  return `<label class="slide"><span>${d.label}: <b id="${k}">${v}</b> ${d.unit}</span><input type="range" data-k="${k}" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}"></label>`;
};

// The speed Tempo or Overblik uses now: your own (from your normal læsetempo) when chosen and there is a normal yet,
// else the fixed one set here
function paceNow(variant, S = settings()) {
  const a = S.paceAuto ? SCORE.autoPace(variant, variant === "pacer" ? S.pacerPct : S.skimPct) : null;
  if (a) return { wpm: a.wpm, auto: true, base: a.base, pct: a.pct };
  return { wpm: variant === "pacer" ? S.pacerWpm : S.skimWpm, auto: false, waiting: !!S.paceAuto };
}
function paceText(variant, p) {
  if (p.auto) return `${p.wpm} ord/min, ${p.pct} % af dit læsetempo (${p.base})`;
  if (p.waiting) return `${p.wpm} ord/min, fast, til du har et læsetempo (3 tekster, ikke lukkede)`;
  return `${p.wpm} ord/min, fast`;
}

function settings() {
  const s = store.get("settings", {});
  return { ...DEFAULTS, ...s, filter: { ...DEFAULTS.filter, ...(s.filter || {}) } };
}
function saveSettings(s) {
  store.set("settings", s);
  applyFont(s);
}
function applyFont(s) {
  document.documentElement.style.setProperty("--fs", FONTS[s.font] || 1);
}

function settingsOpen() {
  const S = settings();
  const kb = Math.round(dataUsed() / 1024);
  main.innerHTML = `${topBar("Indstillinger")}
  <section class="card">
    <h2>Skriftstørrelse</h2>
    <div class="chips" id="fonts">${FONTS.map((f, i) => `<button class="chip${S.font === i ? " on" : ""}" data-i="${i}" style="font-size:${f}em">Aa</button>`).join("")}</div>
  </section>
  <section class="card">
    <h2>Teknikkerne: fart</h2>
    <div class="choices" role="radiogroup" aria-label="Fart">${[
      ["", "Fast fart", "Du vælger ord pr. minut."],
      ["1", "Følg mit læsetempo", "En procentdel af dit læsetempo, så farten følger med, når du bliver hurtigere."],
    ]
      .map(
        ([v, label, sub]) =>
          `<button class="choice${(v === "1") === !!S.paceAuto ? " on" : ""}" role="radio" aria-checked="${(v === "1") === !!S.paceAuto}" data-pa="${v}"><span class="cl"><b>${label}</b>${sub ? `<span>${sub}</span>` : ""}</span></button>`
      )
      .join("")}</div>
    ${(S.paceAuto ? ["pacerPct", "skimPct"] : ["pacerWpm", "skimWpm"]).map((k) => slider(k, S[k])).join("")}
    <p class="sub" id="pacenow">Nu: Tempo ${esc(paceText("pacer", paceNow("pacer", S)))}. Overblik ${esc(paceText("skim", paceNow("skim", S)))}.</p>
  </section>
  <section class="card">
    <h2>Statistik</h2>
    <p class="sub">Gemt kun i denne browser (${kb} kB). Eksportér for at have en kopi eller flytte til en anden enhed.</p>
    <div class="actions left">
      <button class="btn" id="exp">Eksportér</button>
      <label class="btn">Importér<input type="file" id="imp" accept=".json,application/json" hidden></label>
      <button class="btn danger" id="reset">Nulstil statistik</button>
    </div>
    <p class="sub" id="msg"></p>
  </section>
  ${fakeHtml()}
  ${installHtml(true)}
  <section class="card"><p class="sub">LæseTutor · udgave ${APP_BUILD} · ${TEXTBANK.length} tekster</p></section>`;
  bindInstall(settingsOpen);
  bindFake();
  main.querySelectorAll("[data-pa]").forEach(
    (b) =>
      (b.onclick = () => {
        S.paceAuto = b.dataset.pa === "1";
        saveSettings(S);
        const y = window.scrollY;
        settingsOpen();
        window.scrollTo(0, y);
      })
  );
  $("#fonts").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    S.font = +b.dataset.i;
    saveSettings(S);
    settingsOpen();
  };
  main.querySelectorAll("input[type=range]").forEach((el) => {
    const k = el.dataset.k;
    el.oninput = () => {
      S[k] = +el.value;
      $("#" + k).textContent = S[k];
      $("#pacenow").textContent = `Nu: Tempo ${paceText("pacer", paceNow("pacer", S))}. Overblik ${paceText("skim", paceNow("skim", S))}.`;
    };
    el.onchange = () => saveSettings(S);
  });
  $("#exp").onclick = () => {
    const blob = new Blob([JSON.stringify(dataExport())], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `laesetutor-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#imp").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const n = dataImport(JSON.parse(await f.text()));
      $("#msg").textContent = `Importeret: ${n.rounds || 0} nye runder, ${n.drills || 0} nye søg-øvelser.`;
    } catch (err) {
      $("#msg").textContent = err.message;
    }
  };
  $("#reset").onclick = () => {
    if (!confirm("Slette alle runder og søg-øvelser? Eksportér først, hvis du vil have en kopi.")) return;
    dataReset();
    REC.cur = null;
    $("#msg").textContent = "Statistikken er nulstillet.";
  };
}
