# Changelog

Newest first. Each heading is the build: the date of the release and a letter per release that day. The settings show
the build you have.

## 2026-12-10b

### Changed
- **The levels are named after the test: Intro, Let, Middel and Svær.** The user found that the old "Svær" matches
  the real test and the old "Let" is too easy to practise on. So the old levels are now Intro, Let and Middel (the
  same texts, the same rounds), and a new level, Svær, is above the test. "Alle" means Let and up, and Intro is read only when chosen. The model's standard round is now Middel.
- **Tempo and Overblik's speed is set with a slider.** The fixed speed in words a minute, or, when following your
  læsetempo, the percentage of it (Tempo 100–200 %, Overblik 120–400 %; 110 % and 200 % as before by default). The
  user found 110 % too slow. Turning the marker up or down during a round now keeps the percentage for the next one.
- **Less text, and icon buttons.** The back button and "previous question" are a drawn chevron, like the settings'
  gear, instead of a typed "‹". The explanations under choices and charts that only said what the name already says
  are cut to one short line (the new round's screen, Statistik, Indstillinger, the review). "Vælg" on the home
  screen is an icon too: the sliders, which the settings had; the settings now have a gear.

### Added
- **An artificial history, on localhost only.** In Indstillinger, when the app runs from a local server: rounds and
  search drills over a chosen number of weeks, with a reader who gets a little better each week, to try the
  statistics and the model without real data. It replaces the rounds and drills in that browser's localhost storage
  (the published app's data is apart), and each record is marked fake.
- **A training calendar on Statistik.** A square a day for the last 20 weeks, coloured by how many rounds and search
  drills you did (0, 1, 2, 3, 4 and more), and how many of the last 28 days you trained. To keep the momentum visible.
- **"Intro i dit normale?" on the model page.** Your normal after each first reading with and without the Intro
  texts, as two lines over the rounds (Intro hollow), and each level's median effective speed and understanding. For
  deciding whether Intro should count in your normal; it shows from the first round, before the model has enough.
- **"Efter evne": the level follows your understanding, and is the default.** It starts at Middel; after 3 first
  readings at the level (Normal or Spørgsmål først), a median understanding of 80 % or more moves it a level up,
  50 % or less a level down (never below Let). Computed from the rounds each time, so it can be tuned later. The new
  round's screen shows the level it is at and why. A level chosen before is kept.
- **24 new texts** (104 in all), 13 at Middel and 11 at Svær, on topics from the Intro texts: who earns on
  chocolate, corvids that plan, wild bees, a city bike share, a school camp, a tax on meat, screen time, a missed stop,
  grandma's voice messages, the library, the referee shortage, a swim club's rules, an octopus's arms, free school
  meals, fare rules and fines, a dog at the shelter, food waste in the canteen, how Copenhagen got its cycle tracks
  back, acid and teeth, ordering in the canteen's app, a new girl in class, cycling to school alone, the pancake's
  history and a bake sale.

### Fixed
- **No text selection in the app.** A hurried click that dragged a little on PC selected text instead of choosing the
  answer. Now nothing selects; the text, the options and the buttons only respond to clicks and taps.

## 2026-12-10a

### Added
- **Model (forsøg)**, at the bottom of Statistik: a proposal for taking the mix of texts out of the effective speed,
  shown on your own rounds. Each first reading is your level at that point times a factor for its genre, level,
  technique, "Som i prøven" and length; each factor is learned from all rounds at once (not from cells of genre ×
  technique, which hold too few rounds) and held near no difference until the rounds show one. Your level is a
  smooth line through the rounds, so a factor cannot take up your progress. The page shows the raw and the cleaned
  speed, the factors with their uncertainty, how many rounds each combination has, and each genre as an index
  against itself. Why: an easy text or a cloze text pushes the effective speed up without you having got better.
  It stores nothing and changes no other number; two sliders set how smooth the level is and how cautious the
  factors are. Tested on made-up rounds with known factors: it finds them roughly, uncertain below about 40 rounds.
- **40 new texts, 80 in all** (802 questions): 9 factual texts, 9 information, 8 debate, 8 stories and 6 cloze
  texts; 10 easy, 14 middle and 16 hard, so there are more hard ones to grow into. 15 have a click question, 9 an
  order question. Why: 40 texts last about six weeks at a round a day.
- **Tempo and Overblik can follow your own reading speed** (Indstillinger → Teknikkerne: fart): Tempo goes 10 %
  faster than your normal læsetempo, Overblik gives time for twice it. Until you have a normal (3 texts, not cloze),
  the fixed speed is used, and it says so. The speed is always said plainly: on the new round's screen, in the
  settings, in the round's bar (with "ord/min"), and in the round with where it comes from and, for Overblik, the
  seconds for the text. The round keeps the speed it used and whether it followed you.
- **The chart shows the genres without filtering:** each text's dot has its genre's colour and shape, the legend
  under it gives each genre's median and count, and a tap on a genre picks it out (the others fade, its median is
  drawn as a line). Hovering a dot names the genre too. The normal's line and band are grey now, so they are not
  taken for a genre.
- **Time per question for each category** (Pr. slags spørgsmål): the median seconds of your last 30 of each kind
  against the 30 before, said as faster, slower or unchanged by the same rule as elsewhere. Each kind against itself
  only, and only the questions after the text, not the cloze texts, whose gaps are filled while reading.
- **The questions in any order, as in the test.** A row of numbers above the question (the answered ones filled) goes
  to any question; ‹ and Næste move on without an answer; ☰ opens the overview, every question with Besvaret or
  Mangler, where the round is handed in (Aflever; it asks first if answers are missing). An answer can be changed
  until then. The record notes each question left and the overview shown, so the time per question stays measurable.
- **Som i prøven,** a choice on the new round's screen (Spørgsmål): the round asks only the kinds of questions the
  test asks, and leaves out clicking in the text, what a word means, and the 10 questions that need knowledge from
  outside the text (what a "leder" or a "klumme" is, and the like). A cloze text's gaps stay; each text keeps 6 to 9
  questions. Off by default. The round keeps which questions it left out, and is scored on the ones it asked; the
  review says how many were left out. The stored data is now version 2 (older rounds need no change; an older app
  will not import the new ones).

### Changed
- **The options give less away,** in all 80 texts: in many questions the right option was the longest and most
  careful, and the wrong ones were silly, so you could guess 7 of 10 without reading. The wrong options are now near
  misses taken from the text (other numbers, other days, other reasons it mentions). The right one is the longest
  in 16 % of the questions (68 % before) and the shortest in 24 % (chance is about 25 %); `tools/texts.py` warns
  when a text has it longest, or shortest, more than 3 times, and `--list` gives both shares. The cloze texts' wrong
  words are now the same kind of word and fit the sentence, so the gap needs the text around it ("samle penge ind",
  not "samle sne ind"). Rounds already read on these texts are marked in the review as read before the text changed.
- **Søg has real statistics,** as effective speed has: a chart of each drill (seconds a word, lower is better) with
  your normal, the trend (your last 10 against the 10 before), and the median wrong taps. Before, it said only how
  many drills you had done. After a drill: faster than how many of your 10 drills before it.
- **Week by week,** for effective speed and for Søg: each week's count, median and typical range (the ISO week, "uge
  50"), and the last week against the one before it. It says progress only when both weeks have 3 or more and the new
  median is outside the old week's typical range; otherwise it says the change is within what varies. Weeks, not
  months: a month is too long to wait for a verdict.
- **The two speeds are explained** where they are shown: læsetempo is words a minute while reading the text;
  effektivt tempo is the whole round, times how much you understood.

- **The home screen fits one phone screen:** the round in progress (Fortsæt), a new round with your last choices and
  one Start button, Søg and Statistik side by side, and Indstillinger as a gear at the top right. The choices have their own screen, **Ny runde** (Vælg ›), in three
  clear sections: Teknik (each with what it is), Niveau (a row of four), Teksttype (each with what it is); each level
  and kind says how many unread texts it has.
- **On a phone, in the browser, the home screen explains how to put the app on the home screen** (iPhone: Del → Føj
  til hjemmeskærm; Android: the install button, or the menu). Why: it opens full screen, and on an iPhone Safari may
  clear a website's data after a week without a visit, never a home screen app's. On an iPhone the app keeps its own
  data apart from Safari, so it says to export first if there are rounds. The ✕ hides it; Settings keeps it.

### Fixed
- Rounds from before the options were rewritten scored lower (100 % became about 60 %): the rewrite had moved the right
  option to another place in 209 questions, and a round stores an answer as the option's place. The right options are
  back where they were, so every old answer is judged as before; the rule against moving them is in CLAUDE.md.

### Changed (behind the scenes)
- A drill's score moved into `SCORE` (`SCORE.drill`), with the week grouping and the comparison, so only `SCORE`
  computes numbers. One chart (`normChart`) draws both measures.
- The check works out how many unread texts the new round's screen should show, instead of expecting a fixed number,
  so it holds when texts are added.

## 2026-12-09a

The first build.

### Added
- **Rounds:** a short text (206 to 302 words) and its questions: 40 texts in five genres (factual text, information,
  debate, story, cloze) and three levels, 402 questions in all. Multiple choice, click a sentence, put in order, and
  the cloze text's gaps. Each question has a category (Find, Sammenhold, Fortolk, Ord, Teksten).
- **Techniques,** optional per round: Normal, Spørgsmål først, Overblik (limited time for the text) and Tempo (a line
  marker at a set speed, adjustable during the round).
- **The review:** each question with your answer, the right one and where it stands in the text, marked in the text.
- **Statistics:** effective speed for each new text with your normal (the median of the last 10, typically lo–hi)
  and a trend that only says up or down beyond the usual variation; right answers per category; the techniques side
  by side; every round.
- **Søg:** a scanning drill on texts you have read.
- **Pause** and the page hidden stop the clock; a round in progress survives a reload and waits under the pause
  cover.
- **The data** stays in the browser (localStorage), with export, import (joined by id) and reset. Each round is
  stored as raw events, so the scoring can change later.
- A warning on the home screen when 10 unread texts or fewer are left.
- **An app's home screen:** the new round first, then a tile for each other screen (Søg, Statistik with your normal,
  Indstillinger). All navigation is buttons, and every screen has a "‹ Forsiden" button.
- **The round is one centred frame** on a wide screen, so the bar's buttons (✕, the clock, pause) and the footer's
  (Næste) stay by the text instead of at the window's edges.
- Works offline once opened, and installs as an app (PWA).
