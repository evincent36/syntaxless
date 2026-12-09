---
paths:
  - "src/**"
  - "tests/**"
  - "KimeruMD.slnx"
---

# KimeruMD backend rules (ASP.NET Core, Vertical Slice Architecture)

The backend half of KimeruMD's Vertical Slice Architecture. The shared principles, feature areas and API conventions are in `docs/03-design/architecture/vertical-slice-architecture.md`. The examples below use an illustrative Orders domain. Use KimeruMD's own terms from the domain docs.

## 1. Backend principles

- **CQRS split by data access technology:**
  - **Commands** (state changes) use **EF Core** through `KimeruMDDbContext` and the domain entities.
  - **Queries** (reads) use **Dapper** with hand-written SQL that projects straight into response DTOs.
- **No mediator.** Endpoints inject their slice's handler class directly. Cross-cutting behaviour (validation, etc.) is applied with Minimal API endpoint filters, not pipeline behaviours.
- **Keep it simple.** No generic repositories, no unit-of-work wrappers around `DbContext`, no `IXxxService` interfaces for a single implementation, no AutoMapper. Map by hand.

## 2. Layout

A single ASP.NET Core Web API project. Slice boundaries are enforced by convention and by architecture tests (section 7), not by project references.

```
KimeruMD.slnx
src/
  KimeruMD.AppHost/                  // Aspire (see hosting.md)
  KimeruMD.ServiceDefaults/
  KimeruMD.Api/
    Program.cs
    Features/
      Orders/
        OrdersModule.cs                 // DI registrations + route group for the area
        PlaceOrder/
          PlaceOrderEndpoint.cs
          PlaceOrderRequest.cs
          PlaceOrderResponse.cs
          PlaceOrderValidator.cs
          PlaceOrderHandler.cs
        GetOrderById/
          GetOrderByIdEndpoint.cs
          GetOrderByIdResponse.cs
          GetOrderByIdHandler.cs
    Domain/                             // DDD model (see domain.md)
      Common/Entity.cs, AggregateRoot.cs
      Orders/Order.cs, OrderLine.cs, Quantity.cs, OrderErrors.cs
    Infrastructure/
      Persistence/KimeruMDDbContext.cs, MigrationExtensions.cs, Configurations/, Migrations/
      Database/IDbConnectionFactory.cs, DbConnectionFactory.cs, DateOnlyTypeHandler.cs
    Common/
      Results/Result.cs, Error.cs, ErrorType.cs, ResultExtensions.cs
      Validation/ValidationFilter.cs, ValidationExtensions.cs
tests/
  KimeruMD.Api.UnitTests/            // Domain logic and validators
  KimeruMD.Api.IntegrationTests/     // One test class per slice, real PostgreSQL
  KimeruMD.ArchitectureTests/        // Enforce the rules in this document
```

### Conventions

- **One folder per slice, one type per file.** The folder name is the use case name.
- **Namespaces mirror folders:** `KimeruMD.Api.Features.Orders.PlaceOrder`.
- **Naming:**
  - Commands: `<Verb><Noun>`, for example `PlaceOrder`, `CancelOrder`.
  - Queries: `Get<Noun>` for one item, `List<Nouns>` for collections, `Get<Noun><Aspect>` for projections, for example `GetOrderById`, `ListOrders`, `GetCustomerOrderHistory`.
  - Files: `<Slice>Endpoint`, `<Slice>Request`, `<Slice>Response`, `<Slice>Validator`, `<Slice>Handler`.
- **Make types `sealed`** and request/response contracts `record`s.
- **Response contracts belong to their slice.** Never return EF entities from an endpoint, and never reuse another slice's response type.

## 3. Anatomy of a slice

### 3.1 Area module: route group and DI

Each area has one `<Area>Module.cs`. Registration is explicit. Don't use assembly scanning.

```csharp
namespace KimeruMD.Api.Features.Orders;

public static class OrdersModule
{
    public static IServiceCollection AddOrdersFeature(this IServiceCollection services)
    {
        services.AddScoped<PlaceOrderHandler>();
        services.AddScoped<GetOrderByIdHandler>();
        return services;
    }

    public static IEndpointRouteBuilder MapOrdersEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/orders")
            .WithTags("Orders")
            .RequireAuthorization();

        PlaceOrderEndpoint.Map(group);
        GetOrderByIdEndpoint.Map(group);
        return app;
    }
}
```

`Program.cs` calls `builder.Services.AddOrdersFeature()` and `app.MapOrdersEndpoints()` once each. FluentValidation validators are registered once with `services.AddValidatorsFromAssemblyContaining<Program>()`.

### 3.2 Request and response contracts

```csharp
namespace KimeruMD.Api.Features.Orders.PlaceOrder;

public sealed record PlaceOrderRequest(Guid CustomerId, IReadOnlyList<PlaceOrderLine> Lines, string? Notes);
public sealed record PlaceOrderLine(Guid ProductId, int Quantity);
public sealed record PlaceOrderResponse(Guid Id);
```

### 3.3 Validator

Validators check the shape of the input: required fields, ranges, lengths. Rules that depend on stored state belong in the handler or the domain. A validator may repeat a simple domain constraint for early field-level errors, but the domain check is the authoritative one.

```csharp
public sealed class PlaceOrderValidator : AbstractValidator<PlaceOrderRequest>
{
    public PlaceOrderValidator()
    {
        RuleFor(x => x.CustomerId).NotEmpty();
        RuleFor(x => x.Lines).NotEmpty();
        RuleForEach(x => x.Lines).ChildRules(line =>
        {
            line.RuleFor(l => l.ProductId).NotEmpty();
            line.RuleFor(l => l.Quantity).GreaterThan(0);
        });
        RuleFor(x => x.Notes).MaximumLength(2000);
    }
}
```

### 3.4 Endpoint

A static class with a `Map` method and a private handler delegate. It binds the request, calls the slice handler, and maps the `Result` to `TypedResults`. Keep business logic out of it.

```csharp
public static class PlaceOrderEndpoint
{
    public static void Map(RouteGroupBuilder group) =>
        group.MapPost("/", HandleAsync)
            .WithName("PlaceOrder")
            .WithRequestValidation<PlaceOrderRequest>();

    private static async Task<Results<Created<PlaceOrderResponse>, ProblemHttpResult>> HandleAsync(
        PlaceOrderRequest request, PlaceOrderHandler handler, CancellationToken ct)
    {
        var result = await handler.HandleAsync(request, ct);

        return result.IsSuccess
            ? TypedResults.Created($"/api/orders/{result.Value!.Id}", result.Value)
            : result.Error!.ToProblem();
    }
}
```

### 3.5 Command handler (EF Core)

Loads aggregates through `KimeruMDDbContext`, calls domain methods, and saves. **`SaveChangesAsync` is the transaction boundary.** Call it once per handler. Business rules live in the aggregate (see domain.md).

```csharp
public sealed class PlaceOrderHandler(KimeruMDDbContext db, TimeProvider clock)
{
    public async Task<Result<PlaceOrderResponse>> HandleAsync(PlaceOrderRequest request, CancellationToken ct)
    {
        if (!await db.Customers.AnyAsync(c => c.Id == request.CustomerId, ct))
            return OrderErrors.CustomerNotFound(request.CustomerId);

        var placed = Order.Place(
            request.CustomerId,
            request.Lines.Select(l => new OrderLineData(l.ProductId, l.Quantity)),
            request.Notes,
            placedAt: clock.GetUtcNow());

        if (!placed.IsSuccess)
            return placed.Error!;

        db.Orders.Add(placed.Value!);
        await db.SaveChangesAsync(ct);

        return new PlaceOrderResponse(placed.Value!.Id);
    }
}
```

### 3.6 Query handler (Dapper)

Opens a connection from `IDbConnectionFactory`, runs SQL kept as a constant in the slice, and returns DTOs. It doesn't load entities or use `KimeruMDDbContext`.

```csharp
public sealed class GetOrderByIdHandler(IDbConnectionFactory connections)
{
    private const string Sql = """
        select o.id, o.customer_id, o.placed_at, count(l.id) as line_count
        from orders o
        left join order_lines l on l.order_id = o.id
        where o.id = @OrderId
        group by o.id;
        """;

    public async Task<Result<GetOrderByIdResponse>> HandleAsync(Guid orderId, CancellationToken ct)
    {
        await using var connection = await connections.OpenAsync(ct);
        var order = await connection.QuerySingleOrDefaultAsync<GetOrderByIdResponse>(
            new CommandDefinition(Sql, new { OrderId = orderId }, cancellationToken: ct));

        return order is null ? OrderErrors.NotFound(orderId) : order;
    }
}
```

Query rules:
- Always use parameters (`@Name`). Never build SQL by string concatenation or interpolation.
- Select only the columns the response needs. No `select *`.
- Always pass `CancellationToken` through `CommandDefinition`.
- Database names are `snake_case`. Set `DefaultTypeMap.MatchNamesWithUnderscores = true` once at startup, and register a `SqlMapper.TypeHandler<DateOnly>` (Dapper doesn't map `date` to `DateOnly` by default).

### 3.7 Results and errors

Handlers return `Result` / `Result<T>` for expected failures (not found, conflict, business rule violated). Throw exceptions only for unexpected failures. The global exception handler turns those into a 500 ProblemDetails.

```csharp
public enum ErrorType { Validation, NotFound, Conflict, Forbidden }

public sealed record Error(string Code, string Description, ErrorType Type);

public sealed class Result<T>
{
    private Result(T? value, Error? error) => (Value, Error) = (value, error);

    public T? Value { get; }
    public Error? Error { get; }
    public bool IsSuccess => Error is null;

    public static Result<T> Success(T value) => new(value, null);
    public static Result<T> Failure(Error error) => new(default, error);

    public static implicit operator Result<T>(T value) => Success(value);
    public static implicit operator Result<T>(Error error) => Failure(error);
}

public static class ResultExtensions
{
    public static ProblemHttpResult ToProblem(this Error error) =>
        TypedResults.Problem(
            title: error.Code,
            detail: error.Description,
            statusCode: error.Type switch
            {
                ErrorType.NotFound  => StatusCodes.Status404NotFound,
                ErrorType.Conflict  => StatusCodes.Status409Conflict,
                ErrorType.Forbidden => StatusCodes.Status403Forbidden,
                _                   => StatusCodes.Status400BadRequest,
            });
}
```

A non-generic `Result` (for domain methods with no return value) is in domain.md. Errors are defined in the domain as `Domain/<Area>/<Aggregate>Errors.cs`, with codes in the form `Area.Reason`, for example `Orders.CustomerNotFound`.

**Once these types exist in `Common/Results/`, replace this code block with a one-line pointer to the files.** This keeps the rule short and stops it drifting from the code.

### 3.8 Validation filter

```csharp
public sealed class ValidationFilter<TRequest>(IValidator<TRequest> validator) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var request = context.Arguments.OfType<TRequest>().FirstOrDefault();
        if (request is null)
            return await next(context);

        var result = await validator.ValidateAsync(request, context.HttpContext.RequestAborted);
        return result.IsValid ? await next(context) : TypedResults.ValidationProblem(result.ToDictionary());
    }
}

public static class ValidationExtensions
{
    public static RouteHandlerBuilder WithRequestValidation<TRequest>(this RouteHandlerBuilder builder) =>
        builder.AddEndpointFilter<ValidationFilter<TRequest>>().ProducesValidationProblem();
}
```

**Once these types exist in `Common/Validation/`, replace this code block with a pointer too.**

## 4. Slice rules

### Do

- Keep everything a use case needs inside its slice folder.
- Put business invariants on domain aggregates and orchestration (load, call, save) in handlers.
- Use EF Core for writes and Dapper for reads. A command handler may use EF for the lookups it needs to make its change.
- Pass `CancellationToken` through every async call.
- Use `TimeProvider` for the current time, so handlers stay testable.
- Return `TypedResults` with a `Results<...>` union so OpenAPI metadata is accurate.
- Store timestamps as `timestamptz` (UTC) and dates as `date`.

### Don't

- Don't reference another slice's types. If two slices need the same shape, duplicate it, or move real domain behaviour to `Domain/`.
- Don't call one handler from another. Move shared logic onto the domain entity.
- Don't add repositories, generic service layers, mappers or a mediator.
- Don't use the DbContext in query handlers, and don't use Dapper for writes.
- Don't put business rules in validators, endpoints or EF configurations.
- Don't return EF entities or `IQueryable` from handlers.
- Don't put code in `Common/` until three slices need it.

### Cross-slice side effects

When one use case affects data another area owns, do it in the same handler and the same `SaveChangesAsync` by calling the relevant domain methods. Add in-process domain events only when this starts tangling unrelated areas, and record that decision in an ADR first.

## 5. Cross-cutting concerns

| Concern | Approach | Location |
|---------|----------|----------|
| Authentication / authorisation | TODO: choose and record in an ADR. Apply `RequireAuthorization()` to every route group and mark public endpoints with `AllowAnonymous()` | `Infrastructure/Auth`, `Common/Auth` |
| Validation | FluentValidation + `ValidationFilter<T>` | `Common/Validation` |
| Errors | `Result<T>` → ProblemDetails. `AddProblemDetails()` + `UseExceptionHandler()` for unhandled exceptions | `Common/Results`, `Program.cs` |
| Logging | `ILogger<T>` with structured templates. Never log personal data beyond IDs | per handler |
| Persistence (writes) | `builder.AddNpgsqlDbContext<KimeruMDDbContext>("kimeru-md")` (Aspire), `snake_case` naming, one `IEntityTypeConfiguration<T>` per entity | `Infrastructure/Persistence` |
| Persistence (reads) | `IDbConnectionFactory` over the `NpgsqlDataSource` from `builder.AddNpgsqlDataSource("kimeru-md")` (Aspire) | `Infrastructure/Database` |
| Migrations | EF Core migrations named after the feature (`AddOrderLines`). Applied at startup in Development only | `Infrastructure/Persistence/Migrations` |
| Health, telemetry, resilience | `builder.AddServiceDefaults()` + `app.MapDefaultEndpoints()` (see hosting.md) | `Program.cs` |
| Time | `TimeProvider.System` registered as a singleton | `Program.cs` |
| API docs | Built-in OpenAPI (`AddOpenApi` / `MapOpenApi`) | `Program.cs` |

## 6. Testing

Test levels, run commands and what to run at commit are in `docs/05-testing/test-strategy.md`. Every slice gets integration tests for success, validation failure, not found/conflict and authorisation. This section covers how to write them.

Test projects mirror the feature structure, for example `tests/KimeruMD.Api.IntegrationTests/Features/Orders/PlaceOrderTests.cs`. Integration tests share one `WebApplicationFactory` fixture that starts a PostgreSQL container and sets `ConnectionStrings:kimeru-md`.

Architecture tests to have from the start: slices don't depend on each other; `Domain` doesn't depend on `Features`, `Infrastructure`, EF Core, Dapper, Npgsql or ASP.NET Core; query slices (`Get*`/`List*`) don't use the DbContext.

## 7. Checklist: adding a backend feature

1. Pick the area and name the use case (`<Verb><Noun>` or `Get/List...`), using the feature's `Ubiquitous_Language.md`.
2. Create `Features/<Area>/<UseCase>/`.
3. Add the `Request` and `Response` records.
4. Add a `Validator` if the slice takes input.
5. Add or extend domain behaviour in `Domain/` if business rules are involved. Follow the checklist in domain.md, including unit tests.
6. Add the `Handler`: EF Core for a command, Dapper SQL for a query. Return `Result<T>`.
7. Add the `Endpoint` with route, name, validation filter and authorisation policy.
8. Register the handler and call `<UseCase>Endpoint.Map(group)` in `<Area>Module.cs`.
9. If the schema changed, update the entity configuration and add an EF migration named after the feature.
10. Add integration tests for the slice: success, validation, not found/conflict, forbidden.
11. Build, run all tests (including architecture tests), and check that no slice imports another slice.
