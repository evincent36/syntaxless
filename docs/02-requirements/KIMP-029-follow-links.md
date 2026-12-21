# KIMP-029 Follow relative links between Markdown files

**Module:** Document Editing · **Depends on:** KIMP-012, KIMP-025 · **Status:** Agreed

Repository docs link to each other constantly (for example `[ADR-0001](../decisions/ADR-0001-client-side-web-app.md)`). Following those links should work like it does on GitHub.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-FL-01 | Open linked workspace files |
| HLR-FL-02 | Jump to headings |
| HLR-FL-03 | Handle external and broken links |

## Detailed and functional requirements

### HLR-FL-01: Open linked workspace files

- **DR-FL-01.1** `Ctrl+click` on a link, or "Open" in the link popover (KIMP-012), follows it. A plain click only places the cursor, so links can still be edited.
- **DR-FL-01.5** KIMP-029 adds the "Open" action to Crepe's link popover (KIMP-012 OQ-04), and makes its relative URLs clickable.
- **DR-FL-01.6** The link popover's URL field suggests the workspace's Markdown files, as paths relative to the current file, as a path is typed (KIMP-012 OQ-01).
- **DR-FL-01.2** A relative link to a Markdown file in the workspace makes that file the current file: autosave the current file, focus the target in the explorer (expanding its folders) and load it in the preview tab, or activate its tab if it has one (KIMP-040 OQ-04).
  - **FR-FL-001** Paths are resolved relative to the current file. Paths starting with `/` are resolved from the workspace root.
  - **FR-FL-002** URL-encoded characters (for example `%20`) are decoded.
  - **FR-FL-003** A link to a folder opens the folder's `README.md` if it has one; otherwise the folder is expanded and selected in the explorer (OQ-02).
  - **FR-FL-004** A link to a workspace file that isn't Markdown shows "Can't open name: only Markdown files open in Kimeru-MarkDown" and changes nothing (OQ-02).
- **DR-FL-01.3** `@path` references in `CLAUDE.md` follow the same rules (KIMP-027).
- **DR-FL-01.4** Each followed link adds a navigation history entry, so `Alt+Left` returns to the previous file (KIMP-035).

### HLR-FL-02: Jump to headings

- **DR-FL-02.1** A link with a `#heading` fragment scrolls to that heading after opening the file. A link with only `#heading` scrolls within the current file.
- **DR-FL-02.2** Fragments are matched using GitHub's heading-anchor rules (lowercase, spaces become `-`, punctuation removed).

### HLR-FL-03: Handle external and broken links

- **DR-FL-03.1** `http(s)` and `mailto:` links open in a new browser tab.
- **DR-FL-03.2** A link to a missing file or heading shows a message ("Not found: path"). A missing file changes nothing; a missing heading in another file opens that file at the top, as GitHub does (OQ-03).
- **DR-FL-03.3** A link outside the workspace shows a message that it can't be opened.

## Design

Milkdown has no link following, so it's split between the two modules that know each half:

- `document-editing/follow-links.ts`: a ProseMirror plugin whose click handler takes `Ctrl+click` (or `Cmd+click`) on a link or an `@path` import and hands its URL or path to the workspace; GitHub's heading anchors and scrolling to a heading. It also fills a `<datalist>` for Crepe's URL field when the field gets the focus, so the browser shows the suggestions.
- `document-editing/link-commands.ts`: Crepe's link popover gets an Open button, put in after Crepe mounts the popover, and a click on a relative URL in it follows the link.
- `document-management/link-target.ts`: resolving a URL against the current file, `README.md` for a folder, and the suggestions as relative paths.
- `document-management/workspace-context.tsx`: `followLink` checks the tree, then the disk, and opens the file in the preview tab or activates its tab. A heading in a file not open yet is scrolled to by its editor once it's ready (`OpenFile.heading`), and the editor reports a missing one.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/document-management/link-target.test.ts` (resolving), `src/modules/markdown-processing/follow-links.test.ts` (the editor: clicks, anchors, suggestions, document unchanged; jsdom), `src/modules/document-management/follow-links-and-history.test.tsx` (the workspace against the in-memory file system) and `tests/e2e/follow-links.spec.ts` (Playwright's Chromium, and the installed Microsoft Edge on 2026-12-11), with `tests/e2e/links.spec.ts` for the popover's relative URL.

| Requirement | How |
|---|---|
| DR-FL-01.1 | `follow-links.test.ts` "a link's URL, with Ctrl or Cmd; a plain click only places the cursor"; `follow-links.spec.ts` "Ctrl+click follows a link to its heading…" (a plain click first) |
| DR-FL-01.2 | `follow-links-and-history.test.tsx` "opens a relative link's file in the preview tab…", "activates the file's tab if it has one…"; `follow-links.spec.ts` "Ctrl+click follows a link…" (one preview tab, the file selected in the explorer, the guide file unchanged on disk) |
| FR-FL-001, FR-FL-002 | `link-target.test.ts` "resolves a relative path…", "resolves a path starting with /…", "decodes URL-encoded characters" |
| FR-FL-003 | `follow-links-and-history.test.tsx` "a link to a folder opens its README, or selects a folder without one"; `link-target.test.ts` "readmeOf". The explorer's selection of the folder is the same reveal as for the active file (KIMP-025 DR-XP-02.2) |
| FR-FL-004 | `follow-links-and-history.test.tsx` "a file that isn't Markdown says it can't be opened" |
| DR-FL-01.3 | `follow-links.test.ts` "an @path import, without its @; not in code"; `follow-links-and-history.test.tsx` "follows @path imports from CLAUDE.md…"; `follow-links.spec.ts` "Ctrl+click on an @path import in CLAUDE.md opens it" |
| DR-FL-01.4 | KIMP-035's tests: `follow-links-and-history.test.tsx` "goes back and forward through followed links…"; `follow-links.spec.ts` "Ctrl+click follows a link…; Alt+Left and Alt+Right…" |
| DR-FL-01.5 | `follow-links.spec.ts` "the popover's Open button and its relative URL follow the link"; `links.spec.ts` "a relative URL in the popover is followed in Kimeru-MarkDown, not in a browser tab" |
| DR-FL-01.6 | `follow-links.test.ts` "fills a datalist for the URL field…"; `link-target.test.ts` "linkSuggestions"; `follow-links.spec.ts` "the URL field suggests workspace files" |
| DR-FL-02.1 | `follow-links.test.ts` "scrolling to a heading puts the cursor there and leaves the document as it was"; `follow-links-and-history.test.tsx` "a heading in the current file scrolls there"; `follow-links.spec.ts` "Ctrl+click follows a link to its heading…" (the heading at the top), "a heading in the same file…" |
| DR-FL-02.2 | `follow-links.test.ts` "anchors follow GitHub's rules", "repeated headings get -1, -2; case is ignored" |
| DR-FL-03.1 | `follow-links-and-history.test.tsx` "web and mail links open in a new browser tab"; `follow-links.spec.ts` "a web link opens in a new browser tab" |
| DR-FL-03.2 | `follow-links-and-history.test.tsx` "a missing file or heading says so and changes nothing", "a missing heading in a file with a tab says so"; `follow-links.spec.ts` "a heading in the same file, and a missing file" |
| DR-FL-03.3 | `follow-links-and-history.test.tsx` "a link outside the workspace says it can't be opened"; `link-target.test.ts` "anything outside the workspace can't be opened" |
| Document unchanged | `follow-links.test.ts` compares the saved text in full after following and scrolling; `follow-links.spec.ts` compares the file on disk, text and modified time |

## Out of scope

- Updating links automatically when files are renamed.
- A list of backlinks to the current file.

## Open questions

- **OQ-01 Decided (2026-12-09):** yes; added as KIMP-035.
- **OQ-02 Decided (2026-12-11):** the explorer lists only Markdown files, so a link to another kind of file shows a message instead of opening it, and a link to a folder opens its `README.md`, as GitHub shows it, or selects the folder in the explorer if it has none.
- **OQ-03 Decided (2026-12-11):** whether a heading exists is known only once the file is loaded, so a link to a missing heading in another file opens the file at the top with the "Not found" message. A missing heading in the current file changes nothing.
