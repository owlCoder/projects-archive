using System.Text.RegularExpressions;
namespace Pyxis.Domain;

public enum RuleKind
{
    Validation, Conflict
}
public sealed class RuleViolation(string code, string message, RuleKind kind = RuleKind.Validation) : Exception(message)
{
    public string Code { get; } = code;
    public RuleKind Kind { get; } = kind;
}
public static partial class Text
{
    [GeneratedRegex("^[A-Z0-9][A-Z0-9_-]{0,39}$", RegexOptions.CultureInvariant)]
    private static partial Regex CodePattern();
    public static string Code(string value)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new RuleViolation("CODE_INVALID", "Code is required.");
        var code = value.Trim().ToUpperInvariant();
        if (!CodePattern().IsMatch(code))
            throw new RuleViolation("CODE_INVALID", "Code must contain 1–40 letters, digits, _ or -.");
        return code;
    }
    public static string Required(string value, int max = 200)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new RuleViolation("VALUE_INVALID", "Value is required.");
        var result = value.Trim();
        if (result.Length == 0 || result.Length > max)
            throw new RuleViolation("VALUE_INVALID", $"Value must contain 1–{max} characters.");
        return result;
    }
    public static T EnumValue<T>(string value, string code) where T : struct, Enum
    {
        if (!Enum.GetNames<T>().Contains(value, StringComparer.Ordinal) || !Enum.TryParse<T>(value, false, out var result) || !Enum.IsDefined(result))
            throw new RuleViolation(code, "Unknown value.");
        return result;
    }
    public static void Version(long actual, long expected)
    {
        if (actual != expected)
            throw new RuleViolation("VERSION_CONFLICT", "Resource changed; refresh before retrying.", RuleKind.Conflict);
    }
    public static void Utc(DateTimeOffset time)
    {
        if (time.Offset != TimeSpan.Zero)
            throw new RuleViolation("UTC_REQUIRED", "Use an explicit UTC timestamp.");
    }
}
public abstract class Entity
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public long Version { get; protected set; } = 1;
    protected void Changed() => Version++;
}
