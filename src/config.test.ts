import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Config, isIgnored, loadConfig } from "./config.js";

let testDir: string;
let originalCwd: string;

beforeEach(() => {
  originalCwd = process.cwd();
  testDir = mkdtempSync(join(tmpdir(), "algoguard-config-test-"));
  process.chdir(testDir);
});

afterEach(() => {
  process.chdir(originalCwd);
  rmSync(testDir, { recursive: true, force: true });
});

describe("loadConfig", () => {
  it("returns defaults when no config file exists", () => {
    const config = loadConfig();
    expect(config).toEqual({
      threshold: 24,
      verifyChecksum: true,
      ignore: [],
      maxFileSize: 1_048_576,
    });
  });

  it("reads .algoguardrc.json and overrides defaults", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ threshold: 12, ignore: ["*.env"] }),
    );

    const config = loadConfig();
    expect(config.threshold).toBe(12);
    expect(config.ignore).toEqual(["*.env"]);
    // Non-overridden fields keep defaults
    expect(config.verifyChecksum).toBe(true);
    expect(config.maxFileSize).toBe(1_048_576);
  });

  it("reads package.json algoguard key when no .algoguardrc.json", () => {
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({
        name: "test-pkg",
        algoguard: { verifyChecksum: false, maxFileSize: 500_000 },
      }),
    );

    const config = loadConfig();
    expect(config.verifyChecksum).toBe(false);
    expect(config.maxFileSize).toBe(500_000);
    expect(config.threshold).toBe(24);
    expect(config.ignore).toEqual([]);
  });

  it("accepts empty algoguard object in package.json", () => {
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({
        name: "test-pkg",
        algoguard: {},
      }),
    );

    const config = loadConfig();
    expect(config).toEqual({
      threshold: 24,
      verifyChecksum: true,
      ignore: [],
      maxFileSize: 1_048_576,
    });
  });

  it("ignores null algoguard value in package.json", () => {
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({
        name: "test-pkg",
        algoguard: null,
      }),
    );

    const config = loadConfig();
    expect(config).toEqual({
      threshold: 24,
      verifyChecksum: true,
      ignore: [],
      maxFileSize: 1_048_576,
    });
  });

  it("falls back to package.json when .algoguardrc.json is invalid", () => {
    writeFileSync(join(testDir, ".algoguardrc.json"), "{ not json");
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({
        name: "test-pkg",
        algoguard: { threshold: 11 },
      }),
    );

    const config = loadConfig();
    expect(config.threshold).toBe(11);
  });

  it("prefers .algoguardrc.json over package.json", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ threshold: 10 }),
    );
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({
        name: "test-pkg",
        algoguard: { threshold: 99 },
      }),
    );

    const config: Config = loadConfig();
    expect(config.threshold).toBe(10);
  });

  it("loads repo root config when running in a subdirectory", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ threshold: 9 }),
    );
    mkdirSync(join(testDir, ".git"));
    const subdir = join(testDir, "packages", "app");
    mkdirSync(subdir, { recursive: true });
    writeFileSync(
      join(subdir, ".algoguardrc.json"),
      JSON.stringify({ threshold: 42 }),
    );

    process.chdir(subdir);
    const config = loadConfig();
    expect(config.threshold).toBe(9);
  });

  it("walks parent directories when no repo root is present", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ threshold: 18 }),
    );
    const subdir = join(testDir, "nested", "pkg");
    mkdirSync(subdir, { recursive: true });

    process.chdir(subdir);
    const config = loadConfig();
    expect(config.threshold).toBe(18);
  });

  it("returns defaults when package.json has no algoguard key", () => {
    writeFileSync(
      join(testDir, "package.json"),
      JSON.stringify({ name: "test-pkg" }),
    );

    const config = loadConfig();
    expect(config).toEqual({
      threshold: 24,
      verifyChecksum: true,
      ignore: [],
      maxFileSize: 1_048_576,
    });
  });

  it("returns defaults when repo root exists but no config files are found", () => {
    mkdirSync(join(testDir, ".git"));
    const subdir = join(testDir, "packages", "app");
    mkdirSync(subdir, { recursive: true });

    process.chdir(subdir);
    const config = loadConfig();

    expect(config).toEqual({
      threshold: 24,
      verifyChecksum: true,
      ignore: [],
      maxFileSize: 1_048_576,
    });
  });

  it("uses nearest parent config when repo root exists but has no config", () => {
    mkdirSync(join(testDir, ".git"));
    const subdir = join(testDir, "packages", "app");
    mkdirSync(subdir, { recursive: true });
    writeFileSync(
      join(subdir, ".algoguardrc.json"),
      JSON.stringify({ threshold: 33 }),
    );

    process.chdir(subdir);
    const config = loadConfig();

    expect(config.threshold).toBe(33);
  });

  it("falls back threshold to default when value is not a valid positive number", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ threshold: "banana" }),
    );

    const config = loadConfig();
    expect(config.threshold).toBe(24);
  });

  it("falls back maxFileSize to default when value is negative", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ maxFileSize: -1 }),
    );

    const config = loadConfig();
    expect(config.maxFileSize).toBe(1_048_576);
  });

  it("falls back verifyChecksum to default when value is not a boolean", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ verifyChecksum: "yes" }),
    );

    const config = loadConfig();
    expect(config.verifyChecksum).toBe(true);
  });

  it("falls back ignore to default when list contains non-strings", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ ignore: ["*.env", 123] }),
    );

    const config = loadConfig();
    expect(config.ignore).toEqual([]);
  });

  it("preserves valid config values", () => {
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({
        threshold: 12,
        verifyChecksum: false,
        ignore: ["*.env", "vendor/**"],
        maxFileSize: 500_000,
      }),
    );

    const config = loadConfig();
    expect(config).toEqual({
      threshold: 12,
      verifyChecksum: false,
      ignore: ["*.env", "vendor/**"],
      maxFileSize: 500_000,
    });
  });

  it("warns on unrecognized config keys", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ treshold: 12, foo: "bar" }),
    );

    loadConfig();

    const warnings = warnSpy.mock.calls.map((args) => args[0]);
    expect(warnings).toHaveLength(2);
    expect(warnings).toEqual(
      expect.arrayContaining([
        'algoguard: warning: unrecognized config key "treshold"',
        'algoguard: warning: unrecognized config key "foo"',
      ]),
    );

    warnSpy.mockRestore();
  });

  it("does not warn on valid config keys", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({
        threshold: 12,
        verifyChecksum: false,
        ignore: ["*.env"],
        maxFileSize: 500_000,
      }),
    );

    loadConfig();

    expect(warnSpy).not.toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it("treats .git file as a repo marker", () => {
    writeFileSync(join(testDir, ".git"), "gitdir: .git");
    writeFileSync(
      join(testDir, ".algoguardrc.json"),
      JSON.stringify({ threshold: 7 }),
    );
    const subdir = join(testDir, "packages", "app");
    mkdirSync(subdir, { recursive: true });

    process.chdir(subdir);
    const config = loadConfig();

    expect(config.threshold).toBe(7);
  });
});

describe("isIgnored", () => {
  it("matches simple glob patterns", () => {
    expect(isIgnored("secret.env", ["*.env"])).toBe(true);
    expect(isIgnored("config.json", ["*.env"])).toBe(false);
  });

  it("matches ** patterns across directories", () => {
    expect(isIgnored("src/test/foo.test.ts", ["**/*.test.ts"])).toBe(true);
    expect(isIgnored("foo.test.ts", ["**/*.test.ts"])).toBe(true);
    expect(isIgnored("src/index.ts", ["**/*.test.ts"])).toBe(false);
  });

  it("matches directory prefixes", () => {
    expect(isIgnored("vendor/lib.js", ["vendor/**"])).toBe(true);
    expect(isIgnored("src/lib.js", ["vendor/**"])).toBe(false);
  });

  it("matches ? single-character wildcard", () => {
    expect(isIgnored("a.ts", ["?.ts"])).toBe(true);
    expect(isIgnored("ab.ts", ["?.ts"])).toBe(false);
  });

  it("does not over-match **/foo against barfoo", () => {
    expect(isIgnored("barfoo", ["**/foo"])).toBe(false);
  });

  it("matches **/foo against bare foo", () => {
    expect(isIgnored("foo", ["**/foo"])).toBe(true);
  });

  it("matches **/foo against dir/foo", () => {
    expect(isIgnored("dir/foo", ["**/foo"])).toBe(true);
  });

  it("matches **/foo against deeply nested a/b/foo", () => {
    expect(isIgnored("a/b/foo", ["**/foo"])).toBe(true);
  });

  it("returns false for empty patterns", () => {
    expect(isIgnored("anything.ts", [])).toBe(false);
  });

  it("matches any of multiple patterns", () => {
    expect(isIgnored("secret.env", ["*.env", "*.key"])).toBe(true);
    expect(isIgnored("private.key", ["*.env", "*.key"])).toBe(true);
    expect(isIgnored("code.ts", ["*.env", "*.key"])).toBe(false);
  });

  it("matches ignore patterns against absolute paths under cwd", () => {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue("/repo");

    expect(isIgnored("/repo/src/secret.env", ["*.env"])).toBe(true);
    expect(isIgnored("/repo/vendor/lib.js", ["vendor/**"])).toBe(true);

    cwdSpy.mockRestore();
  });

  it("matches absolute paths relative to cwd for patterns with slashes", () => {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue("/repo");

    expect(isIgnored("/repo/src/secret.env", ["src/**"])).toBe(true);

    cwdSpy.mockRestore();
  });

  it("does not relativize absolute paths outside cwd for patterns with slashes", () => {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue("/repo");

    expect(isIgnored("/other/src/secret.env", ["src/**"])).toBe(false);

    cwdSpy.mockRestore();
  });

  it("matches ignore patterns against Windows-style paths", () => {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue("C:\\repo");

    expect(isIgnored("C:\\repo\\src\\secret.env", ["*.env"])).toBe(true);
    expect(isIgnored("C:\\repo\\vendor\\lib.js", ["vendor/**"])).toBe(true);

    cwdSpy.mockRestore();
  });

  it("matches Windows paths case-insensitively under cwd", () => {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue("C:\\Repo");

    expect(isIgnored("c:\\repo\\src\\secret.env", ["*.env"])).toBe(true);

    cwdSpy.mockRestore();
  });

  it("matches Windows paths relative to cwd for patterns with slashes", () => {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue("C:\\repo");

    expect(isIgnored("C:\\repo\\src\\secret.env", ["src/**"])).toBe(true);

    cwdSpy.mockRestore();
  });

  it("does not relativize Windows paths outside cwd", () => {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue("C:\\repo");

    expect(isIgnored("C:\\other\\src\\secret.env", ["src/**"])).toBe(false);

    cwdSpy.mockRestore();
  });

  it("matches Windows UNC paths under cwd", () => {
    const cwdSpy = vi
      .spyOn(process, "cwd")
      .mockReturnValue("\\\\server\\share\\repo");

    expect(isIgnored("\\\\server\\share\\repo\\notes.txt", ["**/*.txt"])).toBe(
      true,
    );

    cwdSpy.mockRestore();
  });
});
