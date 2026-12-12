# Test strategy

| Level | Tool | What it covers | Run with |
|---|---|---|---|
| Unit | Vitest | Markdown round-trip (parse → edit → serialise), content preservation, utilities | `npm run test` |
| Component | Vitest + React Testing Library | Editor, menu and toolbar components | `npm run test` |
| End to end | Playwright | Open, edit and save workflows in a real browser | `npm run test:e2e` |

The end-to-end tests start their own dev server on port 5174, so they don't use or depend on a dev server running on 5173 for normal work.

Once the repo is on GitHub, CI (`.github/workflows/ci.yml`) runs every suite on each push to `main` and each pull request. Changes that only touch `docs/**` or `*.md` files don't trigger it.

## Choosing what to run at commit

A commit runs only what the diff needs, and CI runs everything afterwards. Run the commands from `KimeruMD-WebApp/`:

| Changed | Run |
|---|---|
| Docs or `*.md` only | Nothing |
| Source | `npx vitest run <changed folder>`, plus `npm run lint` |
| Config, `package.json` or the lockfile | Left to CI |
