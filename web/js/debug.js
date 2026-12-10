// ---------- The model, on your rounds (#debug): a proposal for taking the mix of texts out of the effective speed
// (SCORE.fit). Reached from the bottom of Statistik. It stores nothing and changes no other screen.
let DBG = { lamT: 300, lamF: 0.5 };

const DBG_AXES = { genre: "Teksttype", level: "Niveau", variant: "Teknik", test: "Spørgsmål" };
const dbgName = (ax, k) =>
  ax === "genre" ? GENRES[k] : ax === "level" ? LEVELS[k] : ax === "variant" ? VARIANTS[k]?.name || k : k === "test" ? "Som i prøven" : "Alle spørgsmål";
const pct = (f) => (f >= 1 ? "+" : "−") + Math.round(Math.abs(f - 1) * 100) + " %";

function debugOpen() {
  const head = `<header class="top"><button class="btn back" data-go="#stats" aria-label="Statistik" title="Statistik">${ICONS.back}</button><h1>Model (forsøg)</h1></header>`;
  const f = SCORE.fit(DBG);
  if (!f.factors) {
    main.innerHTML = `${head}<section class="card"><p>Modellen kræver mindst 6 første læsninger med et effektivt tempo. Du har ${f.n}.</p></section>${dbgIntro(SCORE.introCompare())}`;
    dbgIntroHover();
    return;
  }
  const rows = f.rows,
    raw = rows.map((s) => s.eff);
  const nmRaw = SCORE.normal(raw),
    nmAdj = SCORE.normal(f.adj);
  const lev = f.level[f.level.length - 1],
    scale = [...raw, ...f.adj, ...f.level.map((l) => l.hi)];

  main.innerHTML = `${head}
  <section class="card">
    <p>Et forslag til, hvordan effektivt tempo kan renses for blandingen af tekster: hver runde regnes om til en <b>standardrunde</b> (Fagtekst, Middel, Normal, alle spørgsmål, ${f.length.words} ord), så en let tekst ikke puster tallet op. Regnet på dine runder lige nu. Intet gemmes, og statistikken er som før.</p>
    <p class="sub">${f.n} første læsninger${f.dropped ? ` (${f.dropped} uden forståelse er udeladt)` : ""} · modellen bruger svarende til ${r1(f.edf)} tal · det, der svinger fra runde til runde: ±${Math.round((f.spread - 1) * 100)} %</p>
    <div class="dbgctl">
      <label>Hvor glat dit niveau er <input type="range" id="lamT" min="0" max="4" step="0.25" value="${Math.log10(DBG.lamT)}"><b>${r0(DBG.lamT)}</b></label>
      <label>Hvor forsigtige faktorerne er <input type="range" id="lamF" min="-1" max="2" step="0.25" value="${Math.log10(DBG.lamF)}"><b>${r1(DBG.lamF)}</b></label>
    </div>
    <p class="sub">Glat: højere giver en roligere linje for dit niveau, lavere en, der følger hver runde. Forsigtig: højere trækker faktorerne mod ingen forskel, indtil runderne viser en.</p>
  </section>

  <section class="card">
    <h2>Rå og renset</h2>
    <p class="sub">Øverst: dit effektive tempo, som statistikken viser det. Nederst: den samme runde regnet om til standardrunden, og linjen er dit niveau ifølge modellen (det grå bånd: hvor sikkert det er). Samme skala i begge.</p>
    ${dbgDots(raw, rows, null, "Effektivt tempo pr. runde, rå", "rå", scale)}
    ${dbgDots(f.adj, rows, f.level, "Effektivt tempo pr. runde, regnet om til standardrunden, med dit niveau", "renset", scale)}
    <table class="tbl"><thead><tr><th></th><th>Dit normale</th><th>Typisk</th><th>Udvikling</th></tr></thead><tbody>
      <tr><td>Rå</td><td>${r0(nmRaw?.med)}</td><td>${nmRaw ? `${r0(nmRaw.lo)}–${r0(nmRaw.hi)}` : "—"}</td><td>${dbgTrend(raw)}</td></tr>
      <tr><td>Renset</td><td>${r0(nmAdj?.med)}</td><td>${nmAdj ? `${r0(nmAdj.lo)}–${r0(nmAdj.hi)}` : "—"}</td><td>${dbgTrend(f.adj)}</td></tr>
      <tr><td>Modellens niveau nu</td><td>${r0(lev.eff)}</td><td>${r0(lev.lo)}–${r0(lev.hi)}</td><td>fra ${r0(f.level[0].eff)}</td></tr>
    </tbody></table>
    <p class="sub">Udvikling: dine seneste ${SCORE.NORMAL_N} mod de ${SCORE.NORMAL_N} før, som i statistikken.</p>
  </section>

  <section class="card">
    <h2>Faktorerne</h2>
    <p class="sub">Hvor meget hurtigere eller langsommere en runde går end standardrunden, når alt andet er ens. Stregen er hvor sikkert det er (95 %); fed: sikkert forskellig fra 0. Hver faktor er lært af alle runderne, ikke kun dem med den kombination.</p>
    ${dbgForest(f)}
  </section>

  <section class="card">
    <h2>Runder i hver kombination</h2>
    <p class="sub">Hvorfor modellen ikke deler op i celler: så få runder er der i hver.</p>
    ${dbgCells(rows, "genre", "variant")}
    ${dbgCells(rows, "genre", "level")}
  </section>

  <section class="card">
    <h2>Hver teksttype mod sig selv</h2>
    <p class="sub">Det andet forslag: hver teksttype som et indeks, 100 = dine første ${SCORE.NORMAL_MIN} af den type. Linjen er midterværdien af de seneste ${SCORE.NORMAL_MIN}. Tager ikke højde for niveau og teknik.</p>
    ${dbgIndex(rows)}
  </section>

  ${dbgIntro(SCORE.introCompare())}

  <section class="card">
    <h2>Det modellen ikke kan</h2>
    <ul class="dbglist">
      <li>Se om en teknik virker bedre på én teksttype end en anden: det kræver cellerne, og dem er der for få runder i.</li>
      <li>Skelne en faktor fra din udvikling, hvis du kun har brugt den i en bestemt periode (fx kun Tempo de sidste uger).</li>
      <li>Med under ca. 40 runder er faktorerne usikre; se stregerne.</li>
      <li>Spørgsmålenes slags er ikke med: de er pr. spørgsmål, ikke pr. runde.</li>
    </ul>
  </section>`;

  const slide = (id, key) =>
    ($("#" + id).onchange = (e) => {
      DBG = { ...DBG, [key]: 10 ** +e.target.value };
      const y = window.scrollY;
      debugOpen();
      window.scrollTo(0, y);
    });
  slide("lamT", "lamT");
  slide("lamF", "lamF");
  dbgIntroHover();
  main.querySelectorAll(".dbgchart").forEach((c) =>
    chartHover(c, c.nextElementSibling, (i) => {
      const s = rows[i];
      return `<b>${r0(s.eff)}</b> rå · <b>${r0(f.adj[i])}</b> renset<br>${esc(s.text.title)}<br><span class="sub">${esc(GENRES[s.text.genre])} · ${esc(LEVELS[s.text.level])} · ${esc(VARIANTS[s.variant]?.name || "")} · ${day(s.start)}</span>`;
    }, (i) => go("#review/" + rows[i].id))
  );
}

function dbgIntroHover() {
  const rows = SCORE.firsts(),
    c = $("#introchart");
  if (c)
    chartHover(c, c.nextElementSibling, (i) => {
      const s = rows[i];
      return `<b>${r0(s.eff)}</b> ord/min<br>${esc(s.text.title)}<br><span class="sub">${esc(LEVELS[s.text.level])} · ${day(s.start)}</span>`;
    }, (i) => go("#review/" + rows[i].id));
}
// Whether Intro belongs in your normal: the first readings (Intro hollow), and your normal after each, with and
// without the Intro texts, plus each level's medians. It does not need the model, so it shows from the first round.
function dbgIntro(c) {
  const lvRows = c.levels
    .filter((l) => l.n)
    .map((l) => `<tr><td>${esc(LEVELS[l.level])}</td><td>${l.n}</td><td>${r0(l.eff)}</td><td>${l.comp == null ? "—" : Math.round(l.comp * 100) + " %"}</td></tr>`)
    .join("");
  const nowW = c.withI[c.withI.length - 1],
    nowO = c.without[c.without.length - 1];
  let chart = "";
  if (c.rows.length >= 2) {
    const W = 640,
      H = 210,
      L = 34,
      R = 86,
      T = 10,
      B = 24;
    const ys = c.rows.map((s) => s.eff);
    const { x, y, g } = dbgFrame(Math.max(...ys, 1), ys.length, W, H, L, R, T, B, "første læsninger");
    const line = (v, cls, label) => {
      const pts = v.map((m, i) => (m == null ? null : `${x(i)},${y(m)}`)).filter(Boolean);
      const lastI = v.length - 1 - [...v].reverse().findIndex((m) => m != null);
      return pts.length ? `<polyline class="${cls}" points="${pts.join(" ")}"/><text class="lbl" x="${x(lastI) + 8}" y="${y(v[lastI]) + 4}">${label}</text>` : "";
    };
    const dots = c.rows
      .map((s, i) => `<circle class="${s.text.level < LEVEL_MIN ? "ipt intro" : "ipt"}" cx="${x(i)}" cy="${y(s.eff)}" r="4.5"/><circle class="hit" data-i="${i}" cx="${x(i)}" cy="${y(s.eff)}" r="10"/>`)
      .join("");
    chart = `<div class="chart" id="introchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Effektivt tempo pr. første læsning, Intro hul, med dit normale med og uden Intro">${g}${dots}${line(c.withI, "nmw", "med Intro")}${line(c.without, "nmo", "uden Intro")}</svg></div><div class="tip" hidden></div>
    <p class="sub"><svg class="key" viewBox="0 0 12 12"><circle class="ipt" cx="6" cy="6" r="4.5"/></svg> Let og op · <svg class="key" viewBox="0 0 12 12"><circle class="ipt intro" cx="6" cy="6" r="4.5"/></svg> Intro · stiplet: dit normale med Intro · fuld: uden.</p>`;
  }
  return `<section class="card">
    <h2>Intro i dit normale?</h2>
    <p class="sub">Dit normale tæller i dag alle første læsninger, også Intro. Her er det med og uden Intro (${c.nIntro} af ${c.rows.length} er Intro). Ligger linjerne langt fra hinanden, puster Intro tallet op.</p>
    ${chart}
    <table class="tbl"><thead><tr><th></th><th>Dit normale nu</th></tr></thead><tbody>
      <tr><td>Med Intro</td><td>${r0(nowW)}</td></tr><tr><td>Uden Intro</td><td>${r0(nowO)}</td></tr></tbody></table>
    ${lvRows ? `<table class="tbl"><thead><tr><th>Niveau</th><th>Runder</th><th>Eff. tempo</th><th>Forstået</th></tr></thead><tbody>${lvRows}</tbody></table><p class="sub">Midterværdier over alle dine første læsninger på niveauet.</p>` : ""}
  </section>`;
}

function dbgTrend(v) {
  const t = SCORE.trend(v);
  if (!t) return "for få runder";
  return `${r0(t.before.med)} → ${r0(t.now.med)}, ${t.dir === "up" ? "fremgang" : t.dir === "down" ? "tilbagegang" : "uændret"}`;
}

// The axes of a chart over the rounds: y from 0 to max (a round step)
function dbgFrame(top, n, W, H, L, R, T, B, xname) {
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500].find((s) => top / s <= 5) || 1000;
  const max = Math.ceil(top / step) * step;
  const x = (i) => L + (n === 1 ? 0.5 : i / (n - 1)) * (W - L - R);
  const y = (v) => T + (1 - Math.min(v, max) / max) * (H - T - B);
  let g = "";
  for (let k = 0; k * step <= max + 1e-9; k++)
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(k * step)}" y2="${y(k * step)}"/><text class="ax" x="${L - 6}" y="${y(k * step) + 4}" text-anchor="end">${k * step}</text>`;
  g += `<text class="ax" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">${esc(xname)}</text>`;
  return { x, y, g };
}

// The rounds as dots by genre (ys), on the same scale as both (scale), with a line and band (level) when given
function dbgDots(ys, rows, level, aria, tag, scale) {
  const W = 640,
    H = 210,
    L = 34,
    R = 70,
    T = 10,
    B = 24;
  const top = Math.max(...(scale || ys), ...ys, ...(level ? level.map((l) => l.hi) : []));
  const { x, y, g } = dbgFrame(top, ys.length, W, H, L, R, T, B, "første læsninger");
  let line = "";
  if (level) {
    const up = level.map((l, i) => `${x(i)},${y(l.hi)}`).join("L"),
      dn = level
        .map((l, i) => `${x(i)},${y(l.lo)}`)
        .reverse()
        .join("L");
    line = `<path class="band" d="M${up}L${dn}Z"/><polyline class="med" points="${level.map((l, i) => `${x(i)},${y(l.eff)}`).join(" ")}"/><text class="lbl" x="${x(level.length - 1) + 8}" y="${y(level[level.length - 1].eff) + 4}">dit niveau</text>`;
  }
  const dots = ys
    .map((v, i) => `<g class="gm g-${rows[i].text.genre}">${genreMark(rows[i].text.genre, x(i), y(v))}</g><circle class="hit" data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="10"/>`)
    .join("");
  return `<div class="chart dbgchart" data-tag="${tag}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">${g}${line}${dots}</svg></div><div class="tip" hidden></div>`;
}

// The factors: each a dot at its value on a log scale around 1 (no difference), with its 95 % line
function dbgForest(f) {
  const items = [];
  for (const ax of Object.keys(DBG_AXES)) {
    items.push({ head: DBG_AXES[ax], ref: dbgName(ax, SCORE.FIT_REF[ax]) });
    for (const c of f.factors.filter((c) => c.ax === ax)) items.push({ label: dbgName(ax, c.key), n: c.n, ...c });
  }
  items.push({ head: "Længde", ref: `${f.length.words} ord` });
  items.push({ label: "Dobbelt så lang", n: f.n, ...f.length });
  const W = 640,
    rowH = 24,
    L = 150,
    R = 110,
    H = items.length * rowH + 26;
  const lo = Math.min(0.5, ...items.filter((i) => i.lo).map((i) => i.lo)),
    hi = Math.max(2, ...items.filter((i) => i.hi).map((i) => i.hi));
  const x = (v) => L + ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (W - L - R);
  let g = "";
  for (const t of [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2].filter((t) => t >= lo && t <= hi))
    g += `<line class="${t === 1 ? "dbgone" : "grid"}" x1="${x(t)}" x2="${x(t)}" y1="4" y2="${H - 22}"/><text class="ax" x="${x(t)}" y="${H - 6}" text-anchor="middle">${t === 1 ? "0" : pct(t)}</text>`;
  items.forEach((it, k) => {
    const cy = k * rowH + 16;
    if (it.head) {
      g += `<text class="dbghead" x="0" y="${cy + 4}">${esc(it.head)} <tspan class="ax">mod ${esc(it.ref)}</tspan></text>`;
      return;
    }
    const strong = it.lo > 1 || it.hi < 1;
    g += `<text class="dbglbl" x="12" y="${cy + 4}">${esc(it.label)}</text><text class="ax" x="${L - 8}" y="${cy + 4}" text-anchor="end">${it.n} runder</text>
      <line class="dbgci" x1="${x(it.lo)}" x2="${x(it.hi)}" y1="${cy}" y2="${cy}"/><circle class="dbgpt${strong ? " sure" : ""}" cx="${x(it.eff)}" cy="${cy}" r="5"/>
      <text class="dbgval${strong ? " sure" : ""}" x="${W - R + 10}" y="${cy + 4}">${pct(it.eff)}</text>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Faktorerne med usikkerhed">${g}</svg></div>`;
}

// How many first readings in each pair of two axes' values
function dbgCells(rows, ax, bx) {
  const c = SCORE.cells(rows, ax, bx);
  const as = Object.keys(ax === "genre" ? GENRES : c).filter((a) => c[a]),
    bs = [...new Set(rows.map(SCORE.FIT_AXES[bx]))].sort();
  return `<table class="tbl dbgcells"><thead><tr><th>${DBG_AXES[ax]} \\ ${DBG_AXES[bx]}</th>${bs.map((b) => `<th>${esc(dbgName(bx, b))}</th>`).join("")}</tr></thead><tbody>${as
    .map((a) => `<tr><td>${esc(dbgName(ax, a))}</td>${bs.map((b) => `<td class="${(c[a][b] || 0) < 3 ? "few" : ""}">${c[a][b] || "·"}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;
}

// Each genre's index over the rounds: its dots and its running median as a line, 100 marked
function dbgIndex(rows) {
  const ix = SCORE.genreIndex(rows),
    gs = Object.keys(ix);
  if (!gs.length) return `<p>Kræver mere end ${SCORE.NORMAL_MIN} runder af en teksttype.</p>`;
  const W = 640,
    H = 210,
    L = 34,
    R = 70,
    T = 10,
    B = 24;
  const all = gs.flatMap((g) => ix[g].map((p) => p.idx));
  const { x, y, g } = dbgFrame(Math.max(150, ...all), rows.length, W, H, L, R, T, B, "første læsninger");
  let out = `<line class="dbgone" x1="${L}" x2="${W - R}" y1="${y(100)}" y2="${y(100)}"/>`;
  for (const gn of gs) {
    const pts = ix[gn];
    out += `<polyline class="dbgline g-${gn}" points="${pts.map((p) => `${x(p.i)},${y(p.med)}`).join(" ")}"/>`;
    out += pts.map((p) => `<g class="gm g-${gn}">${genreMark(gn, x(p.i), y(p.idx), 3.5)}</g>`).join("");
    const last = pts[pts.length - 1];
    out += `<text class="lbl" x="${W - R + 8}" y="${y(last.med) + 4}">${esc(GENRES[gn])} ${r0(last.med)}</text>`;
  }
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hver teksttype som indeks mod dine første runder af den type">${g}${out}</svg></div>`;
}
