using Pyxis.Application.Sites;
using Pyxis.Contracts;

namespace Pyxis.Infrastructure.Auth;

public sealed class DevelopmentIdentityLookup : IIdentityLookup
{
    public static IReadOnlyList<IdentityRefDto> All { get; } =
        DevelopmentProfiles.All.Values.Select(x => new IdentityRefDto(x.Id, x.Name, IsActive: true)).ToArray();

    public Task<IdentityRefDto?> Find(Guid id, CancellationToken ct) => Task.FromResult(All.FirstOrDefault(x => x.Id == id));
}
