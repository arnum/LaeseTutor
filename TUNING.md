# Tuning

The scoring is a first guess. Every round is stored as raw events (see README, "The record"), and every number is
computed by `SCORE` in `web/js/score.js`, so each question below can be settled later from an export, and the whole
history is scored again. To look at the data: Indstillinger → Eksportér, and put the file in `exports/`.

## What is stored per round
The text (id and `rev`), the technique and its speed, the layout (split or tabs), the font size, the screen size, and
the events: each phase's start, each question shown (with its options' order on screen), each answer and change of
answer, each question left, the text shown or hidden while answering (narrow screens), scrolling (at most once a
second), pauses, the page hidden, time lost to a reload, the pacer's speed, the overview's time running out, and the
end. Per search drill: each word, its time, the wrong taps, and whether the page was hidden meanwhile.

## Open questions
- **Your normal: 10 rounds, the middle half.** Is 10 the right window (the noise between texts against how fast real
  progress shows)? Is the middle half (25–75 %) the right "typically"? Check: the spread of effective speed between
  texts of one level, once there are 20 or more first readings.
- **The trend: last 10 against the 10 before.** "Up" only when the new median is above the old 75 % point. It needs 16
  first readings to say anything. Check: how often it says "up" or "down" when nothing changed (shuffle the order).
- **Week against week.** The verdict needs 3 values in each of the two weeks, and the new median outside the old
  week's middle half. With 3 to 5 values a week the middle half is wide, so it will mostly say "uændret". Check: how
  many values a week there are, and whether a rolling window (the last 7 days against the 7 before) says more.
- **The levels are not comparable.** Effective speed on a hard text is lower; your normal mixes the levels unless
  filtered. Options: a normal per level, or a factor per level (from your own medians per level) so all count on one
  scale. Check: the median per level once each has 5 first readings.
- **The genres are not comparable either.** Effective speed mixes cloze texts (fill a gap from a few words around
  it, while reading) with stories, debates and factual texts (ten questions after the text). A cloze text may give a
  quite different number, and then your normal varies more than it should. Options: leave cloze texts out of the
  normal, give them a normal of their own, or a factor per genre. Check: the median per genre once each has 5 first
  readings, against the spread within one genre.
- **Tempo and Overblik following your speed: 120 % and 200 % of your normal læsetempo by default** (Tempo was
  110 %, which the user found too slow). The base is now the læsetempo of own-pace rounds only (Normal, Spørgsmål
  først), so paced rounds no longer feed their own speed. Perhaps the normal læsetempo (read carefully) is still below
  what you can read. Check: the percentage the user settles on, understanding in pacer rounds against normal ones at it, and how
  often the speed is changed during a round.
- **Should Intro count in "dit normale"?** Today it does. Intro texts are easier, so they may lift the normal.
  Check: "Intro i dit normale?" on the model page (#debug): the normal with and without Intro, once there are rounds
  at both.
- **"Efter evne": 3 rounds, up at 80 %, down at 50 % understanding.** Check: whether it settles on a level or jumps
  between two, and whether understanding at the level it picks stays between the limits.
- **Time per question in the question phase.** It counts from a question shown until you leave it; reading the text
  again to answer counts in. A question returned to later adds its time. Check: whether the questions skipped and
  returned to take much longer.
- **The guessing correction for click and order.** A click question's chance is 1 in the number of sentences and an
  order question's 1 in n!, which is near nothing; a reader who gets the first and last right has understood more than
  nothing. Options: partial credit for order (pairs in the right order).
- **Effective speed = words a minute × understanding.** Understanding below the chance level counts as 0, so a fast
  round with guessed answers scores 0. Is the product the right blend? Check: the rounds where the two pull apart
  (fast and few right, slow and all right).
- **The time counts the answering.** Effective speed uses the whole active time (reading and answering), as the test
  does; læsetempo the reading only. With Spørgsmål først, the time with the questions before the text counts as
  answering. Check: the share of time in each phase per technique.
- **Text length.** The texts are 206 to 302 words; longer texts may give a steadier number. Check: the spread of
  effective speed against the number of words.
- **The search drill.** The median seconds per word: is a word found by chance (where you happened to look) too
  noisy? The targets are long words, names and numbers that occur once; numbers may be found faster. Check: time per
  kind of word.
