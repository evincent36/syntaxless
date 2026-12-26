# Tech Stack

The source of truth for what Syntaxless is built with. Changes to the technology stack must be documented through an Architecture Decision Record (ADR).

Syntaxless is a lightweight, browser-based WYSIWYG Markdown editor built using React and TypeScript.

The application follows a modular frontend architecture, prioritizing simplicity, maintainability, document integrity, and reliable Markdown processing.

## Frontend

- **Framework:** React + TypeScript
- **Build Tool:** Vite
- **Package Manager:** npm
- **Markdown Editor:** Milkdown **Crepe** (Milkdown's ready-made editor), configured through its feature flags, with `preserveSource` on; Latex and AI features off ([ADR-0002](../decisions/ADR-0002-crepe-and-markdown-style.md)). Packages Crepe brings with it (such as CodeMirror for code blocks, `@codemirror/view` for find's highlights inside them, and `@lezer/highlight` for its highlighting tags) are approved along with it
- **Editor Engine:** ProseMirror (provided through Milkdown)
- **Markdown Processing:** Remark ecosystem (provided through Milkdown)
- **UI Components:** shadcn/ui (the packages a shadcn component installs are approved along with it)
- **Styling:** Tailwind CSS. The colours follow Microsoft Word (grey chrome, the document as a bordered page on a grey canvas, Word blue as the primary colour, and Word's dark mode for the dark theme) as CSS variables in `src/index.css`, light or dark from View > Theme, System (the OS setting) by default (KIMP-038), and the system UI font
- **Icons:** Lucide React
- **State Management:** React state and hooks
- **Unit Testing:** Vitest
- **Component Testing:** React Testing Library
- **End-to-End Testing:** Playwright
- **Code Quality:** ESLint + Prettier
- **YAML:** `yaml` (eemeli/yaml), only to warn about invalid frontmatter (KIMP-027). The frontmatter text is always saved as typed
- **Diagrams:** `mermaid`, only to draw Mermaid code blocks in their preview (KIMP-037, [ADR-0008](../decisions/ADR-0008-mermaid-diagrams.md)). Loaded on demand, when a file has a Mermaid block

Milkdown is the primary editing engine and is responsible for visual document editing, structured document representation, and Markdown parsing and generation.

The application must use Milkdown's existing capabilities wherever practical rather than implementing custom editing or Markdown processing functionality.

Before expanding the editor's functionality, Markdown round-trip compatibility and content preservation must be validated through automated tests.

## Backend

**Not required.**

Syntaxless is initially a client-side application.

- No ASP.NET Core backend.
- No REST or GraphQL API.
- No server-side application services.
- No authentication or user management.
- No server-side document processing.

Document editing and Markdown processing execute within the browser.

A backend may be introduced later if requirements such as cloud synchronization, collaboration, or centralized document storage justify it.

Any such change requires an ADR.

## Database

**Not required.**

Markdown files are the primary persistence format.

Documents are created, opened, edited, and saved directly through supported browser file capabilities.

- Primary document format: `.md`
- Document encoding: UTF-8
- Persistence: the local filesystem through the File System Access API. Opening a folder, the explorer, autosave and change detection (KIMP-025, 026 and 031) need it, so the supported browsers are **Edge and Chrome**.
- Fallback: file upload and download for single files in other browsers. The folder features aren't available there.
- Saving: autosave after a pause in editing and before switching or closing a tab. A file is written only when its content changed.
- External changes: browsers have no reliable file-watching API, so Syntaxless checks a file's modified time (and content when needed) against the copy it last loaded or saved.
- Session state: the theme choice is kept in localStorage ([ADR-0005](../decisions/ADR-0005-remember-theme-choice.md)), and the last workspace (folder or file handle, the open tabs' paths, explorer layout) in IndexedDB ([ADR-0006](../decisions/ADR-0006-remember-workspace.md), KIMP-039). Nothing else is kept between sessions: no document text or unsaved edits.

No relational or document database is required, so there is no ORM.

## Messaging

**Not required.**

Syntaxless operates as a standalone client-side application.

- No message broker.
- No distributed messaging.
- No event bus infrastructure.
- No transactional outbox.

Internal editor notifications and React component communication may be used where appropriate.

These mechanisms must not introduce unnecessary distributed-system abstractions.

## Local Development

### Development Environment

- **Runtime:** Node.js LTS (with npm)
- **IDE:** Visual Studio Code
- **AI Development:** Claude Code
- **Source Control:** Git, hosted on GitHub

### Development Commands

The app lives in `KimeruMD-WebApp/` ([ADR-0003](../decisions/ADR-0003-app-folder.md)). Run these commands from that folder.

- `npm install` installs project dependencies.
- `npm run dev` starts the Vite development server.
- `npm run build` generates the production build.
- `npm run preview` previews the production build.
- `npm run test` executes unit and component tests.
- `npm run test:e2e` executes Playwright tests.
- `npm run lint` executes ESLint.
- `npm run format` formats source files using Prettier.

These commands must be configured in `KimeruMD-WebApp/package.json`.

.NET Aspire is not used: there are no backend services, databases or containers to orchestrate.

## Architecture

Syntaxless follows a **modular frontend architecture**.

The application is organized around three primary responsibilities:

| Module | Responsibility |
|---|---|
| Document Management | The workspace (open folder, current file, save status), the explorer, quick open, creating, renaming and deleting files and folders, opening, saving, autosave, exporting, and detecting external changes. Where a followed link leads and the back and forward history, which need the files and tabs. The only module that uses browser file APIs |
| Document Editing | The Crepe editor and its toolbars, formatting commands shared by the menu, toolbar and shortcuts, undo and redo, find and replace, code highlighting and diagrams, the outline panel, following links in the editor (`Ctrl+click`, the popover's Open, scrolling to a heading), and the editor positions back and forward return to |
| Markdown Processing | Parsing, generating and preserving Markdown, including frontmatter, `@path` imports and minimal-change saving |

These modules represent logical responsibilities rather than independent DDD bounded contexts.

The folder layout (`KimeruMD-WebApp/src/` and `KimeruMD-WebApp/tests/`) and the import rules between modules are in [`.claude/rules/frontend.md`](../../../.claude/rules/frontend.md).

The application must avoid introducing unnecessary architectural patterns, including CQRS, domain event infrastructure, repositories, or distributed services.

### Document Processing

Milkdown's structured document representation serves as the authoritative editing state.

Markdown is parsed when a document is opened and generated when the document is saved or exported.

The application must prioritize:

- Accurate Markdown parsing and generation.
- Preservation of document content and structure.
- Prevention of unintended data loss.
- Compatibility with supported Markdown specifications.
- Reliable round-trip conversion.
- Clear handling of unsupported Markdown syntax.

Custom Markdown processing must only be introduced when existing Milkdown capabilities cannot satisfy a documented requirement.

### Known risks

- **Changes on save (KIMP-027, 028).** Milkdown rebuilds the Markdown from its document model when saving. The foundation work resolved this for the current features: with `preserveSource`, untouched blocks keep their text, and the content changes found in edited blocks (`@path` imports, alert markers, wiki links) are fixed ([ADR-0002](../decisions/ADR-0002-crepe-and-markdown-style.md)). When every block is edited, `preserveSource` has nothing to reuse and Milkdown serialises the document fresh, losing the file's line endings, BOM and blank lines at the ends; `markdown-processing/file-framing.ts` puts them back (KIMP-028 DR-MD-02.1). The risk stays open for every later feature: a newly enabled Crepe feature or plugin can change content, so it must pass the round-trip tests in `markdown-processing` before it ships.
- **Folder access prompts.** The browser asks for permission to read and write the opened folder, and asks again in each new session.
- **Folders the browser won't open (KIMP-002).** Chromium's File System Access blocklist covers the home folder itself, system folders and, checked in Chromium 159's source on 2026-12-26, every dot-folder directly in the home folder. It follows links, so a shortcut or junction doesn't help. These folders can only be opened read-only, through folder upload ([ADR-0009](../decisions/ADR-0009-read-only-folders.md)). Dot-folders inside a repository aren't affected.
- **Renaming folders copies them (KIMP-033).** Chromium's `handle.move()` renames files, but throws a `TypeError` for folders (checked in Chromium on 2026-12-10). A folder rename copies every file and then deletes the original, so it's slower for large folders, and a failure partway leaves a partial copy, which Syntaxless names. Files changed on disk get a new modified time. If a later browser version supports moving folders, `move()` is used automatically. Moving into another folder by drag and drop (KIMP-042) works the same way: in Chromium 159, `move(folder)` moves a file, and folder handles have no `move()` at all, so a folder is copied (checked 2026-12-12).

## Deployment

**Not designed yet.**

For now Syntaxless runs locally (`npm run dev`, or `npm run build` and `npm run preview`) in Edge or Chrome.

Production deployment may use static web hosting because the application does not require a backend.

A future desktop application may be packaged using Tauri 2 if native filesystem integration or desktop installation becomes necessary.

Desktop packaging is outside the initial project scope and requires an ADR.

See `06-deployment/` when deployment documentation exists.