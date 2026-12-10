# KIMP-014 Create and format fenced code blocks

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Draft. Resolve the open questions with the user before implementing.

Code blocks are everywhere in repository docs: commands, config, folder layouts and code samples. Their content must be kept exactly.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-CB-01 | Insert and edit code blocks |
| HLR-CB-02 | Keep code block content and syntax exactly |

## Detailed and functional requirements

### HLR-CB-01: Insert and edit code blocks

- **DR-CB-01.1** A code block can be inserted from the toolbar, Insert > Code block, `Ctrl+Alt+C`, or by typing three backticks and Enter.
- **DR-CB-01.2** Code blocks are provided by Crepe's CodeMirror feature (KIMP-005), with syntax highlighting (KIMP-036). They use a monospace font and keep whitespace. `Tab` inserts indentation inside a code block instead of moving focus.
- **DR-CB-01.3** The language (info string) can be set or changed from a field on the block, with suggestions for common languages (`bash`, `powershell`, `ts`, `tsx`, `json`, `yaml`, `csharp`, `md`).
- **DR-CB-01.4** Code blocks have a copy button.

### HLR-CB-02: Keep code block content and syntax exactly

- **DR-CB-02.1** The content is saved byte for byte. No escaping, trimming or tab conversion.
- **DR-CB-02.2** The full info string is always kept. Fences are written with backticks (KIMP-018); tilde fences in an existing file may be normalised when the block is edited (KIMP-028).
- **DR-CB-02.3** Indented code blocks (four spaces) are shown as code blocks. They may be normalised to fenced blocks when the block is edited; their content is unchanged.
- **DR-CB-02.4** A fenced block containing three backticks is written with a longer fence so it stays valid.

## Out of scope

- Running code.

## Open questions

- **OQ-01 Decided (2026-12-09):** syntax highlighting is wanted; added as KIMP-036, provided by Crepe.
- **OQ-02 Decided (2026-12-09):** Mermaid rendering is wanted; added as KIMP-037.
