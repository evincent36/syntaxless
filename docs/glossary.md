# Glossary

The terms used in the code, the UI and the docs. Each term has one meaning. Add a term here before using it in code, and use the same word everywhere.

| Term | Meaning |
|---|---|
| Document | A single Markdown file being edited. It is saved as a `.md` file in UTF-8. |
| Round-trip | Opening Markdown, editing it and saving it again. A correct round-trip changes only what the user edited. |
| Workspace | The folder opened in Syntaxless, with its current file and save status. |
| Read-only folder | A workspace opened through the browser's folder upload, because the browser won't open it for editing (KIMP-002 HLR-OP-04). It shows the files as they were when it was opened. |
| Explorer | The left panel showing the workspace's files and folders as a tree. |
| Current file | Before tabs: the one file shown in the editor. With tabs (KIMP-040) it means the active tab's file. |
| Quick open | The `Ctrl+P` dialog that finds a workspace file by typing part of its name or path, and opens it. |
| Outline | The right panel listing the current file's headings. |
| Tab | One open file, shown in the tab strip above the editor (KIMP-040). Each tab keeps its own editor while it's open. |
| Active tab | The tab whose file is shown in the editor. With tabs, it takes the place of the current file. |
| Preview tab | The one reusable tab that a file clicked in the explorer opens in, shown in italics. Editing or double-clicking makes it a permanent tab. |
| Find bar | The bar at the top of the editor for finding text in the current file (`Ctrl+F`) and replacing it (`Ctrl+H`) (KIMP-032). |
| Saved copy | The current file's text and modified time as last loaded or saved. A save compares against it to write only real changes and to spot external changes. |
| Save status | The current file's state in the status bar: Saved, Unsaved changes, Saving…, Save failed, Changed on disk or Read-only. |
| Save a copy | Writing the current file's Markdown to a new file, chosen in the browser's save dialog or downloaded. The open file is unaffected. |
| Autosave | Saving a tab's file after a pause in its editing, and before switching or closing the tab. |
| External change | A change made to a file on disk by another tool, such as Claude Code, since Syntaxless last loaded or saved it. |
| Fixed style | The one Markdown style Syntaxless writes (`-` bullets, `**bold**`, compact tables and so on), defined in KIMP-018. |
| Preserved source | Milkdown's `preserveSource`: a block the user didn't edit is saved with its original text. Only edited blocks are rewritten (ADR-0002). |
| Clean save | A save that changes only the lines of the blocks the user edited, so `git diff` shows nothing else. |
| Frontmatter | The YAML block between `---` lines at the very top of a file, as in `.claude/rules/*.md`. |
| Properties block | The collapsible block at the top of the editor where a file's frontmatter is shown and edited as text. |
| `@path` import | A Claude Code reference such as `@docs/x.md` that pulls another file into `CLAUDE.md`. Saved exactly as written. |
| Conflict | The current file changed on disk while it had unsaved edits, or no longer exists. Nothing is written until the user chooses in the banner above the editor (KIMP-026). |
| Conflict copy | The user's version saved next to the original as `name.syntaxless-conflict.md` when resolving a conflict. |
| Info string | The text after a code block's opening fence: its language and anything after it, as in ```` ```ts title="a.ts" ````. Saved exactly as written. |
| Block handle | The `+` and drag handle that appear to the left of the block under the pointer (Crepe's BlockEdit feature). |
| Delete block | The command that removes the whole block the selection is in: a table, an image, a code block or Mermaid diagram, a rule, a paragraph and so on (KIMP-041). |
| Unsupported content | Markdown syntax the editor can't show visually. It must be kept unchanged when the document is saved. |
