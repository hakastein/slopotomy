# Slopotomy

Agent skills and Go `embed.FS` bundle against AI slop in technical prose and code comments (English and Russian).

## Included Skills

- **`writing-clearly`** — universal technical prose rules: concrete mechanisms over domestic metaphors, Fact-Lock invariant preservation during edits, literal actors and technical verbs, true causal connectives, separation of state texts from change/decision texts, and elimination of contrastive foils and evaluative filler. Includes language-specific references (`references/en.md`, `references/ru.md`) and a blind language judge rubric (`references/judge.md`).
- **`writing-code-comments`** — placement table for code facts, causal inline comments (`We do X so that / because Y`), and header/docblock rules across internal and public APIs without mandatory filler comments.
- **`deslop`** — `/deslop` workflow for auditing every comment added or modified on a branch against `writing-code-comments`, `writing-clearly`, and `git diff`.

None of the skills prescribe commit title prefixes (`feat:`, `TASK-123:`) or merge/pull request section templates; those stay with each target repository.

## Install as Agent Skills / Plugin

With [`skills`](https://github.com/vercel-labs/skills):

```sh
npx skills add https://github.com/hakastein/slopotomy --copy
```

In an Agent Plugins or Claude Code / Codex marketplace (`marketplace.json`):

```json
{
  "name": "slopotomy",
  "description": "Agent skills against AI slop in technical prose and code comments (EN/RU).",
  "source": {
    "source": "url",
    "url": "https://github.com/hakastein/slopotomy.git"
  }
}
```

## Embed in Go

`package slopotomy` exports `Skills` (`embed.FS`) containing `skills/<name>/SKILL.md` and `references/*` as regular files, directly compatible with `github.com/hakastein/smith/skills.LoadLibrary`:

```go
package example

import (
	"github.com/hakastein/slopotomy"
	"github.com/hakastein/smith/skills"
)

func load() (*skills.Library, error) {
	return skills.LoadLibrary(slopotomy.Skills, nil)
}
```

## License

MIT
