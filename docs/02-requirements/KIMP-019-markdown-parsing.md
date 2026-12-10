# KIMP-019 Parse existing Markdown into an editable document representation

**Module:** Markdown Processing · **Depends on:** none · **Status:** Agreed

Parsing turns a file's text into Milkdown's document model. It's the first half of the round-trip and part of the foundation work.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-PR-01 | Parse CommonMark and GFM into the editor's document |
| HLR-PR-02 | Never fail to open a file |
| HLR-PR-03 | Prove parsing against real files |

## Detailed and functional requirements

### HLR-PR-01: Parse CommonMark and GFM into the editor's document

- **DR-PR-01.1** All elements listed in KIMP-022 are parsed into editable nodes.
- **DR-PR-01.2** Frontmatter, `@path` imports (KIMP-027) and unsupported content (KIMP-023) are parsed into nodes that keep their original text.
- **DR-PR-01.3** Parsing records the file-level conventions KIMP-028 always keeps: line endings, the final newline and the byte order mark.

### HLR-PR-02: Never fail to open a file

- **DR-PR-02.1** Any UTF-8 text opens. Markdown can't be "invalid", so whatever the parser can't map is kept as unsupported content rather than dropped or causing an error.
- **DR-PR-02.2** Files that aren't valid UTF-8 show a warning and open read-only: they're never saved, so bytes the decoder replaced can't be written back. The warning is shown when the file is opened (KIMP-002 FR-OP-010).
- **DR-PR-02.3** A typical repository doc (under 100 KB) opens in under 500 ms.

### HLR-PR-03: Prove parsing against real files

- **DR-PR-03.1** A fixture set of real-world files lives in `src/modules/markdown-processing`. It includes this repo's `CLAUDE.md`, `.claude/rules/frontend.md`, `docs/01-product/project-scope.md` and `docs/03-design/architecture/tech-stack.md`, plus edge cases (CRLF, no final newline, BOM, HTML, footnotes).
  - **FR-PR-001** Each fixture has a test that parses it without losing content (see KIMP-021 and KIMP-028 for the save side).

## Out of scope

- Encodings other than UTF-8.

## Verification

Tests are in `KimeruMD-WebApp/src/modules/markdown-processing/` unless another folder is named.

| Requirement | How |
|---|---|
| DR-PR-01.1 | `round-trip.test.ts` "parses every supported element into editable nodes" |
| DR-PR-01.2, FR-PR-001 | `round-trip.test.ts` "opening and saving without edits" and "content that an edit must not change" |
| DR-PR-01.3 | `file-text.test.ts` (BOM); `round-trip.test.ts` keeps line endings, the final newline and the BOM in every fixture variant |
| DR-PR-02.1 | `round-trip.test.ts` "opens and keeps …" (unclosed fence, stray markup, control characters, empty) |
| DR-PR-02.2 | `file-text.test.ts` detects invalid UTF-8; `document-editing/editor.test.tsx` "opens read-only". The warning is KIMP-002 FR-OP-010 |
| DR-PR-02.3 | `round-trip.test.ts` parses 100 KB in under 500 ms (parser only, in jsdom) |
| DR-PR-03.1 | Fixtures in `fixtures/`: copies of this repo's files and `elements.md`; CRLF, no-final-newline and BOM variants are made in `test-helpers.ts` |

## Open questions

- **OQ-01 Decided (2026-12-09):** non-UTF-8 files open read-only with a warning.
