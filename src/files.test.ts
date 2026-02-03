import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readFiles } from "./files.js";

let testDir: string;

beforeEach(() => {
  testDir = fs.mkdtempSync(join(tmpdir(), "algoguard-files-test-"));
});

afterEach(() => {
  fs.rmSync(testDir, { recursive: true, force: true });
});

describe("readFiles", () => {
  it("reads text files into memory", () => {
    const path = join(testDir, "hello.txt");
    fs.writeFileSync(path, "hello world");

    const files = readFiles([path]);

    expect(files).toHaveLength(1);
    expect(files[0].path).toBe(path);
    expect(files[0].content).toBe("hello world");
  });

  it("reads files without an extension", () => {
    const path = join(testDir, "LICENSE");
    fs.writeFileSync(path, "MIT");

    const files = readFiles([path]);

    expect(files).toHaveLength(1);
    expect(files[0].path).toBe(path);
  });

  it("skips duplicate paths", () => {
    const path = join(testDir, "dup.txt");
    fs.writeFileSync(path, "hello");

    const files = readFiles([path, path]);

    expect(files).toHaveLength(1);
  });

  it("skips files with binary extensions", () => {
    const path = join(testDir, "image.png");
    fs.writeFileSync(path, "not really a png");

    const files = readFiles([path]);

    expect(files).toEqual([]);
  });

  it("reads text files with .svg and .lock extensions", () => {
    const svg = join(testDir, "vector.svg");
    const lock = join(testDir, "pnpm.lock");
    fs.writeFileSync(svg, "<svg></svg>");
    fs.writeFileSync(lock, "lockfileVersion: 1");

    const files = readFiles([svg, lock]);

    expect(files).toHaveLength(2);
    expect(files[0].path).toBe(svg);
    expect(files[1].path).toBe(lock);
  });

  it("skips directory paths", () => {
    const dirPath = join(testDir, "subdir");
    fs.mkdirSync(dirPath);

    const files = readFiles([dirPath]);

    expect(files).toEqual([]);
  });

  it("skips files larger than maxFileSize", () => {
    const path = join(testDir, "big.txt");
    fs.writeFileSync(path, "x".repeat(200));

    const files = readFiles([path], 100);

    expect(files).toEqual([]);
  });

  it("skips files with NUL bytes", () => {
    const path = join(testDir, "nul.txt");
    fs.writeFileSync(path, "a\0b");

    const files = readFiles([path]);

    expect(files).toEqual([]);
  });

  it("warns and skips when a file cannot be read", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const files = readFiles([join(testDir, "missing.txt")]);

    expect(files).toEqual([]);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("missing.txt"),
    );

    warnSpy.mockRestore();
  });

  it("warns and skips when readFileSync throws", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const path = join(testDir, "locked.txt");
    fs.writeFileSync(path, "secret");
    fs.chmodSync(path, 0);

    const files = readFiles([path]);

    expect(files).toEqual([]);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("locked.txt"));

    warnSpy.mockRestore();
  });
});
