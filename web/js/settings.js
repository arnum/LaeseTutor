// ---------- Settings: the font size, the speeds of the techniques, and the data (export, import, reset)
const FONTS = [0.92, 1, 1.12, 1.26]; // the text's size, times the normal
const DEFAULTS = { font: 1, variant: "normal", filter: { level: "", genre: "" }, pacerWpm: 200, skimWpm: 400, testOnly: false };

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
    <h2>Teknikkerne</h2>
    <div class="row"><span>Tempo: markørens fart</span><span class="stepper"><button class="icon" data-k="pacerWpm" data-d="-10">−</button><b id="pacerWpm">${S.pacerWpm}</b><button class="icon" data-k="pacerWpm" data-d="10">+</button></span><span class="unit">ord/min</span></div>
    <div class="row"><span>Overblik: tid til teksten, svarende til</span><span class="stepper"><button class="icon" data-k="skimWpm" data-d="-25">−</button><b id="skimWpm">${S.skimWpm}</b><button class="icon" data-k="skimWpm" data-d="25">+</button></span><span class="unit">ord/min</span></div>
  </section>
  <section class="card">
    <h2>Statistik</h2>
    <p class="sub">Alt gemmes kun i denne browser (${kb} kB). Eksportér for at have en kopi eller flytte den til en anden enhed.</p>
    <div class="actions left">
      <button class="btn" id="exp">Eksportér</button>
      <label class="btn">Importér<input type="file" id="imp" accept=".json,application/json" hidden></label>
      <button class="btn danger" id="reset">Nulstil statistik</button>
    </div>
    <p class="sub" id="msg"></p>
  </section>
  ${installHtml(true)}
  <section class="card"><p class="sub">LæseTutor · udgave ${APP_BUILD} · ${TEXTBANK.length} tekster</p></section>`;
  bindInstall(settingsOpen);
  $("#fonts").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    S.font = +b.dataset.i;
    saveSettings(S);
    settingsOpen();
  };
  main.querySelectorAll(".stepper .icon").forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.k;
        S[k] = Math.max(80, Math.min(900, S[k] + +b.dataset.d));
        saveSettings(S);
        $("#" + k).textContent = S[k];
      })
  );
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
