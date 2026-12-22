// ---------- Settings: the font size, the speeds of the techniques, and the data (export, import, reset)
const FONTS = [0.92, 1, 1.12, 1.26]; // the text's size, times the normal
const DEFAULTS = { font: 1, variant: "normal", filter: { level: "auto", genre: "" }, pacerWpm: 200, skimWpm: 400, testOnly: false, pacerPct: SCORE.PACE_PCT.pacer, skimPct: SCORE.PACE_PCT.skim };

// The speed of Tempo and Overblik. Once you have a læsetempo (3 first readings at your own pace, not cloze texts), it
// follows it: a percentage set by you; before that, a fixed speed in words a minute. The system picks which; the
// slider by the technique (on the new round's screen) sets the one in use.
function paceNow(variant, S = settings()) {
  const a = SCORE.autoPace(variant, variant === "pacer" ? S.pacerPct : S.skimPct);
  if (a) return { wpm: a.wpm, auto: true, base: a.base, pct: a.pct };
  return { wpm: variant === "pacer" ? S.pacerWpm : S.skimWpm, auto: false };
}
// The slider for a technique's speed: Tempo in % of your læsetempo (or ord/min before you have one); Overblik as the
// share of your normal reading time it gives (stored as the speed's %, 100/share), or ord/min before
const PACE_SLIDERS = {
  pacer: {
    auto: { min: 70, max: 200, step: 5, get: (S) => S.pacerPct, set: (S, v) => (S.pacerPct = v), fmt: (v) => `${v} % af dit læsetempo` },
    fixed: { min: 80, max: 600, step: 10, get: (S) => S.pacerWpm, set: (S, v) => (S.pacerWpm = v), fmt: (v) => `${v} ord/min` },
  },
  skim: {
    auto: {
      min: 20, max: 80, step: 5,
      get: (S) => Math.round(10000 / S.skimPct / 5) * 5,
      set: (S, v) => (S.skimPct = Math.round(10000 / v)),
      fmt: (v) => `${v} % af din normale læsetid`,
    },
    fixed: { min: 100, max: 900, step: 25, get: (S) => S.skimWpm, set: (S, v) => (S.skimWpm = v), fmt: (v) => `tid svarende til ${v} ord/min` },
  },
};
function paceSlider(variant, S) {
  const p = paceNow(variant, S),
    d = PACE_SLIDERS[variant][p.auto ? "auto" : "fixed"],
    v = d.get(S);
  const now = p.auto ? ` · ${p.wpm} ord/min` : " · indtil du har læst 3 tekster";
  return `<label class="slide pace"><span>Fart: <b id="pacev">${esc(d.fmt(v))}</b><span id="pacew">${esc(now)}</span></span><input type="range" id="pacesl" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}"></label>`;
}
function bindPaceSlider(variant, S) {
  const el = $("#pacesl");
  if (!el) return;
  const auto = paceNow(variant, S).auto,
    d = PACE_SLIDERS[variant][auto ? "auto" : "fixed"];
  el.oninput = () => {
    d.set(S, +el.value);
    $("#pacev").textContent = d.fmt(+el.value);
    if (auto) $("#pacew").textContent = ` · ${paceNow(variant, S).wpm} ord/min`;
  };
  el.onchange = () => saveSettings(S);
}

function settings() {
  const s = store.get("settings", {});
  // One-time steps for settings saved by an older build (sv: the settings' version)
  if (!s.sv) {
    if (s.filter && s.filter.level === "") s.filter.level = "auto"; // "Alle" was the old default, not a choice
    s.sv = 1;
    if (Object.keys(s).length > 1) store.set("settings", s);
  }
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
    <h2>Dine data</h2>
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
  $("#fonts").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    S.font = +b.dataset.i;
    saveSettings(S);
    settingsOpen();
  };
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
      const n = dataImport(dataParse(await f.text()));
      $("#msg").textContent = `Importeret: ${n.rounds || 0} nye runder, ${n.drills || 0} nye søg-øvelser.${n.bad ? ` ${n.bad} ødelagte er sprunget over.` : ""}`;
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
