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

- **DR-GN-02.1** KimeruMD writes one fixed style ([ADR-0002](../03-design/decisions/ADR-0002-crepe-and-markdown-style.md)), for new content, edited blocks and any element whose original style can't be kept (KIMP-028):

  | Element | Fixed style |
  |---|---|
  | Headings | ATX (`## Heading`), no closing `#`s |
  | Bullets | `-` |
  | Numbered lists | `1.`, `2.`, `3.` |
  | Bold, italic, strikethrough | `**bold**`, `*italic*`, `~~strike~~` |
  | Code blocks | Fenced with three backticks (longer if the content contains backticks) |
  | Horizontal rules | `---` |
  | Links and images | Inline (`[text](url)`); existing reference definitions are kept |
  | Tables | Compact: `\| a \| b \|` with a `\|---\|---\|` delimiter row, no padding |
  | Blank lines | One between blocks |

- **DR-GN-02.2** The fixed style is configured in one place in `markdown-processing`, and is covered by a test that generates every element.
- **DR-GN-02.3** Paragraph text isn't wrapped at a fixed width. Lines stay as the user typed them.

## Out of scope

- Generating other formats (HTML, PDF).
- Copying each file's own style (decided against in ADR-0002).

## Open questions

- **OQ-01 Decided (2026-12-09):** use fixed styles, not the file's existing style.
