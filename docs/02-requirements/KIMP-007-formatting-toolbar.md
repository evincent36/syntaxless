# KIMP-007 Provide a rich formatting toolbar

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-006, KIMP-008 to KIMP-015 · **Status:** Draft. Resolve the open questions with the user before implementing.

The toolbars come from Crepe (KIMP-005): a fixed **TopBar** under the menu bar, and a floating **Toolbar** that appears over selected text. They're configured, not rebuilt.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-TB-01 | Give one-click access to common formatting from a fixed toolbar |
| HLR-TB-02 | Offer formatting on selected text |
| HLR-TB-03 | Show the formatting at the cursor |

## Detailed and functional requirements

### HLR-TB-01: Give one-click access to common formatting from a fixed toolbar

- **DR-TB-01.1** Crepe's TopBar is turned on and shows, in groups where Crepe allows: block type (Paragraph, Heading 1 to 6) | Bold, Italic, Strikethrough, Inline code | Bulleted list, Numbered list, Task list | Link, Image, Table, Code block, Blockquote, Horizontal rule.
- **DR-TB-01.2** KimeruMD adds its own buttons beside the TopBar for Undo, Redo, Back and Forward (KIMP-016, KIMP-035), styled to match.
- **DR-TB-01.3** Every toolbar action has the same effect as its menu item and shortcut (KIMP-006, KIMP-017).
  - **FR-TB-001** Each button has a tooltip and an accessible label. The tooltip shows the shortcut where Crepe's configuration allows custom tooltips.
  - **FR-TB-002** Clicking a button returns focus to the editor with the selection kept.

### HLR-TB-02: Offer formatting on selected text

- **DR-TB-02.1** Crepe's floating Toolbar appears when text is selected, offering inline formats and Link.

### HLR-TB-03: Show the formatting at the cursor

- **DR-TB-03.1** Toggle buttons show as pressed when the selection has that format, and the block selector shows the current block type.
- **DR-TB-03.2** Buttons are disabled when no file is open, or when the command can't apply at the cursor.

## Out of scope

- Customising which buttons appear at run time.

## Open questions

- **OQ-01 Decided (2026-12-09):** yes, a floating toolbar on selection, provided by Crepe.
- **OQ-02** Should the toolbar wrap or collapse into an overflow menu on narrow windows (if Crepe's TopBar doesn't already handle this)?
- **OQ-03** Found in KIMP-005: Crepe's TopBar buttons have no labels or tooltips (icons only). Should KimeruMD add them (for example through `buildTopBar`), or replace the TopBar with its own toolbar calling the shared commands?
- **OQ-04** Found in KIMP-005: the TopBar is inside Crepe's editor, so in a file with frontmatter it sits below the Properties block, and sticks to the top once scrolled past it. Should it move above the Properties block?
