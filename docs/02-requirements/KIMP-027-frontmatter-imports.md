# KIMP-027 Preserve YAML frontmatter and Claude Code syntax

**Module:** Markdown Processing · **Depends on:** KIMP-019, KIMP-023 · **Status:** Agreed

Claude Code's files use syntax that generic Markdown editors mangle. Rules and skills start with YAML frontmatter (for example `paths:` in `.claude/rules/*.md`), and `CLAUDE.md` pulls in other files with `@path` lines (for example `@docs/04-development/workflow.md`).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-FM-01 | Preserve and edit YAML frontmatter |
| HLR-FM-02 | Preserve `@path` imports |
| HLR-FM-03 | Preserve other syntax Claude Code relies on |

## Detailed and functional requirements

### HLR-FM-01: Preserve and edit YAML frontmatter

- **DR-FM-01.1** A `---` block on the first line of the file is frontmatter, not a horizontal rule.
  - **FR-FM-001** It's saved byte for byte unless the user edits it, including comments, quoting, indentation and the closing `---`.
- **DR-FM-01.2** Frontmatter is shown at the top of the document as a distinct, collapsible "Properties" block in a monospace font, editable as text.
  - **FR-FM-002** If the edited YAML is invalid, a warning is shown, but the text is still saved as typed.

### HLR-FM-02: Preserve `@path` imports

- **DR-FM-02.1** A line containing an `@path` reference (for example `@docs/04-development/workflow.md` or `@~/.claude/my-instructions.md`) is saved exactly as written: no escaping, and it isn't turned into a link or email address.
- **DR-FM-02.2** `@path` references are shown styled as references. Following them with `Ctrl+click` is KIMP-029 DR-FL-01.3 (moved there on 2026-12-09, because it needs the workspace).

### HLR-FM-03: Preserve other syntax Claude Code relies on

- **DR-FM-03.1** XML-style tags used in prompts and skills (for example `<example>` blocks) and HTML comments are kept exactly (KIMP-023).
- **DR-FM-03.2** Fixtures include this repo's `CLAUDE.md` and `.claude/rules/frontend.md`. Opening and saving them without edits leaves them identical.

## Out of scope

- Validating frontmatter fields against Claude Code's schema.
- TOML (`+++`) frontmatter. A `+++` block is ordinary content and is preserved like any other.
- Editing frontmatter as a form (key-value fields). Text editing is enough.

## Verification

Tests are in `KimeruMD-WebApp/src/modules/markdown-processing/` unless another folder is named.

| Requirement | How |
|---|---|
| DR-FM-01.1, FR-FM-001 | `frontmatter.test.ts`; `round-trip.test.ts` (fixtures with frontmatter, in every variant); `document-editing/editor.test.tsx` |
| DR-FM-01.2 | `document-editing/properties-block.test.tsx`, `document-editing/editor.test.tsx` |
| FR-FM-002 | `frontmatter.test.ts` "saves invalid YAML as typed"; `document-editing/properties-block.test.tsx` "warns about invalid YAML" |
| DR-FM-02.1 | `keep-literals.test.ts`; `round-trip.test.ts` "keeps @path imports unescaped in an edited paragraph" |
| DR-FM-02.2 | `document-editing/editor.test.tsx` "styles @path imports as references" |
| DR-FM-03.1 | `round-trip.test.ts` "keeps HTML blocks, comments and XML-style tags next to an edited block" |
| DR-FM-03.2 | `round-trip.test.ts` "opening and saving without edits" for `CLAUDE.md` and `.claude/rules/frontend.md` |

## Open questions

- **OQ-01 Decided (2026-12-09):** YAML only; TOML frontmatter isn't needed.
- **OQ-02 Decided (2026-12-09):** editing frontmatter as text is enough; no form view.
