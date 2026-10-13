using Pyxis.Domain;
namespace Pyxis.Application;

public enum ErrorKind
{
    Validation, NotFound, Forbidden, Conflict, Unavailable
}
public sealed record AppError(string Code, string Message, ErrorKind Kind);
public sealed class AppFault(string code, string message, ErrorKind kind) : Exception(message)
{
    public AppError Error { get; } = new(code, message, kind);
}
public sealed class Result<T>
{
    private readonly T? _value;
    private Result(T? value, AppError? error)
    {
        _value = value;
        Error = error;
    }
    public bool IsSuccess => Error is null;
    public AppError? Error
    {
        get;
    }
    public T Value => IsSuccess ? _value! : throw new InvalidOperationException("Failure has no successful value.");
    public static Result<T> Success(T value)
    {
        ArgumentNullException.ThrowIfNull(value);
        return new(value, null);
    }
    public static Result<T> Failure(AppError error)
    {
        ArgumentNullException.ThrowIfNull(error);
        return new(default, error);
    }
}
public static class Flow
{
    public static async Task<Result<T>> Run<T>(Func<Task<T>> operation)
    {
        try
        {
            return Result<T>.Success(await operation());
        }
        catch (AppFault error) { return Result<T>.Failure(error.Error); }
        catch (RuleViolation error) { return Result<T>.Failure(new(error.Code, error.Message, error.Kind == RuleKind.Conflict ? ErrorKind.Conflict : ErrorKind.Validation)); }
    }
    public static T Found<T>(T? value, string code = "RESOURCE_NOT_FOUND") where T : class => value ?? throw new AppFault(code, "Resource not found.", ErrorKind.NotFound);
    public static void Require(bool valid, string code, string message, ErrorKind kind = ErrorKind.Conflict)
    {
        if (!valid)
            throw new AppFault(code, message, kind);
    }
}
