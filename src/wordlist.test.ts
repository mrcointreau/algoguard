import { describe, expect, it } from "vitest";

import { BIP39_WORDLIST } from "./wordlist.js";

describe("BIP39_WORDLIST", () => {
  it("contains exactly 2048 words", () => {
    expect(BIP39_WORDLIST.size).toBe(2048);
  });

  it("contains known first word 'abandon'", () => {
    expect(BIP39_WORDLIST.has("abandon")).toBe(true);
  });

  it("contains known last word 'zoo'", () => {
    expect(BIP39_WORDLIST.has("zoo")).toBe(true);
  });

  it("is a Set<string>", () => {
    expect(BIP39_WORDLIST).toBeInstanceOf(Set);
  });

  it("does not contain non-BIP39 words", () => {
    expect(BIP39_WORDLIST.has("cryptocurrency")).toBe(false);
    expect(BIP39_WORDLIST.has("blockchain")).toBe(false);
  });
});
