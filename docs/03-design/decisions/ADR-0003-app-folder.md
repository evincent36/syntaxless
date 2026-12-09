# ADR-0003: The front-end app lives in `KimeruMD-WebApp/`

**Status:** Accepted
**Carried out:** 2026-12-09
**Date:** 2026-12-09

## Context

A Vite React app puts its `package.json`, config files (`vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `components.json`, `playwright.config.ts`), `index.html`, `public/`, `src/` and `tests/` next to each other. Created at the repository root, these mix with the docs and repository config, and leave no clean place for another app or domain context added later.

## Decision

The whole front-end app lives in one folder, `KimeruMD-WebApp/`, at the repository root:

- `KimeruMD-WebApp/` holds `package.json`, the lockfile, every tool config, `index.html`, `public/`, `src/` and `tests/`.
- The repository root holds only repository-wide files: `docs/`, `.claude/`, `.github/`, `CLAUDE.md`, `README.md`, `.gitignore` and `.gitattributes`.

## Consequences

- npm commands (`npm install`, `npm run dev`, `npm run test`, and so on) run from `KimeruMD-WebApp/`.
- CI sets `working-directory: KimeruMD-WebApp` and points the npm cache at `KimeruMD-WebApp/package-lock.json`.
- The path-scoped rules in `.claude/rules/frontend.md` match `KimeruMD-WebApp/src/**` and similar paths.
- Another app or context can be added later as a sibling folder without moving this one.
