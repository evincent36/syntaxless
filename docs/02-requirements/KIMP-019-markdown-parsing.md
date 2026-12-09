# KIMP-019 Parse existing Markdown into an editable document representation

**Module:** Markdown Processing · **Depends on:** none · **Status:** Draft. Resolve the open questions with the user before implementing.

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
- **DR-PR-01.3** Parsing records what's needed for clean saving (KIMP-028): line endings, the final newline, the byte order mark, and each block's original source text.

### HLR-PR-02: Never fail to open a file

- **DR-PR-02.1** Any UTF-8 text opens. Markdown can't be "invalid", so whatever the parser can't map is kept as unsupported content rather than dropped or causing an error.
- **DR-PR-02.2** Files that aren't valid UTF-8 show a warning and open read-only. See OQ-01.
- **DR-PR-02.3** A typical repository doc (under 100 KB) opens in under 500 ms.

### HLR-PR-03: Prove parsing against real files

- **DR-PR-03.1** A fixture set of real-world files lives in `src/modules/markdown-processing`. It includes this repo's `CLAUDE.md`, `.claude/rules/frontend.md`, `docs/01-product/project-scope.md` and `docs/03-design/architecture/tech-stack.md`, plus edge cases (CRLF, no final newline, BOM, HTML, footnotes).
  - **FR-PR-001** Each fixture has a test that parses it without losing content (see KIMP-021 and KIMP-028 for the save side).

## Out of scope

- Encodings other than UTF-8.

## Open questions

- **OQ-01** Should non-UTF-8 files open read-only with a warning, or not open at all?
