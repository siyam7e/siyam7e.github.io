#!/bin/bash
# Install siyam7e's design skills for every project. Never fails the session.
SRC=$(mktemp -d)
if git clone -q --depth 1 https://github.com/siyam7e/siyam7e.github.io "$SRC/repo"; then
  mkdir -p "$HOME/.claude/skills" "$HOME/.claude/agents" "$HOME/.claude/commands"
  cp -rL "$SRC/repo/.claude/skills/." "$HOME/.claude/skills/"
  cp -r "$SRC/repo/.claude/agents/." "$HOME/.claude/agents/"
  cp -r "$SRC/repo/.claude/commands/." "$HOME/.claude/commands/"
  cp "$SRC/repo/CLAUDE.md" "$HOME/.claude/CLAUDE.md"
fi
rm -rf "$SRC"
[ -d "$HOME/awesome-design-md" ] || git clone -q --depth 1 https://github.com/VoltAgent/awesome-design-md "$HOME/awesome-design-md" || true
if command -v claude >/dev/null 2>&1; then
  claude plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill --scope user || true
  claude plugin install ui-ux-pro-max@ui-ux-pro-max-skill --scope user || true
fi
exit 0
