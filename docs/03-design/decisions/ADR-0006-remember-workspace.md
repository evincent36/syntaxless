# ADR-0006: Remember the workspace in IndexedDB

**Status:** Accepted. Extended by [ADR-0007](ADR-0007-open-files-in-tabs.md): the open tabs are remembered instead of one current file path.
**Carried out:** 2026-12-11 (KIMP-039)
**Date:** 2026-12-11

## Context

Kimeru-MarkDown keeps nothing between sessions except the theme choice ([ADR-0005](ADR-0005-remember-theme-choice.md)). A refresh, or closing and reopening the browser, sends the user back to the start screen to pick the repository folder and file again. KIMP-039 asks for the workspace to come back after both.

Browsers let a page store File System Access handles in IndexedDB (not `localStorage`, which only holds strings). A stored handle keeps its access until the last tab of the origin is closed; after that, `requestPermission()` needs a click, and Chrome and Edge (122+) offer "Allow on every visit" in that prompt ([Chrome docs](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api)).

## Decision

Remember the last workspace in IndexedDB (database `kimerumd`, store `session`, key `workspace`), through the raw IndexedDB API with no added library:

- the folder's directory handle, or the single file's file handle;
- the current file's path in the folder (the open tabs since [ADR-0007](ADR-0007-open-files-in-tabs.md));
- the explorer layout: open or collapsed, width, expanded folders, and the outline panel's open state and width (KIMP-030).

| | |
|---|---|
| From | Nothing kept between sessions except the theme choice |
| To | Also the last workspace's handle, current file path and explorer layout |
| Why | Picking the folder and file again after every refresh is a daily annoyance, and a handle holds no document data |

Document text, unsaved edits and the cursor position are still never stored. A restored file is always read from disk.

## Consequences

- `document-management/session-store.ts` owns the IndexedDB record. Other modules reach it only through the workspace context.
- A refresh restores silently. After the browser was closed, the start screen offers "Reopen *name*", because the permission prompt needs a click.
- If IndexedDB is blocked or fails, Kimeru-MarkDown starts from the start screen as before.
- File > Close folder is added, so the user can return to an empty start screen and forget the workspace.
- With two tabs on different folders, the last change wins.
