#!/usr/bin/env node

import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { validateAlgorandChecksum } from "./checksum.js";
import { isIgnored, loadConfig } from "./config.js";
import { readFiles } from "./files.js";
import { detectMnemonics } from "./scanner.js";

export interface ScanOptions {
  verbose?: boolean;
}

export function scan(filePaths: string[], options: ScanOptions = {}): number {
  const config = loadConfig();
  const files = readFiles(filePaths, config.maxFileSize);
  const filesToScan = files.filter((f) => !isIgnored(f.path, config.ignore));
  const verbose = options.verbose === true;

  console.log(
    `Scanning ${filesToScan.length} ${filesToScan.length === 1 ? "file" : "files"}...`,
  );

  let found = false;

  for (const file of filesToScan) {
    const detections = detectMnemonics(file.content, config.threshold);

    for (const detection of detections) {
      found = true;
      let verified: boolean | null = null;

      if (detection.wordCount === 25 && config.verifyChecksum) {
        verified = validateAlgorandChecksum(detection.words.slice(0, 25));
      }

      const truncated = verbose
        ? detection.firstThreeWords.join(" ") + "..."
        : "[redacted]";
      const type =
        detection.wordCount === 25
          ? verified
            ? "25-word mnemonic (checksum valid)"
            : verified === false
              ? "25-word mnemonic (checksum invalid)"
              : "25-word mnemonic"
          : `${detection.wordCount}-word mnemonic`;
      console.log(
        `  ${file.path}:${detection.lineNumber} — ${truncated} [${type}]`,
      );
    }
  }

  if (found) {
    console.log("Mnemonic(s) detected.");
    return 1;
  } else {
    console.log("No mnemonics found.");
    return 0;
  }
}

export function run(): number {
  const args = process.argv.slice(2);
  const dashIndex = args.indexOf("--");
  const leadingArgs = dashIndex === -1 ? args : args.slice(0, dashIndex);
  const trailingArgs = dashIndex === -1 ? [] : args.slice(dashIndex + 1);
  const verbose =
    leadingArgs.includes("--verbose") ||
    leadingArgs.includes("-v") ||
    trailingArgs.includes("--verbose") ||
    trailingArgs.includes("-v");

  if (leadingArgs.includes("--help") || leadingArgs.includes("-h")) {
    console.log("Usage: algoguard <file...>");
    console.log("Tip: use -- to pass files that start with '-'.");
    console.log("Tip: use with lint-staged or pre-commit to pass file paths.");
    console.log("Tip: use --verbose to show mnemonic word fragments.");
    return 0;
  }

  const leadingFiles = leadingArgs.filter((arg) => !arg.startsWith("-"));
  const trailingFiles = trailingArgs.filter(
    (arg) => arg !== "--verbose" && arg !== "-v",
  );
  const fileArgs = leadingFiles.concat(trailingFiles);

  if (fileArgs.length === 0) {
    console.log("No files provided.");
    console.log("Usage: algoguard <file...>");
    return 2;
  }

  return scan(fileArgs, { verbose });
}

function realResolve(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

const self = realResolve(fileURLToPath(import.meta.url));
const entry = realResolve(resolve(process.argv[1] ?? ""));
if (self === entry) process.exit(run());
