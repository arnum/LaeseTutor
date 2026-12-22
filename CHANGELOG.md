# Changelog

Newest first. Each heading is the build: the date of the release and a letter per release that day. The settings show
the build you have.

## 2026-12-22a

### Added
- **62 new texts, 21 at Middel and 41 at Svær** (174 in all: 65 Middel, 44 Svær), 12 or 13 in each genre. Among them:
  eels, Rapa Nui, braille, the shipping container, lost wallets and the tulip mania; faulty goods, home insurance,
  a climbing hall and a writing contest; graffiti, fireworks, true crime and a closed village school; 13 stories;
  cloze texts on smallpox, money, stamps, zero and rumours; Clever Hans, scurvy, railway time and the chess machine;
  the kilo, Pluto, a gym offer with a catch, a letter that plays down a data leak, a satire and a narrator who cannot
  see himself. Facts were checked against sources (kept in the file), and every text was read by an editor and solved
  blind at least twice before it was added.
- **Two rules for writing texts** (`texts/README.md`): the level is read blind, by a reader who has not seen it, and
  no answer may be one a pupil can learn (the careful one, the kind one). `tools/texts.py` warns when the right answer
  to "how sure is the text?" is the only one with "men".
- **Eight browser checks of what must not lose a round or its data** (`trouble_run` in
  `tools/check.py`), one for each fix below.

### Changed
- **Overblik reads a cloze text as Normal,** and the new round's screen says so. A cloze text is answered while it is
  read, so there is no overview to get first.
- **16 published texts changed level** after a review by readers who did not know the level. Eleven Svær texts were
  really Middel: their words were hard, not their questions. Two went from Let to Middel and three from Intro to Let.
  Old rounds are scored under the new level, so "Efter evne" may pick another level than before.

### Fixed
- **Wrong options that could also be defended,** in 18 questions in the published texts, now say something the text
  rules out. No option moved, so old answers are still judged right. About 45 smaller faults went with them: right
  answers in poor Danish, a pancake recipe that did not add up, commas. A last blind reading of all 174
  texts found no question with two right answers, and about 25 language and fact errors, which are fixed.
- **A round left at the overview of the questions could not be continued.** After the last question, "Fortsæt" (or a
  reload) gave an empty screen, and the round could only be ended. It now goes on at the overview.
- **Overblik broke on every cloze text:** when the time ran out (about half a minute) the gaps could no longer be
  filled.
- **A finished round was lost without a word when the browser's storage was full.** The app now says so, keeps the
  round in progress as finished, and saves it when there is room.
- **Two open tabs overwrote each other's rounds.** Each now reads what the other has written.
- **No to reading a text again still ended the round in progress.** It is now ended only after both questions.
- **The time per question was too low** when you went from a question to the overview and back to the same one: the
  second visit was not recorded. Rounds from before this build keep the low time; effective speed was never affected.
- **A broken record in an imported file stopped the home screen from opening.** Each record is now checked as it comes
  in; the broken ones are left out and counted. A file that is no export says so in Danish.
- **Stored data that could not be read was overwritten by the next round.** It is now set aside, said once and
  included in the export.

## 2026-12-16a

### Added
- **Eight new Svær texts** (112 in all): placebo, deep-sea mining, night trains, surveillance cameras, blood
  donation, dying languages and two stories. Svær had only 10 texts, too few for "Efter evne" to stay there.
- **A test that moves Efter evne's staircase** (three good rounds up, three poor ones down), and one that checks an
  artificial round has a real round's fields and event codes.

### Changed
- **Efter evne falls back to a neighbour when its level is read:** the level below first, then above. The setup says
  so ("Svær er læst, så du får Middel") instead of showing no texts.
- **Level is one choice:** Efter evne, Let, Middel (marked "som prøven") and Svær side by side, with Intro and Alle
  as small chips in the same group. The rule (up at 80 % in 3 rounds, down at 50 %; Tempo and Overblik don't count)
  is stated under it. Settings saved with the old default "Alle" move to Efter evne once.
- **The speed of Tempo and Overblik is set by the technique on the new round's screen,** not in the settings. Before
  you have a læsetempo it is in words a minute ("indtil du har læst 3 tekster"); after that in % of your læsetempo, and
  Overblik as a share of your normal reading time. The choice between fixed and following is gone: the app follows as
  soon as it can. Tempo's default is 120 % (110 % was too slow), and changing it during a round keeps the slider's range.
- **Your læsetempo for Tempo and Overblik comes from own-pace rounds only**, so paced rounds don't feed their own speed.
- **The whole "Ny runde" header is a button** to the setup, the sliders icon at its edge.
- **Terms are explained once.** Statistik defines effective speed; the review's tiles carry their meaning in the label.
  The volume line (rounds, texts, minutes) sits in the Træning card. The settings' data card is called "Dine data".
- **Texts checked for facts and fit:** wild bees "hver tredje" (was "hver femte"; 56 of 244 species threatened, 19
  gone), cloze-canteen-waste moved to Middel, ambiguous gaps and options fixed in 17 texts, giveaway wrong options
  replaced with near misses, and some questions recategorised as Find.

### Changed (texts, after a review of all 112)
- **Factual errors fixed:** the Greenland shark swims just over 1 km/h, not under; movable type existed in China and
  Korea before Gutenberg (new in Europe); ARPANET was built to share computers, not to survive a war; there are petrol
  stations at Disney World (the story now says "inde i parken"); a child's fare fine applies under 16, not 15; a hive
  holds up to 60,000 bees; blood donation's travel wait varies and the 4/3 split by sex is gone (not in any official
  source); the social-media leader is dated spring 2025, before the Danish age-limit agreement; Welsh has grown
  among the young since the 1980s (not lately); and smaller precisions in cocoa prices, tardigrades, the energy label,
  the climate (1.3 °C) and acid on teeth.
- **The right option no longer stands out by its form.** About 60 questions had three wrong options in one frame
  ("For at vise, at …") and the right one in another, or the only hedge; they now share one frame.
- **Combine means two places.** About 45 combine questions answered by one sentence either got their second place
  (an @) and a reworded stem, or became Find. Silly distractors were replaced by near misses, cloze gaps with synonym
  pairs or two right words were fixed, and stems that gave the answer away were reworded.
- **Answers no longer copy the text.** The right option says the answer in other words, or a wrong option borrows
  the text's words too, so matching words no longer finds it: no Middel or Svær text has a right option that copies
  its sentence (there were about 130 such questions in all), Let and Intro at most one each.
- **Every text has at least two combine questions** (43 had fewer): find questions became questions that put two
  places together, with a second @.
- **Cloze gaps are decided by meaning, not grammar.** Every gap was read with each of its words; about 25 that a
  preposition, particle or article decided, or that had a second right word, were rewritten around the gap.
- **Levels follow what the questions ask, not the words.** The Svær texts got questions across paragraphs, on stance
  and on what is assumed (some questions now ask something else, which the old rounds of those texts are scored
  against). Texts whose questions asked less than their label moved down (14 to Let, 3 to Middel), viking-ships and
  photograph moved up.
- **A second review, and a blind solve, after the rewrite.** The rewrite had brought in new faults, so all 112 texts
  were reviewed again and then answered by readers who saw neither the key nor the files (options shuffled). They
  matched the key in 1117 of 1118; the one miss and about 40 questions where a second option could be defended were
  fixed and solved blind again. Fixed in this round:
  - facts: the four-day week lowers results against five days (it did not make them fall), mostly for pupils from poor
    families; a meat tax leaves low-income families better off only on average and only with an equal cheque per
    person; a first blood donation now follows bloddonor.dk (blood is given on the first visit); about three quarters
    of the world is online (ITU 2025); the climate text cites WMO; tardigrades: most survived space, few survived
    the full sunlight; a Greenland shark can grow over five metres; the boy in "Fotografiet" is twelve.
  - wrong options that were also right, about 30, now ruled out by a sentence in the text; click questions name
    what only one sentence does; questions whose answer was not in the text got it in the text or a new stem.
  - tells the first rewrite made: the right option alone said in other words, alone about feelings, alone with a
    colon; now at least one wrong option shares its form.
  - combine questions that one place answered (about 25) put two places together or became Find; Svær texts got
    questions on how sure the text is.
  - levels: 7 texts moved down (kennel, the-letter, cycling-city 4→3; printing-press, language-learning, bike-share,
    four-day-week 3→2). Now 22 Intro, 45 Let, 31 Middel, 14 Svær.
- **Click targets stay put.** A click answer is stored as a sentence's number, so two fixes that had moved a target
  (printing-press, audition) were set back, and the moon-landing text keeps its sentence count after the splitter fix.

### Added (texts)
- **Sources in the text files:** `source:` and `note:` header lines say where each fact comes from, or why it is
  doubtful. They never reach the app and don't change a text's rev.
- **Four new checks in tools/texts.py:** the right option alone breaking the frame of a question, a combine
  question with a single @, fewer than two combine questions in a text, and right options that copy their sentence's
  words (none at Middel and Svær, one in a Let or Intro text). texts/README.md has the writing rules the review settled.
- **Two more checks:** a right option that lifts two content words in a row from its sentence when no wrong option
  uses the text's words, and the reverse, the right option alone avoiding the text's words (at most one per text).
  README adds: judge the options of a question together; cover each @ to test a combine; check a wrong option against
  every rule in the text.
- **tools/blind.py** writes texts with shuffled options and no key for a blind solve, and checks the answers against
  the key. README: every new or changed question is solved blind before it is published.

### Fixed
- **An import can no longer bring artificial history** into the real app: records marked fake come in only on a
  local server. Statistik offers "Fjern kunstig historik" when any are present.
- The stats' Model button has a drawn chevron instead of a typed "›".
- **The browser check says why the app did not start** (the page's errors) instead of timing out on the home screen.
- **Sentences split right after a name's initial and "pr."** ("John F. Kennedy", "pr. 100 vask" no longer break a
  sentence in two in click questions), and "min." after a word is no longer taken for "minutter".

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
