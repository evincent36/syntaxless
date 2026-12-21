# Kimeru-MarkDown

A WYSIWYG Markdown editor for personal use: the user edits formatted content and Kimeru-MarkDown writes the Markdown. Its main job is maintaining the Markdown files in software repositories (`CLAUDE.md`, `docs/`, `.claude/rules/`) while Claude Code edits the same files. So it works on a whole folder, expects files to change on disk underneath it, and must save without disturbing lines the user didn't edit, keeping Git diffs clean.

It's a client-side web app built with React, TypeScript, Vite and Milkdown. There is no backend, database or API. Files are read and written through the browser's File System Access API (Edge or Chrome).

## Starting a feature

Context is cleared before each feature, so start here:

1. Find the feature in `docs/01-product/project-scope.md`: its row, the delivery order, the layout and the primary-use section.
2. Read its requirements in `docs/02-requirements/KIMP-nnn-short-name.md` (linked from the scope table), and the requirements of anything in its "Depends on" line that isn't ✅ yet. If the file says **Status: Draft**, go through its open questions with the user first, write the answers into the requirements, and replace the Draft line with `**Status:** Agreed`.
3. Read `docs/03-design/architecture/tech-stack.md`. The app lives in `KimeruMD-WebApp/` ([ADR-0003](docs/03-design/decisions/ADR-0003-app-folder.md)). `.claude/rules/frontend.md` loads automatically when you touch its `src/` or `tests/`; read it first if those folders don't exist yet.
4. If `KimeruMD-WebApp/package.json` doesn't exist, the app hasn't been created yet: do [Project setup](docs/01-product/project-scope.md#project-setup) first, as its own commit, then start the feature in a fresh session.
5. Set the feature's status to 🔄 in the scope. When it meets the definition of done, set it to ✅ and commit.

## Docs

- `docs/01-product/project-scope.md`: purpose, primary use, the features (KIMP-001 to KIMP-042) with status, delivery order, layout and future considerations.
- `docs/02-requirements/`: one requirements file per feature, plus reference images such as `tree_view.png` (the explorer's look).
- `docs/03-design/architecture/tech-stack.md`: approved libraries, modules, file-access approach and known risks (source of truth). Read before adding a dependency or a module.
- `docs/03-design/decisions/`: ADRs. Read before changing the stack or the architecture.
- `docs/glossary.md`: the terms to use in code and the UI.
- `docs/05-testing/test-strategy.md`: test levels and what to run at commit.
- `.claude/rules/frontend.md`: folder layout, module boundaries, workspace state, autosave and external-change rules, testing checklist.

## Rules

- Organise code by module (`KimeruMD-WebApp/src/modules/<module>/`): Document Management, Document Editing and Markdown Processing.
- Use Milkdown's existing capabilities before writing custom editing or Markdown processing. Add custom processing only for a documented requirement Milkdown can't meet.
- Never lose or change document content the user didn't edit. Blocks the user didn't edit keep their original text (Milkdown's `preserveSource`, ADR-0002); an edited block is rewritten in Kimeru-MarkDown's fixed Markdown style, so a save changes only the edited blocks' lines. Any change to parsing, serialisation or editing needs a round-trip test.
- The editor is Milkdown Crepe: configure Crepe's features before writing custom editor code.
- Never silently overwrite a file that changed on disk since it was loaded.
- Don't add a backend, a database, CQRS, repositories, an event bus or other server-style patterns.
- Don't add a library that isn't in tech-stack.md without asking.
- Use Context7 for library docs before writing code against a library (Milkdown especially). Don't rely on memory for APIs.
- `TODO:` items in the requirements are unconfirmed. Ask instead of guessing.
- If a request conflicts with the docs, say so. Update the docs when a decision changes, and record significant decisions as ADRs.

## Workflow and definition of done

@docs/04-development/workflow.md
