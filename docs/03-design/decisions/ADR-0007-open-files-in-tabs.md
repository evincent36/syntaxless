# ADR-0007: Open files in tabs

**Status:** Accepted
**Carried out:** 2026-12-11 (KIMP-040)
**Date:** 2026-12-11

## Context

Kimeru-MarkDown was designed to show one file at a time: the one with focus in the explorer, with no tabs (`.claude/rules/frontend.md`, the project scope's Layout, KIMP-025). Switching files saves the file being left and rebuilds the editor, so its undo history and position are lost. Maintaining a repository's docs often means moving between a few files, such as `CLAUDE.md`, a requirements file and a rules file, and the user wants them open together in tabs.

## Decision

Open files in tabs above the editor (KIMP-040):

| | |
|---|---|
| From | One file at a time; the editor shows the explorer's focused file and is rebuilt on every switch |
| To | Several open files, each in a tab with its own Crepe editor kept alive while the tab is open. Clicking in the explorer opens a reusable preview tab; editing or double-clicking makes it permanent |
| Why | Moving between a few files is the common case, and keeping each editor keeps its undo history, cursor and scroll |

The remembered workspace ([ADR-0006](ADR-0006-remember-workspace.md)) stores the open tabs (their paths in order, which was the preview tab, and the active tab) instead of one current file path. It still stores no document text, and reads the old single-path record as one tab.

## Consequences

- The workspace state holds a list of open tabs, each with its own saved copy, save status, conflict and autosave timer. The context still exposes the active tab's file and status, so most components are unchanged.
- One editor per open tab uses more memory. Inactive tabs are hidden, not unmounted; Crepe builds code blocks' CodeMirror only when they're visible.
- The external-change check, the save on blur, and the unload warning cover every tab.
- The agreed requirements that assume one file at a time are updated with KIMP-040; its requirements list them.
- Browser shortcuts for tabs (`Ctrl+W`, `Ctrl+Tab`) belong to the browser, so tab shortcuts use other keys (KIMP-040 OQ-01).
