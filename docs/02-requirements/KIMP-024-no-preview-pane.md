# KIMP-024 Provide a seamless editing experience without requiring a separate Markdown preview pane

**Module:** Document Editing · **Depends on:** KIMP-005 · **Status:** Draft. Resolve the open questions with the user before implementing.

KimeruMD has one editing surface. What you see is what's saved, so there's no split source-and-preview view.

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

## Out of scope

- A split source/preview view.

## Open questions

- **OQ-01** Should there be a read-only "View Markdown source" toggle for checking what will be saved? It's useful when debugging clean saves (KIMP-028), but it's a second view.
- **OQ-02** When switching back to a file from the explorer, should the scroll position be restored? (Back and forward navigation restores it: KIMP-035.)
