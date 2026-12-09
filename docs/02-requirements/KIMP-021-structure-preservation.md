# KIMP-021 Preserve document structure and supported formatting when opening and saving files

**Module:** Markdown Processing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Draft. Resolve the open questions with the user before implementing.

KIMP-021 guarantees that the *meaning* of a document survives a round-trip. KIMP-028 goes further and guarantees the *bytes* of untouched content survive too.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-PS-01 | Keep every supported element through open, edit and save |

## Detailed and functional requirements

### HLR-PS-01: Keep every supported element through open, edit and save

- **DR-PS-01.1** Opening and saving a file keeps the order, nesting and content of every block: headings, paragraphs, lists (with nesting and task state), tables (with alignment), code blocks (with language), blockquotes, rules, images, links and HTML.
  - **FR-PS-001** For every fixture (KIMP-019), parse → generate → parse gives an identical document model.
- **DR-PS-01.2** Editing one block changes only that block in the document model. The blocks before and after it are identical.
  - **FR-PS-002** Tests apply one edit to each kind of block in a fixture and compare every other block with the original.
- **DR-PS-01.3** Whitespace that matters is kept: hard line breaks, indentation in code, and blank lines that separate blocks or make a list loose.

## Out of scope

- Byte-for-byte preservation of untouched lines (KIMP-028).

## Open questions

None yet.
