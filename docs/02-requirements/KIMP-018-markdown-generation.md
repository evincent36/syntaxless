# KIMP-018 Automatically generate Markdown syntax from visual document content

**Module:** Markdown Processing · **Depends on:** KIMP-019 · **Status:** Draft. Resolve the open questions with the user before implementing.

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

- **DR-GN-02.1** New content uses: ATX headings, `-` bullets, `1.` numbering, `**bold**`, `*italic*`, `~~strike~~`, fenced code blocks with backticks, `---` rules, inline links, and compact tables. See OQ-01.
- **DR-GN-02.2** Paragraph text isn't wrapped at a fixed width. Lines stay as the user typed them.

## Out of scope

- Generating other formats (HTML, PDF).

## Open questions

- **OQ-01** Should new content follow these fixed defaults, or copy the style already used in the file (for example `*` bullets if the file uses them)?
