# Slopotomy

- Run Go formatting, `go vet`, and tests with `make go`.
- Keep all files under `skills/` and `.claude-plugin/` as regular files; symlinks inside `skills/` break `//go:embed` and agent skill loaders.
- Keep `plugin.json` and `.claude-plugin/plugin.json` identical so Agent Plugins marketplaces, Claude Code, Codex, and Antigravity read the same manifest.
- Follow `skills/writing-clearly/SKILL.md` (with the target-language reference) and `skills/writing-code-comments/SKILL.md` for all repository prose, documentation, skill edits, and code comments.
- Place git worktrees under `.worktrees/<task>` and ensure `/.worktrees/` is listed in `.git/info/exclude`.
