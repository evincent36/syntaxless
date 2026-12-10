# KIMP-010 Support ordered, unordered, and task lists

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Draft. Resolve the open questions with the user before implementing.

Lists are common in repository docs: rules, checklists, steps and Claude Code task lists.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-LS-01 | Show and edit bulleted, numbered and task lists |
| HLR-LS-02 | Nest and restructure lists |
| HLR-LS-03 | Keep the file's list syntax |

## Detailed and functional requirements

### HLR-LS-01: Show and edit bulleted, numbered and task lists

- **DR-LS-01.1** Lists can be created from the toolbar, the Insert menu, shortcuts, or by typing `- `, `* `, `1. ` or `- [ ] ` at the start of a line.
  - **FR-LS-001** Shortcuts: `Ctrl+Shift+8` bulleted, `Ctrl+Shift+7` numbered, `Ctrl+Shift+9` task list.
- **DR-LS-01.2** Task items (GFM) show a checkbox that can be ticked with a click, which writes `[x]` or `[ ]`.
- **DR-LS-01.3** Enter on an empty list item ends the list. Backspace at the start of an item turns it into a paragraph.
- **DR-LS-01.4** List items can contain multiple paragraphs, code blocks and nested lists.

### HLR-LS-02: Nest and restructure lists

- **DR-LS-02.1** `Tab` indents the item one level and `Shift+Tab` outdents it.
- **DR-LS-02.2** A list can be switched between bulleted, numbered and task types, keeping its items and nesting.

### HLR-LS-03: Write lists in the fixed style without changing their meaning

- **DR-LS-03.1** Lists are written with `-` bullets and `1.` style numbering (KIMP-018). Other markers in an existing file (`*`, `+`, `1)`) are kept, also when the list is edited (KIMP-028).
- **DR-LS-03.2** A numbered list's start number is kept (a list starting at `3.` still starts at 3).
- **DR-LS-03.3** Tight lists (no blank lines between items) stay tight and loose lists stay loose, because that changes how they render.

## Out of scope

- Drag-and-drop reordering of list items.

## Open questions

- **OQ-01 Decided (2026-12-09):** fixed style (KIMP-018).
- **OQ-02 Decided (2026-12-09), following the fixed style:** numbered lists are written sequentially (1, 2, 3) from their start number.
