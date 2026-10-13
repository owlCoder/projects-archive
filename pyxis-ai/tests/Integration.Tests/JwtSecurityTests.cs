using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using NUnit.Framework;
using Pyxis.Infrastructure.Auth;

namespace Pyxis.Integration.Tests;

public sealed class JwtSecurityTests : ApiFixture
{
    [Test]
    public void ProductionWithoutAuthorityFailsClosedEvenWithDevFlag()
    {
        using var factory = new ApiFactory(Postgres.GetConnectionString(), "Production");
        var exception = Assert.Throws<InvalidOperationException>(() => factory.CreateClient());
        Assert.That(exception!.ToString(), Does.Contain("Production authentication requires"));
    }

    [TestCase("valid", HttpStatusCode.OK)]
    [TestCase("expired", HttpStatusCode.Unauthorized)]
    [TestCase("wrong-issuer", HttpStatusCode.Unauthorized)]
    [TestCase("wrong-audience", HttpStatusCode.Unauthorized)]
    [TestCase("wrong-signature", HttpStatusCode.Unauthorized)]
    [TestCase("unsigned", HttpStatusCode.Unauthorized)]
    public async Task ProductionBearerValidatesSignatureIssuerAudienceAndExpiry(string variant, HttpStatusCode expected)
    {
        const string issuer = "https://identity.pyxis.test";
        const string audience = "pyxis-api";
        var key = new SymmetricSecurityKey(RandomNumberGenerator.GetBytes(32));
        await using var factory = new ApiFactory(Postgres.GetConnectionString(), "Production", new Dictionary<string, string?> { ["Auth:Authority"] = issuer, ["Auth:Audience"] = audience }).WithWebHostBuilder(builder => builder.ConfigureServices(services => services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
        {
            options.Configuration = new OpenIdConnectConfiguration { Issuer = issuer };
            options.Configuration.SigningKeys.Add(key);
            options.TokenValidationParameters.ValidIssuer = issuer;
            options.TokenValidationParameters.ValidAudience = audience;
            options.TokenValidationParameters.IssuerSigningKey = key;
        })));
        using var client = factory.CreateClient();
        var signingKey = variant == "wrong-signature" ? new SymmetricSecurityKey(RandomNumberGenerator.GetBytes(32)) : key;
        var token = new JwtSecurityToken(variant == "wrong-issuer" ? "https://wrong.pyxis.test" : issuer, variant == "wrong-audience" ? "wrong" : audience, [new Claim("sub", DemoIds.Admin.ToString()), new Claim("permission", "infrastructure:read")], DateTime.UtcNow.AddHours(-2), variant == "expired" ? DateTime.UtcNow.AddHours(-1) : DateTime.UtcNow.AddHours(1), variant == "unsigned" ? null : new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", new JwtSecurityTokenHandler().WriteToken(token));
        using var response = await client.GetAsync("/api/v1/sites");
        Assert.That(response.StatusCode, Is.EqualTo(expected));
    }

    [Test]
    public async Task ProductionDoesNotAcceptDevelopmentActorHeader()
    {
        await using var factory = new ApiFactory(Postgres.GetConnectionString(), "Production", new Dictionary<string, string?> { ["Auth:Authority"] = "https://identity.pyxis.test", ["Auth:Audience"] = "pyxis-api" });
        using var client = Client("infra-admin", factory);
        using var response = await client.GetAsync("/api/v1/sites");
        Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));
    }
}
