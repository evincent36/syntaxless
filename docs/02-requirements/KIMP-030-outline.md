# KIMP-030 Document outline

**Module:** Document Editing · **Depends on:** KIMP-008 · **Status:** Draft. Resolve the open questions with the user before implementing.

The outline is the right panel listing the current file's headings, like the outline sidebar on Milkdown's documentation site. It makes long files such as `CLAUDE.md` or `tech-stack.md` quick to move around.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-OL-01 | List the current file's headings |
| HLR-OL-02 | Navigate with the outline |
| HLR-OL-03 | Fit into the layout |

## Detailed and functional requirements

### HLR-OL-01: List the current file's headings

- **DR-OL-01.1** The outline lists every heading in document order, indented by level.
  - **FR-OL-001** Inline formatting is shown as plain text, and long headings are truncated with the full text in a tooltip.
- **DR-OL-01.2** The outline updates as the document changes (after a short pause in typing) and when another file is opened or reloaded.
- **DR-OL-01.3** With no headings, the panel shows "No headings". With no file open, it's empty.
- **DR-OL-01.4** Headings are read from the editor's document. Check with Context7 whether Milkdown's `outline()` helper exists before writing a custom one.

### HLR-OL-02: Navigate with the outline

- **DR-OL-02.1** Clicking a heading scrolls the editor to it and places the cursor at its start.
- **DR-OL-02.2** The heading of the section the cursor or viewport is in is highlighted, and the highlight follows scrolling.
- **DR-OL-02.3** The outline can be used from the keyboard (arrow keys and Enter).

### HLR-OL-03: Fit into the layout

- **DR-OL-03.1** The outline is on the right by default, can be resized and collapsed (View menu and shortcut), and starts expanded.

## Out of scope

- Reordering sections by dragging headings in the outline.
- Collapsing sections in the editor.

## Open questions

- **OQ-01** Should the outline's heading levels be collapsible (for example show only H1 and H2 by default)?
