import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

export interface Config {
  threshold: number;
  verifyChecksum: boolean;
  ignore: string[];
  maxFileSize: number;
}

const DEFAULTS: Config = {
  threshold: 24,
  verifyChecksum: true,
  ignore: [],
  maxFileSize: 1_048_576,
};

function readJson(filePath: string): unknown {
  const raw = readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as unknown;
}

const globRegexCache = new Map<string, RegExp>();

function normalizeForGlob(
  filePath: string,
  cwd: string = process.cwd(),
): string {
  const normalizedPath = filePath.replace(/\\/g, "/");
  const normalizedCwd = cwd.replace(/\\/g, "/").replace(/\/+$/, "");
  const isWindowsLike =
    /^[A-Za-z]:\//.test(normalizedPath) || normalizedPath.startsWith("//");
  const isAbsolute =
    normalizedPath.startsWith("/") || /^[A-Za-z]:\//.test(normalizedPath);

  if (isAbsolute && normalizedCwd) {
    if (isWindowsLike) {
      const lowerPath = normalizedPath.toLowerCase();
      const lowerCwd = normalizedCwd.toLowerCase();
      if (lowerPath.startsWith(`${lowerCwd}/`)) {
        return normalizedPath.slice(normalizedCwd.length + 1);
      }
    } else if (normalizedPath.startsWith(`${normalizedCwd}/`)) {
      return normalizedPath.slice(normalizedCwd.length + 1);
    }
  }

  return normalizedPath;
}

function globToRegex(pattern: string): RegExp {
  const cached = globRegexCache.get(pattern);
  if (cached) return cached;

  let re = "";
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === "*" && pattern[i + 1] === "*") {
      if (pattern[i + 2] === "/") {
        // **/ matches zero or more directory prefixes
        re += "(.*/)?";
        i += 3;
      } else {
        // ** at end matches any remaining path
        re += ".*";
        i += 2;
      }
    } else if (ch === "*") {
      // * matches anything except /
      re += "[^/]*";
      i++;
    } else if (ch === "?") {
      re += "[^/]";
      i++;
    } else {
      re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
      i++;
    }
  }
  const regex = new RegExp(`^${re}$`);
  globRegexCache.set(pattern, regex);
  return regex;
}

export function isIgnored(filePath: string, patterns: string[]): boolean {
  if (patterns.length === 0) return false;
  const normalizedPath = normalizeForGlob(filePath);
  const basename =
    normalizedPath.lastIndexOf("/") >= 0
      ? normalizedPath.slice(normalizedPath.lastIndexOf("/") + 1)
      : normalizedPath;
  return patterns.some((pattern) => {
    const normalizedPattern = pattern.replace(/\\/g, "/");
    const regex = globToRegex(normalizedPattern);
    if (normalizedPattern.includes("/")) {
      return regex.test(normalizedPath);
    }
    return regex.test(normalizedPath) || regex.test(basename);
  });
}

const KNOWN_KEYS = new Set<string>([
  "threshold",
  "verifyChecksum",
  "ignore",
  "maxFileSize",
]);

function validateConfig(raw: Record<string, unknown>): Config {
  for (const key of Object.keys(raw)) {
    if (!KNOWN_KEYS.has(key)) {
      console.warn(`algoguard: warning: unrecognized config key "${key}"`);
    }
  }

  const merged = { ...DEFAULTS, ...raw };

  return {
    threshold:
      typeof merged.threshold === "number" && merged.threshold > 0
        ? merged.threshold
        : DEFAULTS.threshold,
    verifyChecksum:
      typeof merged.verifyChecksum === "boolean"
        ? merged.verifyChecksum
        : DEFAULTS.verifyChecksum,
    ignore:
      Array.isArray(merged.ignore) &&
      merged.ignore.every((v: unknown) => typeof v === "string")
        ? (merged.ignore as string[])
        : DEFAULTS.ignore,
    maxFileSize:
      typeof merged.maxFileSize === "number" && merged.maxFileSize > 0
        ? merged.maxFileSize
        : DEFAULTS.maxFileSize,
  };
}

function hasGitMarker(dir: string): boolean {
  try {
    const stat = statSync(join(dir, ".git"));
    return stat.isDirectory() || stat.isFile();
  } catch {
    return false;
  }
}

function findRepoRoot(startDir: string): string | null {
  let dir = startDir;
  while (true) {
    if (hasGitMarker(dir)) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function loadConfigFromDir(dir: string): Config | null {
  // Try .algoguardrc.json first
  try {
    const data = readJson(join(dir, ".algoguardrc.json"));
    if (typeof data === "object" && data !== null) {
      return validateConfig(data as Record<string, unknown>);
    }
  } catch {
    // File not found or invalid — fall through
  }

  // Try package.json "algoguard" key
  try {
    const pkg = readJson(join(dir, "package.json"));
    if (typeof pkg === "object" && pkg !== null && "algoguard" in pkg) {
      const data = (pkg as Record<string, unknown>)["algoguard"];
      if (typeof data === "object" && data !== null) {
        return validateConfig(data as Record<string, unknown>);
      }
    }
  } catch {
    // File not found or invalid — fall through
  }

  return null;
}

function findConfigInParents(
  startDir: string,
  stopAt: string | null,
): Config | null {
  let dir = startDir;
  while (true) {
    if (!stopAt || dir !== stopAt) {
      const config = loadConfigFromDir(dir);
      if (config) return config;
    }
    if (stopAt && dir === stopAt) break;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export function loadConfig(): Config {
  const cwd = process.cwd();
  const repoRoot = findRepoRoot(cwd);

  if (repoRoot) {
    const rootConfig = loadConfigFromDir(repoRoot);
    if (rootConfig) return rootConfig;

    const parentConfig = findConfigInParents(cwd, repoRoot);
    if (parentConfig) return parentConfig;

    return { ...DEFAULTS };
  }

  const parentConfig = findConfigInParents(cwd, null);
  if (parentConfig) return parentConfig;

  return { ...DEFAULTS };
}
