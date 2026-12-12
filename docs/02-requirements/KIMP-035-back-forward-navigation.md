# KIMP-035 Back and forward navigation

**Module:** Document Editing · **Depends on:** KIMP-029, KIMP-034 · **Status:** Agreed

Following links between docs (KIMP-029) is only half useful without a way back. There is one history for the whole window, not one per tab (OQ-01): going back switches to the file's tab, or reopens the file if its tab was closed (KIMP-040).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-NV-01 | Keep a navigation history for the session |
| HLR-NV-02 | Go back and forward |

## Detailed and functional requirements

### HLR-NV-01: Keep a navigation history for the session

- **DR-NV-01.1** Every change of the active tab's file adds a history entry: explorer selection, followed links (KIMP-029), Quick open (KIMP-034), new files (KIMP-001) and switching tabs (KIMP-040).
  - **FR-NV-001** Each entry records the file and the cursor and scroll position it was left at, so going back returns to the same place.
  - **FR-NV-002** Arrow-key browsing in the explorer, and cycling tabs with `Alt+PgDn` and `Alt+PgUp`, add only the file the user settles on (KIMP-025 FR-XP-005, OQ-02).
  - **FR-NV-003** Closing a tab doesn't remove its entries. Renaming a file or folder (KIMP-033) updates its entries' paths.
- **DR-NV-01.2** History is kept in the browser's session history (History API), so the browser's own Back and Forward buttons and mouse side buttons work too.
- **DR-NV-01.3** History is cleared when another folder is opened, and isn't kept after the app is closed or reloaded: the browser's entries from before then do nothing.

### HLR-NV-02: Go back and forward

- **DR-NV-02.1** `Alt+Left` goes back and `Alt+Right` goes forward, also from Back and Forward buttons at the left end of the formatting toolbar (OQ-04) and the View menu (Go back, Go forward).
- **DR-NV-02.2** Going back or forward autosaves the active tab first (KIMP-031), then activates the target file's tab, or opens the file in the preview tab if it has none (KIMP-040). Either way the entry's position is restored.
- **DR-NV-02.3** An entry for a file that no longer exists is skipped, with a brief notice.
- **DR-NV-02.4** KimeruMD's Back (`Alt+Left`, the button and the menu) is disabled at the first entry, so it never leaves KimeruMD. The browser's own Back button can still leave the page from there (OQ-03).

## Design

The history needs the tabs and the files, so it's in `document-management`:

- `navigation-history.ts`: `NavigationHistory` holds the entries and the current one. `SessionNavigation` mirrors it in the browser's session history: each entry is a `pushState` entry whose state names the history and the entry's index, and the first replaces the page's own entry. Going back calls `history.back()`; every move, from KimeruMD's controls or the browser's, arrives as `popstate`. Entries of an earlier history (before a reload or another folder) carry another name and are ignored. The URL never changes.
- `workspace-context.tsx`: `setActive` adds an entry whenever the active tab's file changes, and, for tab cycling, only after the user settles (`SETTLE_DELAY_MS`, as the explorer). The current entry's file position is read from its editor before the tab changes or the preview tab's file is replaced. A move activates the file's tab and restores the position (`setViewState`), or opens it in the preview tab with the position applied when the editor is ready.
- `navigation-buttons.tsx`: the toolbar's Back and Forward; `App.tsx` handles `Alt+Left` and `Alt+Right`, so the browser never gets them.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/document-management/navigation-history.test.ts` (the entries), `src/modules/document-management/follow-links-and-history.test.tsx` (the workspace, through jsdom's session history and `popstate`), `src/app/app-menu.test.tsx` (the View menu) and `tests/e2e/follow-links.spec.ts` (Playwright's Chromium, and the installed Microsoft Edge on 2026-12-11).

| Requirement | How |
|---|---|
| DR-NV-01.1 | `navigation-history.test.ts` "adds an entry for each file…"; `follow-links-and-history.test.tsx` "goes back and forward through followed links and opened files…", "switching to an open tab adds an entry…" |
| FR-NV-001 | `follow-links-and-history.test.tsx` "goes back and forward… each where it was left", "switching to an open tab… restores that tab's place"; `follow-links.spec.ts` "Ctrl+click follows a link…; Alt+Left and Alt+Right go back and forward to the same place" (scroll position compared) |
| FR-NV-002 | `follow-links-and-history.test.tsx` "cycling through tabs adds only the tab settled on". Arrow keys in the explorer open only the settled file (KIMP-025 FR-XP-005), so they add only it |
| FR-NV-003 | `follow-links-and-history.test.tsx` "a closed tab's file is reopened by going back", "a renamed file keeps its entries"; `navigation-history.test.ts` "a renamed file or folder updates its entries" |
| DR-NV-01.2 | `follow-links.spec.ts` "the toolbar buttons and the browser's own Back and Forward move through the same history" (`page.goBack()` and `page.goForward()`). Mouse side buttons are the browser's Back and Forward |
| DR-NV-01.3 | `follow-links-and-history.test.tsx` "another folder starts a new history"; `navigation-history.test.ts` "a file opened after going back drops the entries ahead". After a reload, earlier entries are ignored by their history's name (`SessionNavigation`) |
| DR-NV-02.1 | `follow-links.spec.ts` "Ctrl+click follows…; Alt+Left and Alt+Right…", "the toolbar buttons…"; `app-menu.test.tsx` "lists each menu's items with their shortcuts" (View > Go back, Go forward) |
| DR-NV-02.2 | `follow-links-and-history.test.tsx` "goes back and forward…" (the preview tab reopens the file), "switching to an open tab…" (its tab activated). Autosave before switching is the tabs' own (KIMP-040 DR-TS-04.1) |
| DR-NV-02.3 | `follow-links-and-history.test.tsx` "a file that no longer exists is skipped, with a notice", "a deleted file with nothing beyond it leaves the user where they were" |
| DR-NV-02.4 | `follow-links.spec.ts` "the toolbar buttons…" (Back disabled and `Alt+Left` staying in the app at the first entry). Manual check still to do: in Edge, with a folder open and one file shown, `Alt+Left` and the mouse's back button; `Alt+Left` must stay in KimeruMD |

## Out of scope

- A visible list of recent files (Quick open covers this).

## Open questions

- **OQ-01 Decided (2026-12-11):** one history for the whole window, as in VS Code, not one per tab. The browser's History API (DR-NV-01.2) gives the page a single history, so the browser's buttons can drive only one; followed links share the preview tab with explorer clicks (KIMP-040 OQ-04), so a per-tab history would mix them; and a window-wide history can reopen a closed file at its position, which KIMP-024 DR-SE-02.3 leaves to Back and Forward. The cost: there's no "back within this tab only", so with several tabs open, going back may switch tabs.
- **OQ-02 Decided (2026-12-11):** cycling tabs with `Alt+PgDn` and `Alt+PgUp` adds only the tab the user settles on, as arrow-key browsing in the explorer does (FR-NV-002). Clicking a tab adds one entry.
- **OQ-03 Decided (2026-12-11):** a page can't reliably stop the browser's own Back button from leaving it: browsers skip history entries a page adds without a click. So only KimeruMD's own Back stops at the first entry. Leaving loses nothing: autosave has saved the tabs and session restore (KIMP-039) reopens them.
- **OQ-04 Decided (2026-12-11):** the Back and Forward buttons go at the left end of the formatting toolbar, before Undo and Redo.
