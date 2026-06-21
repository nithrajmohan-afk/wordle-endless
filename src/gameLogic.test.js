// Run with: node src/gameLogic.test.js
// Lightweight assertion-based tests, no framework needed.
import { scoreGuess, analyzeGame } from "./gameLogic.js";

let passed = 0,
  failed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error("  FAIL:", msg);
  }
}
function eq(a, b, msg) {
  assert(JSON.stringify(a) === JSON.stringify(b), `${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
}

// helper to run analytics from guesses + answer
function analyze(guesses, answer) {
  const results = guesses.map((g) => scoreGuess(g, answer));
  return analyzeGame(guesses, results, answer);
}

console.log("scoreGuess: duplicate-letter handling");
eq(scoreGuess("allay", "alley"), ["correct", "correct", "correct", "absent", "correct"], "allay vs alley");
eq(scoreGuess("speed", "erase"), ["present", "absent", "present", "present", "absent"], "speed vs erase");
eq(scoreGuess("crane", "crane"), ["correct", "correct", "correct", "correct", "correct"], "exact match");
eq(scoreGuess("fizzy", "crane"), ["absent", "absent", "absent", "absent", "absent"], "no overlap");

console.log("analyzeGame: first guess never wastes");
{
  const a = analyze(["slate", "crane"], "crane");
  assert(a.perGuess[0].wasted === false, "first guess cannot waste");
  assert(a.perGuess[1].wasted === false, "crane reuses known A,E and adds new letters");
}

console.log("analyzeGame: reusing a gray letter is flagged");
{
  const a = analyze(["muddy", "milks"], "crane");
  assert(a.perGuess[1].grayReuse >= 1, "milks reuses gray M");
}

console.log("analyzeGame: dropping known greens is flagged");
{
  const a = analyze(["crush", "blame"], "crane");
  eq(a.perGuess[1].greenViolation, 2, "blame drops C and R greens");
}

console.log("analyzeGame: omitting known yellow is flagged");
{
  // react vs crane: r@0 present(yellow, r is at idx1 in crane), e@1 present,
  // a@2 correct, c@3 present, t@4 absent. Gives genuine yellows R,E,C plus green A.
  const sc = scoreGuess("react", "crane");
  eq(sc, ["present", "present", "correct", "present", "absent"], "react vs crane scoring");
  const a = analyze(["react", "synds"], "crane");
  // after react: known present = R,E,A,C. "synds" omits all four known letters.
  eq(a.perGuess[1].yellowMisplace, 4, "synds omits R,E,A,C");
}

console.log("analyzeGame: green letters not double-counted as absent");
{
  const a = analyze(["lolly", "llama"], "llama");
  eq(a.perGuess[1].yellowMisplace, 0, "llama uses known L,A");
  eq(a.perGuess[1].grayReuse, 0, "no gray reuse");
}

console.log("analyzeGame: clean run reports zero wasted");
{
  const a = analyze(["slate", "crane"], "crane");
  eq(a.wastedCount, 0, "clean two-guess solve");
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
