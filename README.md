# KimeruMD

TODO: one-line description of the product.

## Repository layout

| Folder | Holds |
|---|---|
| `src/` | The .NET solution: `KimeruMD.Api` (feature slices, domain, infrastructure), `KimeruMD.AppHost` and `KimeruMD.ServiceDefaults` (Aspire) |
| `web/` | The React app, organised by feature |
| `tests/` | `KimeruMD.Api.UnitTests`, `KimeruMD.Api.IntegrationTests` and `KimeruMD.ArchitectureTests` |
| `docs/` | Documentation by SDLC phase. Start at [`docs/README.md`](docs/README.md) |
| `scripts/` | Developer and maintenance scripts |
| `sql/` | Hand-written SQL: seed data and ad-hoc queries |
| `.claude/` | Claude Code config: path-scoped rules, project skills and hooks |
| `.github/workflows/` | CI |

## Getting started

Prerequisites: .NET 10 SDK, Node and pnpm, Docker Desktop (running), and the Aspire CLI (`dotnet tool install -g Aspire.Cli`).

```bash
aspire run      # starts the database, the API and the web app; prints the dashboard URL
dotnet test     # integration tests need Docker
```

## Contributing

See [`docs/04-development/workflow.md`](docs/04-development/workflow.md) for the branch, PR and CI workflow and the definition of done.
