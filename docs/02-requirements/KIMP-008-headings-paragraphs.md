# KIMP-008 Support headings and paragraph formatting

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-HD-01 | Show and edit headings and paragraphs |
| HLR-HD-02 | Change a block between paragraph and heading levels |

## Detailed and functional requirements

### HLR-HD-01: Show and edit headings and paragraphs

- **DR-HD-01.1** Headings level 1 to 6 are shown with distinct sizes. Paragraphs are shown as body text.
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

## Open questions

- **OQ-01 Decided (2026-12-10):** keep `Ctrl+Alt+0` to `6`, Milkdown's default heading and paragraph keymap. On Windows `Ctrl+Alt` is also AltGr, so on some non-US keyboard layouts these keys type characters instead; that's accepted.
- **OQ-02 Decided (2026-12-10):** the toolbar dropdown and Format menu parts of DR-HD-02.1 are delivered with KIMP-007 and KIMP-006, and DR-HD-02.3 with KIMP-030, since those features don't exist yet. KIMP-008 is done without them.
