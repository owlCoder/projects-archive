using NUnit.Framework;
using Pyxis.Application.Auditing;
using Pyxis.Contracts;
using Pyxis.Domain;
using Pyxis.Domain.Security;

namespace Pyxis.Application.Tests;

public class UseCasesTests
{
    private static readonly AuditAction Action = AuditAction.Tenant("test.write-own");
    private static readonly Guid Tenant = Guid.NewGuid();

    [Test]
    public async Task AMissingPermissionFailsBeforeTheUnitOfWorkOpens()
    {
        var work = new RecordingUnitOfWork();
        var useCases = new UseCases(new FixedActor(Actor()), work);

        var result = await useCases.Write(Permissions.InfrastructureManage, Action, (_, _) => Task.FromResult(new VersionInput(1)), default);

        Assert.That(result.Error!.Code, Is.EqualTo(ErrorCodes.Forbidden));
        Assert.That(result.Error.Kind, Is.EqualTo(ErrorKind.Forbidden));
        Assert.That(work.Writes, Is.Zero);
    }

    [Test]
    public async Task TenantUseCasesReceiveTheTenantOfTheVerifiedActor()
    {
        var work = new RecordingUnitOfWork();
        var useCases = new UseCases(new FixedActor(Actor(Tenant, Permissions.ReservationsOwn)), work);

        var result = await useCases.WriteOwn(Action, (_, tenantId, _) => Task.FromResult(new IdentityRefDto(tenantId, "tenant", true)), default);

        Assert.That(result.Value.Id, Is.EqualTo(Tenant));
        Assert.That(work.LastAction, Is.EqualTo(Action));
    }

    [Test]
    public async Task AnActorWithoutATenantCannotRunATenantUseCase()
    {
        var work = new RecordingUnitOfWork();
        var useCases = new UseCases(new FixedActor(Actor(null, Permissions.ReservationsOwn)), work);

        var result = await useCases.ReadOwn((_, tenantId, _) => Task.FromResult(tenantId.ToString()), default);

        Assert.That(result.Error!.Code, Is.EqualTo(ErrorCodes.TenantScopeDenied));
        Assert.That(work.Reads, Is.Zero);
    }

    [TestCase(RuleKind.Validation, ErrorKind.Validation)]
    [TestCase(RuleKind.Conflict, ErrorKind.Conflict)]
    public async Task ADomainRuleViolationBecomesAFailedResult(RuleKind rule, ErrorKind expected)
    {
        var useCases = new UseCases(new FixedActor(Actor(null, Permissions.InfrastructureRead)), new RecordingUnitOfWork());

        var result = await useCases.Read<string>(
            Permissions.InfrastructureRead, (_, _) => throw new RuleViolation(ErrorCodes.CodeInvalid, "Invalid.", rule), default);

        Assert.That(result.IsSuccess, Is.False);
        Assert.That(result.Error!.Code, Is.EqualTo(ErrorCodes.CodeInvalid));
        Assert.That(result.Error.Kind, Is.EqualTo(expected));
    }

    private static Actor Actor(Guid? tenant = null, params string[] permissions) =>
        new(Guid.NewGuid(), tenant, permissions.ToHashSet(), new HashSet<string>(), "test");

    private sealed class FixedActor(Actor actor) : IActorContext
    {
        public Actor Current => actor;
    }

    private sealed class RecordingUnitOfWork : IUnitOfWork
    {
        public int Writes { get; private set; }
        public int Reads { get; private set; }
        public AuditAction? LastAction { get; private set; }

        public Task<T> Write<T>(
            Actor actor, AuditAction action, Func<CancellationToken, Task<T>> operation, CancellationToken cancellationToken, Guid? resourceId = null)
        {
            Writes++;
            LastAction = action;
            return operation(cancellationToken);
        }

        public Task<T> Read<T>(Func<CancellationToken, Task<T>> query, CancellationToken cancellationToken)
        {
            Reads++;
            return query(cancellationToken);
        }
    }
}
