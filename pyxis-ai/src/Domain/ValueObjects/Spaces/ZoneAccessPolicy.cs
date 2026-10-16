using Pyxis.Domain.Security;

namespace Pyxis.Domain.Spaces;

// Who may enter a zone: its class plus an optional role allow-list that can never lock administrators out.
public sealed record ZoneAccessPolicy
{
    private const int MaxRoles = 10;
    private const char RoleSeparator = ',';
    private static readonly string[] AssignableRoles = [Roles.InfrastructureAdmin, Roles.Operator];

    public ZoneAccessPolicy(AccessClass accessClass, IReadOnlyCollection<string> roles)
    {
        if (roles.Count > MaxRoles || roles.Any(x => !AssignableRoles.Contains(x)))
            throw new RuleViolation(ErrorCodes.AccessPolicyInvalid, "Allowed roles must be InfrastructureAdmin or Operator.");
        if (accessClass != AccessClass.Open && roles.Count > 0 && !roles.Contains(Roles.InfrastructureAdmin))
            throw new RuleViolation(ErrorCodes.AccessPolicyLockout, "A restricted role policy must retain InfrastructureAdmin access.");
        AccessClass = accessClass;
        AllowedRoles = string.Join(RoleSeparator, roles.Distinct().Order());
    }

    public AccessClass AccessClass { get; }
    public string AllowedRoles { get; }

    public static IReadOnlyList<string> ParseRoles(string roles) =>
        roles.Split(RoleSeparator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}
