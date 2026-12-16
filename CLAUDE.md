# Working on LæseTutor

Read this first. [README.md](README.md) describes the app and its structure, [texts/README.md](texts/README.md) the
text format and how to write a text, [TODO.md](TODO.md) the open work, [TUNING.md](TUNING.md) the scoring questions
still to be settled from data, [CHANGELOG.md](CHANGELOG.md) what has been done and why.

## The aim
Practice for the reading test five minutes here and there, and see your progress honestly. The full exam (30 minutes,
several texts) matters less than short, frequent rounds. One user, no profiles.

## The rules
- **The record is what happened; the score is computed.** A round stores its events in time, never a score. Only
  `SCORE` (`web/js/score.js`) judges answers and computes numbers, at display time, so the scoring can change and the
  whole history is scored again. When in doubt, store one more raw fact rather than a derived number.
- **Only first readings count** in the measure, and only finished rounds. A reread, an abandoned round and a search
  drill never move "your normal".
- **No grade, no exam forecast.** The measure is effective speed against your own normal. A change is called progress
  only when it is larger than what varies from text to text.
- **Techniques are optional.** Normal is the default; the others are offered, never required.
- **An app, not a web page:** navigation is buttons (`data-go="#screen"`), never links, and every screen keeps its
  controls by its content, in one centred column (the round: one centred frame), whatever the window's width.
- **In code:** only `data.js` knows the stored keys and touches localStorage (`DATA_KEYS`); only `texts.js` knows
  the genres, categories and levels; screens render and compute nothing of their own. Plain scripts, no build step:
  deploy is a folder copy, and the app runs from `file://` too.
- `python3 tools/check.py` checks what can be checked of this, and runs the app headless; the deploy runs it too.
  `--static` skips the browser.

## Working with the user
- Short answers, in Danish. Honesty over positivity: say plainly what did not work or is untested.
- When a review or a proposal is asked for, the user comments before anything goes into TODO.md or TUNING.md, unless
  they say to add it.
- **The user tests before a commit,** with Python on Windows: the check (`python tools\check.py`) and the app in their
  browser from a local server (`python -m http.server 8000 -d web`, then http://localhost:8000). Give those commands
  with the git commands.
- **A new export from the user** goes in `exports/` (named `laesetutor-YYYY-MM-DD.json`; the folder is not committed),
  for settling the questions in TUNING.md.
- **The user's email address is private:** never put it in files, commits, artifacts or anything sent to a service.

## Conventions
- **Git:** the user commits and pushes, from a Windows cmd prompt; Claude makes no commits and gives the commands
  instead, each in its own block, starting with `cd /d C:\Projects\codebase.ai\claude-context\Projects\LaeseTutor`.
  A push to `main` publishes. Claude Code's Linux side may see the folder as another user's, so git there (status,
  diffs) needs `-c safe.directory=*`.
- **Languages:** English in the code, the docs and the changelog; the app's texts are Danish, written directly in the
  screens (one user, one language: no translation layer).
- **The changelog:** changes go under `## Next build` at the top until a build is made, in the sections Added,
  Changed and Fixed. Write what changed for the reader and why.
- **The TODO:** open work only; built work leaves it (the changelog has it). Each item says what is wrong or missing
  today and what it should become.
- **Generated files:** `web/js/textbank.js` (from `texts/*.txt`: `python3 tools/texts.py`) and the icons
  (`python3 tools/icons.py`). Change the source, then regenerate.
- **The stored data:** a new key goes in `DATA_KEYS` first. A change to the shape of stored data raises `DATA_V` and
  adds a step to `dataUpgrade()`; an import from an older version must still work.

## Texts
- 40 to start; the user asks for more when the home screen warns (10 unread left). Write them in batches, spread over
  the genres, at Middel and Svær (the user found Middel matches the test; Intro is too easy and gets no more
  texts), and run `python3 tools/texts.py --list` to see the mix.
- Original texts only, never copied from a real test or a published source.
- **Never rename or delete a published text** (the id is the file name; rounds point to it). A fix to a published text
  is fine: its `rev` changes, and the review says the text was changed since the round. **But a fix never moves an
  option, adds or removes one, or reorders a question's options or gaps:** a round stores an answer as the option's
  index in the file, so the old answers would be judged against other options. Change an option's words in place.
  The same goes for click questions, which store a sentence's index: keep the click target and the number of
  sentences before it.

## Releasing (only when the user says so)
1. Set `APP_BUILD` in `web/js/build.js` (the date and a letter per release that day: `2026-12-09a`), and rename
   `## Next build` to it.
2. Run `python3 tools/check.py`.
3. Give the user the test commands and the git commands (see Conventions): the commit
   (`git commit -m "Build 2026-12-09a: …"`) and the push.

## Words used
- **Runde** (round): one text and its questions. **Første læsning** (first reading): the only rounds that count.
- **Effektivt tempo** (effective speed): words a minute over the whole round (reading and answering, pauses left out),
  times the understanding (right answers corrected for guessing, 0 to 1).
- **Læsetempo** (reading speed): words a minute in the reading phase only (none for cloze texts).
- **Dit normale** (your normal): the median of your last 10 first readings, "typisk lo–hi" the middle half.
- **Teknik** (technique): Normal, Spørgsmål først, Overblik, Tempo. **Søg**: the scanning drill.
- **Kategori**: Find, Sammenhold, Fortolk, Ord, Teksten. **Genre**: Fagtekst, Information, Debat, Fortælling,
  Lukket tekst. **Niveau**: Intro, Let, Middel (the test's level), Svær (above the test); **Efter evne** (the default) follows your understanding (`SCORE.ability`).
