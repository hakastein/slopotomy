package slopotomy_test

import (
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/stretchr/testify/require"
)

var (
	workflowSkillPattern = regexp.MustCompile(`\.addSkill\("([^"]+)"\)`)
	workflowFilePattern  = regexp.MustCompile(`\bfile\("([^"]+)"\)`)
)

func TestLGTMPipelinePassesCheck(t *testing.T) {
	lgtmBin, err := exec.LookPath("lgtm")
	if err != nil {
		if os.Getenv("CI") != "" {
			require.NoError(t, err, "lgtm must be installed in CI")
		}
		t.Skip("lgtm binary is not installed on PATH")
	}

	repoDir, env := stageLGTMCheckRepo(t)
	cmd := exec.Command(lgtmBin, "check")
	cmd.Dir = repoDir
	cmd.Env = env
	out, err := cmd.CombinedOutput()
	require.NoErrorf(t, err, "lgtm check failed:\n%s", out)
}

func stageLGTMCheckRepo(t *testing.T) (string, []string) {
	t.Helper()
	repoDir, err := filepath.EvalSymlinks(t.TempDir())
	require.NoError(t, err)
	copyDir(t, ".lgtm", filepath.Join(repoDir, ".lgtm"))
	copyDir(t, "skills", filepath.Join(repoDir, "skills"))

	gitInit := exec.Command("git", "init", "-b", "main")
	gitInit.Dir = repoDir
	initOut, err := gitInit.CombinedOutput()
	require.NoErrorf(t, err, "git init: %s", initOut)

	externalSkills, roleFiles := scanWorkflowReferences(t, filepath.Join(repoDir, ".lgtm", "workflows"))

	skillRoot := filepath.Join(t.TempDir(), "external-skills")
	for name := range externalSkills {
		if _, statErr := os.Stat(filepath.Join(repoDir, "skills", name, "SKILL.md")); statErr == nil {
			continue
		}
		dir := filepath.Join(skillRoot, name)
		require.NoError(t, os.MkdirAll(dir, 0o755))
		doc := "---\nname: " + name + "\ndescription: stub\n---\n"
		require.NoError(t, os.WriteFile(filepath.Join(dir, "SKILL.md"), []byte(doc), 0o644))
	}

	lgtmDir := filepath.Join(skillRoot, "lgtm")
	require.NoError(t, os.MkdirAll(lgtmDir, 0o755))
	require.NoError(t, os.WriteFile(filepath.Join(lgtmDir, "SKILL.md"), []byte("---\nname: lgtm\ndescription: stub\n---\n"), 0o644))
	for rf := range roleFiles {
		require.NoError(t, os.WriteFile(filepath.Join(lgtmDir, rf), []byte("# "+rf+"\n"), 0o644))
	}

	pricesPath := filepath.Join(repoDir, "prices.json")
	pricesJSON := `{"claude-sonnet-4-5":{"input_cost_per_token":0.000003,"output_cost_per_token":0.000015}}`
	require.NoError(t, os.WriteFile(pricesPath, []byte(pricesJSON), 0o644))

	localYAML := "prices: " + filepath.ToSlash(pricesPath) + "\n" +
		"skill-dirs:\n" +
		"  - " + filepath.ToSlash(filepath.Join(repoDir, "skills")) + "\n" +
		"  - " + filepath.ToSlash(skillRoot) + "\n" +
		"models:\n" +
		"  default: [claude-sonnet-4-5]\n" +
		"harnesses:\n" +
		"  default: claude\n"
	require.NoError(t, os.WriteFile(filepath.Join(repoDir, "lgtm.local.yaml"), []byte(localYAML), 0o644))

	homeDir := t.TempDir()
	dataHome := filepath.Join(homeDir, "data")
	cfgHome := filepath.Join(homeDir, "config")
	require.NoError(t, os.MkdirAll(dataHome, 0o755))
	require.NoError(t, os.MkdirAll(cfgHome, 0o755))

	env := append(os.Environ(),
		"HOME="+homeDir,
		"USERPROFILE="+homeDir,
		"XDG_DATA_HOME="+dataHome,
		"XDG_CONFIG_HOME="+cfgHome,
		"APPDATA="+cfgHome,
		"LOCALAPPDATA="+dataHome,
	)
	return repoDir, env
}

func scanWorkflowReferences(t *testing.T, workflowsDir string) (map[string]bool, map[string]bool) {
	t.Helper()
	skillsSet := make(map[string]bool)
	filesSet := make(map[string]bool)

	entries, err := os.ReadDir(workflowsDir)
	require.NoError(t, err)
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".js") {
			continue
		}
		raw, readErr := os.ReadFile(filepath.Join(workflowsDir, entry.Name()))
		require.NoError(t, readErr)
		src := string(raw)
		for _, match := range workflowSkillPattern.FindAllStringSubmatch(src, -1) {
			skillsSet[match[1]] = true
		}
		for _, match := range workflowFilePattern.FindAllStringSubmatch(src, -1) {
			filesSet[match[1]] = true
		}
	}
	return skillsSet, filesSet
}

func copyDir(t *testing.T, src, dst string) {
	t.Helper()
	err := filepath.WalkDir(src, func(p string, d fs.DirEntry, walkErr error) error {
		require.NoError(t, walkErr)
		rel, relErr := filepath.Rel(src, p)
		require.NoError(t, relErr)
		target := filepath.Join(dst, rel)
		if d.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		raw, readErr := os.ReadFile(p)
		require.NoError(t, readErr)
		return os.WriteFile(target, raw, 0o644)
	})
	require.NoError(t, err)
}
