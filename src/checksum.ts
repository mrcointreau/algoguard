import { createHash } from "node:crypto";

import { BIP39_WORDS } from "./wordlist.js";

/** Map from word to its BIP39 index (0–2047). */
const WORD_TO_INDEX: Map<string, number> = new Map(
  BIP39_WORDS.map((w, i) => [w, i]),
);

/**
 * Validates the Algorand 25-word mnemonic checksum.
 *
 * The first 24 words encode a 256-bit private key via 11-bit BIP39 indices.
 * The 25th word is a checksum: SHA-512/256 of the 32-byte key, first 11 bits
 * used as a BIP39 word index.
 */
export function validateAlgorandChecksum(words: string[]): boolean {
  if (words.length !== 25) return false;

  // Look up 11-bit indices for all 25 words
  const indices: number[] = [];
  for (const w of words) {
    const idx = WORD_TO_INDEX.get(w);
    if (idx === undefined) return false;
    indices.push(idx);
  }

  // Pack first 24 word indices (24 * 11 = 264 bits) into a bit buffer,
  // then extract the first 32 bytes (256 bits) as the key.
  const key = new Uint8Array(32);
  let bitPos = 0;

  for (let i = 0; i < 24; i++) {
    const idx = indices[i];
    for (let bit = 10; bit >= 0; bit--) {
      if (bitPos >= 256) break;
      const byteIdx = Math.floor(bitPos / 8);
      const bitIdx = 7 - (bitPos % 8);
      if (idx & (1 << bit)) {
        key[byteIdx] |= 1 << bitIdx;
      }
      bitPos++;
    }
  }

  // SHA-512/256 of the 32-byte key
  const hash = createHash("sha512-256").update(key).digest();

  // First 11 bits of hash = expected checksum word index
  const checksumIndex = (hash[0] << 3) | (hash[1] >> 5);

  return indices[24] === checksumIndex;
}
