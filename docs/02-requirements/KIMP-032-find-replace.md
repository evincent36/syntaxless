# KIMP-032 Find and replace in the current file

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-016 · **Status:** Agreed

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-FR-01 | Find text in the current file |
| HLR-FR-02 | Replace matches |

## Detailed and functional requirements

### HLR-FR-01: Find text in the current file

- **DR-FR-01.1** `Ctrl+F` (and Edit > Find) opens a find bar at the top of the editor, pre-filled with the selected text. With the bar already open, it selects the bar's search text.
  - **FR-FR-001** All matches are highlighted, the current match is scrolled into view and the bar shows "3 of 12" ("No results" when there are none). Typing in the bar searches as you type, starting from the cursor.
  - **FR-FR-002** Enter or `F3` goes to the next match, and `Shift+Enter` or `Shift+F3` to the previous one. Searching wraps around the end of the file.
  - **FR-FR-003** Toggles for match case, whole word and regular expression. An invalid regular expression shows "Invalid regular expression" and finds nothing.
- **DR-FR-01.2** Find searches the text as displayed, not the Markdown syntax (searching `bold` finds **bold**, and `**` finds nothing in formatted text). Code blocks, frontmatter and raw blocks are searched too.
  - **FR-FR-007** A match stays inside one block and doesn't run across an image, a line break or inline HTML.
  - **FR-FR-008** Matches in the document text and in code blocks are highlighted. The frontmatter (Properties block) and HTML shown raw are plain text fields that can't show highlights: their matches are counted, and when one is the current match its field is marked and scrolled into view and the match is selected in it (OQ-02). Inline HTML is marked as a whole.
- **DR-FR-01.3** Escape closes the bar, clears the highlights and returns focus to the editor at the current match (selected), or to the field holding it.

### HLR-FR-02: Replace matches

- **DR-FR-02.1** `Ctrl+H` (and Edit > Replace) opens the bar with a replace field.
  - **FR-FR-004** "Replace" replaces the current match and moves to the next one. "Replace all" replaces every match.
  - **FR-FR-005** Replacing keeps the formatting of the matched text (replacing inside bold text stays bold). A match that spans formatting takes the formatting of its first character.
  - **FR-FR-006** "Replace all" is a single undo step (KIMP-016).
  - **FR-FR-009** Matches in the frontmatter are found but not replaced, so every replacement can be undone with `Ctrl+Z` (OQ-03). "Replace" skips them, and the bar says how many were left, such as "2 in Properties not replaced".
  - **FR-FR-010** Replace is disabled when the file is read-only.
- **DR-FR-02.2** With regular expressions on, `$1`-style groups (`$1` to `$99`, `$&` for the whole match, `$$` for a `$`) can be used in the replacement. Without regular expressions the replacement is used as typed.
- **DR-FR-02.3** A replacement changes only the blocks it touches, so the save changes only their lines (ADR-0002).

## Out of scope

- Searching across all files in the workspace. See OQ-01.
- Replacing in the frontmatter (OQ-03).

## Design

Milkdown has no find and replace, so it's written in `document-editing` on Milkdown's ProseMirror (OQ-04):

- `find-replace.ts`: matching (case, whole word, regular expression, `$1` expansion), a ProseMirror plugin holding the document's matches and the current one, with decorations for the highlights, and the commands. Each replacement is one transaction, so Replace all is one undo step. A replacement takes the marks of the match's first character.
- Code blocks are textblocks, so they're searched like text, but Crepe shows them in CodeMirror, which ignores ProseMirror's decorations. A small CodeMirror extension, added through Crepe's CodeMirror feature config, shows the highlights the plugin sends each block. Crepe builds a block's CodeMirror only when it scrolls into view, and the extension asks for its highlights when it starts.
- HTML shown raw (KIMP-023) is searched in each node's raw value. Its node is marked, and the current match is selected in an HTML block's textarea.
- `find-controller.ts`: the bar's state outside React. The frontmatter's matches are found here and come first in the count, because the Properties block is above the document.
- `find-bar.tsx`: the bar, sticky at the top of the editor's scroll area. The app shell handles `Ctrl+F`, `Ctrl+H`, `F3` and `Shift+F3`, so they work with the focus anywhere and never reach the browser or a code block's own CodeMirror search.

The find bar belongs to the editor, so it closes when another file opens or the file reloads after an external change.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/find-replace.test.ts` (matching and round-trips, jsdom), `src/modules/document-editing/find-bar.test.tsx` (the bar in the Editor, jsdom), `src/app/app-menu.test.tsx` (menu and shortcuts) and `tests/e2e/find-replace.spec.ts` (Playwright's Chromium, and the installed Microsoft Edge on 2026-12-11).

| Requirement | How |
|---|---|
| DR-FR-01.1 | `find-replace.spec.ts` "Ctrl+F opens the bar with the selected text…", "Ctrl+F in a code block opens Kimeru-MarkDown's find bar…"; `app-menu.test.tsx` "Edit > Find and Replace…", "Ctrl+F, Ctrl+H, F3 and Shift+F3 work the find bar…"; `find-bar.test.tsx` "opens with the focus in the search field…" |
| FR-FR-001 | `find-bar.test.tsx` "opens with the focus in the search field, and counts…", "shows the toggles, No results…"; `find-replace.spec.ts` "Ctrl+F opens the bar…", "Enter, F3 and Shift+F3 step through the matches, scrolling to them…" |
| FR-FR-002 | `find-bar.test.tsx` "steps with Enter and Shift+Enter, wrapping round…"; `find-replace.spec.ts` "Enter, F3 and Shift+F3 step through the matches…" |
| FR-FR-003 | `find-replace.test.ts` "matching": case, whole word, regular expression, invalid pattern; `find-bar.test.tsx` "shows the toggles, No results and an invalid regular expression" |
| DR-FR-01.2, FR-FR-007 | `find-replace.test.ts` "find in the text as displayed": formatted text without its syntax, code blocks and HTML, not across an image, a hard break or inline HTML |
| FR-FR-008 | `find-replace.spec.ts` "Ctrl+F opens the bar… highlights text and code blocks", "Enter, F3 and Shift+F3…" (the code block's and the HTML block's current match, the Properties block marked), "typing in a code block while the bar is open updates its highlights"; `find-bar.test.tsx` "steps with Enter… selects a frontmatter match in its field" |
| DR-FR-01.3 | `find-bar.test.tsx` "replaces in the document but not the frontmatter, and Escape clears the highlights…" (focus to the frontmatter field); `find-replace.spec.ts` "Escape closes the bar, clears the highlights and selects the current match in the editor", "Ctrl+H opens the replace field…" (Escape after Replace all) |
| DR-FR-02.1 | `find-bar.test.tsx` "Ctrl+H on an open find bar shows the replace field"; `find-replace.spec.ts` "Ctrl+H opens the replace field, not the browser's History…" |
| FR-FR-004 | `find-replace.test.ts` "replaces the current match and moves to the next one", "wraps round to the first match after replacing the last"; `find-bar.test.tsx` "replaces in the document…"; `find-replace.spec.ts` "Ctrl+H opens the replace field…" |
| FR-FR-005 | `find-replace.test.ts` "keeps the formatting of the matched text", "takes the formatting of the first character…"; `find-replace.spec.ts` "…Replace keeps bold…" |
| FR-FR-006 | `find-replace.test.ts` "Replace all is a single undo step", and on every fixture "Replace all keeps every block without a match, and undo gives the file back"; `find-replace.spec.ts` "…Replace all is one undo step" |
| FR-FR-009 | `find-bar.test.tsx` "replaces in the document but not the frontmatter…", "Replace from a frontmatter match moves to the first match in the document"; `find-replace.spec.ts` "Ctrl+H opens the replace field…" (the note, and the frontmatter kept in the saved file) |
| FR-FR-010 | `find-replace.test.ts` "does nothing in a read-only file"; `find-bar.test.tsx` "disables Replace in a read-only file" |
| DR-FR-02.2 | `find-replace.test.ts` "expands $1, $& and $$…", "uses $1-style groups with regular expressions on" |
| DR-FR-02.3 | `find-replace.test.ts` "changes only the blocks with matches", and on every fixture "Replace all keeps every block without a match…". Replacing in every block of a file needed the KIMP-028 framing fix (`file-framing.ts`) |

## Open questions

- **OQ-01 Decided (2026-12-11):** a workspace-wide search may come later. It's listed in the project scope's future considerations, with no feature yet.
- **OQ-02 Decided (2026-12-11):** frontmatter and raw HTML fields are searched: their matches are counted and selected when current, but not all highlighted.
- **OQ-03 Decided (2026-12-11):** frontmatter matches are found but not replaced, because frontmatter is outside the editor's undo history (KIMP-016 DR-UR-01.5).
- **OQ-04 Decided (2026-12-11):** written on Milkdown's ProseMirror, with no new library. Milkdown has no find and replace, and `prosemirror-search` wouldn't cover code blocks, raw HTML or the frontmatter.
