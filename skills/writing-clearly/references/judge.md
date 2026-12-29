# Blind Language Judge Rubric

Use this rubric when judging technical prose **from the words alone**, without opening repository source files or `git diff`. Load the target language reference (`en.md` or `ru.md`) alongside this file.

## Judge Protocol

- Inspect each text on its own, never as an undifferentiated batch.
- Know whether the artifact is a **state text** (code comment, README, reference doc, `AGENTS.md`, skill) or a **change/decision text** (commit message, MR/PR description, diff-guide note, `CHANGELOG`, ADR `Considered Options`).
- **Pass rule:** A text passes when an engineer understands the concrete mechanism, contract, or change in one reading, every actor and causal link is literal, and deleting any clause would drop a real fact. Plain short factual statements (`Added a test for an empty cart.`, `Width of column users.name_first.`) pass without needing an invented reason.
- **Output on failure:** For every failing text, report its identifier, **quote the exact words that fail**, name the rule number below, and explain why in one direct sentence. When every text passes, answer `All pass`.

## Failure Classes

A text fails if **any** of the following holds:

1. **Vague metaphor, oxymoron, or missing mechanism.**
   - Replaces standard-library, protocol, or domain terms with domestic metaphors, oxymorons, or pseudo-conversational slang (`answers HTTP requests in memory, without a network`, `gives tests a real Docker`, `этап не поднимается`, `выше лестницы драйвера`, `то, чем этапы пользуются сообща`).
   - Restates a high-level task wish instead of naming what the system or change concretely does.
2. **Wrong actor or anthropomorphism.**
   - Assigns human cognition, volition, or figurative life to code, UI elements, types, errors, or verbal nouns (`the form refuses`, `the code knows`, `the service lives in`, `отказ отправляет пользователя`, `скидку снимает отмена заказа`).
   - Leaves a file as silent subject of a present-tense verb where the actor is ambiguous, or inverts object and subject without contrast.
3. **Requires decoding.**
   - Stops short of the conclusion (`imports write to the field too, one date is not enough` — not enough for what?), uses actorless infinitive orders (`Дату тут не сверять`), or leaves pronouns (`it`, `there`, `там`, `у неё`) without an explicit referent in the text.
4. **False causal link.**
   - Connects clauses with `so that` / `чтобы`, `because` / `потому что`, `therefore` / `поэтому`, `otherwise` / `иначе`, or a colon where the second clause does not follow from the first, or dresses an intended purpose as an automatic deduction (`Added currency fields to Session. Therefore catalog and cart share the same currency.`).
   - Adds a circular `so that` / `чтобы` clause carrying zero new information (`Fetch the company so we can work with it next.`).
5. **AI rhetoric, evaluation, or filler.**
   - Stages a negated foil before the real claim (`not X, but Y`, `this isn't X — it's Y`, `не X, а Y`, `дело не в X, а в Y`, strawman quotes `not a "quick fix"`).
   - Uses gerund/infinitive aphorisms, closing moral sentences, rhythmic triads, dramatic fragments, stock AI buzzwords (`delve`, `robust`, `seamless`, `crucial`, `tapestry`, intensifier `ровно`), preambles (`Great question`, ` стоит отметить`), trailing participial fluff (`, ensuring...`), or evaluative self-praise and rankings (`strongest finding`, `clean and reliable`).
6. **State vs. change mismatch.**
   - A **state text** narrates historical versions (`previously`, `instead of the old X`), lists features that do not exist, or reads like a reply to an unseen chat thread.
   - A **change text** narrates session trial-and-error (`first tried X, then fixed Y`), lists changed filenames without behaviour, or in a diff guide/commit states static unchanged truth with no indication of what changed.
