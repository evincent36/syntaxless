# KIMP-009 Support bold, italic, strikethrough, and inline code formatting

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-IF-01 | Show and toggle inline formats |
| HLR-IF-02 | Keep the file's existing inline syntax |

## Detailed and functional requirements

### HLR-IF-01: Show and toggle inline formats

- **DR-IF-01.1** Bold, italic, strikethrough (GFM `~~`) and inline code are shown formatted, and can be combined (except inside inline code).
- **DR-IF-01.2** Each format toggles on the selection. With nothing selected, it toggles the format for the text typed next (Milkdown's behaviour, OQ-03).
  - **FR-IF-001** Shortcuts: `Ctrl+B` bold, `Ctrl+I` italic, `Ctrl+Alt+X` strikethrough (OQ-02), `Ctrl+E` inline code.
  - **FR-IF-002** Typing the Markdown markers converts as you type (for example `**text**` becomes bold).
- **DR-IF-01.3** Text inside inline code is shown literally. Markdown characters inside it aren't interpreted.

### HLR-IF-02: Keep the file's existing inline syntax

- **DR-IF-02.1** Inline formatting is written in the fixed style (KIMP-018): `**bold**`, `*italic*`, `~~strike~~` and single backticks. Other markers in an existing file (`_`, `__`) are kept, also when the text is edited (KIMP-028).
- **DR-IF-02.2** The formatted text itself is never changed by normalisation.
- **DR-IF-02.3** Inline code containing a backtick is written with enough backticks to stay valid.

## Out of scope

- Underline, highlight, subscript and superscript (not standard Markdown).

## Open questions

- **OQ-01 Decided (2026-12-09):** fixed markers (KIMP-018).
- **OQ-02 Decided (2026-12-10):** strikethrough uses `Ctrl+Alt+X`, Milkdown's default and the key Crepe's selection toolbar shows, instead of `Ctrl+Shift+X`. The AltGr caveat of KIMP-008 OQ-01 applies.
- **OQ-03 Decided (2026-12-10):** with nothing selected, a format applies to the text typed next (Milkdown's default), not to the word at the cursor.
