// ---------- The app: the screens (by the address's #) and the home screen
const $ = (s) => document.querySelector(s);
let main;

const layoutNow = () => (window.innerWidth >= 900 ? "split" : "tabs");
const topBar = (title) =>
  `<header class="top"><a href="#home" class="back" aria-label="Forsiden">←</a><h1>${esc(title)}</h1></header>`;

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
  if (h === "#settings") return settingsOpen();
  if (h === "#search") return searchOpen();
  homeOpen();
}

// A new round with the chosen technique; a round in progress is ended first (it is kept, and does not count)
function newRound() {
  const S = settings();
  const cur = store.get("current");
  if (cur) {
    if (!confirm("Du har en runde i gang. Afbryde den og starte en ny?")) return;
    REC.resume();
    REC.close(false);
  }
  if (!TX.unread(S.filter).length && TX.unread().length) {
    if (!confirm("Der er ingen ulæste tekster, der passer til dit valg. Læse en tekst igen? Den tæller ikke med i målingen."))
      return;
  }
  PACE = null;
  if (!roundNew(S.variant)) alert("Der er ingen tekster, der passer til dit valg.");
}

function homeOpen() {
  const S = settings(),
    cur = store.get("current");
  const unreadAll = TX.unread().length,
    unread = TX.unread(S.filter).length;
  const firsts = SCORE.firsts(),
    nm = SCORE.normal(firsts.map((x) => x.eff));
  let warn = "";
  if (!unreadAll)
    warn = `Alle ${TEXTBANK.length} tekster er læst. Nye runder tæller ikke med i målingen, før der kommer flere tekster.`;
  else if (unreadAll <= TEXT_WARN)
    warn = `Kun ${unreadAll} ulæste ${unreadAll === 1 ? "tekst" : "tekster"} tilbage. Bed om flere tekster i god tid: en tekst tæller kun med første gang, du læser den.`;
  const chip = (group, val, label, on) => `<button class="chip${on ? " on" : ""}" data-g="${group}" data-v="${val}">${esc(label)}</button>`;
  main.innerHTML = `
  <header class="top home"><h1>LæseTutor</h1>
    <nav><a href="#stats">Statistik</a><a href="#settings" aria-label="Indstillinger">Indstillinger</a></nav></header>
  ${cur && TX.get(cur.text) ? `<section class="card banner"><p>Du har en runde i gang: <b>${esc(TX.get(cur.text).title)}</b></p>
    <div class="actions left"><button class="btn primary" id="cont">Fortsæt</button><button class="btn" id="drop">Afbryd</button></div></section>` : ""}
  ${warn ? `<section class="card warn"><p>${warn}</p></section>` : ""}
  <section class="card">
    <h2>Ny runde</h2>
    <div class="chips" id="variant">${Object.entries(VARIANTS).map(([k, v]) => chip("variant", k, v.name, S.variant === k)).join("")}</div>
    <p class="sub">${esc(VARIANTS[S.variant].about)}</p>
    <div class="filters">
      <div class="chips small">${chip("level", "", "Alle niveauer", !S.filter.level)}${[1, 2, 3].map((l) => chip("level", l, LEVELS[l], +S.filter.level === l)).join("")}</div>
      <div class="chips small">${chip("genre", "", "Alle typer", !S.filter.genre)}${Object.entries(GENRES).map(([k, v]) => chip("genre", k, v, S.filter.genre === k)).join("")}</div>
    </div>
    <button class="btn primary big" id="new">Start</button>
    <p class="sub">Ulæste tekster: ${unread}${S.filter.level || S.filter.genre ? ` af dit valg (${unreadAll} i alt)` : ` af ${TEXTBANK.length}`}</p>
  </section>
  <section class="card">
    <h2>Søg</h2>
    <p class="sub">Find ord i en tekst, du har læst, så hurtigt du kan. Det træner at finde svarene i teksten.</p>
    <button class="btn" id="search">Søg-øvelse</button>
  </section>
  <section class="card">
    <h2>Dit normale</h2>
    <p>${nm ? `Effektivt tempo <b>${Math.round(nm.med)}</b> ord/min, typisk ${Math.round(nm.lo)}–${Math.round(nm.hi)} (dine seneste ${nm.n} nye tekster). <a href="#stats">Statistik</a>` : `Når du har læst ${SCORE.NORMAL_MIN} tekster, står dit normale her.`}</p>
  </section>`;
  main.querySelectorAll(".chip").forEach(
    (b) =>
      (b.onclick = () => {
        const g = b.dataset.g,
          v = b.dataset.v;
        if (g === "variant") S.variant = v;
        else S.filter[g] = v;
        saveSettings(S);
        homeOpen();
      })
  );
  $("#new").onclick = newRound;
  $("#search").onclick = () => go("#search");
  if ($("#cont")) $("#cont").onclick = () => go("#round");
  if ($("#drop"))
    $("#drop").onclick = () => {
      if (!confirm("Afbryd runden? Den gemmes, men tæller ikke med, og teksten er ikke længere ny.")) return;
      REC.resume();
      REC.close(false);
      homeOpen();
    };
}

window.addEventListener("hashchange", route);
window.addEventListener("DOMContentLoaded", () => {
  main = $("#main");
  dataUpgrade();
  applyFont(settings());
  route();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
});
