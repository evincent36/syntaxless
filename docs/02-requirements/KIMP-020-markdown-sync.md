# KIMP-020 Synchronize visual document changes with the underlying Markdown representation

**Module:** Markdown Processing · **Depends on:** KIMP-018, KIMP-019 · **Status:** Agreed

The editor's document is the source of truth while editing. Markdown is generated from it whenever it's needed: autosave, `Ctrl+S` and "Save a copy". The outline (KIMP-030) reads its headings from the document itself.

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

## Verification

Tests are in `KimeruMD-WebApp/src/modules/`: `markdown-processing/markdown-sync.test.ts` (the editor built with `createEditor`, in jsdom), `document-editing/editor.test.tsx` (the editor component) and the app tests in `KimeruMD-WebApp/src/app/`.

| Requirement | How |
|---|---|
| DR-SY-01.1 | By design: `EditorHandle.getMarkdown()`, exported from `document-editing/index.ts`, is what saving, autosave and "Save a copy" call. `editor.test.tsx` "reports an edit, and getMarkdown has it", "gives back the file unchanged when nothing was edited" |
| FR-SY-001 | `markdown-sync.test.ts` "reflects the last keystroke at once": the Markdown is checked after every character, with no wait |
| DR-SY-01.2 | `markdown-sync.test.ts` "generates Markdown without changing the cursor, selection or undo history": the editor state is the same object before and after. Generating doesn't touch the DOM, so the scroll position can't change; KIMP-031's `autosave-and-changes.spec.ts` checks the cursor and undo after a real autosave |
| DR-SY-01.3 | `markdown-sync.test.ts` "generates Markdown for a typical repository doc in under 50 ms" (the project scope, with an edit, in jsdom) |
| DR-SY-02.1 | `editor.test.tsx` "reports an edit"; autosave and the save status listen to it (KIMP-031 and KIMP-003 tests). The outline (KIMP-030) reads its headings on the same signal: `outline.test.tsx` "updates after an edit…" |
| DR-SY-02.2 | `editor.test.tsx` "does not report loading or reloading a file as an edit"; KIMP-031 "never writes an untouched file" and KIMP-026 "reloads a file with no unsaved edits, with a note, without writing" |

## Open questions

None yet.
