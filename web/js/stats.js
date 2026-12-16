// ---------- Statistics: how you are doing, all computed by SCORE from the rounds' and the drills' records

function statsOpen() {
  const S = settings(),
    lv = S.statLevel || "";
  const rounds = store.get("rounds", []),
    drills = store.get("drills", []);
  if (!rounds.length && !drills.length) {
    main.innerHTML = `${topBar("Statistik")}<section class="card"><p>Ingen runder endnu. Statistikken begynder, når du har læst din første tekst.</p></section>`;
    return;
  }
  // effective speed: the first readings (of the level chosen)
  const firsts = SCORE.firsts(lv),
    effs = firsts.map((x) => x.eff),
    nm = SCORE.normal(effs);
  const all = SCORE.firsts();
  const read = new Set(rounds.map((r) => r.text)).size;
  const activeAll = rounds.reduce((a, r) => a + SCORE.times(r).active, 0);

  // per category: right answers and seconds a question, your last 30 of each against the 30 before (each category
  // against itself: Sammenhold always takes longer than Find)
  const CN = 30,
    byCat = SCORE.byCategory();
  const catRows = Object.keys(CATS)
    .filter((c) => byCat[c])
    .map((c) => {
      const v = byCat[c].slice(-CN),
        k = v.filter((x) => x.ok).length,
        p = Math.round((100 * k) / v.length);
      return `<div class="barrow" title="${esc(CAT_ABOUT[c])}"><span class="bl">${esc(CATS[c])}</span><span class="bar"><i style="width:${p}%"></i></span><span class="bv">${k} af ${v.length}</span></div>`;
    })
    .join("");
  const catSpeed = Object.keys(CATS)
    .filter((c) => byCat[c])
    .map((c) => {
      const secs = byCat[c].map((x) => x.sec).filter((x) => x != null),
        now = secs.slice(-CN),
        before = secs.slice(-2 * CN, -CN);
      const med = SCORE.quantile(now, 0.5),
        cmp = before.length >= 10 && now.length >= 10 ? SCORE.compare(now, before) : null;
      const say = !cmp ? "—" : cmp.dir === "same" ? "uændret" : cmp.dir === "down" ? "hurtigere" : "langsommere";
      return `<tr><td>${esc(CATS[c])}</td><td>${now.length}</td><td>${med == null ? "—" : r0(med)}</td><td>${
        cmp ? `${r0(cmp.before.med)} → ${r0(cmp.now.med)}, ${say}` : "—"
      }</td></tr>`;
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

  // the search drill: seconds a word (lower is better)
  const ds = drills.map((d) => SCORE.drill(d)).sort((a, b) => a.start - b.start),
    dsv = ds.filter((x) => x.med != null),
    dys = dsv.map((x) => x.med / 1000),
    dn = SCORE.normal(dys);

  const list = rounds
    .slice()
    .sort((a, b) => b.start - a.start)
    .slice(0, 50)
    .map((r) => {
      const s = SCORE.round(r),
        f = all.some((x) => x.id === r.id);
      if (!s) return "";
      return `<tr data-id="${r.id}"><td>${day(r.start)}</td><td>${esc(s.text.title)}${f ? "" : ` <span class="tag">${r.done ? "læst før" : "afbrudt"}</span>`}</td><td>${s.right}/${s.n}</td><td>${r0(s.eff)}</td></tr>`;
    })
    .join("");

  const chip = (v, label) => `<button class="chip${lv === String(v) ? " on" : ""}" data-v="${v}">${esc(label)}</button>`;
  const cal = SCORE.calendar();
  const fake = dataFake();
  main.innerHTML = `${topBar("Statistik")}
  ${fake ? `<section class="card warn"><p>${fake} runder og søg-øvelser her er kunstige (lavet under Indstillinger).</p><div class="actions left"><button class="btn" id="dropfake">Fjern kunstig historik</button></div></section>` : ""}
  <section class="card">
    <h2>Træning</h2>
    <p class="sub">Runder og søg-øvelser pr. dag. Trænet ${cal.days28} af de sidste 28 dage.</p>
    <div class="chart" id="cal">${calHeat(cal.weeks)}</div><div class="tip" id="caltip" hidden></div>
    <p class="sub">${rounds.length} runder · ${read} af ${TEXTBANK.length} tekster læst · ${drills.length} søg-øvelser · ${Math.round(activeAll / 60000)} min. i alt</p>
  </section>
  <section class="card">
    <h2>Effektivt tempo</h2>
    <p class="sub">Ord pr. minut for hele runden, læsning og svar, ganget med hvor meget du forstod. Kun første gang, du læser en tekst, tæller.</p>
    <div class="chips small" id="lv">${chip("", "Alle niveauer")}${Object.keys(LEVELS).map((l) => chip(l, LEVELS[l])).join("")}</div>
    ${
      firsts.length
        ? `<div class="chart" id="chart">${normChart(effs, {
            floor: 10,
            fmt: r0,
            x: "nye tekster",
            groups: firsts.map((s) => s.text.genre),
            aria: "Effektivt tempo for hver ny tekst, markeret efter teksttype, med dit normale",
          })}</div><div class="tip" id="tip" hidden></div>${genreLegend(firsts)}`
        : `<p>Ingen nye tekster læst${lv ? " på dette niveau" : ""} endnu.</p>`
    }
    <p>${nm ? `Dit normale: <b>${r0(nm.med)}</b> ord/min, typisk ${r0(nm.lo)}–${r0(nm.hi)}.` : `Når du har læst ${SCORE.NORMAL_MIN} nye tekster, står dit normale her.`}</p>
    <p class="sub">${trendText(effs, (n) => `læst ${n} nye tekster`, r0, "up")}</p>
    ${weekTable(SCORE.weeks(firsts, (x) => x.eff), {
      count: "Tekster",
      val: "Eff. tempo",
      fmt: r0,
      better: "up",
      unit: "nye tekster",
      extra: { h: "Rigtige", f: (g) => `${r0(SCORE.quantile(g.rows.map((x) => (100 * x.right) / x.n), 0.5))} %` },
    })}
  </section>
  ${
    drills.length
      ? `<section class="card"><h2>Søg</h2>
    <p class="sub">Sekunder pr. ord, du skal finde. Lavere er bedre.</p>
    ${dsv.length ? `<div class="chart" id="schart">${normChart(dys, { floor: 1, fmt: r1, x: "øvelser", aria: "Sekunder pr. ord i hver søg-øvelse, med dit normale" })}</div><div class="tip" id="stip" hidden></div>` : ""}
    <p>${dn ? `Dit normale: <b>${r1(dn.med)}</b> sek. pr. ord, typisk ${r1(dn.lo)}–${r1(dn.hi)}.` : `Når du har lavet ${SCORE.NORMAL_MIN} øvelser, står dit normale her.`}</p>
    <p class="sub">${trendText(dys, (n) => `lavet ${n} øvelser`, r1, "down")}</p>
    ${weekTable(SCORE.weeks(ds, (x) => (x.med == null ? null : x.med / 1000)), {
      count: "Øvelser",
      val: "Sek. pr. ord",
      fmt: r1,
      better: "down",
      unit: "øvelser",
      extra: { h: "Forkerte tryk", f: (g) => r1(SCORE.quantile(g.rows.map((x) => x.miss), 0.5)) },
    })}
  </section>`
      : ""
  }
  ${
    catRows
      ? `<section class="card"><h2>Pr. slags spørgsmål</h2><p class="sub">Rigtige svar, dine seneste ${CN} af hver slags</p>${catRows}
    <h3>Tid pr. spørgsmål</h3>
    <p class="sub">Sekunder pr. spørgsmål, dine seneste ${CN} mod de ${CN} før. Hver slags måles kun mod sig selv.</p>
    <table class="tbl"><thead><tr><th>Slags</th><th>Spørgsmål</th><th>Sek.</th><th>Før → nu</th></tr></thead><tbody>${catSpeed}</tbody></table></section>`
      : ""
  }
  ${varRows ? `<section class="card"><h2>Teknikkerne</h2><p class="sub">Midterværdien for hver teknik. Læsetempo er kun den tid, du læste teksten.</p>
    <table class="tbl"><thead><tr><th>Teknik</th><th>Runder</th><th>Effektivt tempo</th><th>Rigtige</th><th>Læsetempo</th></tr></thead><tbody>${varRows}</tbody></table></section>` : ""}
  ${all.length >= 6 ? `<div class="actions"><button class="btn" data-go="#debug">Model (forsøg): renset for tekstblandingen ${ICONS.next}</button></div>` : ""}
  ${list ? `<section class="card"><h2>Runderne</h2><table class="tbl click"><thead><tr><th>Dato</th><th>Tekst</th><th>Rigtige</th><th>Eff. tempo</th></tr></thead><tbody>${list}</tbody></table></section>` : ""}`;

  $("#lv").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    S.statLevel = b.dataset.v;
    saveSettings(S);
    statsOpen();
  };
  main.querySelectorAll(".glegend [data-g]").forEach(
    (b) =>
      (b.onclick = () => {
        const c = $("#chart"),
          g = b.dataset.g,
          on = c.dataset.hl === g;
        c.dataset.hl = on ? "" : g;
        main.querySelectorAll(".glegend [data-g]").forEach((x) => x.setAttribute("aria-pressed", String(!on && x === b)));
      })
  );
  main.querySelectorAll("tr[data-id]").forEach((tr) => (tr.onclick = () => go("#review/" + tr.dataset.id)));
  chartHover(
    $("#chart"),
    $("#tip"),
    (i) => {
      const s = firsts[i];
      return `<b>${r0(s.eff)}</b> ord/min · ${s.right}/${s.n} rigtige<br>${esc(s.text.title)}<br><span class="sub">${esc(GENRES[s.text.genre])} · ${day(s.start)} · ${esc(LEVELS[s.text.level])} · ${esc(VARIANTS[s.variant].name)}</span>`;
    },
    (i) => go("#review/" + firsts[i].id)
  );
  if ($("#dropfake"))
    $("#dropfake").onclick = () => {
      dataDropFake();
      statsOpen();
    };
  const calDays = cal.weeks.flat();
  chartHover($("#cal"), $("#caltip"), (i) => {
    const d = calDays[i],
      when = new Date(d.date).toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" });
    const what = [d.rounds ? `${d.rounds} ${d.rounds === 1 ? "runde" : "runder"}` : "", d.drills ? `${d.drills} søg` : ""].filter(Boolean).join(", ");
    return `<b>${what || "Ingen træning"}</b><br><span class="sub">${when}</span>`;
  });
  chartHover($("#schart"), $("#stip"), (i) => {
    const d = dsv[i];
    return `<b>${r1(d.med / 1000)}</b> sek. pr. ord · ${d.miss} forkerte tryk<br>${d.text ? esc(d.text.title) : ""}<br><span class="sub">${day(d.start)}</span>`;
  });
}

// The training calendar (SCORE.calendar): a column a week, Monday at the top; the colour says 0, 1, 2, 3 or 4 and more
// (rounds and drills together), and the legend says it in numbers, so it never rests on colour alone
const CAL_STEPS = ["0", "1", "2", "3", "4+"];
function calHeat(weeks) {
  const C = 15,
    G = 3,
    L = 22,
    T = 16,
    W = L + weeks.length * (C + G),
    H = T + 7 * (C + G) + 26;
  let g = "",
    lastM = -1;
  ["M", "", "O", "", "F", "", "S"].forEach((d, i) => d && (g += `<text class="ax" x="${L - 6}" y="${T + i * (C + G) + C - 3}" text-anchor="end">${d}</text>`));
  weeks.forEach((wk, w) => {
    const m = new Date(wk[0].date).getMonth();
    if (m !== lastM && w < weeks.length - 1)
      g += `<text class="ax" x="${L + w * (C + G)}" y="${T - 5}">${new Date(wk[0].date).toLocaleDateString("da-DK", { month: "short" })}</text>`;
    lastM = m;
    wk.forEach((d, i) => {
      if (d.future) return;
      const x = L + w * (C + G),
        y = T + i * (C + G),
        k = w * 7 + i;
      g += `<rect class="cal c${Math.min(d.n, 4)}${d.date === new Date().setHours(0, 0, 0, 0) ? " today" : ""}" x="${x}" y="${y}" width="${C}" height="${C}" rx="3"/><rect class="hit" data-i="${k}" x="${x}" y="${y}" width="${C + G}" height="${C + G}"/>`;
    });
  });
  const ly = T + 7 * (C + G) + 8;
  g += `<text class="ax" x="${W - CAL_STEPS.length * (C + 14) - 4}" y="${ly + C - 3}" text-anchor="end">pr. dag</text>`;
  CAL_STEPS.forEach((t, i) => {
    const x = W - (CAL_STEPS.length - i) * (C + 14);
    g += `<rect class="cal c${i}" x="${x}" y="${ly}" width="${C}" height="${C}" rx="3"/><text class="ax" x="${x + C + 3}" y="${ly + C - 3}">${t}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Træningskalender: runder og søg-øvelser pr. dag de sidste ${weeks.length} uger">${g}</svg>`;
}

// The verdict on a comparison (SCORE.compare): progress only when the change is beyond what varies anyway.
// better: the way that is better ("up" for a speed, "down" for a time)
function verdict(c, nowName, beforeName, fmt, better) {
  const nums = `(${fmt(c.before.med)} → ${fmt(c.now.med)})`;
  if (c.dir === "same")
    return `<b>Uændret:</b> forskellen mellem ${beforeName} og ${nowName} ${nums} er inden for det, der svinger fra gang til gang.`;
  const good = c.dir === better;
  return `<b>${good ? "Fremgang" : "Tilbagegang"}:</b> ${nowName} er ${good ? "bedre" : "dårligere"} end det typiske for ${beforeName} ${nums}.`;
}

// Your last NORMAL_N against the NORMAL_N before them (done: what it takes, as words: n => "læst n nye tekster")
function trendText(vals, done, fmt, better) {
  const tr = SCORE.trend(vals),
    N = SCORE.NORMAL_N;
  if (!tr) return `Udviklingen: når du har ${done(N + 2 * SCORE.NORMAL_MIN)}, sammenlignes dine seneste ${N} med de ${N} før.`;
  return verdict(tr, `dine seneste ${tr.now.n}`, `de ${tr.before.n} før`, fmt, better);
}

// Week by week, newest first (the last 8 weeks with rows), and the last week against the one before it
function weekTable(weeks, o) {
  if (!weeks.length) return "";
  const rows = weeks
    .slice(-8)
    .reverse()
    .map((g) => {
      const med = SCORE.quantile(g.vals, 0.5),
        nm = SCORE.normal(g.vals, Infinity);
      return `<tr><td>Uge ${g.w}</td><td>${g.rows.length}</td><td>${med == null ? "—" : o.fmt(med)}</td><td>${nm ? `${o.fmt(nm.lo)}–${o.fmt(nm.hi)}` : "—"}</td><td>${o.extra.f(g)}</td></tr>`;
    })
    .join("");
  const c = SCORE.weekCompare(weeks);
  const say = c
    ? verdict(c, `uge ${c.a.w}`, `uge ${c.b.w}`, o.fmt, o.better)
    : `Ugerne sammenlignes, når to uger i træk har mindst ${SCORE.NORMAL_MIN} ${o.unit} hver.`;
  return `<h3>Uge for uge</h3><table class="tbl"><thead><tr><th>Uge</th><th>${o.count}</th><th>${o.val}</th><th>Typisk</th><th>${o.extra.h}</th></tr></thead><tbody>${rows}</tbody></table><p class="sub">${say}</p>`;
}

// A measure over time: each value a dot, and your normal at each point (the median line, the middle half as a
// band). o: floor (the axis' least top), fmt (the axis' numbers), x (what the dots are), aria
function normChart(ys, o) {
  const W = 640,
    H = 230,
    L = 34,
    R = 78,
    T = 12,
    B = 26;
  const top = Math.max(o.floor, ...ys);
  const step = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((s) => top / s <= 5) || 1000;
  const max = Math.ceil(top / step) * step;
  const x = (i) => L + (ys.length === 1 ? 0.5 : i / (ys.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  let g = "";
  for (let k = 0; k * step <= max + 1e-9; k++) {
    const v = k * step;
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${o.fmt(v)}</text>`;
  }
  const nms = ys.map((v, i) => SCORE.normal(ys.slice(0, i + 1)));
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
  // the dots: one mark per genre when the values have genres (o.groups), and each genre's median as a line, drawn
  // when that genre is picked out
  const gs = o.groups;
  const dots = ys
    .map(
      (v, i) =>
        `${gs ? `<g class="gm g-${gs[i]}">${genreMark(gs[i], x(i), y(v))}</g>` : `<circle class="dot" cx="${x(i)}" cy="${y(v)}" r="4"/>`}<circle class="hit" data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="11"/>`
    )
    .join("");
  const gmeds = gs
    ? [...new Set(gs)]
        .map((g) => {
          const m = SCORE.quantile(ys.filter((v, i) => gs[i] === g), 0.5);
          return `<line class="gmed g-${g}" x1="${L}" x2="${W - R}" y1="${y(m)}" y2="${y(m)}"/>`;
        })
        .join("")
    : "";
  const xl = `<text class="ax" x="${x(0)}" y="${H - 6}" text-anchor="${ys.length === 1 ? "middle" : "start"}">1</text>${
    ys.length > 1 ? `<text class="ax" x="${x(ys.length - 1)}" y="${H - 6}" text-anchor="end">${ys.length}</text>` : ""
  }<text class="ax" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">${esc(o.x)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria)}">${g}${band}${line}${label}${gmeds}${dots}${xl}</svg>`;
}

// A genre's mark (GENRE_MARK) at x, y
function genreMark(g, x, y, r = 4.5) {
  const m = GENRE_MARK[g];
  if (m === "square") return `<rect x="${x - r * 0.85}" y="${y - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" rx="1"/>`;
  if (m === "triangle") return `<path d="M${x},${y - r * 1.1}L${x + r},${y + r * 0.75}L${x - r},${y + r * 0.75}Z"/>`;
  if (m === "diamond") return `<path d="M${x},${y - r * 1.15}L${x + r * 1.05},${y}L${x},${y + r * 1.15}L${x - r * 1.05},${y}Z"/>`;
  if (m === "cross")
    return `<path d="M${x - r * 0.4},${y - r}h${r * 0.8}v${r * 0.6}h${r * 0.6}v${r * 0.8}h-${r * 0.6}v${r * 0.6}h-${r * 0.8}v-${r * 0.6}h-${r * 0.6}v-${r * 0.8}h${r * 0.6}Z"/>`;
  return `<circle cx="${x}" cy="${y}" r="${r}"/>`;
}

// The genres under the chart: each one's mark, its median and how many; a tap picks one out (the others fade, its
// median is drawn), a tap again shows all alike
function genreLegend(firsts) {
  const items = Object.keys(GENRES)
    .map((g) => {
      const v = firsts.filter((s) => s.text.genre === g).map((s) => s.eff);
      if (!v.length) return "";
      const med = SCORE.quantile(v, 0.5);
      return `<button class="gl g-${g}" data-g="${g}" aria-pressed="false"><svg viewBox="0 0 14 14" aria-hidden="true">${genreMark(g, 7, 7, 4.5)}</svg><span>${esc(
        GENRES[g]
      )}</span><b>${r0(med)}</b><i>${v.length}</i></button>`;
    })
    .join("");
  return `<div class="glegend" role="group" aria-label="Teksttyperne: midterværdi og antal; tryk for at fremhæve">${items}</div>
    <p class="sub">Midterværdi og antal tekster. Tryk på en type for at fremhæve den.</p>`;
}

// The tooltip on a chart's dots (html(i) fills it); a tap on a dot opens open(i), when given
function chartHover(c, tip, html, open) {
  if (!c) return;
  const show = (e) => {
    const h = e.target.closest(".hit");
    if (!h) return (tip.hidden = true);
    const b = h.getBoundingClientRect(),
      p = c.getBoundingClientRect();
    tip.innerHTML = html(+h.dataset.i);
    tip.hidden = false;
    tip.style.left = c.offsetLeft + Math.min(p.width - 220, Math.max(0, b.left - p.left - 100)) + "px";
    tip.style.top = c.offsetTop + b.top - p.top - tip.offsetHeight - 6 + "px";
  };
  c.onpointermove = show;
  c.onpointerdown = show;
  c.onpointerleave = () => (tip.hidden = true);
  if (open) c.querySelectorAll(".hit").forEach((h) => (h.onclick = () => open(+h.dataset.i)));
}
