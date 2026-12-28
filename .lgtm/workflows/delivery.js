"use strict";

const { Workflow, Step, Gate, limit, file } = require("lgtm");
const r = require("./roles");

const RESPEC = "RESPEC";

const prepareWorktreeInstruction =
  "Always fetch `origin` first and cut the new task branch from `origin/<Base>` (`Base:` from the parent issue's shared branch when specified, otherwise `main`; never from an unrelated feature branch). Place the worktree at `.worktrees/{id}` and ensure `/.worktrees/` is listed in `.git/info/exclude`.";

const cleanupWorktreeInstruction =
  "If `.worktrees/{id}` exists, remove it with `git worktree remove` and prune stale worktree metadata; if it does not exist yet, skip git removal and report DONE.";

const mergeInstruction =
  `Merge the task's pull request into the target branch (\`Base:\` in the attached answer of \`prepare\`, defaulting to \`main\`) on \`${r.repoSlug}\` via \`gh pr merge\`, then wait for GitHub Actions on that target branch to pass. Report CONFLICT if the target branch moved and conflicts arise.`;

const withRespec = (gate, allowRespec) =>
  allowRespec
    ? gate.addOutcome(RESPEC, "the spec is wrong; the owner's remarks go to a new grilling with the architect")
    : gate;

const sentByQa = (task) => task.history.filter((h) => h.step === "review" || h.step === "qa").at(-1)?.step === "qa";

const testing = ({ supervised, allowRespec }) => {
  const wf = new Workflow("tests");
  wf.addStep(
    "write-tests",
    new Step(
      r.testWriter
        .slot((b, task) => {
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          if (supervised) {
            b.addAttachment(task.lastAnswer("check-tests"));
          } else {
            b.addAttachment(task.lastAnswer("write-tests"));
          }
          b.addAttachment(task.lastAnswer("development"));
          b.addAttachment(task.lastAnswer("root-cause"));
        })
        .addOutcome("DONE", "tests are committed and the new ones fail on their assertions")
        .addOutcome("NO_CHANGES", "existing tests already cover the behaviour; nothing is committed")
        .addOutcome("DESIGN_DOES_NOT_FIT", "the design contradicts the codebase or cannot be tested as written")
    )
  );
  if (!supervised) {
    ["approved", "mismatch"].forEach((e) => wf.addExit(e));
    wf.setStartStep("write-tests");
    wf.addTransition("write-tests", "approved", "DONE");
    wf.addTransition("write-tests", "approved", "NO_CHANGES");
    wf.addTransition("write-tests", "mismatch", "DESIGN_DOES_NOT_FIT");
    return wf;
  }
  wf.addStep(
    "check-tests",
    new Step(
      r.testReviewer
        .slot((b, task) => {
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          b.addAttachment(task.lastAnswer("write-tests"));
        })
        .addOutcome("PASS", "no BLOCKING finding; MINOR findings stay in the answer")
        .addOutcome("NEEDS_FIX", "at least one BLOCKING finding")
    )
  );
  wf.addStep(
    "tests-guide",
    new Step(
      r.guide
        .slot((b, task) => {
          b.addInstruction("The diff holds tests written before the code.");
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          b.addAttachment(task.answers("write-tests"));
          b.addAttachment(task.lastAnswer("code-guide") || task.lastAnswer("tests-guide"));
        })
        .addOutcome("DONE", "the guide is published")
    )
  );
  wf.addStep(
    "tests-approval",
    withRespec(
      new Gate((b, task) => {
        b.addInstruction(
          "Put the diff-guide card into the message. Say which behaviour the tests lock in, which criteria remain for live QA, and what test review left open. Pass the owner's remarks to the next agent word for word."
        );
        b.addAttachment(task.lastAnswer("tests-guide"));
        b.addAttachment(task.lastAnswer("grilling"));
        b.addAttachment(task.lastAnswer("design"));
        b.addAttachment(task.lastAnswer("write-tests"));
        b.addAttachment(task.lastAnswer("check-tests"));
      })
        .addOutcome("APPROVED", "the tests are right; write the code")
        .addOutcome("CHANGES_REQUESTED", "the owner's remarks go to the test writer")
        .addOutcome("REDESIGN", "the design is wrong and the spec holds; the remarks go to the architect")
        .addOutcome("ABANDONED", "drop the task"),
      allowRespec
    )
  );
  ["approved", "mismatch", "redesign", "abandoned"].forEach((e) => wf.addExit(e));
  if (allowRespec) wf.addExit("respec");
  wf.setStartStep("write-tests");
  wf.addTransition("write-tests", "check-tests", "DONE");
  wf.addTransition("write-tests", "approved", "NO_CHANGES");
  wf.addTransition("write-tests", "mismatch", "DESIGN_DOES_NOT_FIT");
  wf.addTransition("check-tests", "tests-guide", "PASS");
  wf.addTransition("check-tests", "write-tests", "NEEDS_FIX", limit(2));
  wf.addTransition("check-tests", "tests-guide", "NEEDS_FIX");
  wf.addTransition("tests-guide", "tests-approval", "DONE");
  wf.addTransition("tests-approval", "approved", "APPROVED");
  wf.addTransition("tests-approval", "write-tests", "CHANGES_REQUESTED");
  wf.addTransition("tests-approval", "redesign", "REDESIGN");
  if (allowRespec) wf.addTransition("tests-approval", "respec", RESPEC);
  wf.addTransition("tests-approval", "abandoned", "ABANDONED");
  return wf;
};

const building = () => {
  const wf = new Workflow("build");
  wf.addStep(
    "development",
    new Step(
      r.developer
        .slot((b, task) => {
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          b.addAttachment(task.lastAnswer("write-tests"));
          b.addAttachment(task.lastAnswer("root-cause"));
          b.addAttachment(task.lastAnswer("ci"));
        })
        .addOutcome("DONE", "the task is implemented and `make go` passes")
        .addOutcome("TESTS_DO_NOT_FIT", "a test contradicts the design or cannot pass without a special case")
        .addOutcome("DESIGN_DOES_NOT_FIT", "the design contradicts the codebase or leaves a choice open")
    )
  );
  wf.addStep(
    "docs",
    new Step(
      r.writer
        .slot((b, task) => {
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          b.addAttachment(task.lastAnswer("development"));
          b.addAttachment(task.lastAnswer("root-cause"));
        })
        .addOutcome("DONE", "the documents match the code, or none describes what changed")
    )
  );
  wf.addStep(
    "review",
    new Step(
      r.reviewer
        .slot((b, task) => {
          b.addInstruction("Assignment: pass: task");
          b.addAttachment(task.lastAnswer("root-cause"));
        })
        .as("task")
        .addOutcome("PASS", "no BLOCKING finding; MINOR findings stay in the answer")
        .addOutcome("NEEDS_FIX", "at least one BLOCKING finding"),
      r.reviewer
        .slot((b, task) => {
          b.addInstruction("Assignment: pass: tests");
          b.addAttachment(task.lastAnswer("root-cause"));
          b.addAttachment(task.lastAnswer("write-tests"));
        })
        .as("tests")
        .addOutcome("PASS", "no BLOCKING finding; MINOR findings stay in the answer")
        .addOutcome("NEEDS_FIX", "at least one BLOCKING finding"),
      r.llamer
        .slot((b, task) => {
          b.addAttachment(task.answers("review"));
          b.addAttachment(task.lastAnswer("root-cause"));
        })
        .as("llamer")
        .addOutcome("PASS", "LLaMer found no major or critical issues")
        .addOutcome("NEEDS_FIX", "LLaMer reported a major or critical finding, or an earlier finding remains open")
    )
  );
  wf.addStep(
    "qa",
    new Step(
      r.qa
        .slot((b, task) => {
          b.addAttachment(task.lastAnswer("prepare"));
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          b.addAttachment(task.answers("qa"));
        })
        .addOutcome("PASS", "all QA scenarios passed with no findings")
        .addOutcome("NEEDS_FIX", "a scenario failed or QA recorded findings")
    )
  );
  wf.addStep(
    "root-cause",
    new Step(
      r.rootCauseAnalyst
        .slot((b, task) => {
          b.addInstruction(
            "Judge the findings of the step that sent the task here, the latest of `review` and `qa`. Of a review, only `BLOCKING`, `major`, and `critical` findings count; `MINOR` ones stay in the answer."
          );
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          b.addAttachment(task.answers("development"));
          b.addAttachment(task.answers("review"));
          b.addAttachment(task.lastAnswer("qa"));
          b.addAttachment(task.answers("root-cause"));
        })
        .addOutcome("PASS", "every finding is dropped")
        .addOutcome("FIX", "mistakes in a sound structure; fix them in code")
        .addOutcome("FIX_TESTS", "mistakes in a sound structure, some of them in tests; fix the tests first")
        .addOutcome("REDESIGN", "the structure is the source; the architect designs again")
        .addOutcome("NEEDS_DECISION", "the source is outside what the agents may change, or a finding is not settled; the owner decides")
    )
  );
  ["verified", "retest", "redesign", "stuck"].forEach((e) => wf.addExit(e));
  wf.setStartStep("development");
  wf.addTransition("development", "docs", "DONE");
  wf.addTransition("development", "retest", "TESTS_DO_NOT_FIT", limit(1));
  wf.addTransition("development", "stuck", "TESTS_DO_NOT_FIT");
  wf.addTransition("development", "redesign", "DESIGN_DOES_NOT_FIT", limit(1));
  wf.addTransition("development", "stuck", "DESIGN_DOES_NOT_FIT");
  wf.addTransition("docs", "review", "DONE");
  wf.addTransition("review", "qa", (res) => res.all("PASS"), "PASS");
  wf.addTransition("review", "root-cause", (res) => res.any("NEEDS_FIX"), "NEEDS_FIX");
  wf.addTransition("qa", "verified", "PASS");
  wf.addTransition("qa", "root-cause", "NEEDS_FIX");
  wf.addTransition("root-cause", "verified", "PASS", sentByQa);
  wf.addTransition("root-cause", "qa", "PASS", limit(3));
  wf.addTransition("root-cause", "stuck", "PASS");
  wf.addTransition("root-cause", "development", "FIX", limit(3));
  wf.addTransition("root-cause", "stuck", "FIX");
  wf.addTransition("root-cause", "retest", "FIX_TESTS", limit(2));
  wf.addTransition("root-cause", "stuck", "FIX_TESTS");
  wf.addTransition("root-cause", "redesign", "REDESIGN", limit(1));
  wf.addTransition("root-cause", "stuck", "REDESIGN");
  wf.addTransition("root-cause", "stuck", "NEEDS_DECISION");
  return wf;
};

const releasing = ({ supervised, allowRespec }) => {
  const wf = new Workflow("release");
  wf.addStep(
    "ci",
    new Step(
      r.ci
        .slot((b, task) => {
          b.addInstruction(file("minor-fix.md"));
          b.addInstruction("The pull request goes into the target branch, `Base:` in the attached answer of `prepare`.");
          b.addAttachment(task.lastAnswer("prepare"));
        })
        .addOutcome("PASS", "CI checks passed and the branch merges cleanly")
        .addOutcome("MINOR_FIX", "CI failed with a minor fix that leaves tests and contract unchanged")
        .addOutcome("FAIL", "CI failed and the code needs a fix")
        .addOutcome("CONFLICT", "the branch conflicts with the target branch")
    )
  );
  wf.addStep(
    "minor-fix",
    new Step(
      r.developer
        .slot((b, task) => {
          b.clearHelpers();
          b.addInstruction(file("minor-fix.md"));
          b.addAttachment(task.lastAnswer("ci"));
        })
        .addOutcome("DONE", "minor fix applied and committed locally")
        .addOutcome("NEEDS_FIX", "the fix exceeds minor scope")
    )
  );
  if (supervised) {
    wf.addStep(
      "code-guide",
      new Step(
        r.guide
          .slot((b, task) => {
            b.addInstruction("The diff holds the whole change. Update the guide from tests-guide when present.");
            b.addAttachment(task.lastAnswer("grilling"));
            b.addAttachment(task.lastAnswer("design"));
            b.addAttachment(task.answers("development"));
            b.addAttachment(task.lastAnswer("docs"));
            b.addAttachment(task.answers("root-cause"));
            b.addAttachment(task.lastAnswer("code-guide") || task.lastAnswer("tests-guide"));
          })
          .addOutcome("DONE", "the guide is published")
      )
    );
    wf.addStep(
      "code-review",
      withRespec(
        new Gate((b, task) => {
          b.addInstruction(file("minor-fix.md"));
          b.addInstruction(
            "Put the diff-guide card and pull request link into the message. Summarize QA evidence, any tests changed since approval, and what review left unfixed. Pass the owner's remarks to the next agent word for word."
          );
          b.addAttachment(task.lastAnswer("code-guide"));
          b.addAttachment(task.lastAnswer("ci"));
          b.addAttachment(task.lastAnswer("development"));
          b.addAttachment(task.answers("write-tests"));
          b.addAttachment(task.answers("review"));
          b.addAttachment(task.lastAnswer("qa"));
          b.addAttachment(task.answers("root-cause"));
        })
          .addOutcome("ACCEPTED", "the owner accepts the change; merge it")
          .addOutcome("MINOR_FIX", "apply a minor fix and re-run CI")
          .addOutcome("NEEDS_FIX", "the owner's remarks go to development")
          .addOutcome("FIX_TESTS", "the owner's remarks go to the test writer")
          .addOutcome("REDESIGN", "the code is built the wrong way and the spec holds; the remarks go to the architect")
          .addOutcome("ABANDONED", "drop the task"),
        allowRespec
      )
    );
  }
  wf.addStep(
    "merge",
    new Step(
      r.gitOps
        .slot((b, task) => {
          b.addLaunchInstruction(r.bindWorktreeLaunch);
          b.addInstruction(mergeInstruction);
          b.addAttachment(task.lastAnswer("prepare"));
          b.addAttachment(task.lastAnswer("ci"));
        })
        .addOutcome("MERGED", "the pull request is merged and target branch checks pass")
        .addOutcome("REVERTED", "the target branch failed after merge and the merge was reverted")
        .addOutcome("CONFLICT", "the target branch moved and the branch conflicts with it")
    )
  );
  const exits = supervised
    ? ["landed", "rework", "retest", "redesign", "stuck", "abandoned"]
    : ["landed", "rework", "stuck"];
  exits.forEach((e) => wf.addExit(e));
  if (supervised && allowRespec) wf.addExit("respec");
  wf.setStartStep("ci");
  wf.addTransition("ci", supervised ? "code-guide" : "merge", "PASS");
  wf.addTransition("ci", "minor-fix", "MINOR_FIX", limit(2));
  wf.addTransition("ci", "stuck", "MINOR_FIX");
  wf.addTransition("ci", "rework", "FAIL", limit(1));
  wf.addTransition("ci", "stuck", "FAIL");
  wf.addTransition("ci", "rework", "CONFLICT", limit(2));
  wf.addTransition("ci", "stuck", "CONFLICT");
  wf.addTransition("minor-fix", "ci", "DONE");
  wf.addTransition("minor-fix", "rework", "NEEDS_FIX");
  if (supervised) {
    wf.addTransition("code-guide", "code-review", "DONE");
    wf.addTransition("code-review", "merge", "ACCEPTED");
    wf.addTransition("code-review", "minor-fix", "MINOR_FIX");
    wf.addTransition("code-review", "rework", "NEEDS_FIX");
    wf.addTransition("code-review", "retest", "FIX_TESTS");
    wf.addTransition("code-review", "redesign", "REDESIGN");
    if (allowRespec) wf.addTransition("code-review", "respec", RESPEC);
    wf.addTransition("code-review", "abandoned", "ABANDONED");
  }
  wf.addTransition("merge", "landed", "MERGED");
  wf.addTransition("merge", "stuck", "REVERTED");
  wf.addTransition("merge", "ci", "CONFLICT", limit(2));
  wf.addTransition("merge", "stuck", "CONFLICT");
  return wf;
};

const cleanup = (meaning, extra = null) =>
  new Step(
    r.gitOps
      .slot((b, task) => {
        b.addLaunchInstruction(r.bindRepoLaunch);
        b.addInstruction(file("cleanup.md"));
        b.addInstruction(cleanupWorktreeInstruction);
        if (extra) extra(b, task);
      })
      .addOutcome("DONE", meaning)
  );

const addDelivery = (wf, { supervised = true, respecStep = null } = {}) => {
  const allowRespec = Boolean(respecStep);
  wf.setWorktree(".worktrees/{id}");
  wf.addStep(
    "prepare",
    new Step(
      r.gitOps
        .slot((b) => {
          b.addLaunchInstruction(r.bindRepoLaunch);
          b.addInstruction(file("prepare.md"));
          b.addInstruction(prepareWorktreeInstruction);
        })
        .addOutcome("DONE", "task branch and worktree are ready")
    )
  );
  wf.addStep(
    "design",
    new Step(
      r.architect
        .slot((b, task) => {
          b.addInstruction(
            "Work that belongs to a neighbouring ticket stays there, and `main` must work after this ticket alone. Name the public interface and test layer for each behaviour."
          );
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
          b.addAttachment(task.lastAnswer("write-tests"));
          b.addAttachment(task.lastAnswer("development"));
          b.addAttachment(task.answers("root-cause"));
        })
        .addOutcome("TESTS", "the design is ready and names behaviour that needs new or changed tests")
        .addOutcome("NO_TESTS", "the design is ready and changes no behaviour a test can observe")
        .addOutcome("NEEDS_DECISION", "the owner has to choose, or the task contradicts the code")
    )
  );
  if (supervised) {
    wf.addStep(
      "design-decision",
      withRespec(
        new Gate((b, task) => {
          b.addInstruction("Bring all open questions of the design in one message, each option with its code and its cost.");
          b.addAttachment(task.lastAnswer("grilling"));
          b.addAttachment(task.lastAnswer("design"));
        })
          .addOutcome("DECIDED", "the owner's decisions go to the architect")
          .addOutcome("ABANDONED", "drop the task"),
        allowRespec
      )
    );
  }
  wf.addStep("tests", testing({ supervised, allowRespec }));
  wf.addStep("build", building());
  wf.addStep("release", releasing({ supervised, allowRespec }));
  wf.addStep(
    "stuck",
    withRespec(
      new Gate((b, task) => {
        b.addInstruction(
          "The task cannot go on by itself: a finding needs a decision, or a limit ran out. Say which, what every round tried, and where the findings come from by the latest root cause."
        );
        b.addAttachment(task.lastAnswer("grilling"));
        b.addAttachment(task.lastAnswer("design"));
        b.addAttachment(task.answers("development"));
        b.addAttachment(task.answers("root-cause"));
        b.addAttachment(task.lastAnswer("ci"));
        b.addAttachment(task.lastAnswer("merge"));
      })
        .addOutcome("RETRY", "back to development with the owner's decision")
        .addOutcome("RETEST", "back to the test writer with the owner's decision")
        .addOutcome("REDESIGN", "back to the architect with the owner's decision")
        .addOutcome("ACCEPT", "the code is accepted as it is; go on to CI")
        .addOutcome("ABANDONED", "drop the task"),
      allowRespec
    )
  );
  wf.addStep("cleanup", cleanup("worktree and landed branch cleaned up"));
  wf.addStep("cleanup-abandoned", cleanup("worktree cleaned up for the abandoned task"));
  wf.addExit("done");
  wf.addExit("abandoned");

  wf.addTransition("prepare", "design", "DONE");
  wf.addTransition("design", "tests", "TESTS");
  wf.addTransition("design", "build", "NO_TESTS");
  if (supervised) {
    wf.addTransition("design", "design-decision", "NEEDS_DECISION");
    wf.addTransition("design-decision", "design", "DECIDED");
    wf.addTransition("design-decision", "cleanup-abandoned", "ABANDONED");
  } else {
    wf.addTransition("design", "stuck", "NEEDS_DECISION");
  }
  wf.addTransition("tests", "build", "approved");
  wf.addTransition("tests", "design", "mismatch", limit(1));
  wf.addTransition("tests", "stuck", "mismatch");
  if (supervised) {
    wf.addTransition("tests", "design", "redesign");
    wf.addTransition("tests", "cleanup-abandoned", "abandoned");
  }
  wf.addTransition("build", "release", "verified");
  wf.addTransition("build", "tests", "retest");
  wf.addTransition("build", "design", "redesign");
  wf.addTransition("build", "stuck", "stuck");
  wf.addTransition("release", "cleanup", "landed");
  wf.addTransition("release", "build", "rework");
  if (supervised) {
    wf.addTransition("release", "tests", "retest");
    wf.addTransition("release", "design", "redesign");
    wf.addTransition("release", "cleanup-abandoned", "abandoned");
  }
  wf.addTransition("release", "stuck", "stuck");
  wf.addTransition("stuck", "build", "RETRY");
  wf.addTransition("stuck", "tests", "RETEST");
  wf.addTransition("stuck", "design", "REDESIGN");
  wf.addTransition("stuck", "release", "ACCEPT");
  wf.addTransition("stuck", "cleanup-abandoned", "ABANDONED");
  wf.addTransition("cleanup", "done", "DONE");
  wf.addTransition("cleanup-abandoned", "abandoned", "DONE");
  if (respecStep) {
    if (supervised) {
      wf.addTransition("design-decision", respecStep, RESPEC);
      wf.addTransition("tests", respecStep, "respec");
      wf.addTransition("release", respecStep, "respec");
    }
    wf.addTransition("stuck", respecStep, RESPEC);
  }
};

module.exports = {
  addDelivery,
  cleanup,
};
