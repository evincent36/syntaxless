# KIMP-009 Support bold, italic, strikethrough, and inline code formatting

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Draft. Resolve the open questions with the user before implementing.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-IF-01 | Show and toggle inline formats |
| HLR-IF-02 | Keep the file's existing inline syntax |

## Detailed and functional requirements

### HLR-IF-01: Show and toggle inline formats

- **DR-IF-01.1** Bold, italic, strikethrough (GFM `~~`) and inline code are shown formatted, and can be combined (except inside inline code).
- **DR-IF-01.2** Each format toggles on the selection, or on the word at the cursor if nothing is selected.
  - **FR-IF-001** Shortcuts: `Ctrl+B` bold, `Ctrl+I` italic, `Ctrl+Shift+X` strikethrough, `Ctrl+E` inline code.
  - **FR-IF-002** Typing the Markdown markers converts as you type (for example `**text**` becomes bold).
- **DR-IF-01.3** Text inside inline code is shown literally. Markdown characters inside it aren't interpreted.

### HLR-IF-02: Keep the file's existing inline syntax

- **DR-IF-02.1** Untouched inline formatting is saved with its original markers: `*` or `_` for italic, `**` or `__` for bold, and the original number of backticks for inline code (KIMP-028).
- **DR-IF-02.2** Newly added formatting uses `**bold**`, `*italic*`, `~~strike~~` and single backticks, unless OQ-01 decides to follow the file's existing style.
- **DR-IF-02.3** Inline code containing a backtick is written with enough backticks to stay valid.

## Out of scope

- Underline, highlight, subscript and superscript (not standard Markdown).

## Open questions

- **OQ-01** For new formatting, use fixed markers (`**`, `*`) or match the style the file already uses?
