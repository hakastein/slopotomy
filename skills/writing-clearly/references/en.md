# English Technical Prose Reference

Apply these rules alongside `SKILL.md` whenever the target text is in English.

## Keep Technical Precision Intact

- **Keep exact technical adverbs and qualifiers**: `concurrently`, `atomically`, `lazily`, `synchronously`, `idempotently`, `monotonically`, `in-place`, `lexicographically`. Cut only empty intensifiers (`seamlessly`, `effortlessly`, `truly`, `simply`, `merely`, `just`).
- **Keep identifier subjects in API and package docs**: standard doc conventions (`Parse parses...`, `Transport implements http.RoundTripper`) require the documented symbol as grammatical subject with a literal technical verb.

## Syntax and Actors

- Prefer direct `Subject -> literal verb -> object`: `MailQueue enqueues the message` rather than `The message enqueueing is handled by MailQueue`.
- Replace anthropomorphic and figurative predicates on code (`lives in`, `owns`, `knows about`, `refuses to`, `cares about`, `decides whether`, `talks to`, `sits on top of`) with literal mechanics (`is stored in`, `validates`, `rejects`, `queries`, `wraps`).
- Cut trailing participial justification clauses (`, ensuring robustness and maintainability`, `, making it easy to extend`, `, allowing seamless integration`). If there is a real technical consequence, state it concretely (`so concurrent readers never observe a partial write`); otherwise end the sentence at the period.
- Put code identifiers, flags, config keys, HTTP paths, and error codes in backticks.

## Constructions and Words to Eliminate

1. **Contrastive foils (`not X, but Y`)**:
   - Eliminate `not X, but Y`, `it's not X — it's Y`, `this isn't just X, it's Y`, `less about X, more about Y`, `X isn't Y. It's Z.`, and quoted strawmen (`this isn't a "minor tweak", it's a schema migration`).
   - Delete the negated half and state `Y` directly. If both halves carry distinct facts, write two plain affirmative sentences without contrast.
2. **Gerund-subject aphorisms and closing morals**:
   - Eliminate `Expanding a base signature is a contract break` or `A test that never fails is not a test`. Name the concrete symbol and failure (`Adding an argument to BaseRepository.Fetch breaks 200 subclasses`).
3. **Commit and PR boilerplate**:
   - Eliminate self-referential openers (`This commit introduces...`, `This PR updates...`, `This change adds...`) and file-by-file restatements of `git status`. Start directly with the behaviour or contract change (following the repository's own prefix convention, if any).
4. **Stock AI vocabulary**:
   - Eliminate `delve`, `leverage` (when `use` works), `streamline`, `robust`, `seamless`, `comprehensive`, `crucial`, `pivotal`, `vital`, `tapestry`, `landscape`, `testament to`, `underscores`, `foster`, `bolster`, `game-changer`, `out of the box` (when `by default` works).
5. **Meta-chatter and filler**:
   - Eliminate `Great question`, `Let's unpack this`, `It's worth noting that`, `Keep in mind that`, `Importantly,`, `At its core,`, `In summary,`, `Overall,`, and self-praise (`The implementation is now clean and reliable`).

## Bad -> Good Pairs

| Slop | Clear Technical English |
|---|---|
| `Package memhttp answers HTTP requests in memory, without a network.` | `Package memhttp provides an http.RoundTripper that invokes an http.Handler synchronously in the caller's goroutine for testing/synctest tests.` |
| `This isn't a "simple flag", it's a fundamental shift in how sessions live, ensuring robustness.` | `Enabling strictSessions rejects legacy cookie tokens without a key_id claim and forces active browsers to re-authenticate.` |
| `This commit updates router.go and auth.go to streamline token checks.` | `Reject revoked OIDC access tokens before opening a container WebSocket` |
| `The hook refuses to let unverified writes pass and knows which files are read-only.` | `The PreToolUse hook exits with code 2 on read-only paths and forwards other edits to the reviewer endpoint.` |
| `Inside data-places we only look into an element without a data-place.` | `Skip descendants that carry their own data-place attribute, because each data-place subtree is anchored separately.` |
