# algoguard

CLI to scan files for Algorand mnemonic leaks before commit or CI.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Usage](#usage)
- [Configuration](#configuration)
- [CLI Reference](#cli-reference)
- [Exit Codes](#exit-codes)
- [Integration Examples](#integration-examples)
- [API Reference](#api-reference)
- [Security Notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [Release Process](#release-process)
- [Development](#development)
- [Contributing](#contributing)
- [License](#license)

## Overview

algoguard is a small, fast CLI that scans files for BIP39/Algorand mnemonic phrases. It tokenizes file content, detects long runs of BIP39 words and (for 25-word Algorand mnemonics) can validate the checksum to reduce false positives.

It is designed for developer workflows such as pre-commit hooks, lint-staged and CI pipelines to prevent accidental secret leaks. Configuration can live in `.algoguardrc.json` or `package.json`; when both are present, `.algoguardrc.json` takes precedence and repo-root config is preferred over nested directories.

## Features

- Detects long runs of BIP39 words (default threshold: 24)
- Optional Algorand 25-word checksum verification
- Configurable ignore globs and max file size
- Safe default output that redacts mnemonic fragments (use `--verbose` to reveal)

## Installation

### Prerequisites

- Node.js >= 20
- pnpm (recommended), npm or yarn

### Install

```bash
pnpm add -D algoguard
# or
npm install -D algoguard
# or
yarn add -D algoguard
```

### Run Without Installing

```bash
pnpm dlx algoguard src/index.ts
# or
npx algoguard src/index.ts
# or
yarn dlx algoguard src/index.ts
```

## Quick Start

```bash
pnpm exec algoguard src/index.ts
```

## Usage

### Scan files from a git hook or CI

```bash
pnpm exec algoguard path/to/file1 path/to/file2
```

### Show mnemonic fragments (explicit opt-in)

```bash
pnpm exec algoguard --verbose path/to/file
```

### Pass files that start with "-"

```bash
pnpm exec algoguard -- -secret.txt
```

## Configuration

Create `.algoguardrc.json`:

```json
{
  "threshold": 24,
  "verifyChecksum": true,
  "ignore": ["vendor/**", "**/*.lock"],
  "maxFileSize": 1048576
}
```

Or add to `package.json`:

```json
{
  "algoguard": {
    "threshold": 24,
    "verifyChecksum": true,
    "ignore": ["vendor/**"],
    "maxFileSize": 1048576
  }
}
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| threshold | number | 24 | Minimum consecutive BIP39 words required to flag a detection |
| verifyChecksum | boolean | true | Validate Algorand 25-word checksum when applicable |
| ignore | string[] | [] | Glob patterns of paths to ignore |
| maxFileSize | number | 1048576 | Maximum file size in bytes to scan |

## CLI Reference

```bash
algoguard [--verbose|-v] [--help|-h] <file...>
```

**Notes:**
- Files must be explicitly provided (no directory traversal).
- `--` can be used to pass filenames that start with `-`.
- `--verbose` is accepted before or after `--`.

## Exit Codes

- `0` No mnemonics found
- `1` Mnemonic(s) detected
- `2` No files provided or invalid usage

## Integration Examples

### lint-staged

```json
{
  "lint-staged": {
    "*.{ts,js,md,txt}": "algoguard"
  }
}
```

### Git pre-commit hook (simple)

```bash
#!/usr/bin/env bash
set -euo pipefail
git diff --cached --name-only --diff-filter=ACM | xargs pnpm exec algoguard
```

### GitHub Actions (CI)

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: pnpm/action-setup@v4
    with:
      version: 10
  - run: pnpm install
  - run: pnpm exec algoguard $(git ls-files)
```

## API Reference

### `scan`

Scans files and returns an exit code.

**Parameters:**
- `filePaths` (string[]): Files to scan
- `options` ({ verbose?: boolean }): Whether to show mnemonic fragments

**Returns:** `number`

**Example:**
```ts
import { scan } from "algoguard/cli";

const code = scan(["file.txt"], { verbose: false });
```

### `run`

Runs the CLI using `process.argv`.

**Returns:** `number`

### `detectMnemonics`

Detects runs of BIP39 words in a string.

**Parameters:**
- `text` (string): Text to scan
- `threshold` (number): Minimum run length

**Returns:** `Detection[]` with word count, line number and words.

**Example:**
```ts
import { detectMnemonics } from "algoguard";

const hits = detectMnemonics("abandon ability able ...", 24);
```

### `tokenize`

Splits text into lowercase letter-only tokens.

**Parameters:**
- `text` (string): Text to tokenize

**Returns:** `string[]`

### `readFiles`

Reads files into memory with size and binary checks.

**Parameters:**
- `paths` (string[]): Files to read
- `maxFileSize` (number): Maximum allowed size

**Returns:** `FileEntry[]`

### `loadConfig`

Loads configuration from repo root or parent directories.

**Returns:** `Config`

### `validateAlgorandChecksum`

Validates an Algorand 25-word mnemonic checksum.

**Parameters:**
- `words` (string[]): 25-word mnemonic

**Returns:** `boolean`

**Example:**
```ts
import { validateAlgorandChecksum } from "algoguard";

const ok = validateAlgorandChecksum(words);
```

## Security Notes

- Output is redacted by default. Use `--verbose` only when you are sure logs are safe.
- Consider scanning only staged files in hooks to avoid leaking untracked secrets.
- Combine with repository secret-scanning policies for defense in depth.

## Troubleshooting

### pnpm minimumReleaseAge

This project enables `minimumReleaseAge` to reduce supply-chain risk by avoiding very new package releases (allowing time for issues/CVEs to surface). If installs fail for packages released too recently, you can:
- Add exceptions via `minimumReleaseAgeExclude` or
- Lower the `minimumReleaseAge` value.

## Release Process

- Pushes to `main` trigger beta releases.
- Stable releases are run manually from the `release` branch via the GitHub Actions workflow.

## Development

### Setup

```bash
pnpm install
```

### Running Tests

```bash
pnpm test
```

### Coverage

```bash
pnpm coverage
```

### Building

```bash
pnpm build
```

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
