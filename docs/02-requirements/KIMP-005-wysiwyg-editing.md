# KIMP-005 Edit formatted content directly within a WYSIWYG interface

**Module:** Document Editing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Draft. Resolve the open questions with the user before implementing.

The editor is the middle panel. It shows the current file fully formatted and lets the user edit it in place, like a word processor, using Milkdown.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-WY-01 | Show the current file formatted, and edit it in place |
| HLR-WY-02 | Behave like a familiar text editor |

## Detailed and functional requirements

### HLR-WY-01: Show the current file formatted, and edit it in place

- **DR-WY-01.1** The editor renders every supported element as formatted content (headings, emphasis, lists, tables, links, images, code blocks, blockquotes, rules).
  - **FR-WY-001** Markdown syntax characters (`#`, `**`, `-`, backticks) aren't shown for supported elements.
  - **FR-WY-002** Unsupported content is shown as described in KIMP-023, never hidden.
- **DR-WY-01.2** Every edit updates the document model, so the Markdown can be generated at any moment (KIMP-020).
- **DR-WY-01.3** When no file is open, the editor area shows an empty state ("Open a folder or select a file").

### HLR-WY-02: Behave like a familiar text editor

- **DR-WY-02.1** Standard text editing works as expected: typing, selection with mouse and keyboard, cut, copy and paste, and Enter or Backspace across blocks.
  - **FR-WY-003** Pasting from another app pastes as formatted content where it maps to Markdown. Ctrl+Shift+V pastes plain text.
  - **FR-WY-004** Copying a selection puts both Markdown (as plain text) and HTML on the clipboard. See OQ-02.
- **DR-WY-02.2** Markdown typed as text converts as you type where Milkdown supports it (for example `## ` starts a heading, `- ` starts a list).
- **DR-WY-02.3** The editing column has a readable maximum width and scrolls independently of the side panels.

## Out of scope

- Spell checking beyond what the browser provides.
- Find and replace. See OQ-03.

## Open questions

- **OQ-01** Use Milkdown's ready-made Crepe editor (which brings its own toolbar, slash menu and block handles) or build on Milkdown's core presets with our own shadcn toolbar? This affects KIMP-006, 007 and the clean-save work in KIMP-028.
- **OQ-02** When copying, should plain text be the Markdown source or just the visible text?
- **OQ-03** Is find and replace (`Ctrl+F`, `Ctrl+H`) wanted? It isn't in the scope yet.
