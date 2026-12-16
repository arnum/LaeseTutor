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
  current: { reset: true, about: "the round in progress, so it can go on after a break or a reload" },
};
const DATA_V = 2;

// Everything is wrapped in try/catch: where storage is turned off, the app only remembers in memory.
const MEM = {};
const keyOf = (k) => {
  if (!DATA_KEYS[k]) console.warn("not in DATA_KEYS:", k);
  return APP_ID + "." + k;
};
const store = {
  get(k, d) {
    if (k in MEM) return MEM[k];
    try {
      const v = localStorage.getItem(keyOf(k));
      if (v != null) return (MEM[k] = JSON.parse(v));
    } catch (e) {}
    return d;
  },
  set(k, v) {
    MEM[k] = v;
    try {
      localStorage.setItem(keyOf(k), JSON.stringify(v));
      return true;
    } catch (e) {
      return false; // typically: the storage is full
    }
  },
  del(k) {
    delete MEM[k];
    try {
      localStorage.removeItem(keyOf(k));
    } catch (e) {}
  },
};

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

// An import joins the file's rounds and drills with those here, each once (by id). Returns how many were new.
// Artificial records (fake: true) come in only on a local server, so they can never reach the real history.
function dataImport(d) {
  if (!d || d.app !== "LaeseTutor") throw new Error("Filen er ikke en eksport fra LæseTutor.");
  if ((d.dataV || 0) > DATA_V) throw new Error("Filen er fra en nyere udgave af appen. Genindlæs siden først.");
  const added = {};
  for (const k in DATA_KEYS) {
    const e = DATA_KEYS[k].exp;
    if (!e || !Array.isArray(d[e])) continue;
    const here = store.get(k, []),
      ids = new Set(here.map((x) => x.id));
    const add = d[e].filter((x) => x && x.id && !ids.has(x.id) && (LOCAL_DEV || !x.fake));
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
