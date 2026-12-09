# KIMP-028 Save with minimal changes so Git diffs show only what was edited

**Module:** Markdown Processing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Draft. Resolve the open questions with the user before implementing.

This is the project's biggest technical risk (see Known risks in [tech-stack.md](../03-design/architecture/tech-stack.md#known-risks)). Milkdown rebuilds the Markdown from its document model, so by default untouched lines may come back reformatted. It must be proved in the foundation work, before the editing features are built.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MD-01 | Leave untouched content byte for byte |
| HLR-MD-02 | Keep file-level conventions |
| HLR-MD-03 | Limit an edit's diff to the edited blocks |
| HLR-MD-04 | Prove it on real files and record the approach |

## Detailed and functional requirements

### HLR-MD-01: Leave untouched content byte for byte

- **DR-MD-01.1** Opening a file and saving it without edits produces identical bytes.
  - **FR-MD-001** For every fixture (KIMP-019), parse → generate gives exactly the original text.
  - **FR-MD-002** Combined with KIMP-003 FR-SV-001, an unedited file is never written at all.

### HLR-MD-02: Keep file-level conventions

- **DR-MD-02.1** Line endings (LF or CRLF), the final newline (present or absent), a UTF-8 byte order mark (present or absent) and trailing whitespace on untouched lines are all kept.
- **DR-MD-02.2** No escaping is added to untouched text.

### HLR-MD-03: Limit an edit's diff to the edited blocks

- **DR-MD-03.1** Editing a block changes only that block's lines in the saved file. Blank lines around it stay as they were.
  - **FR-MD-003** Tests edit one block of each kind in each fixture, and check that `diff(original, saved)` touches only that block's lines.
- **DR-MD-03.2** An edited block is written in the style of the original where possible (for example keeping `*` bullets in an edited list). See KIMP-018 OQ-01.

### HLR-MD-04: Prove it on real files and record the approach

- **DR-MD-04.1** A spike first checks what Milkdown can do through configuration. If that isn't enough, it evaluates a block-level approach: keep each untouched block's original source text and regenerate only edited blocks.
- **DR-MD-04.2** The chosen approach is recorded in an ADR before KIMP-005 and the other editing features are built.
- **DR-MD-04.3** Manual check: open this repo in KimeruMD, open and edit several docs, and confirm `git diff` shows only the edits.

## Out of scope

- Preserving the exact form of an edited block when the edit changes its structure (for example converting a list into a table).

## Open questions

- **OQ-01** If byte-for-byte preservation turns out to be impossible for some element, which is acceptable: a normalised diff the first time a file is saved, or showing that element as raw text (KIMP-023)?
