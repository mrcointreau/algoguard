import { describe, expect, it, vi } from "vitest";

describe("cli module init", () => {
  it("falls back to path resolve when realpathSync throws", async () => {
    const originalArgv = process.argv;
    process.argv = ["node", "/tmp/not-cli.js"];

    vi.resetModules();
    vi.doMock("node:fs", () => ({
      realpathSync: () => {
        throw new Error("nope");
      },
    }));
    vi.doMock("./config.js", () => ({
      loadConfig: vi.fn(),
      isIgnored: vi.fn(),
    }));
    vi.doMock("./files.js", () => ({
      readFiles: vi.fn(),
    }));
    vi.doMock("./scanner.js", () => ({
      detectMnemonics: vi.fn(),
    }));
    vi.doMock("./checksum.js", () => ({
      validateAlgorandChecksum: vi.fn(),
    }));

    await import("./cli.js");

    process.argv = originalArgv;
    vi.unmock("node:fs");
    vi.unmock("./config.js");
    vi.unmock("./files.js");
    vi.unmock("./scanner.js");
    vi.unmock("./checksum.js");
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("calls process.exit when invoked as the entrypoint", async () => {
    const originalArgv = process.argv;
    process.argv = ["node", "/same"];
    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);

    vi.resetModules();
    vi.doMock("node:fs", () => ({
      realpathSync: () => "/same",
    }));
    vi.doMock("./config.js", () => ({
      loadConfig: vi.fn(),
      isIgnored: vi.fn(),
    }));
    vi.doMock("./files.js", () => ({
      readFiles: vi.fn(),
    }));
    vi.doMock("./scanner.js", () => ({
      detectMnemonics: vi.fn(),
    }));
    vi.doMock("./checksum.js", () => ({
      validateAlgorandChecksum: vi.fn(),
    }));

    await import("./cli.js");

    expect(exitSpy).toHaveBeenCalled();

    process.argv = originalArgv;
    exitSpy.mockRestore();
    vi.unmock("node:fs");
    vi.unmock("./config.js");
    vi.unmock("./files.js");
    vi.unmock("./scanner.js");
    vi.unmock("./checksum.js");
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("handles missing argv[1] when resolving entry path", async () => {
    const originalArgv = process.argv;
    process.argv = ["node"];

    vi.resetModules();
    vi.doMock("node:fs", () => ({
      realpathSync: (p: string) => p,
    }));
    vi.doMock("./config.js", () => ({
      loadConfig: vi.fn(),
      isIgnored: vi.fn(),
    }));
    vi.doMock("./files.js", () => ({
      readFiles: vi.fn(),
    }));
    vi.doMock("./scanner.js", () => ({
      detectMnemonics: vi.fn(),
    }));
    vi.doMock("./checksum.js", () => ({
      validateAlgorandChecksum: vi.fn(),
    }));

    await import("./cli.js");

    process.argv = originalArgv;
    vi.unmock("node:fs");
    vi.unmock("./config.js");
    vi.unmock("./files.js");
    vi.unmock("./scanner.js");
    vi.unmock("./checksum.js");
    vi.resetModules();
    vi.restoreAllMocks();
  });
});
