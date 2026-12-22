# The texts

One file per text, `texts/<id>.txt`, where the id is the file name (`fact-bisons.txt` has the id `fact-bisons`). A new
text is a new file; then run `python3 tools/texts.py`, which checks every text and writes the app's bank
(`web/js/textbank.js`). Never change an id once the text has been published: the statistics refer to it. Changing a
text's wording is fine (its `rev` changes, and the statistics keep the rev each round was read with).

## The format

```
title: Bisonerne vender tilbage
genre: fact
level: 2
---
The text. Paragraphs are separated by a blank line.

## A heading is a line of its own

- A list item is a line starting with a dash.
- Each item is a block of its own.
---
1 find | Hvornår kom de første bisoner til Lille Vildmose?
- I 2010
+ I 2012
- I 2016
- I 2020
@ I 2012 blev de første

2 interpret | Hvorfor skriver forfatteren om ulvene?
...

3 text click | Klik på den sætning, der viser forfatterens holdning.
@ a piece of the right sentence

4 find order | Sæt trinnene i den rækkefølge, de står i teksten.
= first step
= second step
= third step
```

**Sources and notes.** A header may also have `source:` lines (a URL, then in brackets what it backs) and `note:`
lines (a doubt, a simplification, background), as many as needed. They document the text and never reach the app or
its bank, and adding or changing them leaves the rev alone, so old rounds are not marked as read in another version.
Every checkable fact in a fact, debate or info text should have a source; a claim without a reliable one gets a note.
`--list` shows how many sources each text has.


- **Header:** `title`, `genre` and `level` (the text and its questions together): 1 Intro (too easy to practise on;
  read only when chosen), 2 Let, 3 Middel (the test's own level), 4 Svær (above the test). New texts are 3 or 4.
- **Genres:** `fact` (fagtekst: articles, explanations), `info` (information: leaflets, rules, guides, programmes),
  `debate` (debat: letters to the editor, columns, editorials), `story` (fortælling: short stories, extracts), `cloze`
  (lukket tekst).
- **A question** is a line `N category [kind] [outside] | the question`, numbered from 1, then its lines:
  - `+` the right option, `-` a wrong one (a multiple-choice question has 3 or 4 options, one right);
  - `@` where the answer is: an exact piece of the text, inside one paragraph. Required for find, combine and word
    questions (combine may have several); the review quotes it.
  - `=` an order question's items, in the right order (3 to 6; the app shuffles them).
- **Categories:** `find` (it says so in the text), `combine` (put two or more places together), `interpret` (between
  the lines: why, attitude, mood, what is meant), `word` (a word or phrase as it is used here), `text` (the text as a
  whole: its kind, sender, purpose, structure).
- **Kinds:** `mc` (the default), `click` (tap the sentence; one `@`, found in exactly one sentence), `order`.
- **`outside`** marks a question that needs knowledge from outside the text (what a "leder" or a "klumme" is, a
  text's kind by name). "Som i prøven" leaves it out, with click questions and word questions (not the cloze gaps),
  which the test does not ask either. The mark does not change the text's `rev`. Prefer a question the text answers;
  each text keeps at least 6 questions the test would ask.
- **A cloze text** (`genre: cloze`) has gaps in the text, `{{right|wrong|wrong}}` (3 or 4 options, the right one first;
  the app shuffles them), 8 or more. Each gap is a question of its own (category word). The wrong words are the same kind of
  word and fit the sentence's grammar, so only the text around the gap tells them apart. It may have questions after
  the gaps too.

## Writing a text

- Original texts only: never a real exam text or a copy of a published one.
- 200 to 350 words and about 10 questions, so a round takes about five minutes; the tool warns outside 200 to 450. A cloze text: 8 gaps or more, about 10 is best.
- A mix like the exam's: about 3 find, 2 combine, 2 interpret, 2 word and 1 text; stories lean to interpret,
  information texts to find. About half the texts have one click question; some have an order question.
- Wrong options are plausible: they use words from the text, or are true of the text but do not answer the
  question. No "all of the above", no trick negations.
- The right option does not stand out by its length or its wording. It may be the longest in at most 3 of a text's
  questions, and the shortest in at most 3 (`tools/texts.py` warns), and the wrong ones are plausible: near misses from the text, not jokes.
- **One frame per question.** All options start the same way (the same opening word, or all sentences, or all
  noun phrases) and all end with or all without a full stop. The right option is never the only one that differs in
  frame, in a hedge (måske, nok, i hvert fald, delvis) or in register. Balance length inside the frame, never by
  changing the frame or padding a wrong option. `tools/texts.py` warns when the right option alone breaks it.
- **Ask about meaning, not wording.** The right option says the text's point in other words; it does not copy the
  sentence the answer is in. At least one wrong option uses the text's own words from a neighbouring place. A stem
  does not repeat the key words of the answer's sentence, and a click stem names what the sentence does ("hvor
  skribenten giver modparten ret"), not what it says.
- **Judge the options together, not one at a time.** If only the right option is said in other words (or only it is
  about feelings, or only it is a full sentence), that is the tell turned round: at least one wrong option is said in
  other words too, in the same frame. `tools/texts.py` warns when the right option lifts two content words in a row
  from its `@` while no wrong option uses the text's words, and when it alone avoids them.
- **Combine means two places.** A combine question has an `@` for each place it puts together (the tool warns at one).
  Test it: cover each `@` in turn; if the question can still be answered from the other alone, it is find. A second
  `@` that only repeats the stem's premise does not count.
- **Every wrong option is wrong for a reason** a careful but hasty reader could fall for: the literal reading, a fact
  from elsewhere in the text that does not answer this question, cause and effect swapped, an over-generalisation, or
  general knowledge the text contradicts. For each, you can point to the place in the text that rules it out; if you
  cannot, it is not wrong, rewrite it. Check it against every rule and fact in the text, not only the `@` (an
  exception elsewhere can make it right), and against the text's own headings. A wrong option about a feeling or a
  motive is contradicted by a sentence you can name; "it is not the most likely reading" is not enough. An over-reading claims something the text never says, never a stronger form of
  the right answer. Every stem names its scope ("mest", "i denne scene").
- **A level is set by its questions, not its words.** LIX and rare words are not difficulty. Middel (the test) asks
  for some combining and interpreting with near-miss options. Svær asks more of the reader, not of their vocabulary:
  at least three questions that need two paragraphs or an unstated premise, questions on the writer's stance and on
  how sure the text is ("tyder på" or "viser"), on what a paragraph does, and wrong options that are true in the text
  but answer another question. Write down, for each question, which paragraphs its answer needs: a second place that
  only repeats the stem does not count, nor does a hard word. A cloze text: at Middel a gap may be closed in its own
  sentence, but one wrong word is a near miss there and no gap can be filled in unread; at Svær more than half of the
  gaps are ruled out only by another sentence. Text pairs on one topic at two levels must not share questions.
- **The level is read blind.** A reader who has not seen the header gives the text with its questions a level (the
  `blind.py make` batch shows none). If it differs, the questions change, or the level does.
- **No answer a pupil can learn.** "How sure is the text?" must not always have the careful answer as its key: ask
  now and then which claim the text is surest of, and let another option say "men" too (the tool warns). Not every
  debate writer grants the other side a point, not every sender is frank and kind, not every story ends in quiet
  reconciliation, and the kindest option is not always the right one.
- **Facts are checked and sourced.** Every number, date, study and real rule is checked against a reliable source
  (official bodies, research, lex.dk) and named in a `source:` line; a doubt or a rounding goes in a `note:`. Invented
  details belong to invented senders (a made-up school, company or club), never to a real institution.
- **Solve it blind before it is published.** `python3 tools/blind.py make OUT id …` writes the text with its options
  shuffled and no key; a reader who has not seen the file answers every question and names every other option they
  could defend. `python3 tools/blind.py check OUT` lists each answer that differs from the key and each doubt: fix
  those, and solve the changed questions again.
- `python3 tools/texts.py --list` shows each text's words, LIX, its questions per category and its sources.
