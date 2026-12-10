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
- 200 to 350 words (the 80 so far are 204 to 317) and about 10 questions, so a round takes about five minutes; the tool warns outside 200 to 450. A cloze text: 10 to 12 gaps.
- A mix like the exam's: about 3 find, 2 combine, 2 interpret, 2 word and 1 text; stories lean to interpret,
  information texts to find. About half the texts have one click question; some have an order question.
- Wrong options are plausible: they use words from the text, or are true of the text but do not answer the
  question. No "all of the above", no trick negations.
- The right option does not stand out by its length or its wording. It may be the longest in at most 3 of a text's
  questions, and the shortest in at most 3 (`tools/texts.py` warns), and the wrong ones are plausible: near misses from the text, not jokes.
- `python3 tools/texts.py --list` shows each text's words, LIX and its questions per category.
