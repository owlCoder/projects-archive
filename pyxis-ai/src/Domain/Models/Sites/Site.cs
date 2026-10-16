namespace Pyxis.Domain.Sites;

public sealed class Site : Entity
{
    private const int AddressMaxLength = 400;

    private Site()
    {
    }

    public Site(string code, string name, string address, Guid regionId)
    {
        Code = Text.Code(code);
        Name = Text.Required(name);
        Address = Text.Required(address, AddressMaxLength);
        RegionId = regionId;
    }

    public string Code { get; private set; } = "";
    public string Name { get; private set; } = "";
    public string Address { get; private set; } = "";
    public Guid RegionId { get; private set; }
    public SiteStatus Status { get; private set; } = SiteStatus.Draft;
    public Criticality Criticality { get; private set; } = Criticality.Standard;

    public void Update(string code, string name, string address, Guid regionId, long expectedVersion)
    {
        RequireVersion(expectedVersion);
        var nextCode = Text.Code(code);
        var nextName = Text.Required(name);
        var nextAddress = Text.Required(address, AddressMaxLength);
        Code = nextCode;
        Name = nextName;
        Address = nextAddress;
        RegionId = regionId;
        Changed();
    }

    public void ChangeStatus(SiteStatus status, long expectedVersion)
    {
        RequireVersion(expectedVersion);
        if (status == SiteStatus.Draft || (status == SiteStatus.TemporarilyClosed && Status != SiteStatus.Active))
            throw new RuleViolation(ErrorCodes.SiteStatusInvalid, "Only active sites may temporarily close.");
        Status = status;
        Changed();
    }

    public void SetCriticality(Criticality value, long expectedVersion)
    {
        RequireVersion(expectedVersion);
        Criticality = value;
        Changed();
    }
}
