using System.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Pyxis.Application;
using Pyxis.Application.Auditing;
using Pyxis.Contracts;
using Pyxis.Domain;

namespace Pyxis.Database.Persistence;

public sealed class UnitOfWork(PyxisDbContext db, IAuditSink audit, TimeProvider clock) : IUnitOfWork
{
    // One database-wide lock serializes infrastructure changes across all API instances.
    // This deliberately trades throughput for a simple, provable R1 admission boundary.
    private const long InfrastructureMutationLock = 2026101301;

    public async Task<T> Write<T>(
        Actor actor, AuditAction action, Func<CancellationToken, Task<T>> operation, CancellationToken ct, Guid? resourceId = null)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        try
        {
            await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({InfrastructureMutationLock})", ct);
            var result = await operation(ct);
            await audit.Append(Envelope(actor, action, AuditedResource(result, resourceId)), ct);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return result;
        }
        catch (Exception exception)
        {
            await transaction.RollbackAsync(ct);
            // Entities changed by the failed attempt must not leak into a later save on this scoped context.
            db.ChangeTracker.Clear();
            if (Translate(exception) is { } fault)
                throw fault;
            throw;
        }
    }

    public async Task<T> Read<T>(Func<CancellationToken, Task<T>> query, CancellationToken ct)
    {
        if (db.Database.CurrentTransaction is not null)
            return await query(ct);
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var result = await query(ct);
        await transaction.CommitAsync(ct);
        return result;
    }

    private AuditEnvelope Envelope(Actor actor, AuditAction action, Guid resourceId) =>
        new(actor.Id, actor.TenantId, action.Scope.ToString(), action.Name, resourceId,
            clock.GetUtcNow(), actor.CorrelationId, AuditEnvelope.Succeeded);

    private static Guid AuditedResource<T>(T result, Guid? resourceId) =>
        resourceId
        ?? (result as IResourceDto)?.Id
        ?? throw new AppFault(ErrorCodes.AuditResourceMissing, "Audit resource must be specified.", ErrorKind.Unavailable);

    // Losing a race surfaces as a database error; callers receive the same conflict a sequential check would give.
    private static AppFault? Translate(Exception exception) => exception switch
    {
        DbUpdateConcurrencyException =>
            new(ErrorCodes.VersionConflict, "Resource changed; refresh before retrying.", ErrorKind.Conflict),
        DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } violation } =>
            new(UniqueConstraints.ErrorCode(violation.ConstraintName), "A unique business key already exists.", ErrorKind.Conflict),
        _ => null
    };
}
