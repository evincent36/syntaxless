# ADR-0004: Kimeru-MarkDown's own formatting toolbar instead of Crepe's TopBar

**Status:** Accepted
**Carried out:** 2026-12-11 (KIMP-007)
**Date:** 2026-12-11

## Context

[ADR-0002](ADR-0002-crepe-and-markdown-style.md) chose Crepe because it already provides the toolbars, and KIMP-005 turned Crepe's fixed TopBar on for KIMP-007. Building KIMP-007 showed that the TopBar (Crepe 7.25) can't meet its requirements:

- An item has only an icon, an active check and an action. It can't carry an accessible label, a tooltip or a disabled state (FR-TB-001, DR-TB-03.2).
- The block type dropdown opens on pointer down only, so it can't be used from the keyboard.
- It's drawn inside the editor, so it's hidden with no file open or a read-only file, and sits below the frontmatter Properties block.
- Some items run other commands than the menu and shortcuts (lists toggle instead of switching, code block and headings use `setBlockType`), against "one command, many triggers" (DR-TB-01.3).

KIMP-006 had already built the shared command set the menu runs (`document-editing/editor-commands.ts`), with enabled and active states.

## Decision

| From | To | Why |
|---|---|---|
| Crepe's TopBar, on, inside the editor | Crepe's TopBar **off**. A React toolbar in `document-editing`, built with shadcn and Lucide, under the menu bar across the window | Labels, tooltips with shortcuts, disabled and pressed states, keyboard use, and one place for Undo, Redo, Back and Forward |
| TopBar items with their own commands | Each button runs `runEditorCommand`, and reads its state from `editorCommandState`, like the menu | The toolbar, menu and shortcuts can't drift apart |

Crepe's floating Toolbar stays: it supports labels and shortcuts, and is configured. The rest of ADR-0002 is unchanged: Crepe is still the editor, and no editing or Markdown code is rebuilt. Only the toolbar's chrome is Kimeru-MarkDown's.

## Consequences

- Kimeru-MarkDown owns the toolbar's look, so it matches the menu bar instead of Crepe's theme.
- The editor reports its command state on every change, for the toolbar.
- The Undo and Redo buttons move from a slot in Crepe's TopBar into the toolbar (KIMP-016), and are disabled rather than hidden when the file is read-only.
- A new Crepe TopBar item isn't picked up automatically. A new formatting command gets a toolbar button by adding it to the toolbar's list.
