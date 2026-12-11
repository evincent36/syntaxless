# KIMP-015 Support blockquotes and horizontal rules

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-BQ-01 | Show and edit blockquotes |
| HLR-BQ-02 | Show and insert horizontal rules |

## Detailed and functional requirements

### HLR-BQ-01: Show and edit blockquotes

- **DR-BQ-01.1** Blockquotes are shown with a left border and can contain any block content, including nested blockquotes, lists and code.
- **DR-BQ-01.2** A blockquote can be started from the toolbar, Format > Blockquote, `Ctrl+Shift+B` (Milkdown's default: it wraps the current block, OQ-02), or by typing `> ` at the start of a line. KIMP-015 delivers the shortcut and typing; the toolbar is built and checked by KIMP-007, and the Format menu by KIMP-006 (OQ-03).
- **DR-BQ-01.3** Enter on an empty line at the end of a blockquote leaves it.
- **DR-BQ-01.4** GitHub alert blockquotes (`> [!NOTE]`, `> [!WARNING]` and similar) are shown as plain blockquotes with the marker text, and the marker is kept exactly on save (OQ-01).

### HLR-BQ-02: Show and insert horizontal rules

- **DR-BQ-02.1** Horizontal rules are shown as a divider and inserted from the toolbar, Insert > Horizontal rule, or by typing `---` at the start of an empty paragraph. KIMP-015 delivers the typing; the toolbar is built and checked by KIMP-007, and the Insert menu by KIMP-006 (OQ-03).
- **DR-BQ-02.2** Rules are written as `---` (KIMP-018). Other rule syntax in an existing file (`***`, `___`) is kept until the rule is replaced (KIMP-028).
- **DR-BQ-02.3** A rule directly under a line of text is never confused with a setext heading. A `---` line at the very start of a file is frontmatter (KIMP-027).

## Out of scope

- Styling blockquotes as callouts beyond GitHub alerts.

## Verification

Milkdown's commonmark preset provides blockquotes, the `Mod-Shift-b` keymap and the `> ` input rule, and Enter on an empty last line lifts the line out of the quote. One exception: Milkdown's horizontal rule input rule swallowed the paragraph and left the cursor at the start of the next block, so the next keys typed joined the following paragraph, and with no text block after it the new rule was lost (seen in Chromium). `document-editing/rule-input-rule.ts` replaces it: the paragraph becomes the rule and an empty paragraph below it, with the cursor there. Crepe draws the blockquote's left border as a bar in its `::before`.

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/blockquotes-rules.test.ts` (jsdom, saved text compared in full) and `tests/e2e/blockquotes-rules.spec.ts` (real Chromium and keyboard).

| Requirement | How |
|---|---|
| DR-BQ-01.1 | `blockquotes-rules.test.ts` "hold nested quotes, lists and code, and save unchanged", "editing a nested quote changes only its line"; `blockquotes-rules.spec.ts` "a blockquote has a left border and a rule is a divider" |
| DR-BQ-01.2 | `blockquotes-rules.test.ts` and `blockquotes-rules.spec.ts` "Ctrl+Shift+B wraps…", "typing > …". Checked in Playwright's Chromium, not in Edge itself. The toolbar is checked by KIMP-007 and the Format menu by KIMP-006 (OQ-03) |
| DR-BQ-01.3 | `blockquotes-rules.test.ts` "typing > and a space starts a blockquote, and Enter on an empty last line leaves it"; the same in `blockquotes-rules.spec.ts` |
| DR-BQ-01.4 | `blockquotes-rules.test.ts` "a GitHub alert keeps its marker when the quote is edited"; `keep-literals.test.ts` |
| DR-BQ-02.1 | `blockquotes-rules.test.ts` "typing ---, *** or ___ in an empty paragraph inserts a rule…", "the cursor goes to a new paragraph below the rule…", "--- … after text stays text", "typing --- inside a blockquote…"; `blockquotes-rules.spec.ts` "typing --- inserts a rule and keeps typing below it" and the divider check. The toolbar and Insert menu by KIMP-007 and KIMP-006 (OQ-03) |
| DR-BQ-02.2 | `blockquotes-rules.test.ts` "are read from ---, *** and ___, and other rule syntax is kept", and the typed rules written as `---` |
| DR-BQ-02.3 | `blockquotes-rules.test.ts` "a rule typed under a line of text is not read as a setext heading"; frontmatter by KIMP-027's `frontmatter.test.ts` |

## Open questions

- **OQ-01 Decided (2026-12-10):** GitHub alerts are shown as plain blockquotes that keep the marker text, not styled callouts.
- **OQ-02 Decided (2026-12-10):** the shortcut is `Ctrl+Shift+B`, Milkdown's default, instead of a toggling `Ctrl+Shift+.`. It wraps only; Enter on an empty last line (DR-BQ-01.3) or Backspace leaves a blockquote.
- **OQ-03 Decided (2026-12-10):** the toolbar and menu parts of DR-BQ-01.2 and DR-BQ-02.1 are delivered with KIMP-007 and KIMP-006, as for KIMP-008 OQ-02.
