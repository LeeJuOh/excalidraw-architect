#!/bin/sh
# Task 08 real check, Codex part (scenario 4). Codex runs with a throwaway
# CODEX_HOME whose only plugin is this branch's, installed from a local
# marketplace that points at the worktree, so the user's ~/.codex stays as it
# is. The prompt does not name the skill.
#
#   sh codex-check.sh <codex home> <build dir> <project dir> <out dir>
set -eu
CODEX_HOME_DIR=$1
BUILD=$2
PROJECT=$3
OUT=$4
mkdir -p "$OUT"
PROMPT='이 레포에서 MCP 프로세스와 캔버스 서버가 어떻게 나뉘어 있는지 설명해 줘'
printf '%s\n' "$PROMPT" > "$OUT/prompt.txt"
shasum -a 256 "$CODEX_HOME_DIR"/plugins/cache/excalidraw-architect/excalidraw-architect/*/skills/archdraw/SKILL.md \
  "$PROJECT/plugin/skills/archdraw/SKILL.md" > "$OUT/skill-sha256.txt"
CODEX_HOME=$CODEX_HOME_DIR ARCHDRAW_BIN=$BUILD/dist/bin.js \
  codex exec --json --skip-git-repo-check -s read-only -C "$PROJECT" "$PROMPT" \
  > "$OUT/transcript.jsonl" 2> "$OUT/stderr.txt" || echo "codex exit $?" >> "$OUT/stderr.txt"
