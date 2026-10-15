using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Pyxis.Infrastructure.Auth;

// Development-only authentication: the caller picks a fixed profile by header. Production uses JWT bearer instead.
public sealed class DevelopmentAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Development";
    public const string ActorHeader = "X-Dev-Actor";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var profileName = Request.Headers[ActorHeader].ToString();
        if (!DevelopmentProfiles.All.TryGetValue(profileName, out var profile))
            return Task.FromResult(AuthenticateResult.NoResult());
        var ticket = new AuthenticationTicket(profile.ToPrincipal(Scheme.Name), Scheme.Name);
        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}
