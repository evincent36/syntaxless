# Syntaxless

**Edit Markdown without seeing the Markdown.** You edit formatted text as in a word processor, and Syntaxless writes the Markdown, changing only the lines you edited.

![Syntaxless with a repository folder open: the explorer on the left, a document with a diagram and a table in the middle, and its outline on the right](docs/images/screenshot.png)

I built it so I wouldn't have to deal with the noise of the syntax. I use it to maintain files such as `CLAUDE.md`, `docs/` and `.claude/rules/` while Claude Code edits the same files.

- **Clean Git diffs.** Blocks you don't edit keep their original text. An edited block is rewritten in one fixed Markdown style.
- **Made for files that change underneath you.** Files changed on disk by another tool reload by themselves. If you also have unsaved edits, you choose which version to keep.
- **Works on a whole folder.** An explorer, tabs, quick open, an outline, find and replace, and links you can follow between files.
- **Keeps what it can't format.** YAML frontmatter, `@path` imports, raw HTML and footnotes are kept as they are.
- **Tables, images, code and Mermaid.** Code blocks are highlighted and Mermaid diagrams are drawn in the document.
- **Runs locally.** There's no backend, account or telemetry. The app reads and writes your files through the browser.

## Browser support

Use Edge or Chrome on a desktop. Opening a folder and saving in place need the File System Access API. Other browsers can only open a single file and download a copy.

Edge and Chrome won't open some folders for editing, such as `.claude` in your home folder. Use **File > Open read-only folder** to read the Markdown in those. The browser calls it an upload, but the files stay on your computer.

A document that links to an image on the web loads it from that site, as any Markdown preview does.

## Getting started

You need Node.js LTS and npm.

```bash
git clone https://github.com/evincent36/syntaxless.git
cd syntaxless/KimeruMD-WebApp
npm install
npm run dev        # then open http://localhost:5173
npm run test       # unit and component tests
npm run test:e2e   # Playwright
```

### Starting from the desktop

On Windows, double-click `Start-Syntaxless.cmd` in the repository root, or a desktop shortcut to it. It installs dependencies on the first run, and if the app isn't already running it builds it and serves the build (`vite preview`) on port 5173 in a minimised "Syntaxless server" window. Then it opens Syntaxless in its own Edge window. Close the "Syntaxless server" window to stop the app.

It serves a build rather than running the dev server, so the open editor doesn't reload while the app's code is being changed, and the e2e tests can still start their own dev server (Vite allows one per project). Code changes show at the next launch. If the build fails, the last good build opens.

To make the shortcut, right-click `Start-Syntaxless.cmd` and choose **Show more options > Send to > Desktop (create shortcut)**. In the shortcut's properties, set **Run** to **Minimized** to hide the console window, and use **Change Icon** to pick `KimeruMD-WebApp/public/favicon.ico`. That file is made from `favicon.svg` by `KimeruMD-WebApp/scripts/make-icon.ps1`: change both together.

## Repository layout

| Folder | Holds |
|---|---|
| `KimeruMD-WebApp/` | The React app: `src/` organised by module (`src/modules/`), Playwright tests in `tests/e2e/`, and its configs. Unit and component tests sit next to the code they cover |
| `docs/` | Documentation by SDLC phase. Start at [`docs/README.md`](docs/README.md) |
| `.claude/` | Claude Code config: path-scoped rules and the preview server |
| `.github/workflows/` | CI |

## Project status

This is a personal project, built with Claude Code. Issues and suggestions are welcome, but I can't promise support or a response time. See [`docs/04-development/workflow.md`](docs/04-development/workflow.md) for how changes are made and checked.

## Licence

[MIT](LICENSE)
