# Changelog

Newest first. Each heading is the build: the date of the release and a letter per release that day. The settings show
the build you have.

## Next build

### Added
- **40 new texts, 80 in all** (802 questions): 9 factual texts, 9 information, 8 debate, 8 stories and 6 cloze
  texts; 10 easy, 14 middle and 16 hard, so there are more hard ones to grow into. 15 have a click question, 9 an
  order question. Why: 40 texts last about six weeks at a round a day.
- **Som i prøven,** a choice on the new round's screen (Spørgsmål): the round asks only the kinds of questions the
  test asks, and leaves out clicking in the text, what a word means, and the 10 questions that need knowledge from
  outside the text (what a "leder" or a "klumme" is, and the like). A cloze text's gaps stay; each text keeps 6 to 9
  questions. Off by default. The round keeps which questions it left out, and is scored on the ones it asked; the
  review says how many were left out. The stored data is now version 2 (older rounds need no change; an older app
  will not import the new ones).

### Changed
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
