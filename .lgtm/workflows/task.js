"use strict";

const { Workflow } = require("lgtm");
const { addDelivery } = require("./delivery");

exports.description =
  "One Slopotomy ticket on autopilot: design, tests, code, docs, review (with LLaMer), QA, GitHub Actions CI, and merge into main; asks owner only when stuck";

exports.workflow = () => {
  const wf = new Workflow("task");
  addDelivery(wf, { supervised: false });
  wf.setStartStep("prepare");
  return wf;
};
