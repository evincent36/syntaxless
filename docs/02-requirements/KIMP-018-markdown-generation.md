# KIMP-018 Automatically generate Markdown syntax from visual document content

**Module:** Markdown Processing · **Depends on:** KIMP-019 · **Status:** Agreed

Generation (serialisation) turns the editor's document back into Markdown text for saving. It's half of the round-trip, and its output must satisfy the clean-save rules in KIMP-028.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-GN-01 | Generate valid Markdown for every supported element |
| HLR-GN-02 | Use consistent, conventional syntax for new content |

## Detailed and functional requirements

### HLR-GN-01: Generate valid Markdown for every supported element

- **DR-GN-01.1** Every element the editor supports is written as CommonMark or GFM (KIMP-022) that parses back to the same document.
  - **FR-GN-001** Round-trip test: for every fixture, parse → generate → parse gives an identical document model.
- **DR-GN-01.2** Text that would otherwise be read as Markdown is escaped only where needed (for example a literal `*` at the start of a line), and never inside code.
- **DR-GN-01.3** Generation is done through Milkdown's serialiser. Custom serialisation rules are added only for a requirement Milkdown can't meet, with a test.

### HLR-GN-02: Use consistent, conventional syntax for new content

- **DR-GN-02.1** Kimeru-MarkDown writes one fixed style ([ADR-0002](../03-design/decisions/ADR-0002-crepe-and-markdown-style.md)), for new content and for blocks the user edits. Blocks that weren't edited keep their original text (KIMP-028). Where Milkdown knows an element's original marker (bullets, numbering, emphasis), it keeps it, also in an edited block, and so does a marker the user types (for example `* ` starting a list):

  | Element | Fixed style |
  |---|---|
  | Headings | ATX (`## Heading`), no closing `#`s |
  | Bullets | `-` |
  | Numbered lists | `1.`, `2.`, `3.` |
  | Bold, italic, strikethrough | `**bold**`, `*italic*`, `~~strike~~` |
  | Code blocks | Fenced with three backticks (longer if the content contains backticks) |
  | Horizontal rules | `---` |
  | Links and images | Inline (`[text](url)`). A reference link in an edited block becomes inline with the same URL and title; its definition is kept while any block still uses it |
  | Tables | Compact, no padding: `\| a \| b \|` with a `\| - \| - \|` delimiter row (`\| :- \|` for an aligned column; a new table's columns have no alignment, KIMP-011 OQ-04) |
  | Blank lines | One between blocks |
  | Hard line breaks | A backslash at the end of the line |

- **DR-GN-02.2** The fixed style is configured in one place in `markdown-processing`, and is covered by a test that generates every element.
- **DR-GN-02.3** Paragraph text isn't wrapped at a fixed width. Lines stay as the user typed them.
- **DR-GN-02.4** An empty paragraph is saved as nothing: only the usual blank line between the blocks around it, never a `<br />`. So it's gone when the file is next opened. An empty list item or blockquote keeps its marker. A `<br />` the user wrote in the file is kept as raw HTML (KIMP-023).
  - Markdown has no empty task: one left empty is saved as `- [ ]`, which reads back as a bullet with the text `[ ]`, as on GitHub.
  - Two lists with only an empty paragraph between them would join, so the second is written with another marker (`*`).

## Out of scope

- Generating other formats (HTML, PDF).
- Copying each file's own style (decided against in ADR-0002).

## Verification

Tests are in `KimeruMD-WebApp/src/modules/markdown-processing/` unless another folder is named.

| Requirement | How |
|---|---|
| DR-GN-01.1, FR-GN-001 | `round-trip.test.ts` "parses back to the same document" (normal form) and "editing one block" (the generated Markdown parses back to the edited document) |
| DR-GN-01.2 | `round-trip.test.ts` "escapes only where needed, and never inside code"; `markdown-style.test.ts` (`\*literal\*`) |
| DR-GN-01.3 | By design: `markdown-config.ts` configures Milkdown's serialiser. The custom rules are `keep-literals.ts`, tested in `keep-literals.test.ts`, and leaving out empty paragraphs (DR-GN-02.4) |
| DR-GN-02.4 | `empty-paragraphs.test.ts`; `editing.spec.ts` "an empty paragraph left between two blocks saves nothing" |
| DR-GN-02.1, DR-GN-02.2, DR-GN-02.3 | `markdown-style.test.ts` writes every element of new content and checks the output |

## Open questions

- **OQ-01 Decided (2026-12-09):** use fixed styles, not the file's existing style.
- **OQ-02 Decided (2026-12-10):** on save, an empty paragraph writes nothing ([issue #1](https://github.com/evincent36/Kimeru-md/issues/1)).
