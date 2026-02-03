import { BIP39_WORDLIST } from "./wordlist.js";

export interface Detection {
  wordCount: number;
  lineNumber: number;
  firstThreeWords: string[];
  words: string[];
}

export function tokenize(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z]+/g);
  return matches ?? [];
}

export function detectMnemonics(
  text: string,
  threshold: number = 24,
): Detection[] {
  const lines = text.split("\n");
  const detections: Detection[] = [];

  // Flatten all tokens across lines, tracking which line each token came from
  const tokens: { word: string; line: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    for (const token of tokenize(lines[i])) {
      tokens.push({ word: token, line: i + 1 });
    }
  }

  let runStart = 0;
  while (runStart < tokens.length) {
    if (!BIP39_WORDLIST.has(tokens[runStart].word)) {
      runStart++;
      continue;
    }

    // Found a BIP39 word — extend the run
    let runEnd = runStart + 1;
    while (runEnd < tokens.length && BIP39_WORDLIST.has(tokens[runEnd].word)) {
      runEnd++;
    }

    const runLength = runEnd - runStart;
    if (runLength >= threshold) {
      const runTokens = tokens.slice(runStart, runEnd);
      detections.push({
        wordCount: runLength,
        lineNumber: tokens[runStart].line,
        firstThreeWords: runTokens.slice(0, 3).map((t) => t.word),
        words: runTokens.map((t) => t.word),
      });
    }

    runStart = runEnd;
  }

  return detections;
}
