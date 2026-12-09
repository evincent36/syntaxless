# KimeruMD

A WYSIWYG Markdown editor for personal use: users edit formatted content and KimeruMD writes the Markdown. It's a client-side web app built with React, TypeScript, Vite and Milkdown. There is no backend, database or API. Documents are `.md` files read and written through browser file APIs.

Run it with `npm run dev`. The other commands are in `docs/03-design/architecture/tech-stack.md`.

## Docs (read when relevant)

- `docs/03-design/architecture/tech-stack.md`: approved libraries, modules and document-processing rules (source of truth). Read before adding a dependency or a module.
- `docs/01-product/project-scope.md`: product context, the feature list (KIMP-001 to KIMP-024) and each feature's status.
- `docs/02-requirements/KIMP-nnn-short-name.md`: a feature's requirements.
- `docs/glossary.md`: the terms to use in code and the UI.
- `docs/03-design/decisions/`: ADRs. Read before changing the stack or the architecture.
- `.claude/rules/frontend.md`: layout and coding rules. It loads automatically for files under `src/` and `tests/`.

## Rules

- Organise code by module (`src/modules/<module>/`): Document Management, Document Editing and Markdown Processing.
- Use Milkdown's existing capabilities before writing custom editing or Markdown processing. Add custom processing only for a documented requirement Milkdown can't meet.
- Never lose document content. Any change to parsing, serialisation or editing needs a Markdown round-trip test.
- Don't add a backend, a database, CQRS, repositories, an event bus or other server-style patterns.
- Don't add a library that isn't in tech-stack.md without asking.
- Use Context7 for library docs before writing code against a library (Milkdown especially). Don't rely on memory for APIs.
- `TODO:` items in the requirements are unconfirmed. Ask instead of guessing.
- If a request conflicts with the docs, say so. Update the docs when a decision changes, and record significant decisions as ADRs.

## Workflow and definition of done

@docs/04-development/workflow.md
