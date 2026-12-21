# KIMP-038 Theme

**Module:** Document Editing · **Depends on:** KIMP-006 · **Status:** Agreed

A choice of light or dark look. The default follows the OS, as the Claude Code desktop app does, and the user can fix it to Light or Dark.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-TH-01 | Choose the theme |
| HLR-TH-02 | Keep the choice without a flash or a failure |

## Detailed and functional requirements

### HLR-TH-01: Choose the theme

- **DR-TH-01.1** View > Theme lists System, Light and Dark as radio items, with the current choice checked. There's no keyboard shortcut; the menu is reachable from the keyboard (KIMP-006).
  - **FR-TH-001** System is the default. Choosing an item changes the theme at once, and the focus goes back to the editor.
  - **FR-TH-002** While the choice is System, the theme follows the OS light or dark setting, including when it changes with the app open.
  - **FR-TH-003** The choice is remembered between sessions, in `localStorage` (ADR-0005). It's the only thing Kimeru-MarkDown keeps between sessions.
- **DR-TH-01.2** The whole app follows the theme: panels, menus, dialogs, the editor, code block highlighting (KIMP-036) and, once built, Mermaid diagrams (KIMP-037).

### HLR-TH-02: Keep the choice without a flash or a failure

- **DR-TH-02.1** The theme is applied before the first paint, so a page in the dark theme never shows light first.
- **DR-TH-02.2** If storage can't be read or written, the theme is System and a choice lasts for the session only; nothing fails.

## Out of scope

- Themes other than light and dark, and custom colours.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/app/theme.test.ts` (resolving, storing, following the OS), `src/app/app-menu.test.tsx` (the menu) and `tests/e2e/theme.spec.ts` (real Chromium colour scheme, reload).

| Requirement | How |
|---|---|
| DR-TH-01.1, FR-TH-001 | `app-menu.test.tsx` "View > Theme offers System, Light and Dark, System by default", "View > Theme > Dark applies and remembers the dark theme" (also checks the editor gets the focus) |
| FR-TH-002 | `theme.test.ts` "follows the OS as it changes while the choice is System", "keeps an explicit choice when the OS changes"; `theme.spec.ts` "System follows the OS", "System changes with the OS while the app is open" |
| FR-TH-003 | `theme.test.ts` "applies the stored choice to <html>", "stores a new choice and applies it"; `theme.spec.ts` "a choice applies at once and is kept after a reload…" |
| DR-TH-01.2 | Checked by eye in the browser pane in both themes: explorer, menus, toolbar, a dialog, a code block. All colours are CSS variables switched by `data-theme` in `src/index.css` |
| DR-TH-02.1 | `theme.spec.ts` "a choice applies at once and is kept after a reload, before the app runs" (reloads with the app's script blocked) |
| DR-TH-02.2 | `theme.test.ts` "is System when storage can’t be read", "still changes the theme when storage is blocked", "is System for a value it doesn’t know" |
