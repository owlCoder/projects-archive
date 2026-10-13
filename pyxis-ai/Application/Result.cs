namespace Pyxis.Application;

// Either a non-null value or an error, never both and never neither.
public sealed class Result<T>
{
    private readonly T? _value;

    private Result(T? value, AppError? error)
    {
        _value = value;
        Error = error;
    }

    public bool IsSuccess => Error is null;
    public AppError? Error { get; }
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

    public Result<TOut> Map<TOut>(Func<T, TOut> map) => IsSuccess ? Result<TOut>.Success(map(Value)) : Result<TOut>.Failure(Error!);

    // Lets one use case reuse another inside Flow.Run without unpacking the error by hand.
    public T ValueOrThrow() => IsSuccess ? Value : throw new AppFault(Error!);
}
