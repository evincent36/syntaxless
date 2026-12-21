# KIMP-008 Support headings and paragraph formatting

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-HD-01 | Show and edit headings and paragraphs |
| HLR-HD-02 | Change a block between paragraph and heading levels |

## Detailed and functional requirements

### HLR-HD-01: Show and edit headings and paragraphs

- **DR-HD-01.1** Headings level 1 to 6 are shown with distinct sizes. Paragraphs are shown as body text. Headings follow Word's built-in heading styles (regular weight in dark blue, Aptos, Heading 4 and 6 italic, Heading 6 grey), except that levels 4 to 6 stay a little larger than body text.
- **DR-HD-01.2** Hard line breaks inside a paragraph (two trailing spaces or a backslash) are shown as line breaks and kept on save.
  - **FR-HD-001** Shift+Enter inserts a hard line break.
- **DR-HD-01.3** Headings are written in ATX style (`## Heading`). Setext headings and closing `#`s in an existing file may be normalised when the heading is edited (KIMP-018, KIMP-028). Heading text is never changed.

### HLR-HD-02: Change a block between paragraph and heading levels

- **DR-HD-02.1** The block type can be set from the toolbar dropdown, the Format menu and shortcuts. KIMP-008 delivers the shortcuts and typing; the dropdown is built and checked by KIMP-007, and the Format menu by KIMP-006 (OQ-02).
  - **FR-HD-002** `Ctrl+Alt+1` to `Ctrl+Alt+6` set heading levels 1 to 6, and `Ctrl+Alt+0` sets a paragraph.
  - **FR-HD-003** Typing `#` to `######` followed by a space at the start of a paragraph converts it to a heading.
- **DR-HD-02.3** Changing a heading's text or level updates the outline. Built and checked by KIMP-030 (OQ-02).

## Out of scope

- Heading numbering and custom heading IDs (`{#id}`).

## Verification

Milkdown's commonmark preset provides the heading and paragraph keymap (`Mod-Alt-0` to `6`), `Shift-Enter` for a hard break and the `#` input rule, so KIMP-008 adds no commands of its own. One exception: Milkdown's input rule accepts any number of `#`s, so `####### ` made a level 7 heading (`<h7>`) that saved as `######`. `document-editing/heading-input-rule.ts` replaces it with the same rule limited to `#` to `######`, so seven `#`s stay text as in CommonMark (saved as `\#######`, remark's escape for a `#` that starts a line).

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/headings.test.ts` (jsdom, keys sent through the editor's keymaps and input rules, saved text compared in full) and `tests/e2e/headings.spec.ts` (real Chromium and keyboard, saved file compared in full).

| Requirement | How |
|---|---|
| DR-HD-01.1 | `headings.spec.ts` "headings 1 to 6 have distinct sizes, larger than body text" (computed font sizes) |
| DR-HD-01.2 | `headings.test.ts` "shows both forms as line breaks and keeps them when nothing is edited", "keeps the breaks of an edited paragraph, in the fixed backslash form" (an edited block's two-space break is rewritten as `\`, KIMP-018); the round-trip suite's `elements.md` fixture |
| FR-HD-001 | `headings.test.ts` and `headings.spec.ts` "Shift+Enter inserts a hard line break…" |
| DR-HD-01.3 | `headings.test.ts` "changing a heading level keeps its text and writes it in ATX style", "keeps the text of an edited setext heading…", "drops the closing #s of an edited heading…" |
| DR-HD-02.1 | Shortcuts and typing by FR-HD-002 and FR-HD-003. The toolbar dropdown is checked by KIMP-007 and the Format menu by KIMP-006 (OQ-02) |
| FR-HD-002 | `headings.test.ts` "Ctrl+Alt+1 … 6 turns a paragraph into a heading", "Ctrl+Alt+0 turns a heading into a paragraph"; `headings.spec.ts` "Ctrl+Alt+1 to 6 set heading levels and Ctrl+Alt+0 a paragraph" |
| FR-HD-003 | `headings.test.ts` "# … ###### and a space start a heading", "seven #s stay text, as in CommonMark", "# and a space at the start of a heading set its level"; `headings.spec.ts` "typing # to ###### and a space starts a heading" |
| DR-HD-02.3 | KIMP-030's `outline.test.tsx` "updates after an edit: a new heading, a changed level" (OQ-02) |

## Open questions

- **OQ-01 Decided (2026-12-10):** keep `Ctrl+Alt+0` to `6`, Milkdown's default heading and paragraph keymap. On Windows `Ctrl+Alt` is also AltGr, so on some non-US keyboard layouts these keys type characters instead; that's accepted.
- **OQ-02 Decided (2026-12-10):** the toolbar dropdown and Format menu parts of DR-HD-02.1 are delivered with KIMP-007 and KIMP-006, and DR-HD-02.3 with KIMP-030, since those features don't exist yet. KIMP-008 is done without them.
