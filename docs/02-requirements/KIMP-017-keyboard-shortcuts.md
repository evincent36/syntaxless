# KIMP-017 Support standard keyboard shortcuts

**Module:** Document Editing · **Depends on:** KIMP-006 · **Status:** Draft. Resolve the open questions with the user before implementing.

One shortcut map (`src/app/shortcuts.ts`) is shared by the menu, the toolbar tooltips and the help dialog. KimeruMD runs in a browser tab, which reserves some shortcuts.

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
  | File | Save `Ctrl+S`, Open folder `Ctrl+O` (with no folder open) or Quick open (see OQ-02), New file (see KIMP-001 OQ-01) |
  | Edit | Undo `Ctrl+Z`, Redo `Ctrl+Y` / `Ctrl+Shift+Z`, Paste as plain text `Ctrl+Shift+V`, Select all `Ctrl+A` |
  | Inline | Bold `Ctrl+B`, Italic `Ctrl+I`, Strikethrough `Ctrl+Shift+X`, Inline code `Ctrl+E`, Link `Ctrl+K` |
  | Blocks | Paragraph `Ctrl+Alt+0`, Headings `Ctrl+Alt+1` to `6`, Bulleted list `Ctrl+Shift+8`, Numbered list `Ctrl+Shift+7`, Task list `Ctrl+Shift+9`, Blockquote `Ctrl+Shift+.`, Code block `Ctrl+Alt+C` |
  | View | Toggle explorer and Toggle outline (see OQ-03), Focus explorer `Ctrl+Shift+E` |
  | Help | Keyboard shortcuts `Ctrl+/` |

- **DR-KS-01.2** Each command's shortcut is defined once, in the shortcut map.

### HLR-KS-02: Work within the browser's reserved shortcuts

- **DR-KS-02.1** Shortcuts KimeruMD handles call `preventDefault`, so the browser's own action (for example "Save page" or "Open file") doesn't run.
- **DR-KS-02.2** Shortcuts the browser doesn't let a page override (`Ctrl+N`, `Ctrl+T`, `Ctrl+W`, `Ctrl+Tab`) aren't used.

### HLR-KS-03: Show the shortcuts

- **DR-KS-03.1** Help > Keyboard shortcuts (`Ctrl+/`) opens a dialog listing every shortcut, grouped as above.
- **DR-KS-03.2** Menu items and toolbar tooltips show their shortcut from the same map.

## Out of scope

- Customising shortcuts.
- macOS `Cmd` variants (KimeruMD is used on Windows). See OQ-01.

## Open questions

- **OQ-01** Windows only, or should `Cmd` work on a Mac too? Supporting both is cheap if decided early.
- **OQ-02** Is a "Quick open" file search (like VS Code's `Ctrl+P`) wanted? The explorer's filter box may be enough.
- **OQ-03** `Ctrl+B` is bold, so the explorer toggle can't use VS Code's `Ctrl+B`. Which shortcuts should toggle the explorer and the outline? A suggestion is `Ctrl+Alt+B` and `Ctrl+Alt+O`.
