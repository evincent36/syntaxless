# KIMP-004 Export documents as Markdown files

**Module:** Document Management · **Depends on:** KIMP-018 · **Status:** Draft. Resolve the open questions with the user before implementing.

Export writes a copy of the current document to a new location without changing the open file. It's also how changes are kept in browsers that can't save in place.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-EX-01 | Save a copy of the current document |

## Detailed and functional requirements

### HLR-EX-01: Save a copy of the current document

- **DR-EX-01.1** File > "Save a copy…" writes the current Markdown to a new file.
  - **FR-EX-001** In Edge and Chrome it uses the browser's save dialog, suggesting the current file name. Elsewhere it downloads the file.
  - **FR-EX-002** The copy contains exactly what a save of the current file would write (same line endings, final newline and encoding).
- **DR-EX-01.2** The open file is unaffected.
  - **FR-EX-003** The editor keeps showing the original file, and the copy isn't opened or autosaved.
  - **FR-EX-004** Cancelling the dialog writes nothing.

## Out of scope

- Exporting to other formats (HTML, PDF, Word). See OQ-01.

## Open questions

- **OQ-01** Is Markdown-only export enough, or is HTML or PDF export wanted later?
- **OQ-02** Is "Save a copy" needed at all when working inside a workspace, or only as the fallback for other browsers?
