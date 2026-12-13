# UX Engine (vendored)

The skills design-system, feedback-affordance, form-ux, information-hierarchy,
intent-discovery, state-completeness, ux-auditor and visual-character, the commands
in .claude/commands/ (ux-design, ux-audit, ux-review, restyle) and the agents
.claude/agents/ux-auditor.md and ux-designer.md are copied from
https://github.com/alexisltt/ux-engine at commit 57a386c (MIT License, see LICENSE in
each skill folder).

Changes: the two agents' tool names were mapped to Claude Code names
(read -> Read, grep -> Grep, glob -> Glob, bash -> Bash) and the OMP-only
"autoloadSkills" line was removed. Everything else is unchanged.

Why vendored: the repository's .claude-plugin/plugin.json sets "agents" to a folder,
which current Claude Code rejects ("must end with .md"), so "claude plugin install"
fails. To update, re-copy from the repository.
