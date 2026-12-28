"use strict";

const { Role, file } = require("lgtm");

const repoSlug = "github.com/hakastein/slopotomy";

const goChecksRule =
  "Run Go formatting, vet, and tests with `make go` from the active worktree before reporting done.";

const dogfoodSkillsRule =
  "Follow `skills/writing-clearly/SKILL.md` (with the reference matching the target text language) and `skills/writing-code-comments/SKILL.md` in the worktree for all prose, comments, and skill files.";

const bindWorktreeLaunch =
  "Bind the bb child thread to the task worktree via `--environment <worktree>` so built-in bb tools (Changes, git, diff-guide, pull-request) operate on the active worktree.";

const bindRepoLaunch =
  "Bind the bb child thread to the repository main checkout via `--environment <repo>`.";

const role = (name, init) =>
  new Role(name, (b, task) => {
    b.addInstruction(
      `Read \`AGENTS.md\` at the root of Worktree when present. Run every \`lgtm\` command, the report included, in ${task.repo}.`
    );
    init(b, task);
  });

const gitOps = role("git-ops", (b) => {
  b.addInstruction("Perform the repository git and worktree operation described below.");
});

const architect = role("architect", (b) => {
  b.addInstruction(file("architect.md"));
  b.addSkill("test-design");
  b.addSkill("domain-naming");
  b.addSkill("codebase-design");
  b.addSkill("designing-go-api");
  b.addSkill("owner-engineering-defaults");
  b.addSkill("useful-tests");
});

const tracker = role("tracker", (b) => {
  b.addLaunchInstruction(bindRepoLaunch);
  b.addInstruction(
    "Bring the tracker issues named in the brief in line with what the owner approved. Change only the issues the brief names."
  );
  b.addSkill("youtrack");
});

const testWriter = role("test-writer", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("test-writer.md"));
  b.addInstruction(goChecksRule);
  b.addInstruction(
    "Go compiles a package as a whole, so a missing name hides every other test of the package. Declare what the tests call and the code lacks, exactly as the design gives it in Go: types, fields, and functions whose bodies return zero values. Commit these declarations with the tests; behaviour stays with the developer. Every new test then fails on its assertion."
  );
  b.addInstruction(
    "Cover each acceptance criterion with the fewest cases that would catch it broken, at the layer that owns the rule. Name the level of each test, the criterion it covers, and any criteria left to live QA."
  );
  b.addSkill("test-design");
  b.addSkill("domain-naming");
  b.addSkill("tdd");
  b.addSkill("useful-tests");
  b.addSkill("writing-go-tests");
  b.addSkill("designing-go-api");
});

const testReviewer = role("test-reviewer", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("reviewer.md"));
  b.addInstruction(goChecksRule);
  b.addInstruction(
    "Assignment: pass: tests. The code is not written yet: new tests fail on their assertions. Run `go test ./...` and confirm each new test fails for the reason it names. A duplicate case, a test above the layer `test-design` sets for its rule, or an acceptance criterion with neither a test nor a reason is BLOCKING."
  );
  b.addSkill("test-design");
  b.addSkill("useful-tests");
  b.addSkill("writing-go-tests");
  b.addSkill("designing-go-api");
});

const guide = role("guide", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addSkill("diff-guide");
  b.addInstruction(
    "Write or update the diff guide of Worktree against `origin/main` in Russian by following the `diff-guide` skill. Update the guide named in the latest `guide` answer in Attachments; create one when there is none."
  );
  b.addInstruction(
    "Answer with the guide card `::diff-guide{id=\"...\"}`, routes and their sizes, and what changed since the previous version."
  );
});

const developer = role("developer", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("developer.md"));
  b.addInstruction(goChecksRule);
  b.addInstruction(dogfoodSkillsRule);
  b.addInstruction("Documentation is updated at the `docs` step; comments in code and skill files in scope are yours.");
  b.addSkill("domain-naming");
  b.addSkill("designing-go-api");
  b.addSkill("owner-engineering-defaults");
  b.addSkill("writing-code-comments");
});

const writer = role("writer", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("writer.md"));
  b.addInstruction(dogfoodSkillsRule);
  b.addInstruction(
    "Bring `README.md`, `AGENTS.md`, and any skill documentation in `skills/` in line with the changed behaviour, keeping regular files only (never symlinks inside `skills/`)."
  );
  b.addSkill("domain-naming");
  b.addSkill("writing-for-agents");
  b.addSkill("writing-code-comments");
});

const reviewer = role("reviewer", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("reviewer.md"));
  b.addInstruction(goChecksRule);
  b.addInstruction(dogfoodSkillsRule);
  b.addSkill("test-design");
  b.addSkill("useful-tests");
  b.addSkill("writing-code-comments");
  b.addSkill("designing-go-api");
  b.addSkill("writing-go-tests");
});

const llamer = role("llamer", (b, task) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(
    `Run LLaMer once in Worktree and report its result; judging and fixing findings belong to other steps. Fetch the remote first. Command: llamer --config "${task.repo}/.lgtm/llamer.json" --head HEAD <range> --task "${task.taskFile}"`
  );
  b.addInstruction(
    "With no earlier review answer in Attachments, `<range>` is `--exclude origin/main`. With an earlier review answer, `<range>` is `--base <head of the latest review answer>`, or `--exclude origin/main` if `main` was merged into the task branch after that head. Append `# head: <sha>` to your answer."
  );
  b.addInstruction(
    "Report NEEDS_FIX when `findings` contains any `major` or `critical` item or an earlier finding sent to fix remains open. When `ok` is false or `gaps` is non-empty, report the LGTM built-in reserved outcome `CANNOT` with `--reason <failure or gaps>` (`CANNOT` is implicit in LGTM and never declared via `addOutcome`). Otherwise report PASS."
  );
  b.addSkill("llamer");
});

const qa = role("qa", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("qa.md"));
  b.addInstruction(
    "Verify every acceptance criterion on the real compiled binary and Go package (`make go`, temporary git repositories, and temporary `$HOME` directories so host hook configs are never touched during QA)."
  );
});

const rootCauseAnalyst = role("root-cause-analyst", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("root-cause.md"));
  b.addSkill("test-design");
  b.addSkill("codebase-design");
  b.addSkill("owner-engineering-defaults");
});

const ci = role("ci", (b) => {
  b.addLaunchInstruction(bindWorktreeLaunch);
  b.addInstruction(file("ci.md"));
  b.addInstruction(
    `Push the branch to \`origin\` on \`${repoSlug}\`, open or update the pull request into \`main\` in Russian, link its URL on this worker thread via \`bb focus-board link set\`, and wait for all GitHub Actions checks (\`gh pr checks --watch\`) to pass.`
  );
  b.addSkill("delivering-merge-requests");
  b.addSkill("writing-mr-descriptions");
});

module.exports = {
  repoSlug,
  bindWorktreeLaunch,
  bindRepoLaunch,
  gitOps,
  architect,
  tracker,
  testWriter,
  testReviewer,
  guide,
  developer,
  writer,
  reviewer,
  llamer,
  qa,
  rootCauseAnalyst,
  ci,
};
