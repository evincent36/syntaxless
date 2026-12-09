# KIMP-032 Find and replace in the current file

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-016 · **Status:** Draft. Resolve the open questions with the user before implementing.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-FR-01 | Find text in the current file |
| HLR-FR-02 | Replace matches |

## Detailed and functional requirements

### HLR-FR-01: Find text in the current file

- **DR-FR-01.1** `Ctrl+F` (and Edit > Find) opens a find bar at the top of the editor, pre-filled with the selected text.
  - **FR-FR-001** All matches are highlighted, the current match is scrolled into view and the bar shows "3 of 12".
  - **FR-FR-002** Enter or `F3` goes to the next match, and `Shift+Enter` or `Shift+F3` to the previous one. Searching wraps around the end of the file.
  - **FR-FR-003** Toggles for match case, whole word and regular expression.
- **DR-FR-01.2** Find searches the text as displayed, not the Markdown syntax (searching `bold` finds **bold**, and `**` finds nothing in formatted text). Code blocks, frontmatter and raw blocks are searched too.
- **DR-FR-01.3** Escape closes the bar, clears the highlights and returns focus to the editor at the current match.

### HLR-FR-02: Replace matches

- **DR-FR-02.1** `Ctrl+H` (and Edit > Replace) opens the bar with a replace field.
  - **FR-FR-004** "Replace" replaces the current match and moves to the next one. "Replace all" replaces every match.
  - **FR-FR-005** Replacing keeps the formatting of the matched text (replacing inside bold text stays bold).
  - **FR-FR-006** "Replace all" is a single undo step (KIMP-016).
- **DR-FR-02.2** With regular expressions on, `$1`-style groups can be used in the replacement.

## Out of scope

- Searching across all files in the workspace. See OQ-01.

## Open questions

- **OQ-01** Is a workspace-wide search (like VS Code's `Ctrl+Shift+F`) wanted later?
