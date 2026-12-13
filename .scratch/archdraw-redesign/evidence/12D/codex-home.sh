#!/usr/bin/env bash
# Builds a separate CODEX_HOME for the trigger evaluation, so the user's own
# ~/.codex keeps its installed archdraw. The copy holds the user's settings
# and plugin cache; only the archdraw skill is replaced by the given one.
# Sign-in, the user's instructions and their skills are links, so nothing the
# user owns is copied or changed.
#
#   bash codex-home.sh <new home dir> <skill folder: …/plugin/skills/archdraw>
set -euo pipefail
home=${1:?new CODEX_HOME dir}
skill=${2:?archdraw skill folder}
src="$HOME/.codex"
mkdir -p "$home"
cp "$src/config.toml" "$home/config.toml"
for name in auth.json AGENTS.md skills pstack-models.md; do
  [ -e "$src/$name" ] && ln -sfn "$src/$name" "$home/$name"
done
mkdir -p "$home/plugins"
cp -R "$src/plugins/cache" "$home/plugins/cache"
[ -d "$src/plugins/data" ] && cp -R "$src/plugins/data" "$home/plugins/data"
versions="$home/plugins/cache/excalidraw-architect/excalidraw-architect"
newest=$(ls "$versions" | sort | tail -1)
rm -rf "$versions/$newest/skills/archdraw"
cp -R "$skill" "$versions/$newest/skills/archdraw"
echo "$home: archdraw skill from $skill in plugin version $newest"
