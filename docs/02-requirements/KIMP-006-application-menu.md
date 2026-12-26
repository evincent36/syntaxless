# KIMP-006 Provide a comprehensive application menu system

**Module:** Document Editing · **Depends on:** KIMP-017 · **Status:** Agreed

A menu bar at the top of the page, styled like a desktop app's (File, Edit, Format, Insert, View, Help). It's part of the page, not a native menu. Each item calls the same command as its toolbar button and shortcut. KIMP-006 and KIMP-017 are built together: the menu shows the shortcut map, and the shortcut map's Help dialog is opened from the menu.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MN-01 | Give access to every command from a menu bar |
| HLR-MN-02 | Make the menus usable from the keyboard |

## Detailed and functional requirements

### HLR-MN-01: Give access to every command from a menu bar

- **DR-MN-01.1** The menus contain:
  - **FR-MN-001** **File:** New file, New folder, Open folder, Open read-only folder (KIMP-002 HLR-OP-04), Open file, Quick open (KIMP-034), Close folder or Close file (KIMP-039), Save, Save a copy, Rename, Delete (KIMP-033).
  - **FR-MN-002** **Edit:** Undo, Redo, Cut, Copy, Paste, Paste as plain text, Select all, Find, Replace (KIMP-032). Paste and Paste as plain text read the clipboard through the browser's clipboard API, which asks for permission the first time, and paste through Milkdown's normal paste handling (OQ-04).
  - **FR-MN-003** **Format:** Bold, Italic, Strikethrough, Inline code, Paragraph, Heading 1 to 6, Blockquote.
  - **FR-MN-004** **Insert:** Link, Image, Table, Code block, Horizontal rule, Bulleted list, Numbered list, Task list.
  - **FR-MN-005** **View:** Show or hide the explorer, Theme (KIMP-038), Show or hide the outline (KIMP-030), Go back, Go forward (KIMP-035).
  - **FR-MN-006** **Help:** Keyboard shortcuts (KIMP-017), About.
- **DR-MN-01.2** Menu items reflect the current state.
  - **FR-MN-007** Each item shows its shortcut. Items that can't apply are disabled (for example Format items with no file open, Redo with nothing to redo). Toggles show a check mark when active.
- **DR-MN-01.3** Each menu item runs the shared command defined in Document Editing. Menus contain no logic of their own.
- **DR-MN-01.4** Items for features that aren't built yet are left out, and each feature adds its own menu item (OQ-03). Edit > Find and Replace came with KIMP-032, View > Go back and Go forward with KIMP-035, and View > Outline (show or hide the outline) with KIMP-030.

### HLR-MN-02: Make the menus usable from the keyboard

- **DR-MN-02.1** `Alt` pressed and released on its own, or `F10`, focuses the menu bar (OQ-02). Arrow keys move between and within menus, Enter runs an item, and Escape closes the menu and returns focus to the editor.

## Out of scope

- A native OS menu bar (Syntaxless is a web app).
- User-customisable menus.

## Verification

The menu bar is shadcn's Menubar (Radix), in `src/app/app-menu.tsx`, with Radix's keyboard handling. Each item names an action, run once its menu has closed, so the focus goes where the action needs it: back to the editor by default. Editor items run `runEditorCommand` from `document-editing/editor-commands.ts`, which calls the command the item's shortcut runs (marks, paragraph, headings, lists, code block, link) or the Milkdown command Crepe's top bar ran (table, horizontal rule, and blockquote, which toggles, so Format > Blockquote also takes a block out of its blockquote; `Ctrl+Shift+B` only wraps, KIMP-015 OQ-02). Image opens Syntaxless's image dialog. Run without `dispatch`, the same commands give the enabled states, read when a menu opens. Cut and Copy are the browser's own (`document.execCommand`); Paste reads the clipboard API and sends a paste event to the editor, so it goes through the same handlers as `Ctrl+V`. File > Rename and Delete act on the current file, in the explorer.

Tests are in `KimeruMD-WebApp/`: `src/app/app-menu.test.tsx` (jsdom, the whole app on an in-memory file system), `src/modules/markdown-processing/menu-commands.test.ts` (round-trips) and `tests/e2e/menu.spec.ts` (Playwright's Chromium; also run once in the installed Microsoft Edge on 2026-12-11, all passing).

| Requirement | How |
|---|---|
| DR-MN-01.1, FR-MN-001 to 006 | `app-menu.test.tsx` "has File, Edit, Format, Insert, View and Help", "lists each menu's items with their shortcuts" |
| FR-MN-001 | `app-menu.test.tsx` "File > Quick open and New file…", "File > Rename starts renaming…", "File > Delete asks before deleting…", "Ctrl+O opens a folder…". Open folder, Open file, Save and Save a copy call the same workspace functions as the start screen, `Ctrl+S` and the status bar, tested by their features |
| FR-MN-002 | `app-menu.test.tsx` "Edit > Undo takes the change back", "Edit > Cut and Copy use the browser's own cut and copy"; `menu-commands.test.ts` "undo gives back the file unchanged and redo the edit", "Select all selects the whole document"; `menu.spec.ts` "Edit > Copy and Paste go through the clipboard", "Edit > Paste as plain text drops the formatting" |
| FR-MN-003, FR-MN-004 | `menu-commands.test.ts` "a menu command does what its shortcut does" (each format, block type, list and code block: the same file as the shortcut, and only that block's line changes), "Blockquote toggles…", "Table inserts a 3 × 3 table…", "Horizontal rule inserts a rule…", "Image opens the image dialog…", "Link opens Crepe's URL field…"; `app-menu.test.tsx` "Format > Heading 2 changes the block, and Ctrl+S saves it" |
| FR-MN-005 | `app-menu.test.tsx` "View > Explorer hides and shows the explorer, with a check mark" |
| FR-MN-006 | `app-menu.test.tsx` "Help > About shows what Syntaxless is"; Keyboard shortcuts by KIMP-017 DR-KS-03.1 |
| DR-MN-01.2, FR-MN-007 | `app-menu.test.tsx` "lists each menu's items with their shortcuts", "disables what can't apply with nothing open", "disables Undo and Redo… and checks the current block"; `menu-commands.test.ts` "menu state" (Undo and Redo, check marks, code block, read-only); `menu.spec.ts` "a menu shows the current state…" |
| DR-MN-01.3 | `menu-commands.test.ts` "a menu command does what its shortcut does" |
| DR-MN-01.4 | Every item is built now. `app-menu.test.tsx` "lists each menu's items with their shortcuts" has Find and Replace (KIMP-032), Go back and Go forward (KIMP-035) and Outline (KIMP-030); "Edit > Find and Replace…" and "View > Outline hides and shows the outline…" |
| DR-MN-02.1 | `app-menu.test.tsx` "F10 focuses the menu bar, and Escape gives the focus back…", "Alt pressed and released on its own focuses the menu bar", "Alt with another key doesn't…", "Escape in an open menu closes it…"; `menu.spec.ts` "F10, arrows and Enter run a menu item…", "Alt on its own focuses the menu bar…". Playwright can't see the browser's own window, so whether Edge also highlights its own menu on `Alt` isn't tested; if it does, `F10` is the way in (OQ-02) |

## Open questions

- **OQ-01 Decided (2026-12-11):** no. Format and Insert stay separate menus.
- **OQ-02 Decided (2026-12-11):** both `Alt` on its own and `F10` focus the menu bar, checked in Chromium. If the browser still takes `Alt` in some setup, `F10` works.
- **OQ-03 Decided (2026-12-11):** items for features that don't exist yet are left out, not shown disabled. Each later feature adds its item.
- **OQ-04 Decided (2026-12-11):** Edit > Paste and Paste as plain text use the clipboard API (the browser asks permission once), rather than leaving them out.
