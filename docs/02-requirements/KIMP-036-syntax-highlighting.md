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
- **DR-SH-01.3** The highlighting theme matches the app's colour scheme (light: the app has no dark mode yet). The block's background, gutter and font come from the app's Crepe colours (KIMP-005).
- **DR-SH-01.4** Language support is loaded on demand, so opening a file stays fast (KIMP-019 DR-PR-02.3).

### HLR-SH-02: Never change code block content

- **DR-SH-02.1** Highlighting is display-only. The saved content and info string are unchanged (KIMP-014 HLR-CB-02).
  - **FR-SH-003** Round-trip tests include code blocks in every supported language, plus an unknown language.

## Out of scope

- Code formatting, linting or running code.

## Open questions

- **OQ-01 Decided (2026-12-11):** built with KIMP-014 (its OQ-06), committed separately.
