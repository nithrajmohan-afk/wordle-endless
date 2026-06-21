# Endless — unlimited word puzzles with guess analytics

A word-guessing game with no daily limit, adjustable difficulty, and a post-game
review that shows you where you wasted guesses.

**Play it:** https://YOUR-USERNAME.github.io/wordle-endless/

![gameplay](docs/screenshot.png)

---

## Why this exists

The popular daily word game does one puzzle a day and tells you nothing about
*how* you played. I talked to a handful of regular players and heard three things
repeatedly:

1. The one-puzzle-a-day limit is frustrating when you want to keep playing.
2. People replay to get better, but there's no feedback on what they did wrong.
3. The fixed difficulty doesn't suit everyone — some want a tougher challenge,
   some an easier one.

Endless is a small, opinionated response to those three points.

## What it does

**Unlimited play.** Start a new game any time. No waiting until midnight.

**Adjustable difficulty, two ways.** Five curated levels (Starter → Expert) are
the front door. Each is a deliberate bundle of three dials: word length (4–7),
word rarity (common vs. rare), and number of guesses. Power users can open a
hidden custom mode and set those dials themselves.

**Guess analytics — the part that's actually new.** After every game, "Review my
guesses" replays your moves and flags any guess that ignored information you'd
already uncovered:
- dropping a letter you'd confirmed in the right spot (green),
- reusing a letter you already knew wasn't in the word (gray),
- leaving out a letter you knew was in the word somewhere (yellow).

Each guess is tagged *solid* or *wasted info*, with a plain-English reason. The
idea: replay should make you better, so the game should show you what "better"
looks like.

## Product decisions worth noting

**Curated levels in front, custom mode hidden.** Exposing raw difficulty dials to
everyone makes the first choice harder and muddies any analysis of which settings
people actually like. Named levels give players a vibe to pick and give clean
buckets to measure. The dials still exist for the small group that wants them.

**Two separate word lists, on purpose.** The *answer pool* (what the game picks as
the secret word) is curated and intentionally small, so answers are fair and
recognizable. The *guess-validation list* is the full English dictionary
(~96k words across lengths), so a player typing a sensible real word is never told
"not in word list." These are different jobs and conflating them is the most
common way these games annoy people. (Measured: the naive single-list approach
accepted only 3–10% of real words as guesses. The split fixes that.)

**Honest difficulty.** Common and rare answer pools are de-duplicated against each
other, so a "rare" game never serves you a word that's actually common.

## How difficulty maps to the dials

| Level | Length | Rarity | Guesses |
|---|---|---|---|
| Starter | 5 | common | 6 |
| Tricky | 5 | rare | 6 |
| Short & Sharp | 4 | rare | 5 |
| Long Haul | 6 | common | 6 |
| Expert | 7 | rare | 5 |

## Tech

- React + Vite, deployed as a static site on GitHub Pages.
- Game logic (scoring + analytics) lives in `src/gameLogic.js`, separated from the
  UI so it can be unit-tested. Run the tests with `node src/gameLogic.test.js`.
- Answer pools ship with the bundle (small); validation dictionaries load on
  demand per word length to keep the initial payload light.

## Run locally

```bash
npm install
npm run dev        # start dev server
node src/gameLogic.test.js   # run the logic tests
npm run build      # production build into dist/
```

## Deploy to GitHub Pages

1. Create a repo named `wordle-endless` and push this project.
2. Confirm `base` in `vite.config.js` matches your repo name (`/wordle-endless/`).
3. Run `npm run deploy` (uses the `gh-pages` package to publish `dist/`),
   **or** enable Pages manually: Settings → Pages → deploy from the `gh-pages`
   branch.
4. Your link will be `https://YOUR-USERNAME.github.io/wordle-endless/`.

## Known limitations

- The validation dictionary is permissive: it accepts obscure and archaic words
  (and some proper nouns) as guesses. That's a deliberate trade — better to accept
  a weird real word than reject a normal one. Answers are never affected, since
  they come only from the curated pools.
- Stats (streak, win rate) are in-memory and reset on refresh. Persisting them is
  a natural next step.

## What I'd build next

- Persist stats and analytics across sessions.
- Track wasted-guesses-per-game over time as a personal "improvement" line — the
  metric that would tell me whether the analytics feature actually helps people.
- A shareable result grid.

---

*Built as a product exercise: real user input, deliberate scoping, and a feature
that does something the original doesn't.*
