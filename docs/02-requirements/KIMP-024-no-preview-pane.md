# KIMP-024 Provide a seamless editing experience without requiring a separate Markdown preview pane

**Module:** Document Editing · **Depends on:** KIMP-005 · **Status:** Agreed

Kimeru-MarkDown has one editing surface. What you see is what's saved, so there's no split source-and-preview view.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-SE-01 | Edit and view in the same surface |
| HLR-SE-02 | Keep the experience uninterrupted |

## Detailed and functional requirements

### HLR-SE-01: Edit and view in the same surface

- **DR-SE-01.1** The editor is the only view of the document. There's no preview pane or preview mode.
- **DR-SE-01.2** Formatting appears as soon as it's applied or typed (for example `**bold**` becomes bold when the closing `**` is typed).

### HLR-SE-02: Keep the experience uninterrupted

- **DR-SE-02.1** Autosave, change detection and outline updates happen in the background without moving the cursor, the selection or the scroll position.
- **DR-SE-02.2** Switching files loads the new file without a full page reload or a visible flash.
- **DR-SE-02.3** A file opened in a new tab or in the preview tab, from the explorer or Quick open, opens at the top, even if it was open earlier in the session (OQ-02). A file that still has a tab keeps its position (KIMP-040 DR-TS-01.4). Restoring the position of a closed file is Back and Forward's job (KIMP-035).

## Out of scope

- A split source/preview view.
- A read-only "View Markdown source" toggle (OQ-01). Clean saves are checked with `git diff`.

## Verification

Tests are in `KimeruMD-WebApp/tests/e2e/` (real Chromium).

| Requirement | How |
|---|---|
| DR-SE-01.1 | `seamless-editing.spec.ts` "the editor is the only view of the document": one editable surface, and no preview or source item in the View menu |
| DR-SE-01.2 | `inline-formatting.spec.ts` "typing the markers converts as you type" (`**b**`, `*i*`, `~~s~~`, `` `c` ``); `editing.spec.ts` "Markdown typed as text converts as you type" (`## `, `- `) |
| DR-SE-02.1 | `seamless-editing.spec.ts` "autosave and the disk check keep the cursor, scroll and focus"; `autosave-and-changes.spec.ts` "autosaves after a pause without moving the cursor or losing undo", "reloads a file changed on disk, keeping the cursor block, scroll and focus". The outline (KIMP-030): `outline.spec.ts` "updates after a pause in typing, without moving the cursor or the scroll" |
| DR-SE-02.2 | `seamless-editing.spec.ts` "switching files loads the new file without reloading the page". No visible flash is a manual check: switch quickly between files in this repository in Edge and watch for a blank or unstyled editor |
| DR-SE-02.3 | `seamless-editing.spec.ts` "a file opened from the explorer again opens at the top" (the preview tab reused); `tabs.spec.ts` "switching tabs keeps each tab’s scroll and cursor; a new tab starts at the top" |

## Open questions

- **OQ-01 Decided (2026-12-11):** no "View Markdown source" toggle. The editor stays the one view; `git diff` shows what a save wrote.
- **OQ-02 Decided (2026-12-11):** no. A file opened from the explorer opens at the top; Back and Forward (KIMP-035) restore the position. **Changed by KIMP-040 (2026-12-11):** only a newly opened tab starts at the top; an open tab keeps its position.
