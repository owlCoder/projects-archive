namespace Pyxis.Api.Http;

// Extension members of every ProblemDetails response; the web client reads errorCode, never the title or detail text.
public static class ProblemFields
{
    public const string ErrorCode = "errorCode";
    public const string CorrelationId = "correlationId";
}
