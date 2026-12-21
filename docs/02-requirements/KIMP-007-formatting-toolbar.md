# KIMP-007 Provide a rich formatting toolbar

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-006, KIMP-008 to KIMP-015 · **Status:** Agreed

Two toolbars: a fixed **formatting toolbar** across the window under the menu bar, and a floating toolbar that appears over selected text. The fixed toolbar is Kimeru-MarkDown's own, built on the commands the menu runs, because Crepe's TopBar can't give buttons labels, tooltips or disabled states ([ADR-0004](../03-design/decisions/ADR-0004-own-formatting-toolbar.md), OQ-03). The floating toolbar is Crepe's Toolbar, configured.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-TB-01 | Give one-click access to common formatting from a fixed toolbar |
| HLR-TB-02 | Offer formatting on selected text |
| HLR-TB-03 | Show the formatting at the cursor |

## Detailed and functional requirements

### HLR-TB-01: Give one-click access to common formatting from a fixed toolbar

- **DR-TB-01.1** The formatting toolbar is one row across the window, under the menu bar and above the explorer and editor (OQ-04). It shows, in groups separated by dividers: Undo, Redo | block type (Paragraph, Heading 1 to 6) | Bold, Italic, Strikethrough, Inline code | Bulleted list, Numbered list, Task list | Link, Image, Table, Code block, Blockquote, Horizontal rule. Crepe's TopBar is turned off.
  - **FR-TB-003** On a window too narrow for one row, the groups wrap onto further rows. No button is hidden (OQ-02).
- **DR-TB-01.2** The toolbar also holds Undo and Redo (KIMP-016), and Back and Forward once KIMP-035 adds them.
- **DR-TB-01.3** Every toolbar action has the same effect as its menu item and shortcut (KIMP-006, KIMP-017): it runs the same shared command.
  - **FR-TB-001** Each button has a tooltip and an accessible label. The tooltip shows the shortcut, read from the shortcut map, where the command has one.
  - **FR-TB-002** Clicking a button returns focus to the editor with the selection kept.
  - **FR-TB-004** The block type dropdown can be opened and used from the keyboard.

### HLR-TB-02: Offer formatting on selected text

- **DR-TB-02.1** Crepe's floating Toolbar appears when text is selected, offering inline formats and Link. Its buttons have labels and tooltips with their shortcuts, and run the same commands as the menu.

### HLR-TB-03: Show the formatting at the cursor

- **DR-TB-03.1** Toggle buttons show as pressed when the selection has that format, and the block selector shows the current block type.
- **DR-TB-03.2** Buttons are disabled when no file is open, when the file is read-only, or when the command can't apply at the cursor. The toolbar stays visible.

## Out of scope

- Customising which buttons appear at run time.
- An overflow menu for narrow windows (OQ-02).

## Verification

The toolbar is `document-editing/formatting-toolbar.tsx`: shadcn Buttons and Select with Lucide icons, rendered by `App.tsx` under the menu bar. Each button runs `runEditorCommand` through the editor's handle, as the menu does. The editor reports its command state (`editorCommandState`, the menu's enabled and active states) when it starts and on each change that alters it (`commandStateWatcher` in `editor-commands.ts`), and null once it's gone; with no file the toolbar gets null and disables everything. A button keeps the focus in the editor by preventing its mouse down, and the command focuses the editor. The block type dropdown runs its choice once it has closed, because Radix keeps the focus in the list while it's open; the current block type stays enabled, so the keyboard starts on it. Crepe's floating toolbar is configured in `create-editor.ts` (`buildToolbar`): its items run the menu's commands, and their shortcuts come from the shortcut map.

Tests are in `KimeruMD-WebApp/`: `src/modules/document-editing/formatting-toolbar.test.tsx` (jsdom, the real editor with the toolbar), `src/modules/markdown-processing/menu-commands.test.ts` (the shared commands' round-trips, saved text compared in full) and `tests/e2e/toolbar.spec.ts` (real Chromium, saved file compared in full).

| Requirement | How |
|---|---|
| DR-TB-01.1 | `formatting-toolbar.test.tsx` "shows the groups in order…"; `toolbar.spec.ts` "the toolbar is under the menu bar…", "the block type dropdown sets the block…"; `editing.spec.ts` "renders the code block with CodeMirror, and the formatting toolbar instead of Crepe's top bar" |
| FR-TB-003 | `toolbar.spec.ts` "wraps onto more rows on a narrow window, with every button on screen" |
| DR-TB-01.2 | `formatting-toolbar.test.tsx` "undoes and redoes from the buttons…". Back and Forward come with KIMP-035 |
| DR-TB-01.3 | `formatting-toolbar.test.tsx` "runs the menu's command and keeps the selection" (lists switch as their shortcuts do); the commands' round-trips in `menu-commands.test.ts`; the toolbar's Code block, Table, Link and Image in `code-blocks.spec.ts`, `tables.spec.ts`, `links.spec.ts` and `images.spec.ts` |
| FR-TB-001 | `formatting-toolbar.test.tsx` "…each button labelled, with its shortcut in the tooltip" |
| FR-TB-002 | `toolbar.spec.ts` "a click keeps the focus and the selection in the editor", "the block type dropdown sets the block, and typing goes on in it"; `formatting-toolbar.test.tsx` "runs the menu's command and keeps the selection" |
| FR-TB-004 | `toolbar.spec.ts` "the block type dropdown works from the keyboard", "Escape closes the dropdown without changing the block" |
| DR-TB-02.1 | `formatting-toolbar.test.tsx` "labels the floating toolbar's buttons with the shortcut map's shortcuts"; `toolbar.spec.ts` "selecting text shows the floating toolbar, which formats the selection" |
| DR-TB-03.1 | `formatting-toolbar.test.tsx` "shows the formats and block type at the cursor"; `toolbar.spec.ts` "shows the formats and block type at the cursor", "a click keeps the focus…" (Italic pressed) |
| DR-TB-03.2 | `formatting-toolbar.test.tsx` "disables every button and the dropdown with no file open…", "…when the file is read-only", "disables the buttons whose command can't apply at the cursor"; `toolbar.spec.ts` "the toolbar is under the menu bar, with every button disabled" |

Checked in Playwright's Chromium, not in Edge itself.

## Open questions

- **OQ-01 Decided (2026-12-09):** yes, a floating toolbar on selection, provided by Crepe.
- **OQ-02 Decided (2026-12-11):** on a narrow window the toolbar wraps onto a second row. There's no overflow menu.
- **OQ-03 Decided (2026-12-11):** Crepe's TopBar items can't carry a label, tooltip or disabled state, its block dropdown only opens on pointer down, and some of its items run other commands than the menu (lists, code block, headings). Kimeru-MarkDown turns the TopBar off and builds its own toolbar with shadcn and Lucide on the menu's shared commands (`editor-commands.ts`). Recorded in [ADR-0004](../03-design/decisions/ADR-0004-own-formatting-toolbar.md).
- **OQ-04 Decided (2026-12-11):** the toolbar sits under the menu bar across the whole window, so it's above the Properties block and stays visible (disabled) when no file is open.
