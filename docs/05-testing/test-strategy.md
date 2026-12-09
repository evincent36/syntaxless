# Test strategy

| Level | Tool | What it covers | Run with |
|---|---|---|---|
| Unit | Vitest | Markdown round-trip (parse → edit → serialise), content preservation, utilities | `npm run test` |
| Component | Vitest + React Testing Library | Editor, menu and toolbar components | `npm run test` |
| End to end | Playwright | Open, edit and save workflows in a real browser | `npm run test:e2e` |

CI (`.github/workflows/ci.yml`) runs the suites on every pull request and every push to `main`. Changes that only touch `docs/**` or `*.md` files don't trigger it.

## Choosing what to run at commit

CI runs the full suites at the PR and merge points ([when checks run](../04-development/workflow.md#when-checks-run)). A commit runs only what the diff needs:

| Changed | Run |
|---|---|
| Docs or `*.md` only | Nothing |
| Source | `npx vitest run <changed folder>`, plus `npm run lint` |
| Config, `package.json` or the lockfile | Left to CI |
