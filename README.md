# KimeruMD

A WYSIWYG Markdown editor that runs in the browser: edit formatted content as in a word processor, and KimeruMD writes the Markdown. Built with React, TypeScript, Vite and Milkdown.

## Repository layout

| Folder | Holds |
|---|---|
| `KimeruMD-WebApp/` | The React app: `src/` organised by module (`src/modules/`), Playwright tests in `tests/e2e/`, and its configs. Unit and component tests sit next to the code they cover |
| `docs/` | Documentation by SDLC phase. Start at [`docs/README.md`](docs/README.md) |
| `.claude/` | Claude Code config: path-scoped rules, project skills and hooks |
| `.github/workflows/` | CI |

## Getting started

Prerequisites: Node.js LTS and npm.

```bash
cd KimeruMD-WebApp
npm install
npm run dev        # Vite dev server
npm run test       # unit and component tests
npm run test:e2e   # Playwright
```

### Starting from the desktop

On Windows, double-click `Start-KimeruMD.cmd` in the repository root, or a desktop shortcut to it. It installs dependencies on the first run, starts the dev server on port 5173 in a minimised "KimeruMD server" window if it isn't already running, and opens KimeruMD in its own Edge window. Close the "KimeruMD server" window to stop the app.

To make the shortcut, right-click `Start-KimeruMD.cmd` and choose **Show more options > Send to > Desktop (create shortcut)**. In the shortcut's properties, set **Run** to **Minimized** to hide the console window, and use **Change Icon** to pick `KimeruMD-WebApp/public/favicon.ico`. That file is made from `favicon.svg` by `KimeruMD-WebApp/scripts/make-icon.ps1`: change both together.

## Contributing

See [`docs/04-development/workflow.md`](docs/04-development/workflow.md) for the branch, PR and CI workflow and the definition of done.
