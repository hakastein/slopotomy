// Package slopotomy embeds the canonical writing-clearly, writing-code-comments,
// and deslop Agent Skills tree.
package slopotomy

import "embed"

// Skills holds the embedded "skills/<name>/SKILL.md" directory tree.
//
//go:embed all:skills
var Skills embed.FS
