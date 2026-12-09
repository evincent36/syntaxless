# Test strategy

| Level | Where | What it covers | Run with |
|---|---|---|---|
| Integration (primary) | `tests/KimeruMD.Api.IntegrationTests` (xUnit, `WebApplicationFactory` + Testcontainers PostgreSQL) | One test class per slice: success, validation failure, not found/conflict, authorisation | `dotnet test tests/KimeruMD.Api.IntegrationTests` (needs Docker) |
| Unit | `tests/KimeruMD.Api.UnitTests` (xUnit) | Aggregates, value objects and non-trivial validators | `dotnet test tests/KimeruMD.Api.UnitTests` (no Docker) |
| Architecture | `tests/KimeruMD.ArchitectureTests` (NetArchTest) | Slices don't depend on each other; the domain doesn't depend on infrastructure or frameworks; query slices don't use the DbContext | `dotnet test tests/KimeruMD.ArchitectureTests` |
| Front end | `web/` (Vitest + Testing Library, MSW) | Feature components, forms and hooks | `pnpm --dir web test` |
| Manual API checks | [`api-requests/`](api-requests/README.md) (`.http` files) | End-to-end API workflows against a running API | The REST Client in VS Code or Rider |

Aspire is for local development only. Tests don't start the AppHost.

CI (`.github/workflows/ci.yml`) runs the suites on every pull request and every push to `main`. Changes that only touch `docs/**` or `*.md` files don't trigger it.

## Choosing what to run at commit

CI runs the full suites at the PR and merge points ([when checks run](../04-development/workflow.md#when-checks-run)). A commit runs only what the diff needs:

| Changed | Run |
|---|---|
| Docs or `*.md` only | Nothing |
| Domain code | `dotnet test tests/KimeruMD.Api.UnitTests`, with `--filter "FullyQualifiedName~<Class>"` where one class covers it, plus the architecture tests |
| A slice (`Features/<Area>/<UseCase>`) | That slice's integration tests (`--filter "FullyQualifiedName~<UseCase>"`, needs Docker), plus the architecture tests |
| EF configuration or a migration | The integration tests, plus `dotnet ef migrations has-pending-model-changes --project src/KimeruMD.Api` |
| `Common/`, `Infrastructure/` or shared package versions | Left to CI at the PR point |
| Front-end source | `pnpm --dir web exec vitest run <changed folder>`, plus `pnpm --dir web lint` |
| Front-end config, `package.json` or the lockfile | Left to CI |
