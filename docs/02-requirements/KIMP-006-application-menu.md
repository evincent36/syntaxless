# KIMP-006 Provide a comprehensive application menu system

**Module:** Document Editing · **Depends on:** KIMP-017 · **Status:** Draft. Resolve the open questions with the user before implementing.

A menu bar at the top of the page, styled like a desktop app's (File, Edit, Format, Insert, View, Help). It's part of the page, not a native menu. Each item calls the same command as its toolbar button and shortcut.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MN-01 | Give access to every command from a menu bar |
| HLR-MN-02 | Make the menus usable from the keyboard |

## Detailed and functional requirements

### HLR-MN-01: Give access to every command from a menu bar

- **DR-MN-01.1** The menus contain:
  - **FR-MN-001** **File:** New file, New folder, Open folder, Open file, Quick open (KIMP-034), Save, Save a copy, Rename, Delete (KIMP-033).
  - **FR-MN-002** **Edit:** Undo, Redo, Cut, Copy, Paste, Paste as plain text, Select all, Find, Replace (KIMP-032).
  - **FR-MN-003** **Format:** Bold, Italic, Strikethrough, Inline code, Paragraph, Heading 1 to 6, Blockquote.
  - **FR-MN-004** **Insert:** Link, Image, Table, Code block, Horizontal rule, Bulleted list, Numbered list, Task list.
  - **FR-MN-005** **View:** Show or hide the explorer, Show or hide the outline, Go back, Go forward (KIMP-035).
  - **FR-MN-006** **Help:** Keyboard shortcuts (KIMP-017), About.
- **DR-MN-01.2** Menu items reflect the current state.
  - **FR-MN-007** Each item shows its shortcut. Items that can't apply are disabled (for example Format items with no file open, Redo with nothing to redo). Toggles show a check mark when active.
- **DR-MN-01.3** Each menu item runs the shared command defined in Document Editing. Menus contain no logic of their own.

### HLR-MN-02: Make the menus usable from the keyboard

- **DR-MN-02.1** `Alt` (or `F10`) focuses the menu bar. Arrow keys move between and within menus, Enter runs an item, and Escape closes the menu and returns focus to the editor.

## Out of scope

- A native OS menu bar (KimeruMD is a web app).
- User-customisable menus.

## Open questions

- **OQ-01** Should Format and Insert be merged into one menu to keep the bar short?
- **OQ-02** Does `Alt` conflict with anything in your browser setup? Edge uses `Alt` for its own menu in some cases.
