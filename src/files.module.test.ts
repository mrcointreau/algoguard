import { describe, expect, it, vi } from "vitest";

describe("readFiles buffer size guard", () => {
  it("skips when content byte length exceeds maxFileSize after read", async () => {
    vi.resetModules();
    vi.doMock("node:fs", () => ({
      statSync: () => ({
        isFile: () => true,
        size: 1,
      }),
      readFileSync: () => "aa",
    }));

    const { readFiles } = await import("./files.js");
    const files = readFiles(["file.txt"], 1);

    expect(files).toEqual([]);

    vi.unmock("node:fs");
    vi.resetModules();
  });
});
