# ADR-0009: Open folders the browser blocks read-only

**Status:** Accepted
**Carried out:** 2026-12-26 (KIMP-002 HLR-OP-04)
**Date:** 2026-12-26

## Context

`~/.claude` and `~/.copilot` hold Markdown files worth reading in Syntaxless, but Edge and Chrome refuse to open them: "can't open this folder because it contains system files". Chromium blocks every dot-folder directly in the home folder from the File System Access API (`kFileSystemAccessBlockHomeDotFiles`, on by default, in Chromium 159), because a site that can write there can change what other programs run. A web page can't ask for an exception.

## Decision

| | |
|---|---|
| From | Only folders the File System Access API opens |
| To | Also "Open read-only folder", through the browser's folder upload (`<input type="file" webkitdirectory>`). The files sit behind read-only handles, so the explorer, tabs and links work unchanged and every write fails |
| Why | It's the browser's own way to let a user share a folder for reading. It leaves the browser's protection in place, and needs no backend or library |

Options set aside:

| Option | Why not |
|---|---|
| Turn the block off with a browser flag | It removes the protection for every site opened in that browser, not only Syntaxless |
| Read and write through the local Vite server | It adds a backend (ADR-0001), and any program or page that reaches the port could try to use it |
| A link or junction to the folder | The browser follows links before it checks |

## Consequences

- Files in these folders can be read, and copied elsewhere with "Save a copy", but not edited.
- The view is a snapshot: a file changed on disk needs the folder opened again, and the folder isn't restored after a refresh.
- The browser lists every file in the folder and calls it an upload. Syntaxless keeps only Markdown and images, and sends nothing anywhere.
