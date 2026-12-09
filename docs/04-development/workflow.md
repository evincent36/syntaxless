# Workflow and definition of done

## Workflow

- Commit straight to `main`. Use a branch only for a change you might throw away.
- Before committing code, run `npm run lint` and the tests for what changed ([what to run](../05-testing/test-strategy.md#choosing-what-to-run-at-commit)). Docs-only commits need no checks.
- If a check fails, don't commit: fix the failure or report it. "Commit without checks" skips them for a quick checkpoint, and the report says so.
- While coding, run only a type check (`npx tsc --noEmit`). Leave the wider tests for the commit.
- Every report says what ran and what didn't. Nothing unrun is described as verified.
- Deferred work goes in a GitHub issue once the repo is on GitHub, or the feature's open questions until then.

## Definition of done

A feature is marked ✅ in [project-scope.md](../01-product/project-scope.md#features) only when:

1. Every DR/FR in its requirements file has an automated test, or is listed as manually checked with how.
2. Editing features have round-trip tests that show unrelated content is left unchanged.
3. Lint and all tests pass.
