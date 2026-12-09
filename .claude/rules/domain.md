---
paths:
  - "src/KimeruMD.Api/Domain/**"
  - "tests/KimeruMD.Api.UnitTests/Domain/**"
---

# KimeruMD domain model rules (DDD tactical patterns)

How to implement the domain model in C#. The aggregates and business rules are in `docs/03-design/architecture/domain-model.md`, and domain terms are in each feature's `Ubiquitous_Language.md`. Use those names, and don't invent business rules that are marked `TODO:`. The examples below use an illustrative Orders domain.

## 1. Principles

- **The domain model owns the business rules.** Handlers coordinate the work (load, call domain methods, save). Validators check input shape. Neither decides business outcomes.
- **The domain is persistence-ignorant.** `Domain/` must not reference `Features/`, `Infrastructure/`, EF Core, Dapper, Npgsql or ASP.NET Core. The only exception is `Common/Results` (`Result`, `Error`).
- **Make invalid states unrepresentable.** Use value objects for constrained values and private setters everywhere.

## 2. Layout

```
src/KimeruMD.Api/Domain/
  Common/
    Entity.cs
    AggregateRoot.cs
  Orders/
    Order.cs                   // Aggregate root
    OrderLine.cs               // Entity inside the Order aggregate
    OrderLineData.cs           // Input record for creating lines
    Quantity.cs                // Value object
    OrderErrors.cs
```

All errors live here as `<Aggregate>Errors.cs`, including "not found" errors that handlers return. Error codes use `Area.Reason`, for example `Orders.EmptyOrder`.

## 3. Building blocks

### 3.1 Entities and aggregate roots

```csharp
namespace KimeruMD.Api.Domain.Common;

public abstract class Entity
{
    public Guid Id { get; protected init; } = Guid.CreateVersion7();
}

public abstract class AggregateRoot : Entity;   // one file per type
```

- Only aggregate roots get a `DbSet` and are loaded directly by handlers.
- Entities inside an aggregate are created and changed only through the root.
- **Aggregates reference other aggregates by ID** (`Guid CustomerId`), never by navigation property.
- Change one aggregate per transaction where possible. Rules that span aggregates are coordinated by the handler calling each aggregate's method before one `SaveChangesAsync`.

**Once these exist in `Domain/Common/`, replace this code block with a pointer to the files.**

### 3.2 Aggregate example

```csharp
namespace KimeruMD.Api.Domain.Orders;

public sealed class Order : AggregateRoot
{
    private readonly List<OrderLine> _lines = [];

    private Order() { } // For EF Core

    public Guid CustomerId { get; private set; }
    public string? Notes { get; private set; }
    public DateTimeOffset PlacedAt { get; private set; }
    public IReadOnlyList<OrderLine> Lines => _lines.AsReadOnly();

    public static Result<Order> Place(
        Guid customerId, IEnumerable<OrderLineData> lines, string? notes, DateTimeOffset placedAt)
    {
        var order = new Order { CustomerId = customerId, Notes = notes, PlacedAt = placedAt };

        foreach (var data in lines)
        {
            var line = OrderLine.Create(data);
            if (!line.IsSuccess)
                return line.Error!;
            order._lines.Add(line.Value!);
        }

        if (order._lines.Count == 0)
            return OrderErrors.EmptyOrder;

        return order;
    }
}
```

- Create aggregates through a static factory method that returns `Result<T>`. Change them through intention-revealing methods named in the ubiquitous language (`Place`, `Cancel`), never through public setters.
- Keep a private parameterless constructor for EF Core.
- Expose collections as `IReadOnlyList<T>` over a private backing field.
- Take the time as a parameter. Domain code never calls `DateTime.Now` or `DateTimeOffset.UtcNow`.

### 3.3 Value objects

Immutable `record`s with validation in a `Create` method:

```csharp
public sealed record Quantity
{
    private Quantity(int value) => Value = value;

    public int Value { get; }

    public static Result<Quantity> Create(int value) =>
        value > 0 ? new Quantity(value) : OrderErrors.InvalidQuantity(value);
}
```

### 3.4 Errors and results

Domain methods return `Result` (no value) or `Result<T>` (backend.md) for expected rule violations, and throw only for programming errors. The non-generic version:

```csharp
public sealed class Result
{
    private Result(Error? error) => Error = error;

    public Error? Error { get; }
    public bool IsSuccess => Error is null;

    public static Result Success() => new(null);
    public static Result Failure(Error error) => new(error);

    public static implicit operator Result(Error error) => Failure(error);
}
```

```csharp
public static class OrderErrors
{
    public static readonly Error EmptyOrder =
        new("Orders.EmptyOrder", "An order must contain at least one line.", ErrorType.Validation);

    public static Error InvalidQuantity(int quantity) =>
        new("Orders.InvalidQuantity", $"Quantity {quantity} must be greater than zero.", ErrorType.Validation);

    public static Error NotFound(Guid orderId) =>
        new("Orders.NotFound", $"Order {orderId} was not found.", ErrorType.NotFound);

    public static Error CustomerNotFound(Guid customerId) =>
        new("Orders.CustomerNotFound", $"Customer {customerId} was not found.", ErrorType.NotFound);
}
```

### 3.5 Domain events

Not used by default. Cross-aggregate effects are coordinated in the handler. Introducing domain events (an `AggregateRoot.Raise(...)` list dispatched by a `SaveChanges` interceptor) needs an ADR first.

## 4. Persistence mapping (EF Core)

Mapping lives in `Infrastructure/Persistence/Configurations`, never in `Domain/`. No data annotations on domain types.

```csharp
public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.HasKey(o => o.Id);
        builder.Property(o => o.Notes).HasMaxLength(2000);
        builder.HasMany(o => o.Lines).WithOne().HasForeignKey("OrderId").OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(o => o.Lines).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.HasIndex(o => o.CustomerId);
    }
}
```

- Map value objects with `HasConversion` (single value, for example `q => q.Value, v => Quantity.Create(v).Value!`) or `ComplexProperty` (several values).
- Map private collections through their backing field (`PropertyAccessMode.Field`).
- Don't add a foreign key navigation between aggregates. An index on the ID column is enough.

## 5. Testing

- Unit-test every aggregate method and value object in `tests/KimeruMD.Api.UnitTests/Domain/<Area>/`: the success case and each rule violation.
- No database and no mocks. Use plain factories.
- Name tests after the rule, for example `Place_fails_when_no_lines_are_given`.

## 6. Checklist: changing the domain

1. Check that the term exists in the feature's `Ubiquitous_Language.md`. Add it there first if it doesn't.
2. Put the rule on the aggregate that owns the data, as a method named in the ubiquitous language.
3. Use or add a value object for any constrained value.
4. Add errors to `<Aggregate>Errors.cs`.
5. Update the EF configuration and add a migration if the shape changed.
6. Add unit tests for the success case and every rule violation.
7. Update `domain-model.md` (aggregates and rules). If the rule is still a `TODO:` there, flag it to the user instead of guessing.
