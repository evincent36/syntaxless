# Workflow and definition of done

## Workflow

- **Code, config, API and test changes:** branch from `main` (`feat/`, `fix/`, `chore/` or `theme/` prefix), open a PR, make sure the CI checks pass, then merge with a merge commit.
- **Docs-only changes** (only `docs/**` or `*.md` files) may be committed straight to `main`. They run no checks, reviews or CI. A change that is mainly documentation but also touches code goes through a PR on a `docs/` branch.
- **Deferred work:** open a GitHub issue. Only if it needs a longer write-up than fits in the issue, add one to [`07-maintenance/backlog/`](../07-maintenance/backlog/README.md) and link it from the issue.

## When checks run

Tests, reviews and CI happen only at three points: commit, PR and merge to `main`. Each point runs a different set, so nothing runs three times.

| Point | Claude runs | GitHub CI |
|---|---|---|
| While coding | One compile check limited to what changed (`dotnet build <project>`, including the test project if tests changed, or `pnpm --dir <app> typecheck`). Design tweaks skip it and are checked visually. No tests, lint or reviews, including review steps inside other skills and review subagents | Nothing |
| **Commit** | Targeted tests, plus `lint` and `typecheck`, for the diff ([what to run](../05-testing/test-strategy.md#choosing-what-to-run-at-commit)) | Nothing |
| **PR** | `/code-review` once. `/security-review` if the diff touches auth or input handling. `/ux-review` if feature screens changed | Full suite, automatically |
| **Merge to `main`** | Reads the CI result once with `gh pr checks`; runs nothing else | Full suite again, automatically |

- **Exceptions:** the user asks for a check at any time, or the task is about a failing test or check. For a failing test or check, Claude runs that one and nothing wider.
- **Commit:** if a targeted check fails, Claude doesn't commit; it fixes the failure or reports it. "Commit without checks" skips them for a quick checkpoint, and the report says so.
- **PR:** reviews run once per PR, before it opens. Review fixes go through the commit checks. Later pushes don't repeat the review unless asked. `/ux-review` applies to feature screens, not to design tweaks on `theme/` branches.
- **Merge:** Claude doesn't merge while CI is failing. If CI is still running, it waits in the background without polling.
- **Combined requests:** asking for a commit and PR together runs each point's checks once.
- **Still part of the work:** writing tests for new behaviour, and updating `.http` files, front-end API types, GitHub issues and `Status.md`.
- **Keep output small:** run the narrowest filter with quiet output, and read failures rather than whole logs.
- **Reporting:** every report says what ran and what didn't. Nothing unrun is described as verified.

## Definition of done

An HLR is marked ✅, and a PR is merged, only when:

1. Every DR/FR the work covers has an automated test, or the PR lists it as manually verified and says how.
2. The commit's targeted checks and CI pass.
3. For API changes, the `.http` files in [`05-testing/api-requests/`](../05-testing/api-requests/README.md) are updated and the front-end API types match the contracts.
4. GitHub issues are opened or closed for anything deferred or resolved.
5. The PR-point reviews in the table above have been run, and their findings are fixed or logged.
6. The HLR status in the feature's `Status.md` is updated. If some DRs are deferred, it stays 🔄 and the deferred DRs are recorded as GitHub issues.

**HLR status:** blank until work starts, 🔄 (in progress) once development starts, ✅ (complete) once it meets this definition of done.
