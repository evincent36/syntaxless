# KIMP-030 Document outline

**Module:** Document Editing · **Depends on:** KIMP-008 · **Status:** Agreed

The outline is the right panel listing the current file's headings, like the outline sidebar on Milkdown's documentation site. It makes long files such as `CLAUDE.md` or `tech-stack.md` quick to move around.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-OL-01 | List the current file's headings |
| HLR-OL-02 | Navigate with the outline |
| HLR-OL-03 | Fit into the layout |

## Detailed and functional requirements

### HLR-OL-01: List the current file's headings

- **DR-OL-01.1** The outline lists every heading in document order, indented by level. Every level is always shown; levels can't be collapsed (OQ-01).
  - **FR-OL-001** Inline formatting is shown as plain text, and long headings are truncated with the full text in a tooltip.
- **DR-OL-01.2** The outline updates as the document changes (after a short pause in typing) and when another file is opened or reloaded.
- **DR-OL-01.3** With no headings, the panel shows "No headings". With no file open, it's empty.
- **DR-OL-01.4** Headings are read from the editor's document with Milkdown's `outline()` helper (`@milkdown/utils`). It gives each heading's text and level but no position, so a clicked heading is found by its index among the document's headings.

### HLR-OL-02: Navigate with the outline

- **DR-OL-02.1** Clicking a heading scrolls the editor to it and places the cursor at its start.
- **DR-OL-02.2** The heading of the current section is highlighted. Whichever happened last decides it (OQ-03): scrolling highlights the section at the top of the editor's view, and moving the cursor (typing, clicking, arrow keys) highlights the cursor's section.
- **DR-OL-02.3** The outline can be used from the keyboard (arrow keys and Enter).

### HLR-OL-03: Fit into the layout

- **DR-OL-03.1** The outline is on the right by default, can be resized and collapsed (View > Show or hide the outline, `Alt+Shift+O`, OQ-02), and starts expanded.
- **DR-OL-03.2** Its open state and width are remembered with the explorer layout and restored with the workspace (KIMP-039, ADR-0006, OQ-04).

## Verification

The outline is `document-editing/outline.ts` (Milkdown's `outline()`, heading positions, the cursor's section and the section in view) and `outline-panel.tsx`; the editor reports it through `onOutlineChange`, and the app shell shows the active tab's. Tests are in `KimeruMD-WebApp/`: `src/modules/document-editing/outline.test.tsx` (the editor and the panel), `src/app/outline.test.tsx` (the whole app), `src/app/app-menu.test.tsx`, `src/app/session-restore.test.tsx` and `tests/e2e/outline.spec.ts` (Playwright's Chromium). Going to a heading only moves the cursor: `outline.test.tsx` "goes to a heading…" checks the document's Markdown is unchanged, so no round-trip test is needed beyond it.

| Requirement | How |
|---|---|
| DR-OL-01.1 | `outline.test.tsx` "lists every heading in order with its level, as plain text" (headings in a blockquote included, `#` lines in a code block not), "indents headings by level from the highest one…"; `src/app/outline.test.tsx` "lists the current file's headings…" |
| FR-OL-001 | `outline.test.tsx` "lists every heading… as plain text" (bold, code and a link), "indents headings… truncated with a tooltip" (`truncate`, `title`) |
| DR-OL-01.2 | `outline.test.tsx` "updates after an edit: a new heading, a changed level"; `src/app/outline.test.tsx` "lists the current file's headings, and follows the file opened", "follows a reload of the file changed on disk"; `outline.spec.ts` "updates after a pause in typing, without moving the cursor or the scroll" |
| DR-OL-01.3 | `outline.test.tsx` "reports an empty list for a document without headings", "reports null once the editor is gone…", "shows "No headings", or nothing…"; `src/app/outline.test.tsx` "is on the right, expanded, and empty with no file open" |
| DR-OL-01.4 | `outline.ts` reads the headings with `outline()`; `outline.test.tsx` "goes to a heading…" and "ignores an index past the last heading" check its index matches the positions |
| DR-OL-02.1 | `outline.test.tsx` "goes to a heading: cursor at its start, the heading current, the document unchanged", "selects a heading on a click"; `src/app/outline.test.tsx` "clicking a heading puts the cursor in it, in the editor"; `outline.spec.ts` "clicking a heading scrolls it to the top, with the cursor at its start" |
| DR-OL-02.2 | `outline.test.tsx` "highlights the section the cursor is in", "highlights the current heading"; `outline.spec.ts` "the highlight follows scrolling, and then the cursor" |
| DR-OL-02.3 | `outline.test.tsx` "moves with the arrow keys, Home and End, one heading in the tab order"; `outline.spec.ts` "works from the keyboard: arrow keys and Enter" |
| DR-OL-03.1 | `src/app/outline.test.tsx` "is on the right, expanded…", "collapses and shows again with its buttons and Alt+Shift+O", "resizes from its edge, within limits"; `app-menu.test.tsx` "View > Outline hides and shows the outline, with a check mark"; `outline.spec.ts` "collapses with Alt+Shift+O and shows again" (the key reaches the page in Chromium). Checked manually in Edge on 2026-12-11: `Alt+Shift+O` hides and shows the outline |
| DR-OL-03.2 | `session-restore.test.tsx` "remembers the folder, the current file and the explorer layout as they change" (the outline's width and open state), "restores the outline collapsed or at its width", "opens the outline at its default width for a record from before the outline" |

## Out of scope

- Reordering sections by dragging headings in the outline.
- Collapsing sections in the editor.

## Open questions

- **OQ-01 Decided (2026-12-11):** no collapsing. Every heading is listed, indented by level; repository docs rarely go deeper than H3.
- **OQ-02 Decided (2026-12-11):** the toggle's shortcut is `Alt+Shift+O`, in line with the app's other `Alt` shortcuts. `Ctrl+Shift+O` opens the browser's bookmark manager, and `AltGr+O` (`Ctrl+Alt+O`) types a character on some keyboard layouts.
- **OQ-03 Decided (2026-12-11):** the highlight follows both the cursor and scrolling, whichever happened last (DR-OL-02.2).
- **OQ-04 Decided (2026-12-11):** the outline's open state and width are remembered with the explorer layout (DR-OL-03.2).
