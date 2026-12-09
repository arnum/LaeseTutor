// ---------- The review: how a round went, each question with the place in the text where its answer is
function reviewOpen(id) {
  const r = store.get("rounds", []).find((x) => x.id === id);
  if (!r) return go("#home");
  const s = SCORE.round(r);
  if (!s) {
    main.innerHTML = `${topBar("Runden")}<section class="card"><p>Teksten findes ikke længere i appen.</p></section>`;
    return;
  }
  const t = s.text,
    pieces = [];
  const firsts = SCORE.firsts(),
    idx = firsts.findIndex((x) => x.id === id);
  const before = idx >= 0 ? firsts.slice(Math.max(0, idx - SCORE.NORMAL_N), idx).map((x) => x.eff) : [];
  let place;
  if (!r.done) place = "Runden blev afbrudt og tæller ikke med i målingen.";
  else if (idx < 0) place = "Teksten var læst før, så runden tæller ikke med i målingen.";
  else if (before.length < SCORE.NORMAL_MIN)
    place = `Når du har læst ${SCORE.NORMAL_MIN} tekster, kan du se, hvordan en runde ligger i forhold til dine andre.`;
  else
    place = `Effektivt tempo: bedre end ${SCORE.place(s.eff, before)} af dine ${before.length} runder før denne.`;

  const qsHtml = t.qs
    .map((q, i) => {
      if (q.kind === "gap" || !SCORE.asked(r, i)) return "";
      const a = r.ans[i],
        ok = SCORE.right(q, a);
      let mine = "—",
        right = "";
      if (q.kind === "mc") {
        if (a != null) mine = esc(q.opts[a]);
        right = esc(q.opts[q.ok]);
      } else if (q.kind === "click") {
        const ss = TX.sentences(t);
        if (a != null) mine = "»" + esc(TX.plain(ss[a])) + "«";
        right = "»" + esc(TX.plain(ss[q.ok])) + "«";
      } else if (q.kind === "order") {
        if (Array.isArray(a)) mine = a.map((x) => esc(q.items[x])).join(" → ");
        right = q.items.map(esc).join(" → ");
      }
      if (!ok && q.ev) pieces.push(...q.ev);
      const ev =
        q.ev && q.kind !== "click" ? `<div class="ev">Her står det: ${q.ev.map((e) => `»${esc(e)}«`).join(" … ")}</div>` : "";
      return `<li class="${ok ? "ok" : "bad"}"><div class="rq"><span class="cat" title="${esc(CAT_ABOUT[q.cat])}">${esc(
        CATS[q.cat]
      )}</span> ${esc(q.q)}</div>
        <div class="ra">${ok ? "✓" : "✗"} Dit svar: ${mine}</div>${ok ? "" : `<div class="ra right">Rigtigt: ${right}</div>`}${ev}</li>`;
    })
    .join("");
  const cloze = t.genre === "cloze";
  const textOpts = {
    review: true,
    marks: pieces,
    gapReview: (g) => {
      const q = t.qs[g],
        a = r.ans[g];
      return a === q.ok
        ? `<span class="gapr ok">${esc(q.opts[a])}</span>`
        : `<span class="gapr bad">${a != null ? `<s>${esc(q.opts[a])}</s> ` : ""}${esc(q.opts[q.ok])}</span>`;
    },
  };
  const fmt = (x) => (x == null ? "—" : Math.round(x));
  main.innerHTML = `${topBar("Runden")}
  <section class="card result">
    <p class="big">${s.right} af ${s.n} rigtige</p>
    <p class="sub">${esc(t.title)} · ${esc(GENRES[t.genre])} · ${esc(LEVELS[t.level])} · ${esc(VARIANTS[r.variant].name)}</p>
    <div class="nums">
      <div><b>${clock(s.activeMs)}</b><span>Tid</span></div>
      ${cloze ? "" : `<div><b>${fmt(s.wpmRead)}</b><span>Læsetempo, ord/min</span></div>`}
      <div><b>${fmt(s.eff)}</b><span>Effektivt tempo, ord/min</span></div>
    </div>
    <p class="sub">${cloze ? "" : "Læsetempo: mens du læste teksten. "}Effektivt tempo: hele runden, ganget med hvor meget du forstod.</p>
    <p class="place">${place}</p>
    ${(r.skip || []).length ? `<p class="sub">Som i prøven: ${r.skip.length} spørgsmål var ikke med (klik i teksten, ordforklaring eller viden uden for teksten).</p>` : ""}
    ${r.rev !== t.rev ? `<p class="sub">Teksten er rettet, siden runden blev læst.</p>` : ""}
  </section>
  ${qsHtml ? `<section class="card"><h2>Spørgsmålene</h2><ol class="rev">${qsHtml}</ol></section>` : ""}
  <section class="card">
    <h2>${cloze ? "Hullerne" : "Teksten"}</h2>
    ${cloze ? "" : `<p class="sub">${pieces.length ? "Det gule er stederne, hvor svarene på dem, du fik forkert, står." : "Alle svar var rigtige."}</p>`}
    <div class="text review">${textHtml(t, textOpts)}</div>
  </section>
  <div class="actions"><button class="btn primary" id="again">Ny runde</button><button class="btn" id="home">Forsiden</button></div>`;
  $("#again").onclick = () => newRound();
  $("#home").onclick = () => go("#home");
  window.scrollTo(0, 0);
}
