namespace Pyxis.Domain;

public abstract class Entity
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public long Version { get; protected set; } = 1;

    protected void Changed() => Version++;

    // Optimistic concurrency: the caller must prove it saw the current state before changing it.
    protected void RequireVersion(long expected)
    {
        if (Version != expected)
            throw new RuleViolation(ErrorCodes.VersionConflict, "Resource changed; refresh before retrying.", RuleKind.Conflict);
    }
}
