# Architecture decision records

Each significant technical decision gets one short record: what was decided, why, and what it costs.

| ADR | Decision | Status | Date | Carried out |
|---|---|---|---|---|
| [ADR-0001](ADR-0001-client-side-web-app.md) | Client-side web app with React and Milkdown | Accepted | 2026-12-09 | Not yet |
| [ADR-0002](ADR-0002-crepe-and-markdown-style.md) | Milkdown Crepe editor and a fixed Markdown style | Accepted | 2026-12-09 | Not yet |
| [ADR-0003](ADR-0003-app-folder.md) | The front-end app lives in `KimeruMD-WebApp/` | Accepted | 2026-12-09 | 2026-12-09 |
| [ADR-0004](ADR-0004-own-formatting-toolbar.md) | Syntaxless's own formatting toolbar instead of Crepe's TopBar | Accepted | 2026-12-11 | 2026-12-11 |
| [ADR-0005](ADR-0005-remember-theme-choice.md) | Remember the theme choice in localStorage | Accepted | 2026-12-11 | 2026-12-11 |
| [ADR-0006](ADR-0006-remember-workspace.md) | Remember the workspace in IndexedDB | Accepted (extended by ADR-0007) | 2026-12-11 | 2026-12-11 |
| [ADR-0007](ADR-0007-open-files-in-tabs.md) | Open files in tabs | Accepted | 2026-12-11 | Not yet |
| [ADR-0008](ADR-0008-mermaid-diagrams.md) | Render Mermaid diagrams with the mermaid library | Accepted | 2026-12-11 | 2026-12-11 |
| [ADR-0009](ADR-0009-read-only-folders.md) | Open folders the browser blocks read-only | Accepted | 2026-12-26 | 2026-12-26 |

**Adding one:** copy [`template.md`](template.md) to `ADR-nnnn-short-name.md` with the next number, and add it to the table. Don't edit an accepted ADR's decision. Supersede it with a new ADR and update the old one's status.
