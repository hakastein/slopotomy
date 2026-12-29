---
name: writing-clearly
description: "Write clear, accurate technical prose free of AI slop across chat replies, documentation, ADRs, review findings, diff guides, commit messages, and merge requests. Load before writing or editing human-facing technical text."
---

# Writing Clearly

Write for an engineer working in the same codebase. Every sentence states a concrete mechanism, constraint, or verified observation in one reading.

## Language and Judge Routing

- Load **only** the reference that matches the target text's language:
  - English target text: read [references/en.md](references/en.md).
  - Russian target text: read [references/ru.md](references/ru.md).
- When evaluating prose as an isolated language judge without opening source files or diffs, read [references/judge.md](references/judge.md) alongside the target language reference.

## Core Laws

1. **Exact mechanism over domestic metaphor.** Name the actual types, interfaces, protocols, flags, status codes, units, and execution modes (`http.RoundTripper`, `http.Handler`, `testing/synctest`, `PreToolUse`, `403`). Never replace domain or standard-library terms with domestic metaphors, oxymorons, or pseudo-conversational slang that force the reader back into the source code to learn what actually happens.
2. **Fact-Lock on edits and compression.** Before shortening or rewriting any draft, inventory its technical invariants: interfaces, trigger conditions, quantifiers (`only`, `every`, `[start, end)`), units, issue identifiers, and failure causes. Every invariant must survive in the new text. A shorter sentence that drops an invariant is worse than the longer draft. When a sentence fails, read the facts and write a fresh sentence from scratch; patching words inside a broken sentence preserves its broken shape.
3. **Literal actors and technical verbs.** Assign each action to the entity that performs it — a caller, function, process, server, browser, or "we" — with a literal technical verb (`validates`, `returns`, `writes`, `blocks`, `forwards`, `closes`). Code, structs, forms, lists, errors, and verbal nouns do not think, know, decide, refuse, care, or live anywhere.
4. **True causal links.** Join clauses only when the causal arrow is real:
   - `so that` / `чтобы` links an action to the invariant or outcome it secures;
   - `because` / `потому что` links an action to the hidden constraint that forced it;
   - `therefore` / `поэтому` leads from an established cause to the resulting change — never from an edit to its hoped-for purpose.
   Lead with the conclusion or action. Put one claim in one sentence, and match claim scope to what the code actually touches (one cache is `the price cache`, not `caching`).
5. **State texts vs. change and decision texts:**
   - **State texts** (code comments, `README`, technical and user docs, `AGENTS.md`, skills) describe **current structure and behaviour only**. Omit change history ("previously", "replaced X"), lists of absent features, fallback recipes "just in case", and phrasing written as a diff against the chat conversation.
   - **Change and decision texts** (commit messages, MR/PR descriptions, diff guides, `CHANGELOG`, `Considered Options` in ADRs) describe **the behaviour or contract delta and the concrete reasons alternatives were rejected**. Omit session trial-and-error diaries ("first I tried X, then fixed Y"), file lists already visible in `git diff`, and work excluded from the change. Follow the target repository's own commit title conventions and MR templates without imposing external formats.
6. **Direct statements without AI rhetoric:**
   - State what **is** without staging a rejected foil first: ban `[negated foil] + [assertion]` (`not X, but Y`, `this isn't X — it's Y`, `not a "quick fix", it's a contract change`). Plain factual negation (`the token is not cached`, `no write permission`) stands on its own.
   - Replace evaluative adjectives, rankings, and self-grades (`strongest finding`, `clean and robust`, `elegant fix`, `verified for real`) with measured consequences, counts, timings, and `file:line` anchors. Formal severity labels from a rubric (`Critical`, `Major`) stand without commentary.
   - Answer the question asked and stop: no preambles (`Great question`, `Let's break this down`), no throat-clearing (`It is worth noting that`), no rhythmic triads or dramatic fragments, no paraphrasing logs or diffs the reader just supplied, no closing summary paragraph that adds zero facts, and no decorative emojis.
7. **Repository vocabulary boundary.** Write every artifact inside a repository in that repository's own domain language — its API, its callers, and the services it talks to. A library describes itself without naming downstream consumers unless serving a specific system is its explicit purpose.
