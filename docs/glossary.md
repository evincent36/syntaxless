# Glossary

The terms used in the code, the UI and the docs. Each term has one meaning. Add a term here before using it in code, and use the same word everywhere.

| Term | Meaning |
|---|---|
| Document | A single Markdown file being edited. It is saved as a `.md` file in UTF-8. |
| Round-trip | Opening Markdown, editing it and saving it again. A correct round-trip changes only what the user edited. |
| Workspace | The folder opened in KimeruMD, with its current file and save status. |
| Explorer | The left panel showing the workspace's files and folders as a tree. |
| Current file | The one file shown in the editor: the file that has focus in the explorer. |
| Outline | The right panel listing the current file's headings. |
| Autosave | Saving the current file after a pause in editing and before switching files. |
| External change | A change made to a file on disk by another tool, such as Claude Code, since KimeruMD last loaded or saved it. |
| Fixed style | The one Markdown style KimeruMD writes (`-` bullets, `**bold**`, compact tables and so on), defined in KIMP-018. |
| First-save restyle | The one-off, style-only diff when KimeruMD first saves a file written in another style. Content never changes. |
| Clean save | A save of a file already in the fixed style that changes only the lines the user edited, so `git diff` shows nothing else. |
| Unsupported content | Markdown syntax the editor can't show visually. It must be kept unchanged when the document is saved. |
