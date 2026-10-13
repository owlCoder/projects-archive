using Pyxis.Application;
using Pyxis.Domain;

namespace Pyxis.Api.Http;

public static class FaultHandling
{
    // Last line of defence: anything that escapes an endpoint still becomes ProblemDetails with a stable error code.
    public static IApplicationBuilder UseFaultHandling(this WebApplication app) =>
        app.Use(async (context, next) =>
        {
            try
            {
                await next();
            }
            catch (AppFault fault)
            {
                await Responses.Problem(fault.Error).ExecuteAsync(context);
            }
            catch (BadHttpRequestException)
            {
                await Unhandled(context, StatusCodes.Status400BadRequest, "Invalid request", ErrorCodes.RequestInvalid).ExecuteAsync(context);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                // Only the exception type is logged; messages may carry request data or connection details.
                app.Logger.LogError(
                    "Request failed: {ErrorType}, correlation {CorrelationId}", exception.GetType().Name, context.TraceIdentifier);
                await Unhandled(context, StatusCodes.Status500InternalServerError, "Unexpected failure", ErrorCodes.InternalError).ExecuteAsync(context);
            }
        });

    private static IResult Unhandled(HttpContext context, int status, string title, string errorCode) =>
        Results.Problem(statusCode: status, title: title, extensions: new Dictionary<string, object?>
        {
            [ProblemFields.ErrorCode] = errorCode,
            [ProblemFields.CorrelationId] = context.TraceIdentifier
        });
}
