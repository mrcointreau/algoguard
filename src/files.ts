import { readFileSync, statSync } from "node:fs";

export interface FileEntry {
  path: string;
  content: string;
}

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".bmp",
  ".ico",
  ".webp",
  ".zip",
  ".tar",
  ".gz",
  ".br",
  ".pdf",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".dat",
  ".mp3",
  ".mp4",
  ".wav",
  ".avi",
]);

const DEFAULT_MAX_FILE_SIZE = 1_048_576; // 1 MiB

function isBinaryExtension(filePath: string): boolean {
  const dot = filePath.lastIndexOf(".");
  if (dot === -1) return false;
  return BINARY_EXTENSIONS.has(filePath.slice(dot).toLowerCase());
}

function hasNulBytes(content: string): boolean {
  return content.includes("\0");
}

export function readFiles(
  paths: string[],
  maxFileSize: number = DEFAULT_MAX_FILE_SIZE,
): FileEntry[] {
  const files: FileEntry[] = [];
  const seen = new Set<string>();

  for (const filePath of paths) {
    if (seen.has(filePath)) continue;
    seen.add(filePath);

    if (isBinaryExtension(filePath)) continue;

    let stat;
    try {
      stat = statSync(filePath);
    } catch {
      console.warn(`algoguard: warning: unable to read ${filePath}`);
      continue;
    }

    if (!stat.isFile()) continue;
    if (stat.size > maxFileSize) continue;

    let content: string;
    try {
      content = readFileSync(filePath, "utf-8");
    } catch {
      console.warn(`algoguard: warning: unable to read ${filePath}`);
      continue;
    }

    if (hasNulBytes(content)) continue;
    if (Buffer.byteLength(content, "utf-8") > maxFileSize) continue;

    files.push({ path: filePath, content });
  }

  return files;
}
