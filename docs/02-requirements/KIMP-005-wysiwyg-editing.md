# KIMP-005 Edit formatted content directly within a WYSIWYG interface

**Module:** Document Editing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Agreed

The editor is the middle panel. It shows the current file fully formatted and lets the user edit it in place, like a word processor. It's built with **Milkdown Crepe**, Milkdown's ready-made editor, configured rather than rebuilt ([ADR-0002](../03-design/decisions/ADR-0002-crepe-and-markdown-style.md)).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-WY-01 | Show the current file formatted, and edit it in place |
| HLR-WY-02 | Behave like a familiar text editor |
| HLR-WY-03 | Configure Crepe for KimeruMD |

## Detailed and functional requirements

### HLR-WY-01: Show the current file formatted, and edit it in place

- **DR-WY-01.1** The editor renders every supported element as formatted content (headings, emphasis, lists, tables, links, images, code blocks, blockquotes, rules).
  - **FR-WY-001** Markdown syntax characters (`#`, `**`, `-`, backticks) aren't shown for supported elements.
  - **FR-WY-002** Unsupported content is shown as described in KIMP-023, never hidden.
- **DR-WY-01.2** Every edit updates the document model, so the Markdown can be generated at any moment (KIMP-020).
- **DR-WY-01.3** When no file is open, the editor area shows an empty state: the start screen with Open folder and Open file (KIMP-002) when no folder is open, and "Select a file in the explorer." when a folder is open.

### HLR-WY-02: Behave like a familiar text editor

- **DR-WY-02.1** Standard text editing works as expected: typing, selection with mouse and keyboard, cut, copy and paste, and Enter or Backspace across blocks.
  - **FR-WY-003** Pasting from another app pastes as formatted content where it maps to Markdown. `Ctrl+Shift+V` pastes plain text.
  - **FR-WY-004** Copying a selection puts both Markdown (as plain text) and HTML on the clipboard. A selection of unformatted text inside one paragraph copies as just that text. This is Milkdown's clipboard behaviour (OQ-02).
- **DR-WY-02.2** Markdown typed as text converts as you type (for example `## ` starts a heading, `- ` starts a list).
- **DR-WY-02.3** The editing column has a readable maximum width and scrolls independently of the side panels.

### HLR-WY-03: Configure Crepe for KimeruMD

- **DR-WY-03.1** Crepe features are set as follows. Check the current feature list and options with Context7 when implementing.

  | Crepe feature | Setting | Used by |
  |---|---|---|
  | TopBar (fixed toolbar) | **Off** | KIMP-007 builds its own toolbar instead ([ADR-0004](../03-design/decisions/ADR-0004-own-formatting-toolbar.md)) |
  | Toolbar (floating, on selected text) | On | KIMP-007 |
  | BlockEdit (block handles, slash menu) | On | KIMP-005 |
  | ListItem | On | KIMP-010 |
  | Table | On | KIMP-011 |
  | LinkTooltip | On | KIMP-012 |
  | ImageBlock | On, limited to standard Markdown | KIMP-013 |
  | CodeMirror | On | KIMP-014, 036, 037 |
  | Cursor, Placeholder | On | KIMP-005 |
  | Latex (maths) | **Off** | `$` is common in shell and PowerShell text in repository docs, and could be misread as maths. Maths stays unsupported content (KIMP-022) |
  | AI | **Off** | Not in scope |

- **DR-WY-03.2** Crepe's styling is adjusted to sit with the app's shadcn/Tailwind look, through Crepe's theme options or CSS variables. No changes to Crepe's source.
- **DR-WY-03.3** Every Crepe feature that's turned on must pass the round-trip and clean-save tests (KIMP-021, KIMP-028). A feature that writes non-standard Markdown is configured or turned off.

## Out of scope

- Spell checking beyond what the browser provides.
- Find and replace: see KIMP-032.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/document-editing/editor.test.tsx` (the editor component, in jsdom), `src/app/App.test.tsx`, the round-trip suite in `src/modules/markdown-processing/round-trip.test.ts`, and `tests/e2e/editing.spec.ts` (real Chromium, real clipboard, saved file checked line by line).

| Requirement | How |
|---|---|
| DR-WY-01.1, FR-WY-001 | `editor.test.tsx` "renders each element formatted, without its Markdown syntax"; `editing.spec.ts` "renders the code block with CodeMirror…" (CodeMirror can't lay out in jsdom) |
| FR-WY-002 | `editor.test.tsx` "shows unsupported content as its text, never hidden" (HTML blocks, comments, inline HTML, `$` text). The labelled raw-block look is KIMP-023 HLR-UC-02 |
| DR-WY-01.2 | `round-trip.test.ts` "editing one block" (every edit is in the model and saves); `editing.spec.ts` tests save each edit and compare the file |
| DR-WY-01.3 | `App.test.tsx` "shows an empty state in the editor area until a file is selected"; the start screen by KIMP-002's "offers Open folder and Open file…" |
| DR-WY-02.1 | `editing.spec.ts` "typing, Enter and Backspace across blocks change only those lines", "a word selected with the mouse is replaced by typing", "cut removes the selection and puts it on the clipboard". An emptied paragraph is saved as `<br />`: [issue #1](https://github.com/evincent36/Kimeru-md/issues/1) |
| FR-WY-003 | `editing.spec.ts` "pasting from another app keeps formatting; Ctrl+Shift+V pastes plain text" |
| FR-WY-004 | `editing.spec.ts` "copying puts Markdown and HTML on the clipboard", "copying unformatted text inside one paragraph gives just the text" |
| DR-WY-02.2 | `editing.spec.ts` "Markdown typed as text converts as you type" (`## `, `- `) |
| DR-WY-02.3 | `editing.spec.ts` "the editing column has a readable width and scrolls on its own" (at most 56rem; the editor area scrolls, the page and explorer don't) |
| DR-WY-03.1 | `editor.test.tsx` "sets every Crepe feature as agreed…", "shows the fixed top bar, without a maths item", "hides the top bar when read-only", "shows a placeholder in an empty document" |
| DR-WY-03.2 | Crepe's `--crepe-*` variables are mapped to the shadcn variables in `src/index.css`; `editor.test.tsx` "puts the Crepe editor in the themed, readable column". The look was checked by eye in a Chromium screenshot of the every-element fixture |
| DR-WY-03.3 | The round-trip suite builds the editor with `createEditor`, so every feature that's on (TopBar now included) runs through it: identical bytes without edits, and only the edited block changes |

## Open questions

- **OQ-01 Decided (2026-12-09):** use Milkdown's Crepe editor rather than building on Milkdown's core presets.
- **OQ-02 Decided (2026-12-10):** plain text on the clipboard is the Markdown source, Milkdown's default, so a copy pastes correctly into Claude Code and other Markdown files. Rich apps get the HTML.
- **OQ-03 Decided (2026-12-09):** find and replace is wanted; added as KIMP-032.
