import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const CLI_PATH = resolve("dist/cli.js");

beforeAll(() => {
  if (!existsSync(CLI_PATH)) {
    execFileSync("pnpm", ["run", "build"], {
      cwd: resolve("."),
      stdio: "pipe",
    });
  }
  if (!existsSync(CLI_PATH)) {
    throw new Error("dist/cli.js not found — build did not produce CLI");
  }
});

// 25-word valid Algorand mnemonic (zero key: 24x "abandon" + checksum "pyramid")
const MNEMONIC_25 = [...Array<string>(24).fill("abandon"), "pyramid"].join(" ");

// 24-word BIP39 mnemonic (first 24 BIP39 words)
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

let repoDir: string;
let originalCwd: string;

function runCli(files: string[]): { status: number; output: string } {
  try {
    const output = execFileSync("node", [CLI_PATH, ...files], {
      cwd: repoDir,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { status: 0, output };
  } catch (err: unknown) {
    const e = err as { status: number; stdout: string; stderr: string };
    return { status: e.status, output: e.stdout + e.stderr };
  }
}

beforeEach(() => {
  originalCwd = process.cwd();
  repoDir = mkdtempSync(join(tmpdir(), "algoguard-e2e-"));
});

afterEach(() => {
  process.chdir(originalCwd);
  rmSync(repoDir, { recursive: true, force: true });
});

describe("e2e", () => {
  it("blocks a file containing a 25-word mnemonic", () => {
    const path = join(repoDir, "secret.txt");
    writeFileSync(path, MNEMONIC_25);

    const { status, output } = runCli([path]);

    expect(status).toBe(1);
    expect(output).toContain("Mnemonic(s) detected.");
  });

  it("passes when a file is clean", () => {
    const path = join(repoDir, "safe.ts");
    writeFileSync(path, "export const greeting = 'hello world';\n");

    const { status, output } = runCli([path]);

    expect(status).toBe(0);
    expect(output).toContain("No mnemonics found");
  });

  it("blocks a file containing a 24-word BIP39 mnemonic", () => {
    const path = join(repoDir, "keys.txt");
    writeFileSync(path, MNEMONIC_24);

    const { status, output } = runCli([path]);

    expect(status).toBe(1);
    expect(output).toContain("Mnemonic(s) detected.");
  });
});
