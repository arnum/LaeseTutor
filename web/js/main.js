// ---------- The app: the screens (by the address's #) and the home screen
const $ = (s) => document.querySelector(s);
let main;

const layoutNow = () => (window.innerWidth >= 900 ? "split" : "tabs");
// Navigation is buttons, never links: any element with data-go="#screen" goes there (one listener, in main below)
const topBar = (title) =>
  `<header class="top"><button class="btn back" data-go="#home">‹ Forsiden</button><h1>${esc(title)}</h1></header>`;
// The home screen's tiles' icons: drawn in the accent colour, one stroke width
const ICONS = {
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>`,
  stats: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18M6 20v-6M11 20V6M16 20v-9M21 20V9"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h10M17 7h4M3 17h4M11 17h10"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>`,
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
  <header class="hero"><img src="icon.svg" alt=""><div><h1>LæseTutor</h1><p class="sub">Øv til læseprøven, fem minutter ad gangen</p></div></header>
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
  <nav class="tiles">
    ${tile("#search", "search", "Søg", "Find ord hurtigt i en tekst, du har læst")}
    ${tile("#stats", "stats", "Statistik", nm ? `Dit normale: <b>${Math.round(nm.med)}</b> ord/min, typisk ${Math.round(nm.lo)}–${Math.round(nm.hi)}` : `Dit normale vises efter ${SCORE.NORMAL_MIN} tekster`)}
    ${tile("#settings", "settings", "Indstillinger", "Skrift, tempo og dine data")}
  </nav>`;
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
