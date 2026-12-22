// ---------- The app: the screens (by the address's #) and the home screen
const $ = (s) => document.querySelector(s);
let main;

const layoutNow = () => (window.innerWidth >= 900 ? "split" : "tabs");
// Navigation is buttons, never links: any element with data-go="#screen" goes there (one listener, in main below)
const topBar = (title) =>
  `<header class="top"><button class="btn back" data-go="#home" aria-label="Forsiden" title="Forsiden">${ICONS.back}</button><h1>${esc(title)}</h1></header>`;
// The home screen's tiles' icons: drawn in the accent colour, one stroke width
const ICONS = {
  choose: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h10M17 7h4M3 17h4M11 17h10"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>`,
  next: `<svg class="inl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`,
  back: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`,
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>`,
  stats: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18M6 20v-6M11 20V6M16 20v-9M21 20V9"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9,9.9L21.6,10.4L21.6,13.6L18.9,14.1A7.2,7.2 0 0 1 18.4,15.4L18.4,15.4L19.9,17.6L17.6,19.9L15.4,18.4A7.2,7.2 0 0 1 14.1,18.9L14.1,18.9L13.6,21.6L10.4,21.6L9.9,18.9A7.2,7.2 0 0 1 8.6,18.4L8.6,18.4L6.4,19.9L4.1,17.6L5.6,15.4A7.2,7.2 0 0 1 5.1,14.1L5.1,14.1L2.4,13.6L2.4,10.4L5.1,9.9A7.2,7.2 0 0 1 5.6,8.6L5.6,8.6L4.1,6.4L6.4,4.1L8.6,5.6A7.2,7.2 0 0 1 9.9,5.1L9.9,5.1L10.4,2.4L13.6,2.4L14.1,5.1A7.2,7.2 0 0 1 15.4,5.6L15.4,5.6L17.6,4.1L19.9,6.4L18.4,8.6A7.2,7.2 0 0 1 18.9,9.9Z"/><circle cx="12" cy="12" r="3"/></svg>`,
};
const tile = (to, icon, label, sub) =>
  `<button class="tile" data-go="${to}">${ICONS[icon]}<b>${esc(label)}</b><span>${sub}</span></button>`;

function go(h) {
  if (location.hash === h) route();
  else location.hash = h;
}

function route() {
  const h = location.hash || "#home";
  // leaving a round: it stops and waits (on the home screen) until you go on
  if (h !== "#round" && REC.cur) {
    if (REC.running()) REC.ev("p");
    roundStop();
    REC.cur = null;
    RS = null;
  }
  SR = h === "#search" ? SR : null;
  document.body.dataset.screen = h.slice(1).split("/")[0];
  if (h === "#round") return roundOpen();
  if (h.startsWith("#review/")) return reviewOpen(h.slice(8));
  if (h === "#stats") return statsOpen();
  if (h === "#debug") return debugOpen();
  if (h === "#settings") return settingsOpen();
  if (h === "#search") return searchOpen();
  if (h === "#setup") return setupOpen();
  homeOpen();
}

// A new round with the chosen technique; a round in progress is ended first (it is kept, and does not count)
function newRound() {
  const S = settings();
  const cur = store.get("current");
  if (cur && !confirm("Du har en runde i gang. Afbryde den og starte en ny?")) return;
  if (!TX.unread(S.filter).length && TX.unread().length) {
    if (!confirm("Der er ingen ulæste tekster, der passer til dit valg. Læse en tekst igen? Den tæller ikke med i målingen."))
      return;
  }
  if (cur) {
    REC.resume();
    REC.close(false);
  }
  PACE = null;
  if (!roundNew(S.variant)) alert("Der er ingen tekster, der passer til dit valg.");
}

// The home screen fits one phone screen: the round in progress, a new round with your last choices (they are
// changed on their own screen, #setup), a tile for Søg and Statistik, and the settings' gear at the top
function homeOpen() {
  const S = settings(),
    cur = store.get("current"),
    busy = !!(cur && TX.get(cur.text));
  const unreadAll = TX.unread().length,
    unread = TX.unread(S.filter).length;
  const firsts = SCORE.firsts(),
    nm = SCORE.normal(firsts.map((x) => x.eff));
  let warn = "";
  if (!unreadAll)
    warn = `Alle tekster fra ${LEVELS[LEVEL_MIN]} og op er læst. Nye runder tæller ikke med i målingen, før der kommer flere tekster.`;
  else if (unreadAll <= TEXT_WARN)
    warn = `Kun ${unreadAll} ulæste ${unreadAll === 1 ? "tekst" : "tekster"} tilbage. Bed om flere i god tid: en tekst tæller kun første gang.`;
  const choice = [VARIANTS[S.variant].name, levelName(S.filter.level), S.filter.genre ? GENRES[S.filter.genre] : "", S.testOnly ? "Som i prøven" : ""]
    .filter(Boolean)
    .join(" · ");
  main.innerHTML = `
  <header class="hero"><img src="icon.svg" alt=""><div><h1>LæseTutor</h1><p class="sub">Øv til læseprøven, fem minutter ad gangen</p></div>
    <button class="btn gear" data-go="#settings" aria-label="Indstillinger" title="Indstillinger">${ICONS.settings}</button></header>
  ${installHtml()}
  ${busy ? `<section class="card banner"><p>Du har en runde i gang: <b>${esc(TX.get(cur.text).title)}</b></p>
    <div class="actions left"><button class="btn primary" id="cont">Fortsæt</button><button class="btn" id="drop">Afbryd</button></div></section>` : ""}
  ${warn ? `<section class="card warn"><p>${warn}</p></section>` : ""}
  <section class="card">
    <button class="nrhead" data-go="#setup" aria-label="Ny runde: ${esc(choice)}. Vælg teknik, niveau og teksttype"><span class="nrtext"><span class="nrtitle">Ny runde</span><span class="sub">${esc(choice)} · ${unread} ulæste${S.filter.level || S.filter.genre ? ` af ${unreadAll}` : ""}</span></span>
      <span class="nric" aria-hidden="true">${ICONS.choose}</span></button>
    <button class="btn ${busy ? "" : "primary "}big" id="new">Start</button>
  </section>
  <nav class="tiles">
    ${tile("#search", "search", "Søg", "Find ord hurtigt")}
    ${tile("#stats", "stats", "Statistik", nm ? `Dit normale: <b>${Math.round(nm.med)}</b> ord/min` : "Dine tal og fremskridt")}
  </nav>`;
  bindInstall(homeOpen);
  $("#new").onclick = newRound;
  if ($("#cont")) $("#cont").onclick = () => go("#round");
  if ($("#drop"))
    $("#drop").onclick = () => {
      if (!confirm("Afbryd runden? Den gemmes, men tæller ikke med, og teksten er ikke længere ny.")) return;
      REC.resume();
      REC.close(false);
      homeOpen();
    };
}

// The level's name for the home screen: "Efter evne (Middel)" when it follows your understanding
function levelName(lv) {
  if (lv === "auto") return `${LEVEL_AUTO} (${LEVELS[TX.auto().level]})`;
  return lv ? LEVELS[lv] : "";
}

// The next round's choices, one section each: the technique, the level, the kind of text. Each level and kind says
// how many unread texts it has (with the other choice as it is). Kept in the settings, so Start on the home screen
// uses them.
function setupOpen() {
  const S = settings(),
    f = S.filter,
    au = TX.auto(f.genre),
    A = SCORE.ABILITY;
  const n = (level, genre) => TX.unread({ level, genre }).length;
  const on = (a, b) => String(a) === String(b);
  const row = (g, v, label, sub, count, cur) =>
    `<button class="choice${on(v, cur) ? " on" : ""}" role="radio" aria-checked="${on(v, cur)}" data-g="${g}" data-v="${v}"><span class="cl"><b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</span>${count == null ? "" : `<span class="cn">${count} ulæste</span>`}</button>`;
  const seg = (v, label, sub) =>
    `<button class="${on(v, f.level) ? "on" : ""}" role="radio" aria-checked="${on(v, f.level)}" data-g="level" data-v="${v}" title="${n(v, f.genre)} ulæste"><b>${esc(label)}</b><span>${esc(sub)}</span></button>`;
  const chip = (v, label, about) =>
    `<button class="chip${on(v, f.level) ? " on" : ""}" role="radio" aria-checked="${on(v, f.level)}" data-g="level" data-v="${v}" title="${esc(about)}">${esc(label)} <span>${n(v, f.genre)}</span></button>`;
  const pct = (x) => Math.round(x * 100) + " %";
  const autoNow = `Nu: ${LEVELS[au.level]}`;
  main.innerHTML = `${topBar("Ny runde")}
  <section class="card">
    <h2>Teknik</h2>
    <div class="choices" role="radiogroup" aria-label="Teknik">${Object.entries(VARIANTS)
      .map(([k, v]) => row("variant", k, v.name, v.about, null, S.variant))
      .join("")}</div>
    ${S.variant === "pacer" || S.variant === "skim" ? paceSlider(S.variant, S) : ""}
    ${S.variant === "skim" ? `<p class="sub">Lukkede tekster læses som Normal.</p>` : ""}
  </section>
  <section class="card">
    <h2>Niveau</h2>
    <div role="radiogroup" aria-label="Niveau">
      <div class="seg">${seg("auto", LEVEL_AUTO, autoNow)}${Object.keys(LEVELS)
        .filter((l) => +l >= LEVEL_MIN)
        .map((l) => seg(l, LEVELS[l], +l === LEVEL_TEST ? "som prøven" : `${n(l, f.genre)} ulæste`))
        .join("")}</div>
      <div class="chips small levelx">${chip("1", LEVELS[1], "Lettere end prøven")}${chip("", "Alle", `${LEVELS[LEVEL_MIN]} og op`)}</div>
    </div>
    <p class="sub">${esc(LEVEL_AUTO)} vælger sværere tekster, når du forstår ${pct(A.up)} eller mere i ${A.n} runder, og lettere ved ${pct(A.down)} eller mindre. Tempo og Overblik tæller ikke med.${
      au.readAll ? ` ${esc(LEVELS[au.want])} er læst, så du får ${esc(LEVELS[au.level])}.` : ""
    }</p>
  </section>
  <section class="card">
    <h2>Teksttype</h2>
    <div class="choices" role="radiogroup" aria-label="Teksttype">${row("genre", "", "Alle typer", "Skiftevis", n(f.level, ""), f.genre)}${Object.entries(GENRES)
      .map(([k, v]) => row("genre", k, v, GENRE_ABOUT[k], n(f.level, k), f.genre))
      .join("")}</div>
  </section>
  <section class="card">
    <h2>Spørgsmål</h2>
    <div class="choices" role="radiogroup" aria-label="Spørgsmål">${row("test", "", "Alle spørgsmål", "Også klik i teksten, ordforklaringer og viden udefra", null, S.testOnly ? "1" : "")}${row(
      "test",
      "1",
      "Som i prøven",
      "Kun det, teksten selv svarer på",
      null,
      S.testOnly ? "1" : ""
    )}</div>
  </section>
  <div class="startbar"><button class="btn primary big" id="start">Start</button>
    <p class="sub">${n(f.level, f.genre)} ulæste</p></div>`;
  main.querySelectorAll("[data-g]").forEach(
    (b) =>
      (b.onclick = () => {
        const g = b.dataset.g,
          v = b.dataset.v;
        if (g === "variant") S.variant = v;
        else if (g === "test") S.testOnly = v === "1";
        else S.filter[g] = v;
        saveSettings(S);
        const y = window.scrollY;
        setupOpen();
        window.scrollTo(0, y);
      })
  );
  if (S.variant === "pacer" || S.variant === "skim") bindPaceSlider(S.variant, S);
  $("#start").onclick = newRound;
}

window.addEventListener("hashchange", route);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]");
  if (b) go(b.dataset.go);
});
window.addEventListener("DOMContentLoaded", () => {
  main = $("#main");
  dataUpgrade();
  applyFont(settings());
  route();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
});
