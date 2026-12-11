# ADR-0005: Remember the theme choice in localStorage

**Status:** Accepted
**Carried out:** 2026-12-11
**Date:** 2026-12-11

## Context

KimeruMD keeps nothing between sessions: no folder handles, current file or panel state, and no IndexedDB or localStorage (tech-stack.md, project-scope.md). KIMP-038 adds a theme choice (System, Light or Dark). If it isn't kept, a user who prefers Dark on a light OS has to pick it again in every new tab.

## Decision

Store the theme choice, and only that, in `localStorage` under `kimerumd.theme`. The rule against session persistence stays in force for everything else, workspace state included.

| | |
|---|---|
| From | Nothing kept between sessions |
| To | Nothing kept between sessions except the theme choice |
| Why | It holds no folder handle and no document data, it's harmless if lost or blocked (the app falls back to System), and picking it again every session would be a daily annoyance |

## Consequences

- `src/app/theme.ts` owns the key. A small script in `index.html` reads it before the first paint, so the two must stay in step.
- If storage is blocked, a choice lasts for the session only (KIMP-038 DR-TH-02.2).
- Remembering other state, such as the open folder, still needs its own decision (see Session restore in the project scope).
