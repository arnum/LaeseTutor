# LæseTutor

Practice for the Danish 9th-grade reading test (folkeskolens læseprøve), five minutes at a time: a short text, about ten
questions, and an honest measure of how you are doing. The app is in Danish; the code and these docs are in English.

Open `web/index.html` in a browser (it runs from the file too), or serve the folder: `python -m http.server -d web`.
Published as GitHub Pages from `web/` (see Deploy).

## What it does
- **A round:** one text (about 200–300 words), then its questions. Five genres as in the test: factual text, information
  (brochure, guide), debate, story, and the cloze text (choose the word that fits each gap). Four levels: Intro, Let, Middel (the test's level) and Svær; by default the level follows your understanding ("Efter evne").
- **Four question kinds:** multiple choice, click a sentence in the text, put events in order, fill a gap. Each
  question has a category: Find (it stands in the text), Sammenhold (it takes two places), Fortolk (between the
  lines), Ord (a word as used here), Teksten (the text as a whole).
- **Techniques** (optional, chosen per round): Normal; Spørgsmål først (see the questions before reading); Overblik
  (limited time for the text: get the overview, find the details when answering); Tempo (a line marker at a set
  speed). The **Søg** drill trains scanning: find words in a text you have read, as fast as you can.
- **The review** after a round: each question with your answer, the right one, and the place in the text where it
  stands (marked yellow in the text).
- **Statistics:** effective speed (words read and understood a minute) for each new text, with "your normal" (the
  median of your last 10, with the middle half as "typically lo–hi") and a trend that only says "up" or "down" when
  the change is larger than what varies from text to text. Right answers per category, the techniques side by side,
  the search drill, and every round.
- **Only the first reading of a text counts** in the measure. The home screen warns when 10 unread texts are left.

## The structure
Plain scripts, no build step, loaded in order by `web/index.html`; each file owns one thing.

| File | Owns |
|---|---|
| `web/js/build.js` | `APP_BUILD` (the release) and `APP_ID` (the storage prefix) |
| `web/js/textbank.js` | the texts, generated from `texts/*.txt` by `tools/texts.py`; never edit by hand |
| `web/js/data.js` | the stored data: `DATA_KEYS` is the one list of localStorage keys (`laes.*`); export, import, reset |
| `web/js/texts.js` | the genres, categories and levels; which texts you have read; the next text; the text as HTML |
| `web/js/score.js` | `SCORE`: the only place that judges an answer and computes a round's numbers, your normal and the trend |
| `web/js/record.js` | `REC`: the round's record as it happens (events in time) |
| `web/js/round.js` | the round screen: the phases, the questions, the techniques, pause |
| `web/js/review.js`, `stats.js`, `search.js`, `settings.js` | the other screens |
| `web/js/main.js` | the router (`#home`, `#setup`, `#round`, `#review/<id>`, `#stats`, `#search`, `#settings`), the home screen (it fits one phone screen) and the new round's choices |
| `web/js/debug.js` | `#debug`, the model page (a proposal), and Intro in your normal |
| `web/js/fake.js` | on localhost only: an artificial history in Indstillinger, for trying the statistics |
| `web/js/install.js` | on a phone in the browser: how to put the app on the home screen |
| `web/sw.js` | the service worker: network first, the cache when offline |
| `tools/texts.py` | parses and checks the texts and writes the bank |
| `tools/check.py` | the checks (below) |
| `tools/icons.py` | draws the app icons (`web/icon*.{svg,png}`) |

### The record
A round is stored as what happened, not as a score: the text's id and `rev` (a hash of its file), the technique, the
layout and font, and a list of events `[ms since start, code, ...]` (phases, each question shown with its order on
screen, each answer, pauses, the page hidden, scrolling, the pacer's speed). Every number on screen is computed from
that by `SCORE`, so changing the scoring rescores the whole history. The event codes are listed in `record.js`; the
open questions about the scoring are in [TUNING.md](TUNING.md).

## Adding texts
Write a `.txt` in `texts/` (format and writing rules in [texts/README.md](texts/README.md)), run
`python3 tools/texts.py` (it checks the text and regenerates the bank; `--list` shows each text's numbers), then
`python3 tools/check.py`. A text's id is its file name: never rename or delete a published text, or the rounds on it
lose their text.

## Checks and deploy
`python3 tools/check.py` checks the texts and the bank, that every script is loaded and parses (with node, when it is
there), that every stored key is in `DATA_KEYS`, and runs the app headless (Playwright, in a wide and a narrow window):
a round with each technique, a cloze text, pause and reload, the review, the statistics, a search drill, and export →
reset → import. `--static` skips the browser. On Windows: `pip install playwright` once; the check uses the Chrome or
Edge already installed.

A push to `main` runs the checks and publishes `web/` (`.github/workflows/pages.yml`). One setting is needed:
Settings → Pages → Source: "GitHub Actions".
