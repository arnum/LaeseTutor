# Changelog

Newest first. Each heading is the build: the date of the release and a letter per release that day. The settings show
the build you have.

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
- Works offline once opened, and installs as an app (PWA).
