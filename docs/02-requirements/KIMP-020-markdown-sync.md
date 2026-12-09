# KIMP-020 Synchronize visual document changes with the underlying Markdown representation

**Module:** Markdown Processing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Draft. Resolve the open questions with the user before implementing.

The editor's document is the source of truth while editing. Markdown is generated from it whenever it's needed: autosave, `Ctrl+S`, "Save a copy", and the outline.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-SY-01 | Make the current Markdown available on demand |
| HLR-SY-02 | Tell other parts of the app when the document changes |

## Detailed and functional requirements

### HLR-SY-01: Make the current Markdown available on demand

- **DR-SY-01.1** Document Management can ask Document Editing for the current Markdown at any time, through its `index.ts`.
  - **FR-SY-001** The Markdown returned always reflects every edit made so far, including the last keystroke.
- **DR-SY-01.2** Generating Markdown has no side effects on the editor: the cursor, selection, scroll position and undo history don't change.
- **DR-SY-01.3** Generating Markdown for a typical repository doc takes under 50 ms, so autosave can't be felt while typing.

### HLR-SY-02: Tell other parts of the app when the document changes

- **DR-SY-02.1** The editor reports a "content changed" signal on every edit, which autosave (KIMP-031), the save status (KIMP-003) and the outline (KIMP-030) listen to.
- **DR-SY-02.2** Loading a file, or reloading it after an external change, doesn't count as a user edit and doesn't trigger autosave.

## Out of scope

- A live Markdown source view (KIMP-024).

## Open questions

None yet.
