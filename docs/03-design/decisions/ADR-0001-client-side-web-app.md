# ADR-0001: Client-side web app with React and Milkdown

**Status:** Accepted
**Carried out:** Not yet
**Date:** 2026-12-09

## Context

Kimeru-MarkDown is a WYSIWYG Markdown editor for personal use. The repository was scaffolded from a .NET Vertical Slice template (ASP.NET Core API, EF Core, Dapper, Aspire, DDD), but the product has no server-side needs: documents are local `.md` files and all editing happens on the client. The hardest part of the product is reliable visual editing with lossless Markdown round-trips, so the choice of editor engine matters more than the choice of platform.

## Decision

Build a client-side web app, as described in [tech-stack.md](../architecture/tech-stack.md):

- React, TypeScript and Vite, with Milkdown (ProseMirror and Remark) as the editor engine.
- A modular frontend: Document Management, Document Editing and Markdown Processing.
- Files are read and written through browser file APIs. No backend, database, API or Aspire.

Options considered and set aside:

| Option | Why not now |
|---|---|
| .NET backend (template default) | No server-side requirement. It would add a database, an API and orchestration for nothing. |
| Tauri 2 desktop app | Not needed for a personal tool. It can wrap the same React code later. |
| WPF + WebView2 hosting Milkdown | Still needs the JavaScript editor, and adds a C#/JS bridge and a second language. |
| Blazor Hybrid | Same as WPF + WebView2, with an extra layer. |
| Avalonia or WPF + Markdig, fully native | No ready-made WYSIWYG Markdown control in .NET, so the editor would have to be built from scratch. |

## Consequences

- One language and toolchain (TypeScript, npm). The template's .NET rules, hosting config and backend docs are removed.
- Saving straight back to the opened file depends on browser support for direct file access. Other browsers fall back to upload and download.
- Menus are part of the page, not a native menu bar, and some browser shortcuts can't be overridden in a normal tab.
- A desktop wrapper (Tauri 2) remains possible without rewriting the editor. Adopting it needs a new ADR.
