import { describe, expect, it } from "vitest";

import { validateAlgorandChecksum } from "./checksum.js";

// Zero key: 24x "abandon" → checksum "pyramid"
const VALID_ZERO_KEY = [...Array<string>(24).fill("abandon"), "pyramid"];

// Non-trivial key derived from sha256("algorand-test-vector")
const VALID_NONTRIVIAL = [
  "excess",
  "romance",
  "nation",
  "capital",
  "very",
  "similar",
  "sample",
  "dune",
  "record",
  "topple",
  "stone",
  "extra",
  "sail",
  "people",
  "volcano",
  "choice",
  "hard",
  "impose",
  "vehicle",
  "arrest",
  "toast",
  "erase",
  "update",
  "scale",
  "bridge",
];

describe("validateAlgorandChecksum", () => {
  it("returns true for valid zero-key mnemonic", () => {
    expect(validateAlgorandChecksum(VALID_ZERO_KEY)).toBe(true);
  });

  it("returns true for valid non-trivial mnemonic", () => {
    expect(validateAlgorandChecksum(VALID_NONTRIVIAL)).toBe(true);
  });

  it("returns false when 25th word is modified", () => {
    const modified = [...VALID_ZERO_KEY];
    modified[24] = "abandon";
    expect(validateAlgorandChecksum(modified)).toBe(false);
  });

  it("returns false when a key word is modified", () => {
    const modified = [...VALID_NONTRIVIAL];
    modified[0] = "abandon";
    expect(validateAlgorandChecksum(modified)).toBe(false);
  });

  it("returns false for wrong word count", () => {
    expect(validateAlgorandChecksum(VALID_ZERO_KEY.slice(0, 24))).toBe(false);
    expect(validateAlgorandChecksum([...VALID_ZERO_KEY, "extra"])).toBe(false);
  });

  it("returns false for non-BIP39 words", () => {
    const invalid = [...VALID_ZERO_KEY];
    invalid[0] = "notaword";
    expect(validateAlgorandChecksum(invalid)).toBe(false);
  });
});
