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
  - **FR-MN-001** **File:** New file, New folder, Open folder, Open file, Quick open (KIMP-034), Save, Save a copy, Rename, Delete (KIMP-033).
  - **FR-MN-002** **Edit:** Undo, Redo, Cut, Copy, Paste, Paste as plain text, Select all, Find, Replace (KIMP-032). Paste and Paste as plain text read the clipboard through the browser's clipboard API, which asks for permission the first time, and paste through Milkdown's normal paste handling (OQ-04).
  - **FR-MN-003** **Format:** Bold, Italic, Strikethrough, Inline code, Paragraph, Heading 1 to 6, Blockquote.
  - **FR-MN-004** **Insert:** Link, Image, Table, Code block, Horizontal rule, Bulleted list, Numbered list, Task list.
  - **FR-MN-005** **View:** Show or hide the explorer, Show or hide the outline (KIMP-030), Go back, Go forward (KIMP-035).
  - **FR-MN-006** **Help:** Keyboard shortcuts (KIMP-017), About.
- **DR-MN-01.2** Menu items reflect the current state.
  - **FR-MN-007** Each item shows its shortcut. Items that can't apply are disabled (for example Format items with no file open, Redo with nothing to redo). Toggles show a check mark when active.
- **DR-MN-01.3** Each menu item runs the shared command defined in Document Editing. Menus contain no logic of their own.
- **DR-MN-01.4** Items for features that aren't built yet (Find and Replace, KIMP-032; Show or hide the outline, KIMP-030; Go back and Go forward, KIMP-035) are left out. Each of those features adds its own menu item (OQ-03).

### HLR-MN-02: Make the menus usable from the keyboard

- **DR-MN-02.1** `Alt` pressed and released on its own, or `F10`, focuses the menu bar (OQ-02). Arrow keys move between and within menus, Enter runs an item, and Escape closes the menu and returns focus to the editor.

## Out of scope

- A native OS menu bar (KimeruMD is a web app).
- User-customisable menus.

## Open questions

- **OQ-01 Decided (2026-12-11):** no. Format and Insert stay separate menus.
- **OQ-02 Decided (2026-12-11):** both `Alt` on its own and `F10` focus the menu bar, checked in Chromium. If the browser still takes `Alt` in some setup, `F10` works.
- **OQ-03 Decided (2026-12-11):** items for features that don't exist yet are left out, not shown disabled. Each later feature adds its item.
- **OQ-04 Decided (2026-12-11):** Edit > Paste and Paste as plain text use the clipboard API (the browser asks permission once), rather than leaving them out.
