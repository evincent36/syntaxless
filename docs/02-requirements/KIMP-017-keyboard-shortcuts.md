# KIMP-017 Support standard keyboard shortcuts

**Module:** Document Editing · **Depends on:** KIMP-006 · **Status:** Agreed

One shortcut map is shared by the menu, the toolbar tooltips, the help dialog and the editor's keymaps. The editing shortcuts are defined in `document-editing` (the editor's Milkdown keymaps are set from them), and `src/app/shortcuts.ts` adds the app's own and gives the whole map to the menu and the help dialog. KimeruMD runs in a browser tab, which reserves some shortcuts.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-KS-01 | Provide standard shortcuts for every common command |
| HLR-KS-02 | Work within the browser's reserved shortcuts |
| HLR-KS-03 | Show the shortcuts |

## Detailed and functional requirements

### HLR-KS-01: Provide standard shortcuts for every common command

- **DR-KS-01.1** The shortcut map defines:

  | Area | Shortcuts |
  |---|---|
  | File | Save `Ctrl+S`, Save a copy `Ctrl+Shift+S` (KIMP-004), Open folder `Ctrl+O`, Quick open `Ctrl+P` (KIMP-034), New file `Alt+N` (KIMP-001 OQ-01), New folder `Alt+Shift+N` (KIMP-033), Rename `F2` and Delete `Delete` in the explorer (KIMP-033) |
  | Edit | Undo `Ctrl+Z`, Redo `Ctrl+Y` / `Ctrl+Shift+Z`, Paste as plain text `Ctrl+Shift+V`, Select all `Ctrl+A`, Find `Ctrl+F`, Replace `Ctrl+H`, Next and previous match `F3` / `Shift+F3` (KIMP-032) |
  | Navigate | Go back `Alt+Left`, Go forward `Alt+Right` (KIMP-035), Follow link `Ctrl+click` (KIMP-029) |
  | Inline | Bold `Ctrl+B`, Italic `Ctrl+I`, Strikethrough `Ctrl+Alt+X` (KIMP-009 OQ-02), Inline code `Ctrl+E`, Link `Ctrl+K` |
  | Blocks | Paragraph `Ctrl+Alt+0`, Headings `Ctrl+Alt+1` to `6`, Bulleted list `Ctrl+Shift+8`, Numbered list `Ctrl+Shift+7`, Task list `Ctrl+Shift+9`, Blockquote `Ctrl+Shift+B` (KIMP-015 OQ-02), Code block `Ctrl+Alt+C` |
  | View | Show or hide the explorer `Ctrl+Shift+E` (KIMP-025), Show or hide the outline (KIMP-030, OQ-03), Focus the menu bar `Alt` or `F10` (KIMP-006) |
  | Help | Keyboard shortcuts `Ctrl+/` |

- **DR-KS-01.2** Each command's shortcut is defined once, in the shortcut map.
- **DR-KS-01.3** Shortcuts of features that aren't built yet (Go back and Go forward, KIMP-035; Follow link, KIMP-029) are added to the map by those features (KIMP-006 OQ-03). Find, Replace and next and previous match came with KIMP-032, with `Ctrl+Alt+Enter` for Replace all in the find bar.

### HLR-KS-02: Work within the browser's reserved shortcuts

- **DR-KS-02.1** Shortcuts KimeruMD handles call `preventDefault`, so the browser's own action (for example "Save page" or "Open file") doesn't run.
- **DR-KS-02.2** Shortcuts the browser doesn't let a page override (`Ctrl+N`, `Ctrl+T`, `Ctrl+W`, `Ctrl+Tab`) aren't used.
- **DR-KS-02.3** Shortcuts that also have a browser meaning (`Ctrl+P` print, `Ctrl+H` history, `Ctrl+F` find, `Alt+Left` back) are checked in Edge and Chrome during implementation. `Alt+Left` and `Alt+Right` work through the browser's own history (KIMP-035), so they don't need overriding.

### HLR-KS-03: Show the shortcuts

- **DR-KS-03.1** Help > Keyboard shortcuts (`Ctrl+/`) opens a dialog listing every shortcut, grouped as above.
- **DR-KS-03.2** Menu items and toolbar tooltips show their shortcut from the same map. The formatting toolbar's and floating toolbar's tooltips read it too (KIMP-007 FR-TB-001, DR-TB-02.1).

## Out of scope

- Customising shortcuts.
- macOS `Cmd` variants (KimeruMD is used on Windows). See OQ-01.
- Shortcuts for the outline, which come with KIMP-030 (OQ-03).

## Verification

The map is `src/lib/shortcut.ts`'s `Shortcut` (keys written as Milkdown writes them, such as `Mod-Alt-x`), defined per module: `document-management/shortcuts.ts` (workspace and explorer), `document-editing/shortcuts.ts` (the editor; `configureShortcuts` sets Milkdown's keymaps from it, and KimeruMD's list and link keymaps use it) and `src/app/shortcuts.ts` (the app shell's, the merged map and the help dialog's groups). Labels are made from the keys, so a menu item, a tooltip and the dialog can't disagree with the binding. The app shell handles its shortcuts on `window` in the capture phase and calls `preventDefault`; editor shortcuts are Milkdown's keymaps, which do the same when they apply.

Tests are in `KimeruMD-WebApp/`: `src/app/shortcuts.test.ts`, `src/modules/markdown-processing/menu-commands.test.ts`, `src/app/app-menu.test.tsx` and `tests/e2e/menu.spec.ts`. Each shortcut's own behaviour is tested by its feature (KIMP-003, 004, 008 to 016, 025, 033, 034).

| Requirement | How |
|---|---|
| DR-KS-01.1 | `shortcuts.test.ts` "has the shortcuts in KIMP-017's table", "gives each key to one command only" |
| DR-KS-01.2 | `menu-commands.test.ts` "binds each Milkdown shortcut to the keys in the map", "a menu command does what its shortcut does" (pressed from the map's keys); `shortcuts.test.ts` "shows keys as Ctrl, Alt, Shift and the key…" |
| DR-KS-01.3 | KIMP-032's shortcuts are in the map and the help dialog (`shortcuts.test.ts`, `app-menu.test.tsx` "Ctrl+F, Ctrl+H, F3 and Shift+F3 work the find bar…"). None of KIMP-029 or 035 is in the map yet |
| DR-KS-02.1 | `app-menu.test.tsx` "Ctrl+/ shows every shortcut…", "Ctrl+O opens a folder and never the browser's Open file dialog" (`defaultPrevented`); `quick-open.test.tsx` and `save-a-copy.test.tsx` for `Ctrl+P` and `Ctrl+Shift+S`; KIMP-003 for `Ctrl+S` |
| DR-KS-02.2 | `shortcuts.test.ts` "uses none of the keys the browser keeps for itself" |
| DR-KS-02.3 | `menu.spec.ts` "Ctrl+/ shows the shortcuts, and Ctrl+P opens Quick open, not Print". Checked in Playwright's Chromium, and in the installed Microsoft Edge on 2026-12-11 (`menu.spec.ts` and `quick-open.spec.ts`, all passing): `Ctrl+P` opens Quick open and no Print dialog, `Ctrl+/`, `Alt` and `F10` reach the page. `Ctrl+O` is checked in jsdom (`defaultPrevented`) only. `Ctrl+F`, `Ctrl+H`, `F3` and `Shift+F3`: `find-replace.spec.ts` (the find bar opens, the page doesn't navigate to History, and CodeMirror's own search panel doesn't open in a code block), and `defaultPrevented` in `app-menu.test.tsx`; also run in the installed Microsoft Edge on 2026-12-11, all passing. `Alt+Left` comes with KIMP-035 |
| DR-KS-03.1 | `app-menu.test.tsx` "Ctrl+/ shows every shortcut, grouped"; `shortcuts.test.ts` "lists every shortcut in the help dialog's groups" |
| DR-KS-03.2 | `app-menu.test.tsx` "lists each menu's items with their shortcuts"; the Collapse explorer and Save a copy tooltips read the map; `formatting-toolbar.test.tsx` "shows the groups in order, each button labelled, with its shortcut in the tooltip" and "labels the floating toolbar's buttons…" |

## Open questions

- **OQ-01 Decided (2026-12-11):** Windows only. `Cmd` is accepted where `Ctrl` is (Milkdown's `Mod`), but isn't tested on a Mac, and labels show `Ctrl`.
- **OQ-02 Decided (2026-12-09):** yes; added as KIMP-034 with `Ctrl+P`.
- **OQ-03 Decided (2026-12-11):** the explorer keeps `Ctrl+Shift+E` (KIMP-025). The outline's toggle and its shortcut are decided with KIMP-030.
