namespace Pyxis.Application;

public sealed record AppError(string Code, string Message, ErrorKind Kind);
