---
name: writing-code-comments
description: "Use when writing, editing, or reviewing code comments, package/module/type/function headers, docblocks, or TODOs."
---

# Code Comments and Docblocks

Load `writing-clearly` and its target-language reference (`references/en.md` or `references/ru.md`) for the prose of every comment. Code must read clearly on its own; almost every fact about code has a better home than a comment:

| Fact | Home |
|---|---|
| What a function does or what a value means | Function, constant, variable, or type name |
| Feature behaviour, permissions, and module overview | Module `README` and tests |
| A rule enforced by another module or function | That enforcing code (a copy here goes stale and lies) |
| Alternatives compared and why this approach won | Merge/pull request description or ADR |
| Standard language, framework, or library behaviour | Its own documentation |
| Why a step exists due to a hidden constraint; external system or protocol quirk; non-obvious side effect; source of a constant; concise black-box role of a package, type, or method | **Comment** |

## 1. Inline Implementation Comments

1. **Write the code without comments first.** When editing an existing comment, read the lines underneath as if the comment were absent and place every fact using the table above.
2. **Pass all three checks before keeping or writing an inline comment:**
   - **Mistake:** Can you name the concrete bug a developer editing these lines would introduce without this fact?
   - **Local code:** Is the fact strictly about the lines directly below (not rules checked elsewhere)?
   - **Unseen:** Is the fact invisible from names, types, signatures, conditions, nearby lines, and language/library docs?
3. **Write action + unseen reason in 10–20 words:**
   - **`We do X so that Y.` / `We do X because Y.`** (`Делаем X, чтобы Y.` / `Делаем X, потому что Y.`)
   - Lead with a literal technical verb, put identifiers in backticks, and put the non-obvious constraint after `so that` / `because`. If nothing new stands after `so that` / `because`, delete the comment.
   - For a constant's origin or a hidden side effect, a short factual label is enough: `// Width of column users.name_first.` / `// Логин удалённого аккаунта остаётся занятым.`
   - Delete any comment that has become false.

```go
// Wait for the RPC socket because /health succeeds before plugins finish loading.
```

```php
// Проверяем, что регистрация ещё в процессе, чтобы не подтвердить уже действующую учётную запись.

// На переадресациях ищем звонок по номеру телефона, потому что внешний вебхук присылает новый call_id.
```

## 2. Headers and Docblocks (Internal and Public Code)

- **Presence is the agent's judgment.** Deciding whether an `internal` or application package, class, type, or method warrants a short header/docblock — or is already self-explanatory from its name and signature — belongs to the author. Concise, accurate docblocks in internal code are welcome; never delete a sound docblock merely because the symbol is internal. Keep mandatory comment-presence linters (`ST1000`, `revive/exported`, `revive/package-comments`, `require-jsdoc`, `D100`) off on internal and application packages so CI never forces filler comments.
- **Public library and SDK APIs** (symbols exported for external repositories to call) require standard doc comments in the language's idiom ([Go Doc Comments](https://go.dev/doc/comment), [PHPDoc](https://github.com/php-fig/fig-standards/blob/master/proposed/phpdoc.md), [TSDoc](https://tsdoc.org), [JSDoc](https://jsdoc.app)): state what the caller gets — return value, parameter semantics and units, zero/`nil` behaviour, error conditions, ownership or concurrency invariants, and side effects. Inside an application, `public` and `export` are ordinary internal code.

### What Makes a Header or Docblock Slop

Reject and either delete (if the declaration speaks for itself) or rewrite from scratch any header or docblock that commits one of these faults:

1. **Body narration:** walks through the implementation steps of the function or describes surrounding callers instead of the black-box contract.
2. **Name tautology:** repeats the package, type, or method name in different words (`// Store represents a store.`, `// FakeStore — поддельное хранилище в памяти.`).
3. **Metaphor or oxymoron without mechanism:** hides the concrete interface and execution model behind domestic phrasing (`// Package memhttp отвечает на HTTP-запросы в памяти, без сети.` instead of `// Package memhttp — http.RoundTripper, вызывающий http.Handler синхронно в горутине вызывающего для тестов под testing/synctest.`).
4. **Single-type package echo:** repeats the same one-line summary on both `package foo` and its sole primary type `Foo`. State the package's role once; on the type, document only type-specific invariants or field contracts (such as key format `host:port` or fallback fields).
5. **Fact-Lock regression on edit:** shortens an existing docblock or comment by dropping a non-obvious invariant (`testing/synctest`, port format, concurrency guarantee, units, or issue reference) that stood in the previous version in `git diff`.
