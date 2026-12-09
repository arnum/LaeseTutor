// ---------- On a phone, in the browser: how to put the app on the home screen. There it opens full screen, and on an
// iPhone its data is safe: Safari may clear a website's storage after 7 days without a visit, never a home screen
// app's. On an iPhone the home screen app has its own storage, apart from Safari's, so rounds made in Safari are moved
// by export and import. Android's Chrome offers its own install prompt, which the card's button opens.
const INSTALL = { prompt: null };
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  INSTALL.prompt = e;
  if (document.body.dataset.screen === "home") homeOpen();
});
window.addEventListener("appinstalled", () => {
  INSTALL.prompt = null;
  if (document.body.dataset.screen === "home") homeOpen();
});

const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function phoneOS() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return null;
}

// The card, or "" where it is not needed (a computer, the app already installed, or hidden on the home screen).
// inSettings: the settings' copy, shown even when hidden on the home screen, and with no ✕
function installHtml(inSettings) {
  const os = phoneOS();
  if (!os || isInstalled() || (!inSettings && settings().installHidden)) return "";
  const share = `<svg class="ico" viewBox="0 0 24 24" aria-label="Del"><path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2"/></svg>`;
  let why, how;
  if (os === "ios") {
    why = "Så åbner den som en app i fuld skærm, og din statistik er sikker: i Safari kan iPhonen slette den, hvis du ikke har åbnet siden i en uge.";
    how = `Tryk på <b>Del</b> ${share} (på nyere iPhones under <b>•••</b>), og vælg <b>Føj til hjemmeskærm</b>.`;
  } else {
    why = "Så åbner den som en app i fuld skærm, med sit eget ikon.";
    how = INSTALL.prompt ? "" : `Tryk på menuen <b>⋮</b>, og vælg <b>Føj til startskærm</b> eller <b>Installer app</b>.`;
  }
  const moved =
    os === "ios" && store.get("rounds", []).length
      ? `<p class="sub">Har du lavet runder her i browseren, så eksportér dem under Indstillinger først, og importér dem i appen bagefter. Appen og Safari gemmer hver for sig.</p>`
      : "";
  return `<section class="card install">
    ${inSettings ? "" : `<button class="icon close" id="instx" aria-label="Skjul">✕</button>`}
    <h2>Læg LæseTutor på hjemmeskærmen</h2>
    <p class="sub">${why}</p>
    ${how ? `<p>${how}</p>` : ""}
    ${INSTALL.prompt ? `<button class="btn primary" id="inst">Installér</button>` : ""}
    ${moved}
  </section>`;
}

// The card's buttons; again() draws the screen again afterwards
function bindInstall(again) {
  const x = $("#instx"),
    b = $("#inst");
  if (x)
    x.onclick = () => {
      const S = settings();
      S.installHidden = true;
      saveSettings(S);
      again();
    };
  if (b)
    b.onclick = async () => {
      const p = INSTALL.prompt;
      if (!p) return;
      p.prompt();
      await p.userChoice;
      INSTALL.prompt = null;
      again();
    };
}
