---
paths:
  - "src/**"
  - "tests/**"
  - "package.json"
  - "vite.config.ts"
---

# KimeruMD frontend rules (React, Milkdown)

KimeruMD is a client-side app with no backend. The approved libraries, the modules and the document-processing rules are in `docs/03-design/architecture/tech-stack.md`. Check it before adding a dependency.

## Commands

```bash
npm run dev        # Vite dev server
npm run build
npm run lint
npm run test       # Vitest: unit and component tests
npm run test:e2e   # Playwright
```

## 1. Layout

```
src/
  app/
    App.tsx                    // App shell: menu bar, toolbar, editor area
    shortcuts.ts               // Keyboard shortcut map, shared by the menu and toolbar
  components/
    ui/                        // shadcn/ui generated components; change only via the shadcn CLI
  lib/
    utils.ts                   // cn() and other small generic helpers
  modules/
    document-management/       // New, open, save, export; browser file APIs
    document-editing/          // Milkdown editor, menu and toolbar commands, undo/redo
    markdown-processing/       // Milkdown/Remark configuration, round-trip and preservation
tests/
  e2e/                         // Playwright specs
```

Each module exposes its public surface from `index.ts`.

## 2. Rules

- **Module boundaries:** code inside a module imports only from its own folder, `components/ui`, `lib`, and other modules' `index.ts`. Never import a deep path from another module.
- **File access** lives only in `document-management`. Editor code never calls browser file APIs directly.
- **Milkdown first:** use Milkdown's commands, plugins and presets before writing custom ProseMirror or Remark code. Look up the current API with Context7. Custom Markdown processing needs a documented requirement Milkdown can't meet.
- **Editor state:** Milkdown's document is the authoritative editing state. Don't mirror document content in React state. Use React state and hooks only for UI state (open dialogs, current file name, unsaved changes).
- **One command, many triggers:** a formatting action is defined once in `document-editing` and called from the menu, the toolbar and its keyboard shortcut.
- **Unsaved changes:** warn before discarding them (new, open, closing the tab).
- **Styling:** Tailwind utility classes and shadcn components. Icons from Lucide React. No per-module CSS files unless unavoidable.
- **File naming:** `kebab-case` files, `PascalCase` components, hooks named `use-*.ts` / `useXxx`.

## 3. Testing

- **Round-trip tests (required):** every editor feature has Vitest tests that parse Markdown, apply the change and serialise, and check that the output is correct and unrelated content is unchanged. Keep sample documents as fixtures in `markdown-processing`.
- **Component tests:** Vitest and React Testing Library, next to the code they cover.
- **End to end:** Playwright in `tests/e2e/` for open, edit and save workflows.

## 4. Checklist: adding a feature

1. Check the feature's requirements in `docs/02-requirements/KIMP-nnn-short-name.md`, and the terms in `docs/glossary.md`.
2. Find the Milkdown plugin or command that provides it (Context7).
3. Write the round-trip tests first, including content the feature must leave alone.
4. Add the command in `document-editing`, and wire it to the menu, the toolbar and a shortcut.
5. Add component tests, and a Playwright test if the workflow involves files.
6. Run `npm run lint` and `npm run test`, and update the feature's status in `docs/01-product/project-scope.md`.
