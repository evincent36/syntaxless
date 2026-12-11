# KIMP-004 Export documents as Markdown files

**Module:** Document Management · **Depends on:** KIMP-018 · **Status:** Agreed

Export writes a copy of the current document to a new location without changing the open file. It's also how changes are kept in browsers that can't save in place.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-EX-01 | Save a copy of the current document |

## Detailed and functional requirements

### HLR-EX-01: Save a copy of the current document

- **DR-EX-01.1** File > "Save a copy…" writes the current Markdown to a new file. It's available whenever a file is open, in a workspace or on its own. Until the menu exists (KIMP-006 FR-MN-001), it's reached with `Ctrl+Shift+S` and a "Save a copy" button in the status bar. A file that isn't valid UTF-8 (FR-OP-010) has no Save a copy, because its copy couldn't keep the original encoding.
  - **FR-EX-001** In Edge and Chrome it uses the browser's save dialog, suggesting the current file name. Elsewhere it downloads the file.
  - **FR-EX-002** The copy contains exactly what a save of the current file would write (same line endings, final newline and encoding).
- **DR-EX-01.2** The open file is unaffected.
  - **FR-EX-003** The editor keeps showing the original file, and the copy isn't opened or autosaved.
  - **FR-EX-004** Cancelling the dialog writes nothing.

## Out of scope

- Exporting to other formats (HTML, PDF, Word). See OQ-01.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/app/save-a-copy.test.tsx` (the whole app, against an in-memory file system) and `tests/e2e/save-a-copy.spec.ts` (real Chromium file handles and a real download; the save dialog itself is replaced, because Playwright can't drive it).

| Requirement | How |
|---|---|
| DR-EX-01.1 | `save-a-copy.test.tsx` "Ctrl+Shift+S writes exactly what a save would…", "the status bar button saves a copy too", "is not offered for a file that is not valid UTF-8"; `save-a-copy.spec.ts` both tests. The File menu item comes with KIMP-006. Not checked: whether Edge keeps `Ctrl+Shift+S` for its Web capture tool. The status bar button works either way |
| FR-EX-001 | `save-a-copy.test.tsx` "…through the save dialog" (suggests the current name and starts in its folder), "downloads the copy in a browser without a save dialog", "keeps the changes to an uploaded file…"; `save-a-copy.spec.ts` "downloads the copy…" |
| FR-EX-002 | `save-a-copy.test.tsx` "Ctrl+Shift+S writes exactly what a save would" (the copy's bytes equal the saved file's, with BOM, CRLF and final newline), "downloads the copy…" (byte for byte); `save-a-copy.spec.ts` (copy and autosaved original match) |
| FR-EX-003 | `save-a-copy.test.tsx` "leaves the open file alone…" (not written, still current, copy not opened, autosave writes only the original), "reports a write that fails, and the open file is unaffected"; choosing the open file itself in the dialog is a normal save, with its external-change check: "choosing the open file itself is a save…" |
| FR-EX-004 | `save-a-copy.test.tsx` "cancelling the dialog writes nothing and shows no error" |

## Open questions

- **OQ-01 Decided (2026-12-10):** Markdown only. Other formats would need new libraries and an ADR.
- **OQ-02 Decided (2026-12-10):** always offered, not only as the fallback.
