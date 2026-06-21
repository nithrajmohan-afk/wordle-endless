import React, { useState, useEffect, useCallback, useMemo } from "react";
import { scoreGuess, analyzeGame, pickAnswer } from "./gameLogic.js";
import ANSWERS from "./data/answers.json";

// Curated difficulty levels: opinionated bundles of length, rarity, guesses.
const LEVELS = [
  { id: "starter", name: "Starter", blurb: "5 letters, everyday words, 6 guesses", length: 5, rarity: "common", maxGuesses: 6 },
  { id: "tricky", name: "Tricky", blurb: "5 letters, rare words, 6 guesses", length: 5, rarity: "rare", maxGuesses: 6 },
  { id: "short", name: "Short & Sharp", blurb: "4 letters, rare words, 5 guesses", length: 4, rarity: "rare", maxGuesses: 5 },
  { id: "long", name: "Long Haul", blurb: "6 letters, common words, 6 guesses", length: 6, rarity: "common", maxGuesses: 6 },
  { id: "expert", name: "Expert", blurb: "7 letters, rare words, 5 guesses", length: 7, rarity: "rare", maxGuesses: 5 },
];

const TILE_COLORS = {
  correct: { bg: "#3aa655", fg: "#fff", border: "#3aa655" },
  present: { bg: "#d9a521", fg: "#fff", border: "#d9a521" },
  absent: { bg: "#3a3a3c", fg: "#fff", border: "#3a3a3c" },
  empty: { bg: "transparent", fg: "#e7e7e7", border: "#3a3a3c" },
  filled: { bg: "transparent", fg: "#e7e7e7", border: "#6f6f70" },
};
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

// Cache loaded validation dictionaries by length.
const validationCache = {};
async function loadValidation(length) {
  if (validationCache[length]) return validationCache[length];
  const base = import.meta.env.BASE_URL || "/";
  const res = await fetch(`${base}data/valid-${length}.json`);
  const arr = await res.json();
  const set = new Set(arr);
  validationCache[length] = set;
  return set;
}

export default function WordGame() {
  const [screen, setScreen] = useState("menu");
  const [config, setConfig] = useState(null);
  const [answer, setAnswer] = useState("");
  const [validSet, setValidSet] = useState(null);
  const [loadingDict, setLoadingDict] = useState(false);
  const [guesses, setGuesses] = useState([]);
  const [results, setResults] = useState([]);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState("playing");
  const [toast, setToast] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [customLen, setCustomLen] = useState(5);
  const [customRarity, setCustomRarity] = useState("common");
  const [customGuesses, setCustomGuesses] = useState(6);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [stats, setStats] = useState({ played: 0, won: 0, streak: 0, bestStreak: 0 });

  const startGame = useCallback(async (cfg) => {
    const pool = ANSWERS[cfg.length][cfg.rarity];
    const ans = pickAnswer(pool);
    setAnswer(ans);
    setConfig(cfg);
    setGuesses([]);
    setResults([]);
    setCurrent("");
    setStatus("playing");
    setShowAnalytics(false);
    setScreen("game");
    // Load the validation dictionary for this length (full real-word list).
    setValidSet(null);
    setLoadingDict(true);
    try {
      const set = await loadValidation(cfg.length);
      // Always accept words from the answer pools too, as a safety net.
      for (const t of ["common", "rare"]) for (const w of ANSWERS[cfg.length][t]) set.add(w);
      setValidSet(set);
    } catch (e) {
      // Fallback: if the dictionary fails to load, accept the answer pools only.
      const fallback = new Set();
      for (const t of ["common", "rare"]) for (const w of ANSWERS[cfg.length][t]) fallback.add(w);
      setValidSet(fallback);
      flashToast("Word list offline, limited validation");
    } finally {
      setLoadingDict(false);
    }
  }, []);

  const flashToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 1500);
  };

  const submitGuess = useCallback(() => {
    if (status !== "playing" || !config) return;
    if (current.length !== config.length) {
      flashToast(`Needs ${config.length} letters`);
      return;
    }
    if (validSet && !validSet.has(current.toLowerCase())) {
      flashToast("Not in word list");
      return;
    }
    const score = scoreGuess(current.toLowerCase(), answer);
    const newGuesses = [...guesses, current.toLowerCase()];
    const newResults = [...results, score];
    setGuesses(newGuesses);
    setResults(newResults);
    setCurrent("");

    if (current.toLowerCase() === answer) {
      setStatus("won");
      setStats((s) => {
        const streak = s.streak + 1;
        return { played: s.played + 1, won: s.won + 1, streak, bestStreak: Math.max(s.bestStreak, streak) };
      });
    } else if (newGuesses.length >= config.maxGuesses) {
      setStatus("lost");
      setStats((s) => ({ played: s.played + 1, won: s.won, streak: 0, bestStreak: s.bestStreak }));
    }
  }, [status, config, current, validSet, answer, guesses, results]);

  const onKey = useCallback(
    (key) => {
      if (status !== "playing" || !config) return;
      if (key === "Enter") return submitGuess();
      if (key === "Backspace") return setCurrent((c) => c.slice(0, -1));
      if (/^[a-z]$/.test(key) && current.length < config.length) setCurrent((c) => c + key);
    },
    [status, config, current, submitGuess]
  );

  useEffect(() => {
    if (screen !== "game") return;
    const handler = (e) => {
      if (e.key === "Enter") onKey("Enter");
      else if (e.key === "Backspace") onKey("Backspace");
      else if (/^[a-zA-Z]$/.test(e.key)) onKey(e.key.toLowerCase());
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [screen, onKey]);

  const keyState = useMemo(() => {
    const map = {};
    const rank = { correct: 3, present: 2, absent: 1 };
    for (let g = 0; g < guesses.length; g++) {
      for (let i = 0; i < guesses[g].length; i++) {
        const ch = guesses[g][i];
        const st = results[g][i];
        if (!map[ch] || rank[st] > rank[map[ch]]) map[ch] = st;
      }
    }
    return map;
  }, [guesses, results]);

  const analysis = useMemo(() => {
    if (status === "playing") return null;
    return analyzeGame(guesses, results, answer);
  }, [status, guesses, results, answer]);

  const wrap = {
    minHeight: "100%",
    background: "#0f0f10",
    color: "#e7e7e7",
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "16px",
    boxSizing: "border-box",
  };

  if (screen === "menu") {
    return (
      <div style={wrap}>
        <div style={{ width: "100%", maxWidth: 440 }}>
          <header style={{ textAlign: "center", marginBottom: 28, marginTop: 12 }}>
            <h1 style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.02em", margin: 0 }}>
              END<span style={{ color: "#3aa655" }}>LESS</span>
            </h1>
            <p style={{ color: "#9a9a9c", marginTop: 6, fontSize: 14 }}>
              Word puzzles with no daily limit. Play, review, repeat.
            </p>
          </header>

          {stats.played > 0 && (
            <div style={{ display: "flex", gap: 10, marginBottom: 22, justifyContent: "center" }}>
              {[
                ["Played", stats.played],
                ["Win %", Math.round((stats.won / stats.played) * 100)],
                ["Streak", stats.streak],
                ["Best", stats.bestStreak],
              ].map(([label, val]) => (
                <div key={label} style={{ textAlign: "center", minWidth: 56 }}>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{val}</div>
                  <div style={{ fontSize: 11, color: "#9a9a9c", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", color: "#9a9a9c", marginBottom: 10 }}>
            Choose a level
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                onClick={() => startGame({ ...lvl, label: lvl.name })}
                style={{
                  textAlign: "left",
                  background: "#1a1a1c",
                  border: "1px solid #2c2c2e",
                  borderRadius: 12,
                  padding: "14px 16px",
                  color: "#e7e7e7",
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#3aa655")}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#2c2c2e")}
              >
                <div style={{ fontWeight: 700, fontSize: 16 }}>{lvl.name}</div>
                <div style={{ color: "#9a9a9c", fontSize: 13, marginTop: 2 }}>{lvl.blurb}</div>
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowCustom((v) => !v)}
            style={{ marginTop: 18, background: "transparent", border: "none", color: "#9a9a9c", cursor: "pointer", fontSize: 13, textDecoration: "underline" }}
          >
            {showCustom ? "Hide custom mode" : "Advanced: custom mode"}
          </button>

          {showCustom && (
            <div style={{ marginTop: 14, background: "#1a1a1c", border: "1px solid #2c2c2e", borderRadius: 12, padding: 16 }}>
              <CustomRow label="Word length">
                {[4, 5, 6, 7].map((n) => (
                  <Chip key={n} active={customLen === n} onClick={() => setCustomLen(n)}>{n}</Chip>
                ))}
              </CustomRow>
              <CustomRow label="Rarity">
                {["common", "rare"].map((r) => (
                  <Chip key={r} active={customRarity === r} onClick={() => setCustomRarity(r)}>{r}</Chip>
                ))}
              </CustomRow>
              <CustomRow label="Guesses">
                {[4, 5, 6, 7, 8].map((n) => (
                  <Chip key={n} active={customGuesses === n} onClick={() => setCustomGuesses(n)}>{n}</Chip>
                ))}
              </CustomRow>
              <button
                onClick={() => startGame({ length: customLen, rarity: customRarity, maxGuesses: customGuesses, label: "Custom" })}
                style={{ marginTop: 8, width: "100%", background: "#3aa655", border: "none", borderRadius: 10, padding: "12px", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" }}
              >
                Start custom game
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // GAME SCREEN
  const rows = [];
  for (let r = 0; r < config.maxGuesses; r++) {
    const isCommitted = r < guesses.length;
    const isCurrent = r === guesses.length && status === "playing";
    const letters = [];
    for (let c = 0; c < config.length; c++) {
      let ch = "";
      let state = "empty";
      if (isCommitted) {
        ch = guesses[r][c].toUpperCase();
        state = results[r][c];
      } else if (isCurrent && c < current.length) {
        ch = current[c].toUpperCase();
        state = "filled";
      }
      const col = TILE_COLORS[state];
      const tileSize = config.length >= 7 ? 44 : config.length === 6 ? 50 : 56;
      letters.push(
        <div key={c} style={{ width: tileSize, height: tileSize, border: `2px solid ${col.border}`, background: col.bg, color: col.fg, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: tileSize * 0.45, borderRadius: 6 }}>
          {ch}
        </div>
      );
    }
    rows.push(
      <div key={r} style={{ display: "flex", gap: 6, justifyContent: "center" }}>{letters}</div>
    );
  }

  return (
    <div style={wrap}>
      <div style={{ width: "100%", maxWidth: 480, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <button onClick={() => setScreen("menu")} style={ghostBtn}>← Menu</button>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#9a9a9c" }}>{config.label}</div>
          <button onClick={() => startGame(config)} style={ghostBtn}>New ↻</button>
        </div>

        <div style={{ height: 22, marginBottom: 4 }}>
          {toast && (
            <div style={{ background: "#e7e7e7", color: "#0f0f10", padding: "4px 12px", borderRadius: 6, fontSize: 13, fontWeight: 600 }}>{toast}</div>
          )}
          {!toast && loadingDict && (
            <div style={{ color: "#7a7a7c", fontSize: 12 }}>Loading word list…</div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 18 }}>{rows}</div>

        {status !== "playing" && (
          <div style={{ width: "100%", textAlign: "center", marginBottom: 14 }}>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>
              {status === "won" ? "Solved it!" : "Out of guesses"}
            </div>
            <div style={{ color: "#9a9a9c", fontSize: 14, marginBottom: 12 }}>
              The word was <span style={{ color: "#3aa655", fontWeight: 700, textTransform: "uppercase" }}>{answer}</span>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
              <button onClick={() => startGame(config)} style={primaryBtn}>Play again</button>
              <button onClick={() => setShowAnalytics((v) => !v)} style={secondaryBtn}>
                {showAnalytics ? "Hide review" : "Review my guesses"}
              </button>
            </div>
          </div>
        )}

        {showAnalytics && analysis && (
          <div style={{ width: "100%", background: "#1a1a1c", border: "1px solid #2c2c2e", borderRadius: 12, padding: 16, marginBottom: 14 }}>
            <div style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.08em", color: "#9a9a9c", marginBottom: 4 }}>Guess review</div>
            <div style={{ fontSize: 13, color: "#cfcfcf", marginBottom: 14 }}>
              {analysis.wastedCount === 0
                ? "Clean run. Every guess used what you'd already learned."
                : `${analysis.wastedCount} of your ${guesses.length} guesses left information on the table.`}
            </div>
            {analysis.perGuess.map((p) => (
              <div key={p.index} style={{ marginBottom: 10, paddingBottom: 10, borderBottom: "1px solid #2c2c2e" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 15 }}>{p.guess}</span>
                  <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: p.wasted ? "#3a2a12" : "#15301c", color: p.wasted ? "#d9a521" : "#3aa655", fontWeight: 600 }}>
                    {p.wasted ? "wasted info" : "solid"}
                  </span>
                  <span style={{ marginLeft: "auto", fontSize: 12, color: "#7a7a7c" }}>
                    {p.newLetters} new {p.newLetters === 1 ? "letter" : "letters"} tested
                  </span>
                </div>
                {p.wasted && (
                  <div style={{ fontSize: 12, color: "#b8b8b8", lineHeight: 1.5 }}>
                    {p.greenViolation > 0 && <div>• Dropped {p.greenViolation} confirmed green {p.greenViolation === 1 ? "letter" : "letters"}.</div>}
                    {p.grayReuse > 0 && <div>• Reused {p.grayReuse} letter{p.grayReuse === 1 ? "" : "s"} already known absent.</div>}
                    {p.yellowMisplace > 0 && <div>• Left out {p.yellowMisplace} letter{p.yellowMisplace === 1 ? "" : "s"} you knew was in the word.</div>}
                  </div>
                )}
              </div>
            ))}
            <div style={{ fontSize: 11, color: "#7a7a7c", marginTop: 4 }}>
              "Wasted" means a guess ignored a clue you'd already uncovered. Fewer wasted guesses usually means fewer tries to solve.
            </div>
          </div>
        )}

        {status === "playing" && (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }}>
            {KEY_ROWS.map((row, ri) => (
              <div key={ri} style={{ display: "flex", gap: 5, justifyContent: "center" }}>
                {ri === 2 && <KeyBtn wide onClick={() => onKey("Enter")}>Enter</KeyBtn>}
                {row.split("").map((ch) => {
                  const st = keyState[ch];
                  const col = st ? TILE_COLORS[st] : { bg: "#818384", fg: "#fff" };
                  return (
                    <KeyBtn key={ch} bg={col.bg} fg={col.fg} onClick={() => onKey(ch)}>{ch}</KeyBtn>
                  );
                })}
                {ri === 2 && <KeyBtn wide onClick={() => onKey("Backspace")}>⌫</KeyBtn>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function KeyBtn({ children, onClick, wide, bg = "#818384", fg = "#fff" }) {
  return (
    <button
      onClick={onClick}
      style={{ flex: wide ? "1.5" : "1", minWidth: wide ? 52 : 28, height: 52, border: "none", borderRadius: 6, background: bg, color: fg, fontWeight: 700, fontSize: wide ? 12 : 15, textTransform: wide ? "none" : "uppercase", cursor: "pointer" }}
    >
      {children}
    </button>
  );
}

function CustomRow({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12, color: "#9a9a9c", marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{children}</div>
    </div>
  );
}

function Chip({ children, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{ padding: "6px 14px", borderRadius: 999, border: `1px solid ${active ? "#3aa655" : "#3a3a3c"}`, background: active ? "#15301c" : "transparent", color: active ? "#3aa655" : "#cfcfcf", fontWeight: 600, fontSize: 13, cursor: "pointer", textTransform: "capitalize" }}
    >
      {children}
    </button>
  );
}

const ghostBtn = { background: "transparent", border: "1px solid #2c2c2e", borderRadius: 8, padding: "6px 12px", color: "#cfcfcf", fontSize: 13, fontWeight: 600, cursor: "pointer" };
const primaryBtn = { background: "#3aa655", border: "none", borderRadius: 10, padding: "10px 18px", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" };
const secondaryBtn = { background: "transparent", border: "1px solid #3aa655", borderRadius: 10, padding: "10px 18px", color: "#3aa655", fontWeight: 700, fontSize: 14, cursor: "pointer" };
