import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { run, scan } from "./cli.js";

// Mock all dependency modules
vi.mock("./config.js", () => ({
  loadConfig: vi.fn(),
  isIgnored: vi.fn(),
}));

vi.mock("./files.js", () => ({
  readFiles: vi.fn(),
}));

vi.mock("./scanner.js", () => ({
  detectMnemonics: vi.fn(),
}));

vi.mock("./checksum.js", () => ({
  validateAlgorandChecksum: vi.fn(),
}));

// Import mocked modules so we can configure them per test
import { validateAlgorandChecksum } from "./checksum.js";
import { isIgnored, loadConfig } from "./config.js";
import { readFiles } from "./files.js";
import { detectMnemonics } from "./scanner.js";

const mockLoadConfig = vi.mocked(loadConfig);
const mockReadFiles = vi.mocked(readFiles);
const mockDetectMnemonics = vi.mocked(detectMnemonics);
const mockIsIgnored = vi.mocked(isIgnored);
const mockValidateChecksum = vi.mocked(validateAlgorandChecksum);

let consoleSpy: ReturnType<typeof vi.spyOn>;
let originalArgv: string[];

beforeEach(() => {
  vi.clearAllMocks();
  consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  originalArgv = process.argv;

  // Default config
  mockLoadConfig.mockReturnValue({
    threshold: 24,
    verifyChecksum: true,
    ignore: [],
    maxFileSize: 1_048_576,
  });
  mockIsIgnored.mockReturnValue(false);
});

afterEach(() => {
  process.argv = originalArgv;
  vi.restoreAllMocks();
});

describe("scan", () => {
  it("prints summary and returns 0 when no files", () => {
    mockReadFiles.mockReturnValue([]);

    const code = scan([]);

    expect(code).toBe(0);
    expect(consoleSpy).toHaveBeenCalledWith("Scanning 0 files...");
    expect(consoleSpy).toHaveBeenCalledWith("No mnemonics found.");
  });

  it("prints summary and returns 0 when no mnemonics found", () => {
    mockReadFiles.mockReturnValue([
      { path: "src/index.ts", content: "console.log('hello')" },
    ]);
    mockDetectMnemonics.mockReturnValue([]);

    const code = scan(["src/index.ts"]);

    expect(code).toBe(0);
    expect(consoleSpy).toHaveBeenCalledWith("Scanning 1 file...");
    expect(consoleSpy).toHaveBeenCalledWith("No mnemonics found.");
  });

  it("returns 1 and prints detection for 24-word mnemonic when verbose", () => {
    mockReadFiles.mockReturnValue([
      { path: "secrets.ts", content: "some mnemonic content" },
    ]);
    mockDetectMnemonics.mockReturnValue([
      {
        wordCount: 24,
        lineNumber: 3,
        firstThreeWords: ["abandon", "ability", "able"],
        words: Array(24).fill("abandon"),
      },
    ]);

    const code = scan(["secrets.ts"], { verbose: true });

    expect(code).toBe(1);
    expect(consoleSpy).toHaveBeenCalledWith(
      "  secrets.ts:3 — abandon ability able... [24-word mnemonic]",
    );
    expect(consoleSpy).toHaveBeenCalledWith("Mnemonic(s) detected.");
  });

  it("returns 1 and verifies checksum for 25-word mnemonic when verbose", () => {
    const words25 = Array(25).fill("abandon");
    mockReadFiles.mockReturnValue([
      { path: "key.txt", content: "word1 word2 word3\nword4 word5" },
    ]);
    mockDetectMnemonics.mockReturnValue([
      {
        wordCount: 25,
        lineNumber: 1,
        firstThreeWords: ["abandon", "ability", "able"],
        words: words25,
      },
    ]);
    mockValidateChecksum.mockReturnValue(true);

    const code = scan(["key.txt"], { verbose: true });

    expect(code).toBe(1);
    expect(mockValidateChecksum).toHaveBeenCalledWith(words25);
    expect(consoleSpy).toHaveBeenCalledWith(
      "  key.txt:1 — abandon ability able... [25-word mnemonic (checksum valid)]",
    );
  });

  it("shows checksum invalid for 25-word mnemonic with bad checksum when verbose", () => {
    const words25 = Array(25).fill("abandon");
    mockReadFiles.mockReturnValue([
      { path: "key.txt", content: "all on one line" },
    ]);
    mockDetectMnemonics.mockReturnValue([
      {
        wordCount: 25,
        lineNumber: 1,
        firstThreeWords: ["excess", "romance", "nation"],
        words: words25,
      },
    ]);
    mockValidateChecksum.mockReturnValue(false);

    const code = scan(["key.txt"], { verbose: true });

    expect(code).toBe(1);
    expect(consoleSpy).toHaveBeenCalledWith(
      "  key.txt:1 — excess romance nation... [25-word mnemonic (checksum invalid)]",
    );
  });

  it("skips checksum verification when verifyChecksum is false (redacted output)", () => {
    mockLoadConfig.mockReturnValue({
      threshold: 24,
      verifyChecksum: false,
      ignore: [],
      maxFileSize: 1_048_576,
    });
    mockReadFiles.mockReturnValue([
      { path: "key.txt", content: "mnemonic content" },
    ]);
    mockDetectMnemonics.mockReturnValue([
      {
        wordCount: 25,
        lineNumber: 1,
        firstThreeWords: ["abandon", "ability", "able"],
        words: Array(25).fill("abandon"),
      },
    ]);

    const code = scan(["key.txt"]);

    expect(code).toBe(1);
    expect(mockValidateChecksum).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith(
      "  key.txt:1 — [redacted] [25-word mnemonic]",
    );
  });

  it("filters out ignored files", () => {
    mockReadFiles.mockReturnValue([
      { path: "src/index.ts", content: "good" },
      { path: "vendor/lib.js", content: "has mnemonics" },
    ]);
    mockIsIgnored.mockImplementation((path) => path === "vendor/lib.js");
    mockDetectMnemonics.mockReturnValue([]);

    const code = scan(["src/index.ts", "vendor/lib.js"]);

    expect(code).toBe(0);
    expect(consoleSpy).toHaveBeenCalledWith("Scanning 1 file...");
    expect(mockDetectMnemonics).toHaveBeenCalledTimes(1);
    expect(mockDetectMnemonics).toHaveBeenCalledWith("good", 24);
  });

  it("passes config threshold to detectMnemonics", () => {
    mockLoadConfig.mockReturnValue({
      threshold: 12,
      verifyChecksum: true,
      ignore: [],
      maxFileSize: 1_048_576,
    });
    mockReadFiles.mockReturnValue([{ path: "file.ts", content: "content" }]);
    mockDetectMnemonics.mockReturnValue([]);

    scan(["file.ts"]);

    expect(mockDetectMnemonics).toHaveBeenCalledWith("content", 12);
  });

  it("passes config maxFileSize to readFiles", () => {
    mockLoadConfig.mockReturnValue({
      threshold: 24,
      verifyChecksum: true,
      ignore: [],
      maxFileSize: 500_000,
    });
    mockReadFiles.mockReturnValue([]);

    scan([]);

    expect(mockReadFiles).toHaveBeenCalledWith([], 500_000);
  });

  it("handles multiple detections across multiple files when verbose", () => {
    const words25 = Array(25).fill("abandon");
    mockReadFiles.mockReturnValue([
      { path: "a.ts", content: "content-a" },
      { path: "b.ts", content: "content-b" },
    ]);
    mockDetectMnemonics
      .mockReturnValueOnce([
        {
          wordCount: 24,
          lineNumber: 1,
          firstThreeWords: ["abandon", "ability", "able"],
          words: Array(24).fill("abandon"),
        },
      ])
      .mockReturnValueOnce([
        {
          wordCount: 25,
          lineNumber: 5,
          firstThreeWords: ["excess", "romance", "nation"],
          words: words25,
        },
      ]);
    mockValidateChecksum.mockReturnValue(true);

    const code = scan(["a.ts", "b.ts"], { verbose: true });

    expect(code).toBe(1);
    expect(consoleSpy).toHaveBeenCalledWith(
      "  a.ts:1 — abandon ability able... [24-word mnemonic]",
    );
    expect(consoleSpy).toHaveBeenCalledWith(
      "  b.ts:5 — excess romance nation... [25-word mnemonic (checksum valid)]",
    );
    expect(consoleSpy).toHaveBeenCalledWith("Mnemonic(s) detected.");
  });
});

describe("run", () => {
  it("prints usage and returns 2 when no files are provided", () => {
    process.argv = ["node", "cli.js"];

    const code = run();

    expect(code).toBe(2);
    expect(consoleSpy).toHaveBeenCalledWith("No files provided.");
  });

  it("prints help and returns 0 with --help", () => {
    process.argv = ["node", "cli.js", "--help"];

    const code = run();

    expect(code).toBe(0);
    expect(consoleSpy).toHaveBeenCalledWith("Usage: algoguard <file...>");
  });

  it("runs scan when files are provided", () => {
    process.argv = ["node", "cli.js", "a.ts", "b.ts"];
    mockReadFiles.mockReturnValue([]);

    const code = run();

    expect(code).toBe(0);
    expect(consoleSpy).toHaveBeenCalledWith("Scanning 0 files...");
  });

  it("keeps files after -- even when they start with '-'", () => {
    process.argv = ["node", "cli.js", "--", "-secret.txt"];
    mockReadFiles.mockReturnValue([]);

    const code = run();

    expect(code).toBe(0);
    expect(mockReadFiles).toHaveBeenCalledWith(["-secret.txt"], 1_048_576);
  });

  it("keeps leading files and trailing -- files together", () => {
    process.argv = ["node", "cli.js", "a.ts", "--", "-secret.txt"];
    mockReadFiles.mockReturnValue([]);

    const code = run();

    expect(code).toBe(0);
    expect(mockReadFiles).toHaveBeenCalledWith(
      ["a.ts", "-secret.txt"],
      1_048_576,
    );
  });

  it("accepts --verbose after -- and still treats remaining args as files", () => {
    process.argv = ["node", "cli.js", "--", "-secret.txt", "--verbose"];
    mockReadFiles.mockReturnValue([
      { path: "-secret.txt", content: "mnemonic content" },
    ]);
    mockDetectMnemonics.mockReturnValue([
      {
        wordCount: 24,
        lineNumber: 1,
        firstThreeWords: ["abandon", "ability", "able"],
        words: Array(24).fill("abandon"),
      },
    ]);

    const code = run();

    expect(code).toBe(1);
    expect(mockReadFiles).toHaveBeenCalledWith(["-secret.txt"], 1_048_576);
    expect(consoleSpy).toHaveBeenCalledWith(
      "  -secret.txt:1 — abandon ability able... [24-word mnemonic]",
    );
  });
});
