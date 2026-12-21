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

- **DR-CB-01.1** A code block can be inserted from the toolbar (KIMP-007), the slash menu, `Ctrl+Alt+C`, or by typing three backticks and Enter (or a space). Insert > Code block comes with the menu, KIMP-006.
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

## Verification

Crepe's CodeMirror feature draws each code block as a CodeMirror editor with a language picker and a copy button, and Milkdown's commonmark preset provides the command the toolbar and `Ctrl+Alt+C` run, the slash menu item and the three-backtick input rule. Kimeru-MarkDown adds the following:

- **`markdown-processing/markdown-config.ts`:** a `meta` attribute on the code block, read from and written after the language, so an edited block keeps its whole info string (OQ-07).
- **`document-editing/code-blocks.ts`:** CodeMirror's languages renamed to their short names, common ones first (the picker writes a language's name), the picker's `Name (id)` labels, Tab's indent unit, and a plugin that applies a typed language when Enter is pressed in the picker's search box. `create-editor.ts` passes these to Crepe's CodeMirror feature.
- **`index.css`:** the block on the app's muted surface.

How it behaves:

- Three backticks and Enter make a block with no language. Three backticks, a language and a space (```` ```ts ````) make a block in that language.
- A language typed into the picker takes its first word only, because a space ends the language in an info string. A typed name that matches a listed language (`TypeScript`, `ps1`) sets that language's short name.
- An unclosed fence at the end of a file is closed when its block is edited.

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/code-blocks.test.ts` (jsdom, saved text compared in full, with the file-level variants), `src/modules/document-editing/code-blocks.test.ts` (the language list, typed languages, and Tab against a CodeMirror state) and `tests/e2e/code-blocks.spec.ts` (real Chromium, toolbar, slash menu, keyboard, picker, Tab, copy button, saved file compared in full).

| Requirement | How |
|---|---|
| DR-CB-01.1 | `code-blocks.spec.ts` "the toolbar turns…", "the slash menu Code item…", "three backticks and Enter, and Ctrl+Alt+C…"; `code-blocks.test.ts` "inserting a code block". Insert > Code block by KIMP-006 |
| DR-CB-01.2, FR-CB-001 | `code-blocks.spec.ts` "Tab indents with the block's indentation…" (tab in a Makefile block, 2 spaces in a plain one, typing continues in the block) and "blocks are highlighted…" (monospace font); `document-editing/code-blocks.test.ts` "Tab in a code block" |
| DR-CB-01.3, FR-CB-002 | `code-blocks.spec.ts` "the picker lists common languages first…"; `document-editing/code-blocks.test.ts` "lists the common languages first…", "every language has a unique lowercase name…", "the picker shows the full name…" |
| FR-CB-003 | `code-blocks.spec.ts` "a language typed into the picker is applied with Enter"; `document-editing/code-blocks.test.ts` "a language typed into the picker" |
| FR-CB-004 | `markdown-processing/code-blocks.test.ts` "changing the language keeps the rest of the info string"; `code-blocks.spec.ts` "the picker lists…" |
| DR-CB-01.4 | `code-blocks.spec.ts` "the copy button copies the block's content" |
| DR-CB-02.1 | `markdown-processing/code-blocks.test.ts` "saves a file of code blocks unchanged" (LF, CRLF, BOM, no final newline), "editing a block saves its content byte for byte" (tab, trailing spaces, Markdown characters, HTML, blank lines) |
| DR-CB-02.2 | `markdown-processing/code-blocks.test.ts` "editing a block keeps the whole info string", "an edited tilde fence is written with backticks" |
| DR-CB-02.3 | `markdown-processing/code-blocks.test.ts` "an edited indented block becomes fenced…" |
| DR-CB-02.4 | `markdown-processing/code-blocks.test.ts` "a block containing three backticks keeps a longer fence", "typing three backticks into a new block gets a four-backtick fence" |

## Open questions

- **OQ-01 Decided (2026-12-09):** syntax highlighting is wanted; added as KIMP-036, provided by Crepe.
- **OQ-02 Decided (2026-12-09):** Mermaid rendering is wanted; added as KIMP-037.
- **OQ-03 Decided (2026-12-11):** Crepe's picker writes a language's display name (```` ```TypeScript ````). It writes the short lowercase name instead, with the common languages first.
- **OQ-04 Decided (2026-12-11):** a language that isn't in the list can be typed in the picker and applied with Enter.
- **OQ-05 Decided (2026-12-11):** `Tab` follows the block's indentation: a tab character if the block already uses tabs, otherwise 2 spaces.
- **OQ-06 Decided (2026-12-11):** KIMP-036 (syntax highlighting) is built in the same session, with its own commit.
- **OQ-07 (found 2026-12-11):** Milkdown's code block keeps only the language, so an edited block lost the rest of its info string (` title="a.ts"`). Kimeru-MarkDown keeps it as a separate attribute.
