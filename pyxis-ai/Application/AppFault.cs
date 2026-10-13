namespace Pyxis.Application;

// Aborts a use case with a business error; Flow.Run turns it into a failed Result at the use-case boundary.
public sealed class AppFault(AppError error) : Exception(error.Message)
{
    public AppFault(string code, string message, ErrorKind kind) : this(new AppError(code, message, kind))
    {
    }

    public AppError Error { get; } = error;
}
