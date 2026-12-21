# KIMP-036 Syntax highlighting in code blocks

**Module:** Document Editing · **Depends on:** KIMP-014 · **Status:** Agreed

Provided by Crepe's CodeMirror feature, which highlights and edits code blocks with language support and a language picker. Its packages come with Crepe and are approved with it (see tech-stack.md).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-SH-01 | Highlight code blocks by language |
| HLR-SH-02 | Never change code block content |

## Detailed and functional requirements

### HLR-SH-01: Highlight code blocks by language

- **DR-SH-01.1** Code blocks are highlighted using the language in their info string.
  - **FR-SH-001** Supported languages include at least: `bash`/`sh`, `powershell`, `ts`, `tsx`, `js`, `json`, `yaml`, `csharp`, `md`, `html`, `css`, `sql` and `xml`.
  - **FR-SH-004** The usual short names highlight too, including those CodeMirror's language list lacks: `md`, `ps1`, `pwsh`, `sh`, `yml` and `cs`.
  - **FR-SH-002** Blocks with no language or an unknown one are shown unhighlighted.
- **DR-SH-01.2** The language picker on each block (KIMP-014 DR-CB-01.3) uses Crepe's searchable language list.
- **DR-SH-01.3** The highlighting theme matches the app's colour scheme, light or dark as the theme picks (KIMP-038). The block's background, gutter and font come from the app's Crepe colours (KIMP-005).
- **DR-SH-01.4** Language support is loaded on demand, so opening a file stays fast (KIMP-019 DR-PR-02.3).

### HLR-SH-02: Never change code block content

- **DR-SH-02.1** Highlighting is display-only. The saved content and info string are unchanged (KIMP-014 HLR-CB-02).
  - **FR-SH-003** Round-trip tests include code blocks in every supported language, plus an unknown language.

## Out of scope

- Code formatting, linting or running code.

## Verification

Crepe's CodeMirror feature highlights each block with the language its loader finds by alias, and loads that language's support only when a block needs it. Kimeru-MarkDown's language list (`document-editing/code-blocks.ts`, KIMP-014) adds the short names CodeMirror lacks (`md`, `ps1`, `pwsh`). Crepe's default One Dark theme is replaced by Kimeru-MarkDown's highlight style (`document-editing/code-highlight.ts`), whose colours are CSS variables with light and dark values in `index.css`, and `index.css` puts the block on the app's muted surface.

| Requirement | How |
|---|---|
| DR-SH-01.1, FR-SH-001, FR-SH-004 | `document-editing/code-blocks.test.ts` "… is highlighted" (each name finds a language and its support loads); `code-blocks.spec.ts` "blocks are highlighted by language…" |
| FR-SH-002 | `document-editing/code-blocks.test.ts` "… has no highlighter"; `code-blocks.spec.ts` "blocks are highlighted…" (a block with no language has no highlighted tokens) |
| DR-SH-01.2 | KIMP-014 FR-CB-002 and FR-CB-003 |
| DR-SH-01.3 | `code-blocks.spec.ts` "blocks are highlighted…" (block and gutter on the app's muted colour); checked by eye in a Chromium screenshot (TypeScript and Bash blocks, picker open) |
| DR-SH-01.4 | `document-editing/code-blocks.test.ts` "no language support is loaded until a block needs it" |
| DR-SH-02.1, FR-SH-003 | `markdown-processing/code-blocks.test.ts` "saves a file of code blocks unchanged", "editing a block in each highlighted language changes only its own line", "a block with an unknown language keeps it" |

## Open questions

- **OQ-01 Decided (2026-12-11):** built with KIMP-014 (its OQ-06), committed separately.
