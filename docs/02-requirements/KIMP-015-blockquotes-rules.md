# KIMP-015 Support blockquotes and horizontal rules

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Draft. Resolve the open questions with the user before implementing.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-BQ-01 | Show and edit blockquotes |
| HLR-BQ-02 | Show and insert horizontal rules |

## Detailed and functional requirements

### HLR-BQ-01: Show and edit blockquotes

- **DR-BQ-01.1** Blockquotes are shown with a left border and can contain any block content, including nested blockquotes, lists and code.
- **DR-BQ-01.2** A blockquote can be toggled from the toolbar, Format > Blockquote, `Ctrl+Shift+.`, or by typing `> ` at the start of a line.
- **DR-BQ-01.3** Enter on an empty line at the end of a blockquote leaves it.
- **DR-BQ-01.4** GitHub alert blockquotes (`> [!NOTE]`, `> [!WARNING]` and similar) are kept exactly on save. See OQ-01.

### HLR-BQ-02: Show and insert horizontal rules

- **DR-BQ-02.1** Horizontal rules are shown as a divider and inserted from the toolbar, Insert > Horizontal rule, or by typing `---` and Enter.
- **DR-BQ-02.2** Rules are written as `---` (KIMP-018). Other rule syntax in an existing file (`***`, `___`) is kept until the rule is replaced (KIMP-028).
- **DR-BQ-02.3** A rule directly under a line of text is never confused with a setext heading. A `---` line at the very start of a file is frontmatter (KIMP-027).

## Out of scope

- Styling blockquotes as callouts beyond GitHub alerts.

## Open questions

- **OQ-01** Should GitHub alerts (`[!NOTE]`, `[!TIP]`, `[!WARNING]`) be shown as styled callouts, or as plain blockquotes that keep the marker text?
