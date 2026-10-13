using Pyxis.Application;
namespace Pyxis.Api.Endpoints;

public static class Responses
{
    public static IResult Http<T>(this Result<T> result)
    {
        if (result.IsSuccess)
            return Results.Ok(result.Value);
        var error = result.Error!;
        var status = error.Kind switch
        {
            ErrorKind.Validation => 422,
            ErrorKind.NotFound => 404,
            ErrorKind.Forbidden => 403,
            ErrorKind.Conflict => 409,
            ErrorKind.Unavailable => 503,
            _ => 500
        };
        return Results.Problem(statusCode: status, title: error.Code, detail: error.Message, extensions: new Dictionary<string, object?> { ["errorCode"] = error.Code });
    }
}
