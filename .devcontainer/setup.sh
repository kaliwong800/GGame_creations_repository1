#!/usr/bin/env bash
set -euo pipefail

GODOT_VERSION="4.8-stable"
GODOT_ARCHIVE="Godot_v4.8-stable_linux.x86_64.zip"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

if ! command -v godot >/dev/null 2>&1; then
  echo "Installing Godot ${GODOT_VERSION}..."
  curl -fsSL "https://github.com/godotengine/godot/releases/download/4.8-stable/${GODOT_ARCHIVE}" -o "${TMP_DIR}/godot.zip"
  unzip -q "${TMP_DIR}/godot.zip" -d "${TMP_DIR}"
  sudo install -m 0755 "${TMP_DIR}/Godot_v4.8-stable_linux.x86_64" /usr/local/bin/godot
  sudo ln -sf /usr/local/bin/godot /usr/local/bin/godot4
fi

if ! command -v agy >/dev/null 2>&1; then
  echo "Installing Google's Antigravity CLI (free individual Gemini CLI successor)..."
  curl -fsSL https://antigravity.google/cli/install.sh | bash
  if [ -x "$HOME/.local/bin/agy" ]; then
    sudo ln -sf "$HOME/.local/bin/agy" /usr/local/bin/agy
  fi
fi

echo
echo "Toolchain check:"
godot --version
node --version
npm --version
agy --version || true
echo
echo "Setup complete. Run 'agy login' in the Codespaces terminal to connect your Google account."
