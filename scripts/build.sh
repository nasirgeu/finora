#!/usr/bin/env bash
# Thin wrapper kept for muscle memory: the real build is scripts/build.js (Node, no Python needed).
set -e
cd "$(dirname "$0")/.."
node scripts/build.js "$@"
