#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${NPM_TOKEN:-}" ]]; then
  echo "NPM_TOKEN is required for the first publish." >&2
  exit 1
fi

tmp_npmrc="$(mktemp)"
cleanup() {
  rm -f "${tmp_npmrc}"
}
trap cleanup EXIT

cat >"${tmp_npmrc}" <<EOF
registry=https://registry.npmjs.org/
//registry.npmjs.org/:_authToken=${NPM_TOKEN}
EOF

export NPM_CONFIG_USERCONFIG="${tmp_npmrc}"
export NPM_CONFIG_REGISTRY="https://registry.npmjs.org/"

pnpm install
pnpm build
npm publish --access public --provenance
