# KIMP-014 Create and format fenced code blocks

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

Code blocks are everywhere in repository docs: commands, config, folder layouts and code samples. Their content must be kept exactly.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-CB-01 | Insert and edit code blocks |
| HLR-CB-02 | Keep code block content and syntax exactly |

## Detailed and functional requirements

### HLR-CB-01: Insert and edit code blocks

- **DR-CB-01.1** A code block can be inserted from the top bar, the slash menu, `Ctrl+Alt+C`, or by typing three backticks and Enter (or a space). Insert > Code block comes with the menu, KIMP-006.
- **DR-CB-01.2** Code blocks are provided by Crepe's CodeMirror feature (KIMP-005), with syntax highlighting (KIMP-036). They use a monospace font and keep whitespace. `Tab` inserts indentation inside a code block instead of moving focus.
  - **FR-CB-001** `Tab` indents with a tab character when the block already has a line indented with a tab (a Makefile, say), and with 2 spaces otherwise (OQ-05).
- **DR-CB-01.3** The language (info string) can be set or changed from a field on the block, with suggestions for common languages (`bash`, `powershell`, `ts`, `tsx`, `json`, `yaml`, `csharp`, `md`).
  - **FR-CB-002** The field is Crepe's language picker. Choosing a language writes its short lowercase name (`ts`, not `TypeScript`; `bash`, not `Shell`; `csharp`, not `C#`). The common languages above are listed first (OQ-03).
  - **FR-CB-003** Typing a name that isn't in the list and pressing Enter sets the language to the text as typed, such as `text`, `console` or `mermaid` (OQ-04).
  - **FR-CB-004** Changing the language keeps the rest of the info string (`ts title="a.ts"` becomes `tsx title="a.ts"`).
- **DR-CB-01.4** Code blocks have a copy button.

### HLR-CB-02: Keep code block content and syntax exactly

- **DR-CB-02.1** The content is saved byte for byte. No escaping, trimming or tab conversion.
- **DR-CB-02.2** The full info string is always kept, also when the block's content is edited (Milkdown keeps only the language: OQ-07). Fences are written with backticks (KIMP-018); tilde fences in an existing file may be normalised when the block is edited (KIMP-028).
- **DR-CB-02.3** Indented code blocks (four spaces) are shown as code blocks. They may be normalised to fenced blocks when the block is edited; their content is unchanged.
- **DR-CB-02.4** A fenced block containing three backticks is written with a longer fence so it stays valid.

## Out of scope

- Running code.

## Open questions

- **OQ-01 Decided (2026-12-09):** syntax highlighting is wanted; added as KIMP-036, provided by Crepe.
- **OQ-02 Decided (2026-12-09):** Mermaid rendering is wanted; added as KIMP-037.
- **OQ-03 Decided (2026-12-11):** Crepe's picker writes a language's display name (```` ```TypeScript ````). It writes the short lowercase name instead, with the common languages first.
- **OQ-04 Decided (2026-12-11):** a language that isn't in the list can be typed in the picker and applied with Enter.
- **OQ-05 Decided (2026-12-11):** `Tab` follows the block's indentation: a tab character if the block already uses tabs, otherwise 2 spaces.
- **OQ-06 Decided (2026-12-11):** KIMP-036 (syntax highlighting) is built in the same session, with its own commit.
- **OQ-07 (found 2026-12-11):** Milkdown's code block keeps only the language, so an edited block lost the rest of its info string (` title="a.ts"`). KimeruMD keeps it as a separate attribute.
