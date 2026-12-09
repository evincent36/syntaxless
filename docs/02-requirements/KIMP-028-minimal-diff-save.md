# KIMP-028 Save with minimal changes so Git diffs show only what was edited

**Module:** Markdown Processing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Draft. Resolve the open questions with the user before implementing.

Milkdown rebuilds the Markdown from its document model when saving, so untouched lines can come back reformatted (see Known risks in [tech-stack.md](../03-design/architecture/tech-stack.md#known-risks)).

**Decided ([ADR-0002](../03-design/decisions/ADR-0002-crepe-and-markdown-style.md)):** a **one-off reformatting diff is acceptable**. The first time KimeruMD saves a file, it may rewrite its *style* (markers, spacing, table padding) to KimeruMD's fixed style (KIMP-018). After that, the file is already in that style, so later saves show only the user's edits. *Content* is never changed: see HLR-MD-01.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MD-01 | Never change content the user didn't edit |
| HLR-MD-02 | Keep file-level conventions |
| HLR-MD-03 | Make diffs minimal once a file is in KimeruMD's style |
| HLR-MD-04 | Prove it on real files and record the approach |

## Detailed and functional requirements

### HLR-MD-01: Never change content the user didn't edit

- **DR-MD-01.1** These are always saved byte for byte when not edited: text (words and punctuation), link and image targets, code block content and info strings, frontmatter and `@path` lines (KIMP-027), and unsupported content (KIMP-023).
- **DR-MD-01.2** Style normalisation may change only syntax that doesn't change meaning: list markers, emphasis markers, heading style, rule style, fence style, table padding, blank-line counts between blocks, and escaping.
  - **FR-MD-001** For every fixture (KIMP-019), parse → generate gives a document whose content matches the original exactly, and whose only differences are listed in DR-MD-01.2.

### HLR-MD-02: Keep file-level conventions

- **DR-MD-02.1** Line endings (LF or CRLF), the final newline (present or absent) and a UTF-8 byte order mark (present or absent) are always kept. These are never normalised, because they affect every line in a diff.

### HLR-MD-03: Make diffs minimal once a file is in KimeruMD's style

- **DR-MD-03.1** Saving a file that's already in KimeruMD's style, without edits, produces identical bytes (and KIMP-003 FR-SV-001 means nothing is written).
  - **FR-MD-002** For every fixture: generate once, then parse → generate again gives exactly the same text.
- **DR-MD-03.2** In a file already in KimeruMD's style, editing a block changes only that block's lines.
  - **FR-MD-003** Tests edit one block of each kind in a normalised fixture, and check that the diff touches only that block's lines.
- **DR-MD-03.3** Edited and new blocks are written in KimeruMD's fixed style (KIMP-018).

### HLR-MD-04: Prove it on real files and record the approach

- **DR-MD-04.1** The foundation spike configures Milkdown's serialiser for the fixed style, then measures the first-save diff on real files (`CLAUDE.md`, `.claude/rules/*.md`, `docs/`) and checks that it only contains the changes allowed by DR-MD-01.2.
- **DR-MD-04.2** Any change to content found by the spike is a blocker and must be fixed (by configuration, a custom rule or treating that element as unsupported content) before the editing features are built.
- **DR-MD-04.3** The spike's findings are added to ADR-0002.
- **DR-MD-04.4** Manual check: open this repo in KimeruMD, save several docs once and review the diff, then edit them and confirm `git diff` shows only the edits.

## Out of scope

- Keeping a file's original style (decided against in ADR-0002).

## Open questions

- **OQ-01 Decided (2026-12-09):** a one-off reformatting diff is acceptable when an element's original style can't be preserved.
- **OQ-02** Should KimeruMD warn the first time it's about to restyle a file (for example "This file will be reformatted to KimeruMD's style on first save"), or just do it?
