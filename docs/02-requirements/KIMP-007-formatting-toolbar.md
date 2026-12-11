# KIMP-007 Provide a rich formatting toolbar

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-006, KIMP-008 to KIMP-015 · **Status:** Agreed

Two toolbars: a fixed **formatting toolbar** across the window under the menu bar, and a floating toolbar that appears over selected text. The fixed toolbar is KimeruMD's own, built on the commands the menu runs, because Crepe's TopBar can't give buttons labels, tooltips or disabled states ([ADR-0004](../03-design/decisions/ADR-0004-own-formatting-toolbar.md), OQ-03). The floating toolbar is Crepe's Toolbar, configured.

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

## Open questions

- **OQ-01 Decided (2026-12-09):** yes, a floating toolbar on selection, provided by Crepe.
- **OQ-02 Decided (2026-12-11):** on a narrow window the toolbar wraps onto a second row. There's no overflow menu.
- **OQ-03 Decided (2026-12-11):** Crepe's TopBar items can't carry a label, tooltip or disabled state, its block dropdown only opens on pointer down, and some of its items run other commands than the menu (lists, code block, headings). KimeruMD turns the TopBar off and builds its own toolbar with shadcn and Lucide on the menu's shared commands (`editor-commands.ts`). Recorded in [ADR-0004](../03-design/decisions/ADR-0004-own-formatting-toolbar.md).
- **OQ-04 Decided (2026-12-11):** the toolbar sits under the menu bar across the whole window, so it's above the Properties block and stays visible (disabled) when no file is open.
