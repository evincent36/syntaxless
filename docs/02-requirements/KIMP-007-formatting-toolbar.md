# KIMP-007 Provide a rich formatting toolbar

**Module:** Document Editing · **Depends on:** KIMP-006, KIMP-008 to KIMP-015 · **Status:** Draft. Resolve the open questions with the user before implementing.

A single row of icon buttons (Lucide icons) under the menu bar for the most common formatting commands.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-TB-01 | Give one-click access to common formatting |
| HLR-TB-02 | Show the formatting at the cursor |

## Detailed and functional requirements

### HLR-TB-01: Give one-click access to common formatting

- **DR-TB-01.1** The toolbar contains, in groups:
  - **FR-TB-001** Undo, Redo | Block type dropdown (Paragraph, Heading 1 to 6) | Bold, Italic, Strikethrough, Inline code | Bulleted list, Numbered list, Task list | Link, Image, Table, Code block, Blockquote, Horizontal rule.
- **DR-TB-01.2** Each button runs the shared command (the same one as the menu and shortcut).
  - **FR-TB-002** Each button has a tooltip with its name and shortcut, and an accessible label.
  - **FR-TB-003** Clicking a button returns focus to the editor with the selection kept.

### HLR-TB-02: Show the formatting at the cursor

- **DR-TB-02.1** Toggle buttons show as pressed when the selection has that format, and the block dropdown shows the current block type.
- **DR-TB-02.2** Buttons are disabled when no file is open, or when the command can't apply at the cursor (for example inside a code block).

## Out of scope

- A floating toolbar on text selection. See OQ-01.
- Customising which buttons appear.

## Open questions

- **OQ-01** Should a small floating toolbar also appear when text is selected, as in many modern editors?
- **OQ-02** Should the toolbar wrap or collapse into an overflow menu on narrow windows?
