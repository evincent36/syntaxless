---
paths:
  - "KimeruMD-WebApp/src/**"
  - "KimeruMD-WebApp/tests/**"
  - "KimeruMD-WebApp/package.json"
  - "KimeruMD-WebApp/vite.config.ts"
---

# Kimeru-MarkDown frontend rules (React, Milkdown)

Kimeru-MarkDown is a client-side app with no backend. The approved libraries, the modules and the document-processing rules are in `docs/03-design/architecture/tech-stack.md`. Check it before adding a dependency.

## Commands

The whole app lives in `KimeruMD-WebApp/` ([ADR-0003](../../docs/03-design/decisions/ADR-0003-app-folder.md)). Run these from that folder:

```bash
npm run dev        # Vite dev server
npm run build
npm run lint
npm run test       # Vitest: unit and component tests
npm run test:e2e   # Playwright
```

## 1. Layout

Paths are relative to `KimeruMD-WebApp/`, which also holds `package.json`, `index.html`, `public/` and the tool configs. Nothing from the app goes in the repository root.

```
src/
  app/
    App.tsx                    // App shell: menu bar, toolbar, explorer (left), editor, outline (right), status bar
    app-menu.tsx               // Menu bar (KIMP-006)
    theme.ts                   // Theme choice: System, Light or Dark (KIMP-038)
    shortcuts.ts               // Keyboard shortcut map: each module's shortcuts.ts merged, for the menu,
                               // tooltips and help dialog (KIMP-017)
  components/
    ui/                        // shadcn/ui generated components; change only via the shadcn CLI
  lib/
    utils.ts                   // cn() and other small generic helpers
  modules/
    document-management/       // Workspace context, explorer tree, new/open/save/export, autosave,
                               // external-change detection, where followed links lead, the back/forward
                               // history; the only module using browser file APIs
    document-editing/          // Crepe editor and toolbars, commands for menu/toolbar/shortcuts, undo/redo,
                               // find/replace, outline panel, link following in the editor
    markdown-processing/       // Milkdown/Remark configuration, frontmatter, round-trip and preservation
  test/
    setup.ts                   // Vitest setup (jest-dom matchers)
    fake-file-system.ts        // In-memory File System Access handles for tests
    active-tab.ts              // The active tab's panel, for whole-app tests (KIMP-040)
tests/
  e2e/                         // Playwright specs
```

Each module exposes its public surface from `index.ts`.

## 2. Rules

- **Module boundaries:** code inside a module imports only from its own folder, `components/ui`, `lib`, and other modules' `index.ts`. Never import a deep path from another module.
- **File access** lives only in `document-management`. Editor code never calls browser file APIs directly.
- **Crepe first:** the editor is Milkdown Crepe (ADR-0002). Configure Crepe's features and options, then use Milkdown's commands and plugins, before writing custom ProseMirror or Remark code. Look up the current API with Context7. Custom Markdown processing needs a documented requirement Crepe and Milkdown can't meet.
- **Fixed Markdown style:** the serialiser's style settings (KIMP-018) live in one place: `markdown-processing/markdown-config.ts`, which also turns on `preserveSource`. Don't add per-feature style choices. Build the editor with `createEditor` from `document-editing` so tests and the app share the configuration.
- **Editor state:** Milkdown's document is the authoritative editing state. Don't mirror document content in React state. Use React state and hooks only for UI state (open dialogs, panel visibility, save status). The one exception is a file's YAML frontmatter, which Milkdown can't hold: the editor keeps it in React state and joins it back in `getMarkdown()` (KIMP-027).
- **One command, many triggers:** a formatting action is defined once in `document-editing` and called from the menu, the toolbar and its keyboard shortcut.
- **Shortcuts are defined once:** in the module's `shortcuts.ts`, as Milkdown key strings (`Mod-Alt-x`). Editor keymaps are bound from it, and labels (`shortcutLabel`) are made from it; never write a shortcut's keys or label anywhere else.
- **Workspace state:** one React context in `document-management` holds the open folder and the open tabs, each with its file, its text and modified time as last loaded or saved, its save status, conflict and autosave timer. The context exposes the active tab's file and status as `file`, `status` and `conflict`. Other modules read it through `document-management`'s `index.ts`.
- **Tabs (ADR-0007, KIMP-040):** each open file has a tab above the editor with its own Crepe editor, kept mounted (hidden, not unmounted) while the tab is open, so it keeps its undo history, cursor and scroll. Clicking or settling on a file in the explorer opens it in the one reusable preview tab; editing or double-clicking makes it permanent. `App.tsx` keeps the editors by tab id and gives the workspace and the menu the active one. Switching tabs saves the tab being left.
- **Autosave:** each tab saves after a short pause in its own typing, and before switching or closing it. `Ctrl+S` saves at once. Write only when the content has changed, so untouched files keep their modified time and Git sees no change.
- **External changes:** before saving, check whether the file changed on disk since it was loaded (Claude Code may have edited it). Every open tab is checked. If there are no local edits, reload it. If both changed, don't overwrite: warn and let the user choose.
- **Panels:** the explorer is on the left and the outline on the right by default. Both can be collapsed.
- **Session persistence:** only two things are kept between sessions: the theme choice in localStorage, owned by `app/theme.ts` (ADR-0005), and the last workspace (folder or file handle, the open tabs' paths, explorer layout) in IndexedDB, owned by `document-management/session-store.ts` (ADR-0006, KIMP-039). Never store document text or unsaved edits; a restored file is read from disk.
- **Styling:** Tailwind utility classes and shadcn components. Icons from Lucide React. No per-module CSS files unless unavoidable.
- **File naming:** `kebab-case` files, `PascalCase` components, hooks named `use-*.ts` / `useXxx`.

## 3. Testing

- **Round-trip tests (required):** every editor feature has Vitest tests that parse Markdown, apply the change and serialise, and check that the output is correct and unrelated content is unchanged. Keep sample documents as fixtures in `markdown-processing`.
- **Component tests:** Vitest and React Testing Library, next to the code they cover.
- **End to end:** Playwright in `tests/e2e/` for open, edit, autosave, tab and external-change workflows. Hidden tabs keep their editors, so locate the editor through `activeEditor(page)` in `tests/e2e/helpers.ts`, and in whole-app Vitest tests through `src/test/active-tab.ts`.

## 4. Checklist: adding a feature

1. Check the feature's requirements in `docs/02-requirements/KIMP-nnn-short-name.md`, and the terms in `docs/glossary.md`.
2. Find the Milkdown plugin or command that provides it (Context7).
3. Write the round-trip tests first, including content the feature must leave alone.
4. Add the command in `document-editing`, and wire it to the menu, the toolbar and a shortcut.
5. Add component tests, and a Playwright test if the workflow involves files.
6. Run `npm run lint` and `npm run test`, and update the feature's status in `docs/01-product/project-scope.md`.
