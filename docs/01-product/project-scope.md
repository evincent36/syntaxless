# Kimeru-MarkDown: Project Scope

**Kimeru-MarkDown** is a full-featured WYSIWYG Markdown editor that enables users to create, edit, and manage Markdown documents through an intuitive, word processor-like interface without requiring knowledge of Markdown syntax.

<br />

## Primary use

Kimeru-MarkDown is a personal tool for maintaining the Markdown files in software repositories while working with an AI coding assistant (Claude Code): `CLAUDE.md`, the `docs/` tree, `.claude/rules/` and similar files. That shapes the priorities:

- **Work on a folder, not a single file.** Open a repository folder and move between its Markdown files from an explorer panel.
- **Expect files to change underneath.** Claude Code edits the same files while they are open, so Kimeru-MarkDown must notice external changes and never silently overwrite them.
- **Keep Git diffs clean.** Saving must never change content the user didn't edit. Blocks the user didn't edit keep their original text, and an edited block may be restyled to Kimeru-MarkDown's fixed Markdown style, so a save changes only the edited blocks' lines ([ADR-0002](../03-design/decisions/ADR-0002-crepe-and-markdown-style.md)).
- **Respect the files' conventions.** YAML frontmatter, `@path` imports in `CLAUDE.md`, tables and fenced code blocks must survive editing unchanged.

## Problem

Markdown is widely used for technical documentation, software development, knowledge management, and content creation. However, traditional Markdown editors often require users to understand Markdown syntax or work with separate editing and preview interfaces.

This creates several challenges:

- **Learning curve:** Users must understand Markdown syntax to create and format documents effectively.
- **Interrupted workflows:** Switching between Markdown source code and rendered previews disrupts the writing experience.
- **Limited visual editing:** Many Markdown editors lack the familiar formatting tools and interactions found in traditional word processors.
- **Document complexity:** Creating tables, inserting images, formatting code blocks, and managing document structure can require manual syntax manipulation.
- **Content preservation:** Editing existing Markdown files through visual interfaces can unintentionally alter formatting, document structure, or unsupported Markdown elements.

These limitations reduce productivity and make Markdown less accessible to users accustomed to traditional word processing applications.

## Solution

Kimeru-MarkDown provides a comprehensive WYSIWYG Markdown editing experience that combines the simplicity and familiarity of Microsoft Word with the flexibility and portability of Markdown.

Users can create, open, edit, format, and save Markdown documents directly within a visual editing environment. A comprehensive menu system and formatting toolbar provide access to standard Markdown capabilities, including headings, paragraphs, lists, tables, hyperlinks, images, and code blocks.

As users interact with the document, Kimeru-MarkDown automatically generates and maintains the underlying Markdown syntax, eliminating the need to write or understand Markdown code.

The application prioritizes intuitive interaction, accurate Markdown generation, document compatibility, and content preservation.

**The primary objective is to allow users to focus entirely on creating content while Kimeru-MarkDown handles Markdown syntax automatically and transparently.**

## Features

Status is blank until work starts, 🔄 once development starts, and ✅ once the feature meets the [definition of done](../04-development/workflow.md#definition-of-done). Each feature's requirements are in `docs/02-requirements/KIMP-nnn-short-name.md`.

| ID | Feature | Module | Status |
|---|---|---|---|
| [KIMP-001](../02-requirements/KIMP-001-create-document.md) | Create new Markdown documents | Document Management | ✅ |
| [KIMP-002](../02-requirements/KIMP-002-open-file.md) | Open and load existing Markdown files | Document Management | ✅ |
| [KIMP-003](../02-requirements/KIMP-003-save-file.md) | Save and update Markdown documents | Document Management | ✅ |
| [KIMP-004](../02-requirements/KIMP-004-export-document.md) | Export documents as Markdown files | Document Management | ✅ |
| [KIMP-005](../02-requirements/KIMP-005-wysiwyg-editing.md) | Edit formatted content directly within a WYSIWYG interface | Document Editing | ✅ |
| [KIMP-006](../02-requirements/KIMP-006-application-menu.md) | Provide a comprehensive application menu system | Document Editing | ✅ |
| [KIMP-007](../02-requirements/KIMP-007-formatting-toolbar.md) | Provide a rich formatting toolbar | Document Editing | ✅ |
| [KIMP-008](../02-requirements/KIMP-008-headings-paragraphs.md) | Support headings and paragraph formatting | Document Editing | ✅ |
| [KIMP-009](../02-requirements/KIMP-009-inline-formatting.md) | Support bold, italic, strikethrough, and inline code formatting | Document Editing | ✅ |
| [KIMP-010](../02-requirements/KIMP-010-lists.md) | Support ordered, unordered, and task lists | Document Editing | ✅ |
| [KIMP-011](../02-requirements/KIMP-011-tables.md) | Create and edit Markdown tables | Document Editing | ✅ |
| [KIMP-012](../02-requirements/KIMP-012-hyperlinks.md) | Insert and edit hyperlinks | Document Editing | ✅ |
| [KIMP-013](../02-requirements/KIMP-013-images.md) | Insert and manage images | Document Editing | ✅ |
| [KIMP-014](../02-requirements/KIMP-014-code-blocks.md) | Create and format fenced code blocks | Document Editing | ✅ |
| [KIMP-015](../02-requirements/KIMP-015-blockquotes-rules.md) | Support blockquotes and horizontal rules | Document Editing | ✅ |
| [KIMP-016](../02-requirements/KIMP-016-undo-redo.md) | Provide undo and redo functionality | Document Editing | ✅ |
| [KIMP-017](../02-requirements/KIMP-017-keyboard-shortcuts.md) | Support standard keyboard shortcuts | Document Editing | ✅ |
| [KIMP-018](../02-requirements/KIMP-018-markdown-generation.md) | Automatically generate Markdown syntax from visual document content | Markdown Processing | ✅ |
| [KIMP-019](../02-requirements/KIMP-019-markdown-parsing.md) | Parse existing Markdown into an editable document representation | Markdown Processing | ✅ |
| [KIMP-020](../02-requirements/KIMP-020-markdown-sync.md) | Synchronize visual document changes with the underlying Markdown representation | Markdown Processing | ✅ |
| [KIMP-021](../02-requirements/KIMP-021-structure-preservation.md) | Preserve document structure and supported formatting when opening and saving files | Markdown Processing | ✅ |
| [KIMP-022](../02-requirements/KIMP-022-commonmark-compatibility.md) | Maintain compatibility with CommonMark and supported Markdown extensions | Markdown Processing | ✅ |
| [KIMP-023](../02-requirements/KIMP-023-unsupported-content.md) | Preserve unsupported Markdown content whenever possible to prevent unintended data loss | Markdown Processing | ✅ |
| [KIMP-024](../02-requirements/KIMP-024-no-preview-pane.md) | Provide a seamless editing experience without requiring a separate Markdown preview pane | Document Editing | ✅ |
| [KIMP-025](../02-requirements/KIMP-025-explorer.md) | Browse an opened folder in an explorer side panel (collapsible tree including dot-folders such as `.claude/`, file filter, current file highlighted, `.git` and `node_modules` hidden). Clicking a file opens it in the preview tab (KIMP-040) | Document Management | ✅ |
| [KIMP-026](../02-requirements/KIMP-026-external-changes.md) | Detect files changed on disk by other tools (such as Claude Code), reload unedited files, and warn before overwriting external changes | Document Management | ✅ |
| [KIMP-027](../02-requirements/KIMP-027-frontmatter-imports.md) | Preserve YAML frontmatter and Claude Code syntax such as `@path` imports | Markdown Processing | ✅ |
| [KIMP-028](../02-requirements/KIMP-028-minimal-diff-save.md) | Save with minimal changes so Git diffs show only what was edited (line endings, final newline, list and table formatting) | Markdown Processing | ✅ |
| [KIMP-029](../02-requirements/KIMP-029-follow-links.md) | Follow relative links between Markdown files to open the linked file | Document Editing | ✅ |
| [KIMP-030](../02-requirements/KIMP-030-outline.md) | Show a document outline of the current file's headings, highlighting the current section and jumping to a heading when clicked | Document Editing | ✅ |
| [KIMP-031](../02-requirements/KIMP-031-autosave.md) | Autosave the current file after a pause in editing and before switching files | Document Management | ✅ |
| [KIMP-032](../02-requirements/KIMP-032-find-replace.md) | Find and replace in the current file | Document Editing | ✅ |
| [KIMP-033](../02-requirements/KIMP-033-manage-files.md) | Manage files and folders in the explorer: create folders, rename and delete | Document Management | ✅ |
| [KIMP-034](../02-requirements/KIMP-034-quick-open.md) | Quick open: find and open a workspace file by name (`Ctrl+P`) | Document Management | ✅ |
| [KIMP-035](../02-requirements/KIMP-035-back-forward-navigation.md) | Go back and forward between files opened in the session | Document Editing | ✅ |
| [KIMP-036](../02-requirements/KIMP-036-syntax-highlighting.md) | Syntax highlighting in code blocks | Document Editing | ✅ |
| [KIMP-037](../02-requirements/KIMP-037-mermaid-diagrams.md) | Render Mermaid diagrams in code blocks | Document Editing | ✅ |
| [KIMP-038](../02-requirements/KIMP-038-theme.md) | Choose a light, dark or system theme | Document Editing | ✅ |
| [KIMP-039](../02-requirements/KIMP-039-session-restore.md) | Restore the workspace (folder, current file, explorer layout) after a browser refresh or reopening the app | Document Management | ✅ |
| [KIMP-040](../02-requirements/KIMP-040-tabs.md) | Open several files at once, each in a tab above the editor (ADR-0007) | Document Management | ✅ |
| [KIMP-041](../02-requirements/KIMP-041-delete-blocks.md) | Delete any block (table, image, Mermaid diagram, code block, rule, raw HTML and so on) from the menu, a shortcut, the block handle or a code block's toolbar | Document Editing | ✅ |
| [KIMP-042](../02-requirements/KIMP-042-move-files.md) | Move files and folders by dragging them onto a folder in the explorer | Document Management | ✅ |

## Delivery order

A recommended order. Change it freely, but do the foundation first, because it tests the biggest risk: that saving never changes content, and that restyling is limited to the edited blocks (see the known risks in [tech-stack.md](../03-design/architecture/tech-stack.md#known-risks)).

1. **Project setup:** done once, before any feature, as its own commit. See [Project setup](#project-setup).
2. **Foundation:** prove round-trips with Crepe on real repository files: KIMP-019, 018, 021, 027 and 028. KIMP-020, 022 and 023 are covered by these tests and stay in force for every later feature.
3. **Workspace:** KIMP-025 (explorer), 002 (open), 003 (save), 031 (autosave), 026 (external changes), 001 (new), 033 (manage files), 034 (quick open), 004 (export) and 039 (session restore).
4. **Editing:** KIMP-005, 008 to 015, 036 (syntax highlighting), 016, 017, 006 (menu), 007 (toolbar), 032 (find and replace) and 024.
5. **Navigation:** KIMP-029 (links), 035 (back and forward) and 030 (outline).
6. **Later:** KIMP-037 (Mermaid diagrams, which needs a new library and an ADR) and KIMP-040 (tabs, probably two sessions).

**One feature or a group per session:** build features one at a time, unless they share a test setup or can't be checked on their own. Then group them, as long as the group fits one session, including going through its Draft questions. Natural groups:

- **Foundation:** all of it. Parsing (019) and generation (018) are one round-trip test, and 021, 027 and 028 add assertions on the same fixtures.
- **Workspace:** open and save (002, 003), then autosave and external changes (031, 026).
- **Editing:** the simple formatting features (008, 009, 015), two or three at a time. The menu and toolbar (006, 007) share commands. Tables (011), images (013) and code blocks (014) each get their own session.

A feature in a group is still marked Agreed, set to ✅ and committed on its own.

### Project setup

Setup creates a working, tested shell so the first feature starts on real work. It's done when `KimeruMD-WebApp/package.json` doesn't exist yet, and it has no row in the features table.

1. Create the Vite React TypeScript app in `KimeruMD-WebApp/` ([ADR-0003](../03-design/decisions/ADR-0003-app-folder.md)), not at the repo root, with the npm scripts in [tech-stack.md](../03-design/architecture/tech-stack.md).
2. Install the approved stack: React, Milkdown Crepe, Tailwind, Lucide, `shadcn init` (components are added by the features that need them), Vitest, React Testing Library, Playwright, ESLint and Prettier. Don't install a library no feature needs yet: Mermaid waits for KIMP-037 and its ADR.
3. Create the folder layout in `.claude/rules/frontend.md`, inside `KimeruMD-WebApp/`: `src/app`, `src/components/ui`, `src/lib`, the three `src/modules/*` folders and `tests/e2e`.
4. Add a smoke check: the app opens with an empty Crepe editor, one Vitest test and one Playwright test pass, and `npm run lint` and `npm run build` succeed.
5. Point the CI workflow at `KimeruMD-WebApp/` and check that it runs its steps now that `package.json` exists.
6. Commit as "Project setup".

The Crepe round-trip spike isn't part of setup: it belongs to the Foundation features.

## Layout

The explorer panel is on the left, the editor in the middle and the outline panel on the right. Both panels can be collapsed. Open files are in tabs above the editor ([ADR-0007](../03-design/decisions/ADR-0007-open-files-in-tabs.md), KIMP-040): clicking a file in the explorer opens it in a reusable preview tab, and editing it or double-clicking keeps it open in a tab of its own.

The explorer follows the file panel in the Claude Code desktop app, styled like Word's Navigation pane: [`tree_view.png`](../02-requirements/tree_view.png) shows how it looks in Kimeru-MarkDown. The desktop app's Git status badges (such as `M`) are out of scope, because a browser app can't read Git status.

## Future considerations

- **File templates:** "New file" could offer templates, such as a rules file with a `paths:` frontmatter block or a starter `CLAUDE.md` (KIMP-001 OQ-03).
- **Workspace search:** searching the contents of every file in the workspace, like VS Code's `Ctrl+Shift+F` (KIMP-032 OQ-01).
- **Orphaned images:** finding image files in the workspace that no document links to any more, such as a pasted image that was later removed, and offering to delete them (KIMP-041 OQ-03).
