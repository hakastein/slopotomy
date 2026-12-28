"use strict";

const { Workflow } = require("lgtm");
const { addDelivery } = require("./delivery");

exports.description =
  "One Slopotomy ticket under the owner's control: design, tests reviewed via diff-guide, code, docs, review (with LLaMer), QA, GitHub Actions CI, final diff-guide code review, and merge";

exports.workflow = () => {
  const wf = new Workflow("supervised-task");
  addDelivery(wf);
  wf.setStartStep("prepare");
  return wf;
};
