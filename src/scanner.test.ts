import { describe, expect, it } from "vitest";

import { Detection, detectMnemonics, tokenize } from "./scanner.js";

// 25 consecutive BIP39 words for testing
const MNEMONIC_25 = [
  "abandon",
  "ability",
  "able",
  "about",
  "above",
  "absent",
  "absorb",
  "abstract",
  "absurd",
  "abuse",
  "access",
  "accident",
  "account",
  "accuse",
  "achieve",
  "acid",
  "acoustic",
  "acquire",
  "across",
  "act",
  "action",
  "actor",
  "actress",
  "actual",
  "adapt",
].join(" ");

// 24 consecutive BIP39 words
const MNEMONIC_24 = [
  "abandon",
  "ability",
  "able",
  "about",
  "above",
  "absent",
  "absorb",
  "abstract",
  "absurd",
  "abuse",
  "access",
  "accident",
  "account",
  "accuse",
  "achieve",
  "acid",
  "acoustic",
  "acquire",
  "across",
  "act",
  "action",
  "actor",
  "actress",
  "actual",
].join(" ");

describe("tokenize", () => {
  it("splits on whitespace", () => {
    expect(tokenize("hello world")).toEqual(["hello", "world"]);
  });

  it("splits on commas and semicolons", () => {
    expect(tokenize("hello,world;test")).toEqual(["hello", "world", "test"]);
  });

  it("splits on quotes and brackets", () => {
    expect(tokenize('"hello" [world] {test}')).toEqual([
      "hello",
      "world",
      "test",
    ]);
  });

  it("lowercases tokens", () => {
    expect(tokenize("Hello WORLD")).toEqual(["hello", "world"]);
  });

  it("strips punctuation", () => {
    expect(tokenize("hello. world! test?")).toEqual(["hello", "world", "test"]);
  });

  it("splits on non-whitespace punctuation like / and :", () => {
    expect(tokenize("abandon/ability:able")).toEqual([
      "abandon",
      "ability",
      "able",
    ]);
  });

  it("handles empty input", () => {
    expect(tokenize("")).toEqual([]);
  });
});

describe("detectMnemonics", () => {
  it("detects a 25-word mnemonic", () => {
    const result = detectMnemonics(MNEMONIC_25);
    expect(result).toHaveLength(1);
    expect(result[0].wordCount).toBe(25);
    expect(result[0].lineNumber).toBe(1);
    expect(result[0].firstThreeWords).toEqual(["abandon", "ability", "able"]);
  });

  it("detects a 24-word mnemonic", () => {
    const result = detectMnemonics(MNEMONIC_24);
    expect(result).toHaveLength(1);
    expect(result[0].wordCount).toBe(24);
  });

  it("does not flag normal English prose", () => {
    const prose =
      "The quick brown fox jumps over the lazy dog. " +
      "This is a perfectly normal sentence that should not trigger " +
      "any mnemonic detection because it contains non-BIP39 words " +
      "interspersed throughout the text.";
    const result = detectMnemonics(prose);
    expect(result).toHaveLength(0);
  });

  it("detects mnemonic in JSON array format", () => {
    const words = [
      "abandon",
      "ability",
      "able",
      "about",
      "above",
      "absent",
      "absorb",
      "abstract",
      "absurd",
      "abuse",
      "access",
      "accident",
      "account",
      "accuse",
      "achieve",
      "acid",
      "acoustic",
      "acquire",
      "across",
      "act",
      "action",
      "actor",
      "actress",
      "actual",
    ];
    const json = JSON.stringify(words);
    const result = detectMnemonics(json);
    expect(result).toHaveLength(1);
    expect(result[0].wordCount).toBe(24);
  });

  it("detects mnemonic split across multiple lines", () => {
    const multiline = [
      "abandon ability able about above",
      "absent absorb abstract absurd abuse",
      "access accident account accuse achieve",
      "acid acoustic acquire across act",
      "action actor actress actual adapt",
    ].join("\n");
    const result = detectMnemonics(multiline);
    expect(result).toHaveLength(1);
    expect(result[0].wordCount).toBe(25);
    expect(result[0].lineNumber).toBe(1);
  });

  it("respects custom threshold", () => {
    // 12 BIP39 words — below default 24 but at threshold 12
    const short =
      "abandon ability able about above absent absorb abstract absurd abuse access accident";
    expect(detectMnemonics(short, 12)).toHaveLength(1);
    expect(detectMnemonics(short, 24)).toHaveLength(0);
  });

  it("returns correct Detection shape", () => {
    const result: Detection[] = detectMnemonics(MNEMONIC_25);
    expect(result[0]).toEqual({
      wordCount: 25,
      lineNumber: 1,
      firstThreeWords: ["abandon", "ability", "able"],
      words: MNEMONIC_25.split(" "),
    } satisfies Detection);
  });

  it("returns correct words for a 25-word mnemonic starting mid-line", () => {
    const prefix = "const myvar = ";
    const mnemonicWords = [
      "abandon",
      "ability",
      "able",
      "about",
      "above",
      "absent",
      "absorb",
      "abstract",
      "absurd",
      "abuse",
      "access",
      "accident",
      "account",
      "accuse",
      "achieve",
      "acid",
      "acoustic",
      "acquire",
      "across",
      "act",
      "action",
      "actor",
      "actress",
      "actual",
      "adapt",
    ];
    const text = prefix + mnemonicWords.join(" ");
    const result = detectMnemonics(text);
    expect(result).toHaveLength(1);
    expect(result[0].words).toEqual(mnemonicWords);
    expect(result[0].words).toHaveLength(25);
  });
});
