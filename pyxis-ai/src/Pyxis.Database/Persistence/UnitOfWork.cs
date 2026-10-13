using System.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Pyxis.Application;
using Pyxis.Contracts;
namespace Pyxis.Database.Persistence;

public sealed class UnitOfWork(PyxisDbContext db, IAuditSink audit, TimeProvider clock) : IUnitOfWork
{
    // One database-wide lock serializes infrastructure changes across all API instances.
    // This deliberately trades throughput for a simple, provable R1 admission boundary.
    private const long InfrastructureMutationLock = 2026101301;
    public async Task<T> Write<T>(Actor actor, string action, Func<CancellationToken, Task<T>> operation, CancellationToken ct, Guid? resourceId = null)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        try
        {
            await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({InfrastructureMutationLock})", ct);
            var result = await operation(ct);
            var id = resourceId ?? (result is IResourceDto resource ? resource.Id : throw new AppFault("AUDIT_RESOURCE_MISSING", "Audit resource must be specified.", ErrorKind.Unavailable));
            var scope = action.EndsWith("-own", StringComparison.Ordinal) ? "Tenant" : "Platform";
            await audit.Append(new(actor.Id, actor.TenantId, scope, action, id, clock.GetUtcNow(), actor.CorrelationId, "Succeeded"), ct);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return result;
        }
        catch (DbUpdateConcurrencyException)
        {
            await transaction.RollbackAsync(ct);
            db.ChangeTracker.Clear();
            throw new AppFault("VERSION_CONFLICT", "Resource changed; refresh before retrying.", ErrorKind.Conflict);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException pg && pg.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            await transaction.RollbackAsync(ct);
            db.ChangeTracker.Clear();
            var code = pg.ConstraintName switch
            {
                "uq_assets_code" => "ASSET_CODE_EXISTS",
                "uq_assets_serial" => "ASSET_SERIAL_EXISTS",
                "uq_component_slot" => "COMPONENT_SLOT_EXISTS",
                "uq_component_serial" => "COMPONENT_SERIAL_EXISTS",
                "uq_rma_reference" => "RMA_REFERENCE_EXISTS",
                "uq_rma_active_asset" => "RMA_ALREADY_OPEN",
                "uq_sites_code" => "SITE_CODE_EXISTS",
                "uq_regions_code" => "REGION_CODE_EXISTS",
                "uq_asset_placement" => "ASSET_ALREADY_INSTALLED",
                "uq_reservation_request_key" => "IDEMPOTENCY_KEY_REUSED",
                _ => "CODE_EXISTS"
            };
            throw new AppFault(code, "A unique business key already exists.", ErrorKind.Conflict);
        }
        catch
        {
            await transaction.RollbackAsync(ct);
            db.ChangeTracker.Clear();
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
}
public sealed class AuditOutbox(PyxisDbContext db) : IAuditOutbox
{
    public void Append(AuditEnvelope e) => db.AuditEvents.Add(new AuditRow { ActorId = e.ActorId, ActorTenantId = e.ActorTenantId, Scope = e.Scope, Action = e.Action, ResourceId = e.ResourceId, AtUtc = e.AtUtc, CorrelationId = e.CorrelationId, Outcome = e.Outcome });
}
