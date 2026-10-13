using NUnit.Framework;
using Pyxis.Domain;
using Pyxis.Domain.Security;
using Pyxis.Domain.Spaces;

namespace Pyxis.Domain.Tests;

public class ZoneAccessPolicyTests
{
    [Test]
    public void RolesAreStoredDistinctAndSorted()
    {
        var policy = new ZoneAccessPolicy(AccessClass.Controlled, [Roles.Operator, Roles.InfrastructureAdmin, Roles.Operator]);

        Assert.That(policy.AllowedRoles, Is.EqualTo("InfrastructureAdmin,Operator"));
    }

    [Test]
    public void UnknownRolesAreRejected()
    {
        var violation = Assert.Throws<RuleViolation>(() => new ZoneAccessPolicy(AccessClass.Controlled, [Roles.TenantUser]));

        Assert.That(violation!.Code, Is.EqualTo(ErrorCodes.AccessPolicyInvalid));
    }

    [Test]
    public void ARestrictedRoleListMustKeepAdministratorsIn()
    {
        var violation = Assert.Throws<RuleViolation>(() => new ZoneAccessPolicy(AccessClass.Critical, [Roles.Operator]));

        Assert.That(violation!.Code, Is.EqualTo(ErrorCodes.AccessPolicyLockout));
        Assert.DoesNotThrow(() => new ZoneAccessPolicy(AccessClass.Open, [Roles.Operator]));
        Assert.DoesNotThrow(() => new ZoneAccessPolicy(AccessClass.Critical, []));
    }

    [Test]
    public void StoredRolesParseBackWithoutBlanks()
    {
        Assert.That(ZoneAccessPolicy.ParseRoles(" Operator, ,InfrastructureAdmin"), Is.EqualTo(new[] { "Operator", "InfrastructureAdmin" }));
        Assert.That(ZoneAccessPolicy.ParseRoles(""), Is.Empty);
    }
}
