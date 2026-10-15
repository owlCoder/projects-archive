using Pyxis.Domain;

namespace Pyxis.Application;

public static class Flow
{
    public static async Task<Result<T>> Run<T>(Func<Task<T>> operation)
    {
        try
        {
            return Result<T>.Success(await operation());
        }
        catch (AppFault fault)
        {
            return Result<T>.Failure(fault.Error);
        }
        catch (RuleViolation violation)
        {
            var kind = violation.Kind == RuleKind.Conflict ? ErrorKind.Conflict : ErrorKind.Validation;
            return Result<T>.Failure(new(violation.Code, violation.Message, kind));
        }
    }

    public static T Found<T>(T? value, string code = ErrorCodes.ResourceNotFound) where T : class =>
        value ?? throw new AppFault(code, "Resource not found.", ErrorKind.NotFound);

    public static void Require(bool valid, string code, string message, ErrorKind kind = ErrorKind.Conflict)
    {
        if (!valid)
            throw new AppFault(code, message, kind);
    }
}
