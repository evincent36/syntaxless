# Tech Stack

The source of truth for what KimeruMD is built with. Changes to the technology stack must be documented through an Architecture Decision Record (ADR).

KimeruMD is a lightweight, browser-based WYSIWYG Markdown editor built using React and TypeScript.

The application follows a modular frontend architecture, prioritizing simplicity, maintainability, document integrity, and reliable Markdown processing.

## Frontend

- **Framework:** React + TypeScript
- **Build Tool:** Vite
- **Package Manager:** npm
- **Markdown Editor:** Milkdown
- **Editor Engine:** ProseMirror (provided through Milkdown)
- **Markdown Processing:** Remark ecosystem (provided through Milkdown)
- **UI Components:** shadcn/ui (the packages a shadcn component installs are approved along with it)
- **Styling:** Tailwind CSS
- **Icons:** Lucide React
- **State Management:** React state and hooks
- **Unit Testing:** Vitest
- **Component Testing:** React Testing Library
- **End-to-End Testing:** Playwright
- **Code Quality:** ESLint + Prettier

Milkdown is the primary editing engine and is responsible for visual document editing, structured document representation, and Markdown parsing and generation.

The application must use Milkdown's existing capabilities wherever practical rather than implementing custom editing or Markdown processing functionality.

Before expanding the editor's functionality, Markdown round-trip compatibility and content preservation must be validated through automated tests.

## Backend

**Not required.**

KimeruMD is initially a client-side application.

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
- Saving: autosave after a pause in editing and before switching files. A file is written only when its content changed.
- External changes: browsers have no reliable file-watching API, so KimeruMD checks a file's modified time (and content when needed) against the copy it last loaded or saved.
- Session state: nothing is kept between sessions (no IndexedDB or localStorage). This may be revisited; see the project scope.

No relational or document database is required, so there is no ORM.

## Messaging

**Not required.**

KimeruMD operates as a standalone client-side application.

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

- `npm install` installs project dependencies.
- `npm run dev` starts the Vite development server.
- `npm run build` generates the production build.
- `npm run preview` previews the production build.
- `npm run test` executes unit and component tests.
- `npm run test:e2e` executes Playwright tests.
- `npm run lint` executes ESLint.
- `npm run format` formats source files using Prettier.

These commands must be configured in `package.json`.

.NET Aspire is not used: there are no backend services, databases or containers to orchestrate.

## Architecture

KimeruMD follows a **modular frontend architecture**.

The application is organized around three primary responsibilities:

| Module | Responsibility |
|---|---|
| Document Management | The workspace (open folder, current file, save status), the explorer, creating, opening, saving, autosave, exporting, and detecting external changes. The only module that uses browser file APIs |
| Document Editing | The Milkdown editor, formatting commands shared by the menu, toolbar and shortcuts, undo and redo, the outline panel, and following links |
| Markdown Processing | Parsing, generating and preserving Markdown, including frontmatter, `@path` imports and minimal-change saving |

These modules represent logical responsibilities rather than independent DDD bounded contexts.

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

- **Reformatting on save (KIMP-027, 028).** Milkdown rebuilds the Markdown from its document model when saving, so untouched lines may come back reformatted (list markers, emphasis characters, table alignment, blank lines), and frontmatter or `@path` lines may be changed or dropped. The foundation work must test this on real repository files (`CLAUDE.md`, `.claude/rules/*.md`, `docs/`): open, save without editing, and expect an empty `git diff`. If Milkdown can't achieve that through configuration, record the chosen approach in an ADR before building editing features.
- **Folder access prompts.** The browser asks for permission to read and write the opened folder, and asks again in each new session.

## Deployment

**Not designed yet.**

For now KimeruMD runs locally (`npm run dev`, or `npm run build` and `npm run preview`) in Edge or Chrome.

Production deployment may use static web hosting because the application does not require a backend.

A future desktop application may be packaged using Tauri 2 if native filesystem integration or desktop installation becomes necessary.

Desktop packaging is outside the initial project scope and requires an ADR.

See `06-deployment/` when deployment documentation exists.