# KimeruMD

A WYSIWYG Markdown editor that runs in the browser: edit formatted content as in a word processor, and KimeruMD writes the Markdown. Built with React, TypeScript, Vite and Milkdown.

## Repository layout

| Folder | Holds |
|---|---|
| `src/` | The React app, organised by module (`src/modules/`) |
| `tests/e2e/` | Playwright end-to-end tests. Unit and component tests sit next to the code they cover |
| `docs/` | Documentation by SDLC phase. Start at [`docs/README.md`](docs/README.md) |
| `scripts/` | Developer and maintenance scripts |
| `.claude/` | Claude Code config: path-scoped rules, project skills and hooks |
| `.github/workflows/` | CI |

## Getting started

Prerequisites: Node.js LTS and npm.

```bash
npm install
npm run dev        # Vite dev server
npm run test       # unit and component tests
npm run test:e2e   # Playwright
```

## Contributing

See [`docs/04-development/workflow.md`](docs/04-development/workflow.md) for the branch, PR and CI workflow and the definition of done.
