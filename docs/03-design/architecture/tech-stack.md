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
- **UI Components:** shadcn/ui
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
- Persistence: Local filesystem through supported browser APIs
- Fallback: File upload and download where direct filesystem access is unavailable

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
| Document Management | Creating, opening, saving, and exporting Markdown documents |
| Document Editing | Visual editing, formatting commands, and editing interactions |
| Markdown Processing | Parsing, generating, and preserving Markdown content |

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

## Deployment

**Not designed yet.**

The initial application targets modern desktop web browsers.

Production deployment may use static web hosting because the application does not require a backend.

A future desktop application may be packaged using Tauri 2 if native filesystem integration or desktop installation becomes necessary.

Desktop packaging is outside the initial project scope and requires an ADR.

See `06-deployment/` when deployment documentation exists.