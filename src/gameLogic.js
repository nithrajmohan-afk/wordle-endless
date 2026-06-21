// Pure game logic, separated from the component so it can be unit-tested
// directly (the analytics is the product differentiator and must be correct).

// Score a guess against the answer -> array of "correct" | "present" | "absent".
// Handles duplicate letters correctly via a two-pass algorithm.
export function scoreGuess(guess, answer) {
  const res = Array(guess.length).fill("absent");
  const answerChars = answer.split("");
  const used = Array(answer.length).fill(false);
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === answerChars[i]) {
      res[i] = "correct";
      used[i] = true;
    }
  }
  for (let i = 0; i < guess.length; i++) {
    if (res[i] === "correct") continue;
    for (let j = 0; j < answer.length; j++) {
      if (!used[j] && guess[i] === answerChars[j]) {
        res[i] = "present";
        used[j] = true;
        break;
      }
    }
  }
  return res;
}

// Analyze a finished game. For each guess, determine whether it "wasted"
// information the player already had, using ONLY knowledge available before
// that guess:
//   greenViolation  - put a different letter in a known-green position
//   grayReuse       - reused a letter already confirmed absent
//   yellowMisplace  - omitted a letter known to be in the word
// Also reports newLetters: how many untried letters the guess tested.
export function analyzeGame(guesses, results, answer) {
  const knownGreens = {};
  const knownPresent = new Set();
  const knownAbsent = new Set();
  const triedLetters = new Set();
  const perGuess = [];

  for (let g = 0; g < guesses.length; g++) {
    const guess = guesses[g];
    const score = results[g];
    let greenViolation = 0;
    let grayReuse = 0;
    let yellowMisplace = 0;
    let newLetters = 0;

    for (let i = 0; i < guess.length; i++) {
      const ch = guess[i];
      if (knownGreens[i] && guess[i] !== knownGreens[i]) greenViolation++;
      if (knownAbsent.has(ch)) grayReuse++;
      if (!triedLetters.has(ch)) newLetters++;
    }
    for (const ch of knownPresent) {
      if (!guess.includes(ch)) yellowMisplace++;
    }

    const wasted = greenViolation + grayReuse + yellowMisplace > 0;
    perGuess.push({ index: g, guess, score, greenViolation, grayReuse, yellowMisplace, newLetters, wasted });

    for (let i = 0; i < guess.length; i++) {
      const ch = guess[i];
      triedLetters.add(ch);
      if (score[i] === "correct") {
        knownGreens[i] = ch;
        knownPresent.add(ch);
      } else if (score[i] === "present") {
        knownPresent.add(ch);
      } else {
        if (!knownPresent.has(ch)) knownAbsent.add(ch);
      }
    }
  }

  const wastedCount = perGuess.filter((p) => p.wasted).length;
  return { perGuess, wastedCount };
}

export function pickAnswer(pool) {
  return pool[Math.floor(Math.random() * pool.length)].toLowerCase();
}
