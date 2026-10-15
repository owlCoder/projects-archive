using Pyxis.Application.Auditing;

namespace Pyxis.Application;

public interface IUnitOfWork
{
    // Runs the change, its audit record and the commit as one transaction inside the shared admission lock.
    // The audited resource is the returned IResourceDto unless resourceId names it explicitly.
    Task<T> Write<T>(
        Actor actor, AuditAction action, Func<CancellationToken, Task<T>> operation, CancellationToken cancellationToken, Guid? resourceId = null);

    // Gives the query one consistent snapshot; joins the ambient transaction when called from a write.
    Task<T> Read<T>(Func<CancellationToken, Task<T>> query, CancellationToken cancellationToken);
}
