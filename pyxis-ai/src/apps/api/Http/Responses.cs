using Pyxis.Application;

namespace Pyxis.Api.Http;

public static class Responses
{
    public static IResult Http<T>(this Result<T> result) => result.IsSuccess ? Results.Ok(result.Value) : Problem(result.Error!);

    public static IResult Problem(AppError error) =>
        Results.Problem(
            statusCode: StatusOf(error.Kind), title: error.Code, detail: error.Message,
            extensions: new Dictionary<string, object?> { [ProblemFields.ErrorCode] = error.Code });

    // Documents, once for the whole API group, every status a failed Result can map to.
    public static RouteGroupBuilder ProducesBusinessProblems(this RouteGroupBuilder group)
    {
        foreach (var kind in Enum.GetValues<ErrorKind>())
            group.ProducesProblem(StatusOf(kind));
        return group;
    }

    private static int StatusOf(ErrorKind kind) => kind switch
    {
        ErrorKind.Validation => StatusCodes.Status422UnprocessableEntity,
        ErrorKind.NotFound => StatusCodes.Status404NotFound,
        ErrorKind.Forbidden => StatusCodes.Status403Forbidden,
        ErrorKind.Conflict => StatusCodes.Status409Conflict,
        ErrorKind.Unavailable => StatusCodes.Status503ServiceUnavailable,
        _ => StatusCodes.Status500InternalServerError
    };
}
