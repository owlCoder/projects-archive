namespace Pyxis.Domain.Sites;

public enum SiteStatus
{
    Draft, Active, TemporarilyClosed, Deactivated
}
public enum Criticality
{
    Low, Standard, Critical
}
public sealed class Region : Entity
{
    private Region()
    {
    }
    public Region(string code, string name)
    {
        Code = Text.Code(code);
        Name = Text.Required(name);
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
}
public sealed class Site : Entity
{
    private Site()
    {
    }
    public Site(string code, string name, string address, Guid regionId)
    {
        Code = Text.Code(code);
        Name = Text.Required(name);
        Address = Text.Required(address, 400);
        RegionId = regionId;
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public string Address { get; private set; } = "";
    public Guid RegionId
    {
        get; private set;
    }
    public SiteStatus Status { get; private set; } = SiteStatus.Draft;
    public Criticality Criticality { get; private set; } = Criticality.Standard;
    public void Update(string code, string name, string address, Guid regionId, long expectedVersion)
    {
        Text.Version(Version, expectedVersion);
        var nextCode = Text.Code(code);
        var nextName = Text.Required(name);
        var nextAddress = Text.Required(address, 400);
        Code = nextCode;
        Name = nextName;
        Address = nextAddress;
        RegionId = regionId;
        Changed();
    }
    public void ChangeStatus(SiteStatus status, long expectedVersion)
    {
        Text.Version(Version, expectedVersion);
        if (status == SiteStatus.Draft || (status == SiteStatus.TemporarilyClosed && Status != SiteStatus.Active))
            throw new RuleViolation("SITE_STATUS_INVALID", "Only active sites may temporarily close.");
        Status = status;
        Changed();
    }
    public void SetCriticality(Criticality value, long expectedVersion)
    {
        Text.Version(Version, expectedVersion);
        Criticality = value;
        Changed();
    }
}
public sealed class Facility : Entity
{
    private Facility()
    {
    }
    public Facility(Guid siteId, string code, string name)
    {
        SiteId = siteId;
        Code = Text.Code(code);
        Name = Text.Required(name);
    }
    public Guid SiteId
    {
        get; private set;
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;
}
public sealed class Building : Entity
{
    private Building()
    {
    }
    public Building(Guid facilityId, string code, string name)
    {
        FacilityId = facilityId;
        Code = Text.Code(code);
        Name = Text.Required(name);
    }
    public Guid FacilityId
    {
        get; private set;
    }
    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public bool IsActive { get; private set; } = true;
}
public sealed class Responsibility : Entity
{
    private Responsibility()
    {
    }
    public Responsibility(Guid siteId, Guid identityRef, string displayName, string responsibility)
    {
        SiteId = siteId;
        IdentityRef = identityRef;
        DisplayName = Text.Required(displayName);
        Function = Text.Required(responsibility);
    }
    public Guid SiteId
    {
        get; private set;
    }
    public Guid IdentityRef
    {
        get; private set;
    }
    public string DisplayName { get; private set; } = "";
    public string Function { get; private set; } = "";
}
public sealed class ContinuityPlan : Entity
{
    private ContinuityPlan()
    {
    }
    public ContinuityPlan(Guid siteId, int revision, string summary, string contacts, string procedure, DateTimeOffset reviewedAtUtc, Guid actorId)
    {
        Text.Utc(reviewedAtUtc);
        SiteId = siteId;
        Revision = revision;
        Summary = Text.Required(summary, 2000);
        RecoveryContacts = Text.Required(contacts, 2000);
        Procedure = Text.Required(procedure, 10000);
        ReviewedAtUtc = reviewedAtUtc;
        ActorId = actorId;
    }
    public Guid SiteId
    {
        get; private set;
    }
    public int Revision
    {
        get; private set;
    }
    public string Summary { get; private set; } = "";
    public string RecoveryContacts { get; private set; } = "";
    public string Procedure { get; private set; } = "";
    public DateTimeOffset ReviewedAtUtc
    {
        get; private set;
    }
    public Guid ActorId
    {
        get; private set;
    }
    public string Status { get; private set; } = "Published";
}
