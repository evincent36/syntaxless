# KIMP-028 Save with minimal changes so Git diffs show only what was edited

**Module:** Markdown Processing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Agreed

Milkdown rebuilds the Markdown from its document model when saving, so untouched lines could come back reformatted (see Known risks in [tech-stack.md](../03-design/architecture/tech-stack.md#known-risks)).

**Decided ([ADR-0002](../03-design/decisions/ADR-0002-crepe-and-markdown-style.md), amended by the foundation spike):** Kimeru-MarkDown uses Milkdown's `preserveSource`. A block the user didn't edit keeps its original text, so there's no first-save restyle. A block the user edits is rewritten, and may be restyled to Kimeru-MarkDown's fixed style (KIMP-018). *Content* is never changed: see HLR-MD-01.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MD-01 | Never change content the user didn't edit |
| HLR-MD-02 | Keep file-level conventions |
| HLR-MD-03 | Keep diffs within the edited blocks |
| HLR-MD-04 | Prove it on real files and record the approach |

## Detailed and functional requirements

### HLR-MD-01: Never change content the user didn't edit

- **DR-MD-01.1** These are always saved byte for byte when not edited: text (words and punctuation), link and image targets, code block content and info strings, frontmatter and `@path` lines (KIMP-027), and unsupported content (KIMP-023).
- **DR-MD-01.2** Rewriting an edited block may change only syntax that doesn't change meaning: list markers, emphasis markers, heading style, rule style, fence style, table padding, blank-line counts between blocks, hard-break style, entities, autolink brackets, reference links becoming inline, and escaping. The full list of what the spike saw is in ADR-0002.
  - **FR-MD-001** For every fixture (KIMP-019), opening and saving without edits gives back identical bytes.

### HLR-MD-02: Keep file-level conventions

- **DR-MD-02.1** Line endings (LF or CRLF), the final newline (present or absent) and a UTF-8 byte order mark (present or absent) are always kept, also after an edit. These are never normalised, because they affect every line in a diff.

### HLR-MD-03: Keep diffs within the edited blocks

- **DR-MD-03.1** Saving a file without edits produces identical bytes (and KIMP-003 FR-SV-001 means nothing is written).
  - **FR-MD-002** For every fixture: once the serialiser has written it in its normal form, opening and saving it again gives exactly the same text.
- **DR-MD-03.2** Editing a block changes only that block's lines, in any file, whatever its style.
  - **FR-MD-003** Tests edit every block of each fixture in turn, and check that the diff touches only that block's lines. A reference definition may also go once the edited link that used it is inline and nothing else refers to it.
- **DR-MD-03.3** New blocks, and new content in an edited block, are written in Kimeru-MarkDown's fixed style (KIMP-018).

### HLR-MD-04: Prove it on real files and record the approach

- **DR-MD-04.1** The foundation spike configures Milkdown's serialiser for the fixed style, then measures the save diff on real files (`CLAUDE.md`, `.claude/rules/*.md`, `docs/`), without edits and with an edit to each block, and checks that it only contains the changes allowed by DR-MD-01.2.
- **DR-MD-04.2** Any change to content found by the spike is a blocker and must be fixed (by configuration, a custom rule or treating that element as unsupported content) before the editing features are built.
- **DR-MD-04.3** The spike's findings are added to ADR-0002.
- **DR-MD-04.4** The manual check on real files in the running app (save several docs, edit them, and confirm `git diff` shows only the edits) is done with KIMP-003, the first feature that writes files (KIMP-003 DR-SV-01.3).

## Out of scope

- Keeping the original style of a block the user edits (decided against in ADR-0002).

## Verification

Tests are in `KimeruMD-WebApp/src/modules/markdown-processing/`.

| Requirement | How |
|---|---|
| DR-MD-01.1, FR-MD-001, DR-MD-02.1, DR-MD-03.1 | `round-trip.test.ts` "opening and saving without edits": every fixture in LF, CRLF, no final newline, BOM and all three |
| DR-MD-01.1, DR-MD-01.2 | `round-trip.test.ts` "content that an edit must not change" |
| FR-MD-002 | `round-trip.test.ts` "is stable" |
| DR-MD-02.1, DR-MD-03.2, FR-MD-003 | `round-trip.test.ts` "editing one block", including CRLF and no-final-newline variants |
| DR-MD-02.1 | `file-framing.test.ts` "editing every block keeps the file's framing": short files with every block edited, in every variant. Milkdown's `preserveSource` gives up when no block is left unedited and serialises the document fresh (LF, no BOM, no blank lines at the ends, always a final newline); `keepFileFraming` puts the original framing back. Found with KIMP-032's Replace all |
| DR-MD-03.3 | `markdown-style.test.ts` |
| DR-MD-04.1 to 04.3 | Spike done; findings and the content fixes are in ADR-0002 |
| DR-MD-04.4 | Manual, with KIMP-003 |

## Open questions

- **OQ-01 Decided (2026-12-09):** a one-off reformatting diff was acceptable. Superseded by the spike: no first-save restyle is needed.
- **OQ-02 Decided (2026-12-09):** no warning before a restyle. With `preserveSource`, only edited blocks are restyled.
