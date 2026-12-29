package slopotomy_test

import (
	"encoding/json"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/hakastein/slopotomy"
	"github.com/hakastein/smith/skills"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.yaml.in/yaml/v3"
)

var markdownLinkPattern = regexp.MustCompile(`\[[^\]]+\]\(([^)]+)\)`)

func TestSkillsLoadInSmith(t *testing.T) {
	lib, err := skills.LoadLibrary(slopotomy.Skills, nil)
	require.NoError(t, err)

	wantSkills := []string{"writing-clearly", "writing-code-comments", "deslop"}
	require.NoError(t, lib.AssertPresent(wantSkills))

	wantFiles := []string{
		"skills/writing-clearly/SKILL.md",
		"skills/writing-clearly/references/en.md",
		"skills/writing-clearly/references/ru.md",
		"skills/writing-clearly/references/judge.md",
		"skills/writing-code-comments/SKILL.md",
		"skills/deslop/SKILL.md",
	}
	for _, rel := range wantFiles {
		t.Run(rel, func(t *testing.T) {
			raw, readErr := fs.ReadFile(slopotomy.Skills, rel)
			require.NoError(t, readErr)
			assert.NotEmpty(t, raw)
		})
	}
}

func TestSkillsFrontmatterAndRelativeLinks(t *testing.T) {
	allowedKeys := map[string]bool{
		"name":                     true,
		"description":              true,
		"license":                  true,
		"compatibility":            true,
		"metadata":                 true,
		"allowed-tools":            true,
		"user-invocable":           true,
		"disable-model-invocation": true,
	}

	cases := []struct {
		skill    string
		wantRefs []string
	}{
		{
			skill:    "writing-clearly",
			wantRefs: []string{"references/en.md", "references/ru.md", "references/judge.md"},
		},
		{
			skill: "writing-code-comments",
		},
		{
			skill: "deslop",
		},
	}

	for _, tc := range cases {
		t.Run(tc.skill, func(t *testing.T) {
			skillPath := path.Join("skills", tc.skill, "SKILL.md")
			raw, err := fs.ReadFile(slopotomy.Skills, skillPath)
			require.NoError(t, err)

			fm, body := splitFrontmatter(t, string(raw))
			assert.Equal(t, tc.skill, fm["name"])
			assert.NotEmpty(t, fm["description"])
			for key := range fm {
				assert.True(t, allowedKeys[key], "unexpected frontmatter key %q", key)
			}

			for _, ref := range tc.wantRefs {
				assert.Contains(t, body, ref)
			}
		})
	}

	err := fs.WalkDir(slopotomy.Skills, "skills", func(p string, d fs.DirEntry, walkErr error) error {
		require.NoError(t, walkErr)
		if d.IsDir() || !strings.HasSuffix(p, ".md") {
			return nil
		}
		raw, readErr := fs.ReadFile(slopotomy.Skills, p)
		require.NoError(t, readErr)

		dir := path.Dir(p)
		for _, match := range markdownLinkPattern.FindAllStringSubmatch(string(raw), -1) {
			target := strings.TrimSpace(match[1])
			if strings.Contains(target, "://") || strings.HasPrefix(target, "#") {
				continue
			}
			targetPath, _, _ := strings.Cut(target, "#")
			if targetPath == "" {
				continue
			}
			resolved := path.Clean(path.Join(dir, targetPath))
			info, statErr := fs.Stat(slopotomy.Skills, resolved)
			require.NoErrorf(t, statErr, "%s links to missing file %s", p, target)
			assert.Falsef(t, info.IsDir(), "%s links to directory %s instead of file", p, target)
		}
		return nil
	})
	require.NoError(t, err)
}

func TestRepositoryTreeHasNoSymlinksAndIdenticalPluginManifests(t *testing.T) {
	for _, tree := range []string{"skills", ".claude-plugin"} {
		err := filepath.WalkDir(tree, func(p string, d fs.DirEntry, walkErr error) error {
			require.NoError(t, walkErr)
			assert.Zerof(t, d.Type()&os.ModeSymlink, "symlink is forbidden: %s", p)
			return nil
		})
		require.NoError(t, err)
	}

	info, err := os.Lstat("plugin.json")
	require.NoError(t, err)
	assert.True(t, info.Mode().IsRegular())

	rootBytes, err := os.ReadFile("plugin.json")
	require.NoError(t, err)
	claudeBytes, err := os.ReadFile(filepath.Join(".claude-plugin", "plugin.json"))
	require.NoError(t, err)
	assert.Equal(t, string(rootBytes), string(claudeBytes))
	assert.True(t, json.Valid(rootBytes))
}

func splitFrontmatter(t *testing.T, doc string) (map[string]any, string) {
	t.Helper()
	doc = strings.ReplaceAll(doc, "\r\n", "\n")
	require.True(t, strings.HasPrefix(doc, "---\n"), "missing opening YAML frontmatter delimiter")
	rest := strings.TrimPrefix(doc, "---\n")
	rawFM, body, ok := strings.Cut(rest, "\n---\n")
	require.True(t, ok, "missing closing YAML frontmatter delimiter")

	var fm map[string]any
	require.NoError(t, yaml.Unmarshal([]byte(rawFM), &fm))
	return fm, body
}
