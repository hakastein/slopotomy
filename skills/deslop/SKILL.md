---
name: deslop
description: "Use when reviewing or cleaning up every comment a branch adds or modifies: before opening a merge/pull request, after a major implementation stage, or when asked to deslop comments."
---

# Deslop Branch Comments

Run this audit directly in the active worktree over every comment added or modified on the branch. The owner's explicit wording is final.

1. **Collect and run automated checks.**
   - Identify the base ref (the open PR/MR target branch, otherwise the fork point such as `origin/main`).
   - If `slopotomy` is installed on `PATH`, run `slopotomy check --diff <base>` first to surface deterministic and semantic judge findings across committed, staged, unstaged, and untracked files. Otherwise inspect all added and modified comments via `git diff <base>` and untracked files.
2. **Evaluate every added or changed comment.**
   - Load `writing-code-comments` and `writing-clearly` (with `references/en.md` or `references/ru.md` matching the comment language).
   - Read the code under each inline comment as if the comment were absent. Keep it only when it names a concrete developer mistake on those exact lines that cannot be seen from the code, or records the external origin of a constant or a hidden side effect; otherwise delete it whole (or move the fact to an identifier name, test, or `README` if needed).
   - Keep concise, accurate package/type/method headers and docblocks (including in `internal` code), and delete or rewrite any header that narrates implementation steps, repeats the symbol's name, hides the mechanism behind a vague metaphor, or duplicates a single-type package header.
3. **Verify Fact-Lock against `git diff`.**
   - Compare every surviving edited or shortened comment against its earlier version in `git diff <base>` and earlier commits on the branch.
   - Confirm that every technical interface, condition, quantifier, unit, issue number, and failure cause from the earlier version is still intact. Restore any invariant lost during compression.
4. **Re-verify and report.**
   - Re-run `slopotomy check --diff <base>` when available (and the project's test/check command if any code or docblock changed).
   - Report the remaining added/modified comments in a table: `file:line`, comment text, and the concrete bug prevented or black-box contract specified.
