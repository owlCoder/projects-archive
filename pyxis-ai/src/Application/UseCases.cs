using Pyxis.Application.Auditing;

namespace Pyxis.Application;

// The one place where a use case resolves the caller, checks its permission and opens the unit of work.
public sealed class UseCases(IActorContext actors, IUnitOfWork work)
{
    public Task<Result<T>> Read<T>(string permission, Func<Actor, CancellationToken, Task<T>> query, CancellationToken ct) =>
        Flow.Run(async () =>
        {
            var actor = actors.Current;
            actor.Require(permission);
            return await work.Read(token => query(actor, token), ct);
        });

    public Task<Result<T>> Write<T>(
        string permission, AuditAction action, Func<Actor, CancellationToken, Task<T>> change, CancellationToken ct, Guid? resourceId = null) =>
        Flow.Run(async () =>
        {
            var actor = actors.Current;
            actor.Require(permission);
            return await work.Write(actor, action, token => change(actor, token), ct, resourceId);
        });

    // Tenant-owned use cases receive the tenant from the verified principal only.
    public Task<Result<T>> ReadOwn<T>(Func<Actor, Guid, CancellationToken, Task<T>> query, CancellationToken ct) =>
        Flow.Run(async () =>
        {
            var actor = actors.Current;
            var tenantId = actor.RequireTenant();
            return await work.Read(token => query(actor, tenantId, token), ct);
        });

    public Task<Result<T>> WriteOwn<T>(AuditAction action, Func<Actor, Guid, CancellationToken, Task<T>> change, CancellationToken ct) =>
        Flow.Run(async () =>
        {
            var actor = actors.Current;
            var tenantId = actor.RequireTenant();
            return await work.Write(actor, action, token => change(actor, tenantId, token), ct);
        });
}
