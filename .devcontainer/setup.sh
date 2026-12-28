#!/usr/bin/env bash
set -euo pipefail

GODOT_VERSION="4.4.1-stable"
GODOT_ARCHIVE="Godot_v4.4.1-stable_linux.x86_64.zip"
GODOT_BINARY="Godot_v4.4.1-stable_linux.x86_64"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

if ! command -v godot >/dev/null 2>&1 || ! godot --version 2>/dev/null | grep -q '^4\.4\.1\.stable'; then
  echo "Installing the project's pinned Godot ${GODOT_VERSION}..."
  curl -fL --retry 3 "https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}/${GODOT_ARCHIVE}" -o "${TMP_DIR}/godot.zip"
  unzip -q "${TMP_DIR}/godot.zip" -d "${TMP_DIR}"
  sudo install -m 0755 "${TMP_DIR}/${GODOT_BINARY}" /usr/local/bin/godot
  sudo ln -sf /usr/local/bin/godot /usr/local/bin/godot4
fi

echo
echo "Apotheosis toolchain check:"
godot --version
node --version
npm --version
echo
echo "Setup complete. The development container now matches the Godot and Node versions used by CI."
