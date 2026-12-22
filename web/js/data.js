// ---------- Stored data: the one place that knows the keys (localStorage, each key "laes.<name>")
//   exp:   its name in an export; without it the key stays on this device
//   reset: deleted by "Nulstil statistik"
// The rounds and the drills are the raw record (what happened, as events in time); every score is computed from them
// (score.js), so the scoring can change later and the whole history is scored again.
const DATA_KEYS = {
  dataV: { about: "the version of the stored data (DATA_V)" },
  settings: {
    about: "the settings on this device: font size, technique, filters, the pacer's and the overview's speed, the home screen guide hidden, Som i prøven",
  },
  rounds: { exp: "rounds", reset: true, about: "every round: the text, its rev, the technique, the questions left out and the events" },
  drills: { exp: "drills", reset: true, about: "every search drill: the words to find, the time and the misses" },
  broken: { exp: "broken", reset: true, about: "stored text that could not be read, set aside: { key, at, raw }; exported, never imported" },
  current: { reset: true, about: "the round in progress, so it can go on after a break or a reload" },
};
const DATA_V = 2;

// Everything is wrapped in try/catch: where storage is turned off, the app only remembers in memory.
// The app may be open in two tabs: a value is read again when another tab has written it, so neither tab writes its old
// copy over the other's rounds.
const MEM = {}; // each key's value
const RAW = {}; // the stored text MEM's value was read from or written as
const UNSAVED = new Set(); // keys whose last write failed: MEM has the newest value
const keyOf = (k) => {
  if (!DATA_KEYS[k]) console.warn("not in DATA_KEYS:", k);
  return APP_ID + "." + k;
};
const store = {
  get(k, d) {
    if (!UNSAVED.has(k)) {
      try {
        const raw = localStorage.getItem(keyOf(k));
        if (raw == null) return d;
        if (raw !== RAW[k]) (MEM[k] = JSON.parse(raw)), (RAW[k] = raw);
        return MEM[k];
      } catch (e) {
        if (e instanceof SyntaxError) return setAside(k), d;
      }
    }
    return k in MEM ? MEM[k] : d;
  },
  set(k, v) {
    MEM[k] = v;
    try {
      const raw = JSON.stringify(v);
      localStorage.setItem(keyOf(k), raw);
      RAW[k] = raw;
      UNSAVED.delete(k);
      return true;
    } catch (e) {
      UNSAVED.add(k);
      return false; // typically: the storage is full
    }
  },
  del(k) {
    delete MEM[k];
    delete RAW[k];
    UNSAVED.delete(k);
    try {
      localStorage.removeItem(keyOf(k));
    } catch (e) {}
  },
};

// Stored text that cannot be read is moved to "broken" and said once, so the next write does not wipe it out
function setAside(k) {
  const raw = localStorage.getItem(keyOf(k));
  store.del(k);
  if (k === "broken") return;
  store.set("broken", store.get("broken", []).concat({ key: k, at: Date.now(), raw }));
  alert("Nogle af dine gemte data kunne ikke læses. De er lagt til side og kommer med, når du eksporterer under Indstillinger.");
}

// The steps from older versions of the data, run at start
//   2: a round may have skip, the questions it left out ("Som i prøven"), and paceAuto, whether Tempo's or Overblik's
//      speed followed your læsetempo. A round without them asked all and had a fixed speed, so
//      nothing changes in the stored rounds; the version only stops an older app from importing the new rounds.
function dataUpgrade() {
  const v = store.get("dataV", DATA_V);
  store.set("dataV", DATA_V);
  return v;
}

// How much the app's keys take up (characters)
function dataUsed() {
  let n = 0;
  try {
    for (const k of Object.keys(DATA_KEYS)) {
      const v = localStorage.getItem(keyOf(k));
      if (v != null) n += keyOf(k).length + v.length;
    }
  } catch (e) {}
  return n;
}

function dataExport() {
  const out = { app: "LaeseTutor", dataV: DATA_V, build: APP_BUILD, exported: new Date().toISOString() };
  for (const k in DATA_KEYS) if (DATA_KEYS[k].exp) out[DATA_KEYS[k].exp] = store.get(k, []);
  return out;
}

// The app runs from a local server (the developer's): only there may the artificial history (fake.js) exist
const LOCAL_DEV = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

// What a record from a file must have for the screens and SCORE to read it. Checked here, where it enters; the rest of
// the app trusts it. (All of it has been in every record since the first build; skip came later.)
const isId = (x) => typeof x === "string" && /^[\w.]+$/.test(x); // safe in HTML and in the address
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const isRecord = (x) => isObj(x) && isId(x.id) && typeof x.text === "string" && Number.isFinite(x.start);
const VALID = {
  rounds: (r) =>
    isRecord(r) &&
    Object.hasOwn(VARIANTS, r.variant) &&
    isObj(r.ans) &&
    (r.skip == null || Array.isArray(r.skip)) &&
    Array.isArray(r.ev) &&
    r.ev.every((e) => Array.isArray(e) && Number.isFinite(e[0]) && typeof e[1] === "string"),
  drills: (d) =>
    isRecord(d) && Array.isArray(d.targets) && d.targets.every((x) => isObj(x) && Number.isFinite(x.ms) && Number.isFinite(x.miss)),
};

// A file's text as an export
function dataParse(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null; // dataImport says what is wrong
  }
}

// An import joins the file's rounds and drills with those here, each once (by id). Returns how many were new, and how
// many were broken and left out (bad).
// Artificial records (fake: true) come in only on a local server, so they can never reach the real history.
function dataImport(d) {
  if (!d || d.app !== "LaeseTutor") throw new Error("Filen er ikke en eksport fra LæseTutor.");
  if ((d.dataV || 0) > DATA_V) throw new Error("Filen er fra en nyere udgave af appen. Genindlæs siden først.");
  const added = { bad: 0 };
  for (const k in VALID) {
    const e = DATA_KEYS[k].exp;
    if (!Array.isArray(d[e])) continue;
    const here = store.get(k, []),
      ids = new Set(here.map((x) => x.id));
    const good = d[e].filter(VALID[k]);
    added.bad += d[e].length - good.length;
    const add = good.filter((x) => !ids.has(x.id) && ids.add(x.id) && (LOCAL_DEV || !x.fake));
    store.set(k, here.concat(add).sort((a, b) => a.start - b.start));
    added[k] = add.length;
  }
  return added;
}

// The artificial records here (fake.js), how many; and removing them, leaving the real ones
function dataFake() {
  return ["rounds", "drills"].reduce((n, k) => n + store.get(k, []).filter((x) => x.fake).length, 0);
}
function dataDropFake() {
  for (const k of ["rounds", "drills"]) store.set(k, store.get(k, []).filter((x) => !x.fake));
}

function dataReset() {
  for (const k in DATA_KEYS) if (DATA_KEYS[k].reset) store.del(k);
}
