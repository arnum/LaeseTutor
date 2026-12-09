// ---------- Statistics: how you are doing, all computed by SCORE from the rounds' records
function statsOpen() {
  const S = settings(),
    lv = S.statLevel || "";
  const rounds = store.get("rounds", []),
    drills = store.get("drills", []);
  if (!rounds.length && !drills.length) {
    main.innerHTML = `${topBar("Statistik")}<section class="card"><p>Ingen runder endnu. Statistikken begynder, når du har læst din første tekst.</p></section>`;
    return;
  }
  const firsts = SCORE.firsts(lv),
    effs = firsts.map((x) => x.eff);
  const nm = SCORE.normal(effs),
    tr = SCORE.trend(effs);
  const all = SCORE.firsts();
  const read = new Set(rounds.map((r) => r.text)).size;
  const activeAll = rounds.reduce((a, r) => a + SCORE.times(r).active, 0);
  const r0 = (x) => (x == null ? "—" : Math.round(x));
  const trendText = !tr
    ? `Om udviklingen: når du har læst ${SCORE.NORMAL_N + 2 * SCORE.NORMAL_MIN} nye tekster, sammenlignes dine seneste ${SCORE.NORMAL_N} med dem før.`
    : tr.dir === "up"
    ? `<b>Fremgang:</b> dine seneste ${tr.now.n} ligger over det typiske for de ${tr.before.n} før (${r0(tr.before.med)} → ${r0(tr.now.med)}).`
    : tr.dir === "down"
    ? `<b>Tilbagegang:</b> dine seneste ${tr.now.n} ligger under det typiske for de ${tr.before.n} før (${r0(tr.before.med)} → ${r0(tr.now.med)}).`
    : `<b>Uændret:</b> forskellen fra de ${tr.before.n} før (${r0(tr.before.med)} → ${r0(tr.now.med)}) er inden for det, der svinger fra tekst til tekst.`;

  // understanding per category: your last 30 questions of each kind, first readings only
  const cats = {};
  for (const s of all)
    s.text.qs.forEach((q, i) => {
      const r = rounds.find((x) => x.id === s.id);
      (cats[q.cat] = cats[q.cat] || []).push(SCORE.right(q, r.ans[i]));
    });
  const catRows = Object.keys(CATS)
    .filter((c) => cats[c])
    .map((c) => {
      const v = cats[c].slice(-30),
        k = v.filter(Boolean).length,
        p = Math.round((100 * k) / v.length);
      return `<div class="barrow" title="${esc(CAT_ABOUT[c])}"><span class="bl">${esc(CATS[c])}</span><span class="bar"><i style="width:${p}%"></i></span><span class="bv">${k} af ${v.length}</span></div>`;
    })
    .join("");

  // the techniques side by side
  const byVar = {};
  for (const s of all) (byVar[s.variant] = byVar[s.variant] || []).push(s);
  const varRows = Object.keys(VARIANTS)
    .filter((v) => byVar[v])
    .map((v) => {
      const xs = byVar[v],
        q = (f) => SCORE.quantile(xs.map(f).filter((x) => x != null), 0.5);
      return `<tr><td>${esc(VARIANTS[v].name)}</td><td>${xs.length}</td><td>${r0(q((x) => x.eff))}</td><td>${r0(q((x) => (100 * x.right) / x.n))} %</td><td>${r0(q((x) => x.wpmRead))}</td></tr>`;
    })
    .join("");

  const dm = drills.map((d) => drillScore(d).med),
    dn = SCORE.normal(dm),
    d0 = SCORE.normal(dm.slice(0, SCORE.NORMAL_N));
  const sec = (ms) => (ms / 1000).toLocaleString("da-DK", { maximumFractionDigits: 1 });

  const list = rounds
    .slice()
    .sort((a, b) => b.start - a.start)
    .slice(0, 50)
    .map((r) => {
      const s = SCORE.round(r),
        f = all.some((x) => x.id === r.id);
      if (!s) return "";
      const d = new Date(r.start).toLocaleDateString("da-DK", { day: "numeric", month: "short" });
      return `<tr data-id="${r.id}"><td>${d}</td><td>${esc(s.text.title)}${f ? "" : ` <span class="tag">${r.done ? "læst før" : "afbrudt"}</span>`}</td><td>${s.right}/${s.n}</td><td>${r0(s.eff)}</td></tr>`;
    })
    .join("");

  const chip = (v, label) => `<button class="chip${lv === String(v) ? " on" : ""}" data-v="${v}">${esc(label)}</button>`;
  main.innerHTML = `${topBar("Statistik")}
  <section class="card">
    <p class="sub">${rounds.length} runder · ${read} af ${TEXTBANK.length} tekster læst · ${Math.round(activeAll / 60000)} min. i alt</p>
    <h2>Effektivt tempo</h2>
    <p class="sub">Ord læst og forstået pr. minut, spørgsmålene medregnet. Kun første gang, du læser en tekst, tæller.</p>
    <div class="chips small" id="lv">${chip("", "Alle niveauer")}${[1, 2, 3].map((l) => chip(l, LEVELS[l])).join("")}</div>
    ${firsts.length ? `<div class="chart" id="chart">${effChart(firsts)}</div><div class="tip" id="tip" hidden></div>` : `<p>Ingen nye tekster læst${lv ? " på dette niveau" : ""} endnu.</p>`}
    <p>${nm ? `Dit normale: <b>${r0(nm.med)}</b> ord/min, typisk ${r0(nm.lo)}–${r0(nm.hi)}.` : ""}</p>
    <p class="sub">${trendText}</p>
  </section>
  ${catRows ? `<section class="card"><h2>Rigtige svar pr. slags spørgsmål</h2><p class="sub">Dine seneste 30 af hver slags.</p>${catRows}</section>` : ""}
  ${varRows ? `<section class="card"><h2>Teknikkerne</h2><p class="sub">Midterværdien for runderne med hver teknik.</p>
    <table class="tbl"><thead><tr><th>Teknik</th><th>Runder</th><th>Effektivt tempo</th><th>Rigtige</th><th>Læsetempo</th></tr></thead><tbody>${varRows}</tbody></table></section>` : ""}
  ${drills.length ? `<section class="card"><h2>Søg</h2><p>${drills.length} øvelser. ${dn ? `Dit normale: <b>${sec(dn.med)}</b> sek. pr. ord, typisk ${sec(dn.lo)}–${sec(dn.hi)}.` : ""}${d0 && drills.length > SCORE.NORMAL_N ? ` Dine første ${d0.n}: ${sec(d0.med)} sek.` : ""}</p></section>` : ""}
  ${list ? `<section class="card"><h2>Runderne</h2><table class="tbl click"><thead><tr><th>Dato</th><th>Tekst</th><th>Rigtige</th><th>Eff. tempo</th></tr></thead><tbody>${list}</tbody></table></section>` : ""}`;

  $("#lv").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    S.statLevel = b.dataset.v;
    saveSettings(S);
    statsOpen();
  };
  main.querySelectorAll("tr[data-id]").forEach((tr) => (tr.onclick = () => go("#review/" + tr.dataset.id)));
  chartHover(firsts);
}

// The chart: each first reading a dot, and your normal at each point (the median line, the middle half as a band)
function effChart(rows) {
  const W = 640,
    H = 230,
    L = 34,
    R = 78,
    T = 12,
    B = 26;
  const ys = rows.map((r) => r.eff);
  const top = Math.max(10, ...ys);
  const step = [5, 10, 20, 25, 50, 100].find((s) => top / s <= 5) || 100;
  const max = Math.ceil(top / step) * step;
  const x = (i) => L + (rows.length === 1 ? 0.5 : i / (rows.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  let g = "";
  for (let v = 0; v <= max; v += step)
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const nms = rows.map((r, i) => SCORE.normal(ys.slice(0, i + 1)));
  const pts = nms.map((n, i) => (n ? [x(i), n] : null)).filter(Boolean);
  let band = "",
    line = "",
    label = "";
  if (pts.length > 1) {
    band = `<path class="band" d="M${pts.map(([px, n]) => `${px},${y(n.hi)}`).join("L")}L${pts
      .slice()
      .reverse()
      .map(([px, n]) => `${px},${y(n.lo)}`)
      .join("L")}Z"/>`;
    line = `<polyline class="med" points="${pts.map(([px, n]) => `${px},${y(n.med)}`).join(" ")}"/>`;
    const [lx, ln] = pts[pts.length - 1];
    label = `<text class="lbl" x="${lx + 8}" y="${y(ln.med) + 4}">dit normale</text>`;
  }
  const dots = rows
    .map((r, i) => `<circle class="dot" cx="${x(i)}" cy="${y(r.eff)}" r="4"/><circle class="hit" data-i="${i}" cx="${x(i)}" cy="${y(r.eff)}" r="11"/>`)
    .join("");
  const xl = `<text class="ax" x="${x(0)}" y="${H - 6}" text-anchor="${rows.length === 1 ? "middle" : "start"}">1</text>${
    rows.length > 1 ? `<text class="ax" x="${x(rows.length - 1)}" y="${H - 6}" text-anchor="end">${rows.length}</text>` : ""
  }<text class="ax" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">nye tekster</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Effektivt tempo for hver ny tekst, med dit normale">${g}${band}${line}${label}${dots}${xl}</svg>`;
}

function chartHover(rows) {
  const c = $("#chart"),
    tip = $("#tip");
  if (!c) return;
  const show = (e) => {
    const h = e.target.closest(".hit");
    if (!h) return (tip.hidden = true);
    const s = rows[+h.dataset.i],
      b = h.getBoundingClientRect(),
      p = c.getBoundingClientRect();
    tip.innerHTML = `<b>${Math.round(s.eff)}</b> ord/min · ${s.right}/${s.n} rigtige<br>${esc(s.text.title)}<br><span class="sub">${new Date(s.start).toLocaleDateString("da-DK", { day: "numeric", month: "short" })} · ${esc(LEVELS[s.text.level])} · ${esc(VARIANTS[s.variant].name)}</span>`;
    tip.hidden = false;
    tip.style.left = Math.min(p.width - 220, Math.max(0, b.left - p.left - 100)) + "px";
    tip.style.top = b.top - p.top - tip.offsetHeight - 6 + c.offsetTop + "px";
  };
  c.onpointermove = show;
  c.onpointerdown = show;
  c.onpointerleave = () => (tip.hidden = true);
  c.querySelectorAll(".hit").forEach((h) => (h.onclick = () => go("#review/" + rows[+h.dataset.i].id)));
}
