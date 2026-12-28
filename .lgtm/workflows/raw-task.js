"use strict";

const { Workflow, Step, Gate } = require("lgtm");
const r = require("./roles");
const { addDelivery, cleanup } = require("./delivery");

const hasPrepared = (task) => task.history.some((h) => h.step === "prepare" && h.outcome === "DONE");

exports.description =
  "For a raw Slopotomy ticket not grilled yet: interactive architect grilling in a visible bb child thread, spec approval, tracker update, then supervised-task delivery";

exports.workflow = () => {
  const wf = new Workflow("raw-task");
  wf.addStep(
    "grilling",
    new Step(
      r.architect
        .slot((b, task) => {
          b.setInteractive();
          b.addLaunchInstruction(
            "Start this agent as a visible bb child thread with `--parent-self --permission-mode auto --parent-notifications stuck` in the repo checkout, titled by the ticket, and give the owner its `@thread:` link."
          );
          b.addInstruction(
            "Grill the owner about the ticket by the skill `grilling` and write its spec. Fetch `origin/main` first and check open tracker issues. Show each choice with `file:line`, options, cost, and recommendation, and agree on which behaviours get automated tests vs live QA. Report SPEC_READY once confirmed."
          );
          b.addSkill("grilling");
          b.addAttachment(task.answers("grilling"));
          b.addAttachment(task.lastAnswer("design"));
        })
        .addOutcome("SPEC_READY", "the owner confirmed the shared understanding and the issue texts are written")
        .addOutcome("DROPPED", "the owner decided in grilling that the ticket is not needed")
    )
  );
  wf.addStep(
    "spec-approval",
    new Gate((b, task) => {
      b.addInstruction("Bring the approved spec and any changes to other tracker issues. Approval publishes them.");
      b.addAttachment(task.lastAnswer("grilling"));
    })
      .addOutcome("APPROVED", "publish the spec to the tracker")
      .addOutcome("CHANGES_REQUESTED", "the owner's remarks go back to grilling")
      .addOutcome("ABANDONED", "drop the task; the tracker stays as it is")
  );
  wf.addStep(
    "publish-spec",
    new Step(
      r.tracker
        .slot((b, task) => {
          b.addInstruction(
            `Apply the approved tracker issue updates, read each issue back to verify, and save this task's issue text to ${task.taskFile}.`
          );
          b.addAttachment(task.lastAnswer("grilling"));
        })
        .addOutcome("PUBLISHED", "the tracker holds the approved spec and this ticket goes on")
        .addOutcome("REPLACED", "the tracker holds the approved spec and this ticket is closed in favour of others")
    )
  );
  addDelivery(wf, { respecStep: "grilling" });
  wf.addStep("cleanup-replaced", cleanup("worktree cleaned up for the replaced ticket"));
  wf.addExit("replaced");
  wf.setStartStep("grilling");
  wf.addTransition("grilling", "spec-approval", "SPEC_READY");
  wf.addTransition("grilling", "cleanup-abandoned", "DROPPED", hasPrepared);
  wf.addTransition("grilling", "abandoned", "DROPPED");
  wf.addTransition("spec-approval", "publish-spec", "APPROVED");
  wf.addTransition("spec-approval", "grilling", "CHANGES_REQUESTED");
  wf.addTransition("spec-approval", "cleanup-abandoned", "ABANDONED", hasPrepared);
  wf.addTransition("spec-approval", "abandoned", "ABANDONED");
  wf.addTransition("publish-spec", "design", "PUBLISHED", hasPrepared);
  wf.addTransition("publish-spec", "prepare", "PUBLISHED");
  wf.addTransition("publish-spec", "cleanup-replaced", "REPLACED", hasPrepared);
  wf.addTransition("publish-spec", "replaced", "REPLACED");
  wf.addTransition("cleanup-replaced", "replaced", "DONE");
  return wf;
};
