namespace Pyxis.Domain;

public sealed class RuleViolation(string code, string message, RuleKind kind = RuleKind.Validation) : Exception(message)
{
    public string Code { get; } = code;
    public RuleKind Kind { get; } = kind;
}
