#!/usr/bin/env bash
# Makes a Codex home for one trigger evaluation side, so the evaluation never
# changes the plugin the user has installed. The user's settings and sign-in
# are linked, the installed plugins are copied, and the archdraw skill in the
# copy is replaced by the given one.
#
#   bash codex-home.sh <new home> <skill folder (plugin/skills/archdraw)>
#   CODEX_HOME=<new home> ARCHDRAW_BIN=<build>/dist/bin.js node <checkout>/scripts/eval-skill-trigger.mjs --host codex ...
set -eu
dest=${1:?new home}
skill=${2:?skill folder}
src=${CODEX_HOME_SOURCE:-$HOME/.codex}
mkdir -p "$dest/sessions"
for name in config.toml auth.json AGENTS.md pstack-models.md skills version.json installation_id; do
  [ -e "$src/$name" ] && ln -s "$src/$name" "$dest/$name"
done
cp -R "$src/plugins" "$dest/plugins"
versions="$dest/plugins/cache/excalidraw-architect/excalidraw-architect"
newest=$(ls "$versions" | sort | tail -1)
rm -rf "$versions/$newest/skills/archdraw"
cp -R "$skill" "$versions/$newest/skills/archdraw"
# Codex refreshes an installed plugin from its marketplace when it starts, and
# that puts the published skill back. A cache it cannot write keeps this one.
# After a run, compare the folder with <skill folder> again to be sure.
chmod -R a-w "$versions"
echo "$dest: archdraw skill of plugin $newest replaced by $skill"
