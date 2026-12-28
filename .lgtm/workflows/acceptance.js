"use strict";

const { Workflow, Step, Gate, file } = require("lgtm");
const r = require("./roles");
const { cleanup } = require("./delivery");

const ownBranch = (task) => task.history.filter((h) => h.step === "prepare").at(-1)?.outcome === "OWN_BRANCH";

const mergedDiff =
  "The diff is the merge commits of the tickets, listed in the attached answer of `prepare`; judge what they add up to at `HEAD`.";

const detachedCleanupNote = (b, task) => {
  b.addInstruction(
    "The attached answer of `prepare` says where the worktree stands. Detached at a commit of `main`, remove it when clean; there is no branch to clean up."
  );
  b.addAttachment(task.lastAnswer("prepare"));
};

exports.description =
  "Accept a parent item once its Slopotomy tickets have merged: end-to-end QA, architecture check of the whole, then the owner's decision";

exports.workflow = () => {
  const wf = new Workflow("acceptance");
  wf.setWorktree(".worktrees/{id}");

  wf.addStep(
    "prepare",
    new Step(
      r.gitOps
        .slot((b) => {
          b.addLaunchInstruction(r.bindRepoLaunch);
          b.addInstruction(file("prepare.md"));
          b.addInstruction(
            "The tickets of the parent item merged into `origin/main`, unless the item says they share a branch of their own. Put the worktree at `.worktrees/{id}` (detached at `origin/main` or on the shared branch), ensure `/.worktrees/` is in `.git/info/exclude`, and list `Merged into: <branch>` and the merge commit of every ticket in your answer."
          );
        })
        .addOutcome("DEFAULT_BRANCH", "the tickets are in `main`, and the worktree stands on it")
        .addOutcome("OWN_BRANCH", "the tickets are in a branch of their own, and the worktree stands on it")
    )
  );
  wf.addStep(
    "verify",
    new Step(
      r.qa
        .slot((b, task) => {
          b.addInstruction(
            "Walk every acceptance criterion and goal of the parent item from end to end across all delivered tickets (`make go`, CLI checks in temporary git repositories, and hook lifecycle in a temporary `$HOME`)."
          );
          b.addAttachment(task.lastAnswer("prepare"));
        })
        .addOutcome("PASS", "all QA scenarios passed with no findings")
        .addOutcome("NEEDS_FIX", "a scenario failed or QA recorded findings"),
      r.architect
        .slot((b, task) => {
          b.addLaunchInstruction(r.bindWorktreeLaunch);
          b.addInstruction("Assignment: diff check");
          b.addInstruction(mergedDiff);
          b.addAttachment(task.lastAnswer("prepare"));
        })
        .as("architect-check")
        .addOutcome("PASS", "the merged tickets add up to what the parent item asks")
        .addOutcome("NEEDS_FIX", "the merged tickets miss or contradict what the parent item asks")
    )
  );
  wf.addStep(
    "triage",
    new Step(
      r.architect
        .slot((b, task) => {
          b.addLaunchInstruction(r.bindWorktreeLaunch);
          b.addInstruction(file("qa-triage.md"));
          b.addInstruction("Judge the findings of `architect-check` the same way.");
          b.addAttachment(task.answers("verify"));
        })
        .addOutcome("PASS", "every finding is dropped")
        .addOutcome("NEEDS_FIX", "defects to fix")
        .addOutcome("NEEDS_DECISION", "a finding the design does not settle; the owner decides")
    )
  );
  wf.addStep(
    "triage-gate",
    new Gate((b, task) => {
      b.addInstruction(
        "Decide the findings the design does not settle. A defect the triage confirmed is still to fix, unless the owner accepts it too."
      );
      b.addAttachment(task.lastAnswer("triage"));
    })
      .addOutcome("PASS", "nothing is left to fix")
      .addOutcome("NEEDS_FIX", "the confirmed defects and the ones the owner named are fixed by tasks of their own first")
      .addOutcome("ABANDONED", "the parent item is dropped")
  );
  wf.addStep(
    "ci",
    new Step(
      r.ci
        .slot((b, task) => {
          b.addInstruction(
            "The pull request goes from the branch of the parent item (`Branch:` in `prepare`) into `Base:`. Report every failing check and conflict."
          );
          b.addAttachment(task.lastAnswer("prepare"));
        })
        .addOutcome("PASS", "CI checks passed and the branch merges cleanly")
        .addOutcome("NEEDS_FIX", "CI failed or the branch conflicts with the target branch")
    )
  );
  wf.addStep(
    "decision",
    new Gate((b, task) => {
      b.addInstruction(
        "The owner decides on the whole: say what the parent item asked for, what QA saw working, and what the triage dropped. With a branch of its own, bring the pull request; its merge is part of the decision."
      );
      b.addAttachment(task.lastAnswer("ci"));
      b.addAttachment(task.answers("verify"));
      b.addAttachment(task.lastAnswer("triage"));
    })
      .addOutcome("ACCEPTED", "the whole does what was asked and is ready for release; the pull request, when there is one, is merged")
      .addOutcome("NEEDS_FIX", "the named remarks are fixed by tasks of their own first")
      .addOutcome("ABANDONED", "the parent item is dropped")
  );
  wf.addStep(
    "fix-tasks",
    new Step(
      r.architect
        .slot((b, task) => {
          b.addLaunchInstruction(r.bindWorktreeLaunch);
          b.addInstruction(file("fix-tasks.md"));
          const last = task.history.at(-1);
          if (last) b.addInstruction(`Sent here by: ${last.step}`);
          b.addAttachment(task.lastAnswer("prepare"));
          b.addAttachment(task.lastAnswer("triage"));
          b.addAttachment(task.lastAnswer("ci"));
        })
        .addOutcome("DONE", "every fix is a task of its own")
    )
  );
  wf.addStep("cleanup", cleanup("worktree and merged parent branch (if any) cleaned up", detachedCleanupNote));
  wf.addStep("cleanup-needs-fix", cleanup("worktree removed; a parent branch stays for the fix tasks", detachedCleanupNote));
  wf.addStep("cleanup-abandoned", cleanup("worktree cleaned up for the abandoned change", detachedCleanupNote));

  wf.addExit("done");
  wf.addExit("needs-fix");
  wf.addExit("abandoned");
  wf.setStartStep("prepare");

  wf.addTransition("prepare", "verify", "DEFAULT_BRANCH");
  wf.addTransition("prepare", "verify", "OWN_BRANCH");
  wf.addTransition("verify", "ci", (res) => res.all("PASS"), "PASS", ownBranch);
  wf.addTransition("verify", "decision", (res) => res.all("PASS"), "PASS");
  wf.addTransition("verify", "triage", (res) => res.any("NEEDS_FIX"), "NEEDS_FIX");
  wf.addTransition("triage", "ci", "PASS", ownBranch);
  wf.addTransition("triage", "decision", "PASS");
  wf.addTransition("triage", "fix-tasks", "NEEDS_FIX");
  wf.addTransition("triage", "triage-gate", "NEEDS_DECISION");
  wf.addTransition("triage-gate", "ci", "PASS", ownBranch);
  wf.addTransition("triage-gate", "decision", "PASS");
  wf.addTransition("triage-gate", "fix-tasks", "NEEDS_FIX");
  wf.addTransition("triage-gate", "cleanup-abandoned", "ABANDONED");
  wf.addTransition("ci", "decision", "PASS");
  wf.addTransition("ci", "fix-tasks", "NEEDS_FIX");
  wf.addTransition("decision", "cleanup", "ACCEPTED");
  wf.addTransition("decision", "fix-tasks", "NEEDS_FIX");
  wf.addTransition("decision", "cleanup-abandoned", "ABANDONED");
  wf.addTransition("cleanup", "done", "DONE");
  wf.addTransition("fix-tasks", "cleanup-needs-fix", "DONE");
  wf.addTransition("cleanup-needs-fix", "needs-fix", "DONE");
  wf.addTransition("cleanup-abandoned", "abandoned", "DONE");

  return wf;
};
